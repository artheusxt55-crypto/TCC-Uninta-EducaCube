import {
  getApps,
  getApp,
} from "firebase/app";

import {
  getAuth,
  onAuthStateChanged,
  type User,
} from "firebase/auth";

const API_URL = "/api/chat";

export interface AuraFonte {
  titulo?: string;
  url?: string;
  fonte?: string;
}

export interface AuraResponse {
  resposta: string;
  fontesLab?: AuraFonte[];
  provider?: "nemotron" | "groq" | "memoria";
  attempts?: number;
  usage?: {
    promptTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
  };
}

function obterAuth() {
  if (typeof window === "undefined") {
    return null;
  }

  const apps = getApps();

  if (apps.length === 0) {
    console.error(
      "[AURA] Nenhum aplicativo Firebase foi inicializado."
    );

    return null;
  }

  return getAuth(getApp());
}


export function obterUsuarioAura(): User | null {
  const auth = obterAuth();

  if (!auth) {
    return null;
  }

  return auth.currentUser;
}



async function aguardarUsuarioFirebase(): Promise<User | null> {
  const auth = obterAuth();

  if (!auth) {
    return null;
  }

  if (auth.currentUser) {
    return auth.currentUser;
  }

  return new Promise((resolve) => {
    let finalizado = false;

    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        if (finalizado) {
          return;
        }

        finalizado = true;
        unsubscribe();
        resolve(user);
      }
    );

    window.setTimeout(() => {
      if (finalizado) {
        return;
      }

      finalizado = true;
      unsubscribe();

      resolve(auth.currentUser);
    }, 5000);
  });
}


async function obterTokenFirebase(): Promise<{
  user: User;
  token: string;
}> {
  const user = await aguardarUsuarioFirebase();

  if (!user) {
    throw new Error(
      "Você precisa estar conectado à sua conta EducaCube para usar a AURA."
    );
  }

  const token = await user.getIdToken();

  if (!token) {
    throw new Error(
      "Não foi possível validar sua sessão. Entre novamente na sua conta."
    );
  }

  return {
    user,
    token,
  };
}


export interface AuraAnexoTexto {
  nome: string;
  texto: string;
}

export function extrairMensagemErroAura(
  status: number,
  data: Record<string, unknown> | null | undefined,
): string {
  const bruto = data?.erro ?? data?.error ?? data?.message;
  const msgApi = typeof bruto === "string" && bruto.trim() ? bruto.trim() : null;
  const codigo = typeof data?.codigo === "string"
    ? data.codigo
    : typeof data?.code === "string"
      ? data.code
      : null;

  if (codigo === "EMAIL_NOT_VERIFIED") {
    return msgApi || "Confirme seu e-mail para utilizar a AURA.";
  }

  if (codigo === "ORIGIN_NOT_ALLOWED") {
    return msgApi || "Origem não autorizada.";
  }

  if (status === 401) {
    return msgApi || "Sua sessão expirou. Entre novamente na sua conta.";
  }

  if (status === 429) {
    return msgApi || "Você atingiu o limite de uso da AURA. Aguarde alguns minutos e tente novamente.";
  }

  if (status >= 500) {
    return msgApi || "A AURA está temporariamente indisponível. Tente novamente em instantes.";
  }

  return msgApi || "Erro ao comunicar com a AURA.";
}

export async function perguntarAura(
  prompt: string,
  contexto: string[] = [],
  anexos: AuraAnexoTexto[] = []
): Promise<AuraResponse> {
  const { user, token } =
    await obterTokenFirebase();

  const response = await fetch(API_URL, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },

    body: JSON.stringify({
      prompt,
      contexto,
      anexos,

      
      clientUserId: user.uid,
    }),
  });

  let data: any = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(
      extrairMensagemErroAura(response.status, data)
    );
  }

  if (
    !data ||
    typeof data.resposta !== "string"
  ) {
    throw new Error(
      "A AURA retornou uma resposta inválida."
    );
  }

  return data as AuraResponse;
}



/* ---------- biblioteca, configurações e PDF (/api/aura-dados) ---------- */

export type AuraTipoItem = "estudo" | "prova" | "material";

export interface AuraItem {
  id: string;
  tipo: AuraTipoItem;
  titulo: string;
  conteudo: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface AuraConfig {
  tom: "equilibrado" | "formal" | "descontraido";
  nivel: "simples" | "intermediario" | "avancado";
  tamanho: "curta" | "media" | "detalhada";
  instrucoes: string;
}

async function chamarDados<T>(corpo: Record<string, unknown>): Promise<T> {
  const { token } = await obterTokenFirebase();

  const resposta = await fetch("/api/aura-dados", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(corpo),
  });

  let dados: any = null;

  try {
    dados = await resposta.json();
  } catch {
    dados = null;
  }

  if (!resposta.ok || !dados?.sucesso) {
    throw new Error(
      dados?.erro || "Não foi possível concluir agora. Tente novamente."
    );
  }

  return dados as T;
}

export async function listarItensAura(
  tipo: AuraTipoItem
): Promise<AuraItem[]> {
  const r = await chamarDados<{ itens: AuraItem[] }>({ acao: "listar", tipo });
  return r.itens;
}

export async function criarItemAura(entrada: {
  tipo: AuraTipoItem;
  titulo: string;
  conteudo: string;
}): Promise<AuraItem> {
  const r = await chamarDados<{ item: AuraItem }>({ acao: "criar", ...entrada });
  return r.item;
}

export async function atualizarItemAura(
  id: string,
  titulo: string,
  conteudo: string
): Promise<AuraItem> {
  const r = await chamarDados<{ item: AuraItem }>({
    acao: "atualizar",
    id,
    titulo,
    conteudo,
  });
  return r.item;
}

export async function excluirItemAura(id: string): Promise<void> {
  await chamarDados({ acao: "excluir", id });
}

export async function lerConfigAura(): Promise<AuraConfig> {
  const r = await chamarDados<{ config: AuraConfig }>({ acao: "config_ler" });
  return r.config;
}

export async function salvarConfigAura(
  config: AuraConfig
): Promise<AuraConfig> {
  const r = await chamarDados<{ config: AuraConfig }>({
    acao: "config_salvar",
    config,
  });
  return r.config;
}

/** Extrai o texto de PDF, Word (.docx), PowerPoint (.pptx) ou Excel (.xlsx) no servidor. */
export async function extrairArquivoAura(
  nome: string,
  base64: string
): Promise<{ texto: string; cortado: boolean }> {
  return chamarDados<{ texto: string; cortado: boolean }>({
    acao: "extrair_arquivo",
    nome,
    base64,
  });
}

export async function extrairPdfAura(
  base64: string
): Promise<{ texto: string; cortado: boolean }> {
  return chamarDados<{ texto: string; cortado: boolean }>({
    acao: "extrair_pdf",
    base64,
  });
}

/**
 * Pede ao servidor para aprender com a última troca (preferências + resumo).
 * Roda em segundo plano: nunca lança erro e nunca atrasa a resposta.
 */
export async function registrarMemoriaAura(
  pergunta: string,
  resposta: string
): Promise<void> {
  try {
    const { token } = await obterTokenFirebase();

    await fetch("/api/aura-memoria", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        acao: "atualizar",
        pergunta,
        resposta,
      }),
    });
  } catch {
    // memória é opcional: falhar em silêncio
  }
}

export function salvarHistoricoLocal(
  userId: string,
  conversa: unknown
): void {
  if (!userId) {
    return;
  }

  try {
    localStorage.setItem(
      `aura_history_${userId}`,
      JSON.stringify(conversa)
    );
  } catch (error) {
    console.error(
      "[AURA] Erro ao salvar histórico:",
      error
    );
  }
}

export function buscarHistoricoLocal<T = unknown>(
  userId: string
): T | null {
  if (!userId) {
    return null;
  }

  try {
    const dados = localStorage.getItem(
      `aura_history_${userId}`
    );

    if (!dados) {
      return null;
    }

    return JSON.parse(dados) as T;
  } catch (error) {
    console.error(
      "[AURA] Erro ao recuperar histórico:",
      error
    );

    return null;
  }
}

export function apagarHistoricoLocal(
  userId: string
): void {
  if (!userId) {
    return;
  }

  try {
    localStorage.removeItem(
      `aura_history_${userId}`
    );
  } catch (error) {
    console.error(
      "[AURA] Erro ao apagar histórico:",
      error
    );
  }
}


export function falarTexto(
  texto: string
): void {
  if (typeof window === "undefined") {
    return;
  }

  if (!("speechSynthesis" in window)) {
    console.warn(
      "[AURA] Speech Synthesis não disponível neste navegador."
    );

    return;
  }

  window.speechSynthesis.cancel();

  const utterance =
    new SpeechSynthesisUtterance(texto);

  utterance.lang = "pt-BR";
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.volume = 1;

  window.speechSynthesis.speak(
    utterance
  );
}

export function pararFala(): void {
  if (typeof window === "undefined") {
    return;
  }

  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}
