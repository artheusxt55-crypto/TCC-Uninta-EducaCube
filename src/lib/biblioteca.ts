import type { User } from "firebase/auth";
import { ErroPlataforma } from "./plataforma.ts";
import {
  IDS_REMOVIDOS_CUBETECA,
  SINOPSES_CUBETECA,
} from "../data/sinopses-cubeteca.ts";

export type MaterialBiblioteca = {
  id: string;
  titulo: string;
  autor: string;
  categoria: string;
  descricao: string;
  capa: string | null;
  url_pdf: string | null;
};

export type OrdenacaoBiblioteca = "relevancia" | "az" | "recentes";

const FAV_PREFIX = "educacube_biblioteca_favoritos";
const REC_PREFIX = "educacube_biblioteca_recentes";
const MAX_RECENTES = 8;

const DRIVE_PATTERNS = [
  /\/file\/d\/([a-zA-Z0-9_-]+)/,
  /\/d\/([a-zA-Z0-9_-]+)/,
  /[?&]id=([a-zA-Z0-9_-]+)/,
  /\/uc\?.*id=([a-zA-Z0-9_-]+)/,
];

export function urlExternaSegura(url: string | null | undefined): string | null {
  if (typeof url !== "string") return null;
  const limpa = url.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!limpa) return null;

  try {
    const parsed = new URL(limpa);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function extrairDriveId(url: string | null | undefined): string | null {
  const segura = urlExternaSegura(url);
  if (!segura) return null;

  try {
    const host = new URL(segura).hostname.toLowerCase();
    const ehDominioGoogle =
      host === "drive.google.com" ||
      host.endsWith(".drive.google.com") ||
      host === "docs.google.com" ||
      host.endsWith(".googleusercontent.com");

    if (!ehDominioGoogle) {
      return null;
    }
  } catch {
    return null;
  }

  for (const pattern of DRIVE_PATTERNS) {
    const match = segura.match(pattern);
    if (match?.[1]) {
      return match[1];
    }
  }

  return null;
}

export function criarUrlPreviewPdf(url: string | null | undefined): string | null {
  const segura = urlExternaSegura(url);
  if (!segura) return null;

  const driveId = extrairDriveId(segura);
  if (driveId) {
    return `https://drive.google.com/file/d/${driveId}/preview`;
  }

  return segura;
}

export function criarUrlDownloadPdf(url: string | null | undefined): string | null {
  const segura = urlExternaSegura(url);
  if (!segura) return null;

  const driveId = extrairDriveId(segura);
  if (driveId) {
    return `https://drive.google.com/uc?export=download&id=${driveId}`;
  }

  return segura;
}

export function obterCandidatosCapa(material: MaterialBiblioteca): string[] {
  const candidatos: string[] = [];
  const adicionados = new Set<string>();

  const adicionar = (valor: string | null) => {
    const segura = urlExternaSegura(valor);
    if (segura && !adicionados.has(segura)) {
      adicionados.add(segura);
      candidatos.push(segura);
    }
  };

  const capaSegura = urlExternaSegura(material?.capa);
  const driveIdCapa = extrairDriveId(capaSegura);
  const driveId = driveIdCapa ?? extrairDriveId(material?.url_pdf);

  if (capaSegura) {
    const ehPaginaViewerDrive =
      Boolean(driveIdCapa) && /\/file\/d\/|\/open\?/i.test(capaSegura);
    if (!ehPaginaViewerDrive) {
      adicionar(capaSegura);
    }
  }

  if (driveId) {
    adicionar(`https://lh3.googleusercontent.com/d/${driveId}=w600`);
    adicionar(`https://drive.google.com/thumbnail?id=${driveId}&sz=w600`);
  }

  return candidatos;
}

export function normalizarTexto(texto: string): string {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function extrairCategorias(
  materiais: MaterialBiblioteca[],
): { nome: string; total: number }[] {
  const contagem = new Map<string, number>();

  for (const material of materiais) {
    const nome = String(material?.categoria || "").trim() || "Geral";
    contagem.set(nome, (contagem.get(nome) || 0) + 1);
  }

  return Array.from(contagem.entries())
    .map(([nome, total]) => ({ nome, total }))
    .sort(
      (a, b) =>
        b.total - a.total ||
        a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }),
    );
}

function pontuarRelevancia(material: MaterialBiblioteca, termo: string): number {
  const titulo = normalizarTexto(material.titulo);
  const autor = normalizarTexto(material.autor);
  const categoria = normalizarTexto(material.categoria);

  if (titulo === termo) return 100;
  if (titulo.startsWith(termo)) return 80;
  if (titulo.includes(termo)) return 60;
  if (autor.includes(termo)) return 40;
  if (categoria.includes(termo)) return 30;
  return 10;
}

export function filtrarMateriais(
  materiais: MaterialBiblioteca[],
  opcoes: {
    busca: string;
    categoria: string | null;
    apenasFavoritos: boolean;
    favoritos: Set<string>;
    recentes: string[];
    ordenacao: OrdenacaoBiblioteca;
  },
): MaterialBiblioteca[] {
  const termo = normalizarTexto(opcoes.busca);
  const tokens = termo ? termo.split(/\s+/).filter(Boolean) : [];
  const categoriaAlvo = opcoes.categoria ? normalizarTexto(opcoes.categoria) : null;

  const filtrados = materiais.filter((material) => {
    if (opcoes.apenasFavoritos && !opcoes.favoritos.has(material.id)) {
      return false;
    }

    if (categoriaAlvo && categoriaAlvo !== "todos") {
      if (normalizarTexto(material.categoria) !== categoriaAlvo) {
        return false;
      }
    }

    if (tokens.length > 0) {
      const composto = normalizarTexto(
        `${material.titulo} ${material.autor} ${material.categoria} ${material.descricao}`,
      );
      for (const token of tokens) {
        if (!composto.includes(token)) {
          return false;
        }
      }
    }

    return true;
  });

  if (opcoes.ordenacao === "az") {
    return [...filtrados].sort(
      (a, b) =>
        a.titulo.localeCompare(b.titulo, "pt-BR", { sensitivity: "base" }) ||
        a.id.localeCompare(b.id, "pt-BR"),
    );
  }

  if (opcoes.ordenacao === "recentes") {
    const posicoes = new Map<string, number>();
    opcoes.recentes.forEach((id, idx) => {
      if (!posicoes.has(id)) posicoes.set(id, idx);
    });

    return [...filtrados].sort((a, b) => {
      const pa = posicoes.get(a.id);
      const pb = posicoes.get(b.id);
      if (pa !== undefined && pb !== undefined) return pa - pb;
      if (pa !== undefined) return -1;
      if (pb !== undefined) return 1;
      return a.titulo.localeCompare(b.titulo, "pt-BR", { sensitivity: "base" });
    });
  }

  if (termo) {
    return [...filtrados].sort((a, b) => {
      const diff = pontuarRelevancia(b, termo) - pontuarRelevancia(a, termo);
      if (diff !== 0) return diff;
      return a.titulo.localeCompare(b.titulo, "pt-BR", { sensitivity: "base" });
    });
  }

  return [...filtrados];
}

export function obterChaveUsuarioBiblioteca(uid?: string | null): string {
  return uid?.trim() || "visitante";
}

function chaveComUid(prefixo: string, uid: string | null | undefined): string {
  return `${prefixo}:${obterChaveUsuarioBiblioteca(uid)}`;
}

function lerListaStorage(prefixo: string, uid: string | null | undefined): string[] {
  if (typeof window === "undefined") return [];
  const chave = chaveComUid(prefixo, uid);

  try {
    const bruto = window.localStorage.getItem(chave);
    if (!bruto) return [];
    const parsed = JSON.parse(bruto);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string" && item.length > 0);
  } catch {
    return [];
  }
}

function salvarListaStorage(
  prefixo: string,
  uid: string | null | undefined,
  ids: string[],
): void {
  if (typeof window === "undefined") return;
  const chave = chaveComUid(prefixo, uid);

  try {
    const unicos = Array.from(
      new Set(ids.filter((id): id is string => typeof id === "string" && id.length > 0)),
    );
    window.localStorage.setItem(chave, JSON.stringify(unicos));
  } catch {
    // Ignora falha de cota ou modo privado restrito.
  }
}

export function carregarFavoritos(uid?: string | null): string[] {
  return lerListaStorage(FAV_PREFIX, uid);
}

export function salvarFavoritos(uid: string | null | undefined, ids: string[]): void {
  salvarListaStorage(FAV_PREFIX, uid, ids);
}

export function carregarRecentes(uid?: string | null): string[] {
  return lerListaStorage(REC_PREFIX, uid).slice(0, MAX_RECENTES);
}

export function registrarRecente(uid: string | null | undefined, id: string): string[] {
  if (!id || typeof id !== "string") {
    return carregarRecentes(uid);
  }
  const atuais = carregarRecentes(uid).filter((item) => item !== id);
  const proximos = [id, ...atuais].slice(0, MAX_RECENTES);
  salvarListaStorage(REC_PREFIX, uid, proximos);
  return proximos;
}

const CACHE_KEY = "educacube_cubeteca_cache_v4";
const CACHE_TTL_MS = 5 * 60 * 1000;

const TEMAS_TITULO: readonly { padrao: RegExp; foco: string }[] = [
  { padrao: /\bdislex|\bdiscalcul|\bdisgraf|\bdisortograf/, foco: "identificação e estratégias de apoio para dificuldades específicas de leitura, escrita e cálculo" },
  { padrao: /\bfuncoes?\s+executiv|\bmemoria|\batencao|\bfoco/, foco: "atenção, memória de trabalho, planejamento e autorregulação no processo de aprendizagem" },
  { padrao: /\bautis|\btea\b|\bespectro/, foco: "comunicação, inclusão escolar e adaptações pedagógicas para estudantes no espectro autista" },
  { padrao: /\btdah|\bhiperativ|\bdeficit\s+de\s+atencao/, foco: "manejo da atenção, organização da rotina e mediação pedagógica voltada ao TDAH" },
  { padrao: /\bpsicofarmac|\bfarmacolog|\bmedicament|\bpsicotrop/, foco: "mecanismos de ação, uso clínico e impactos educacionais do acompanhamento psicofarmacológico" },
  { padrao: /\balfabetiz|\bletramento|\bleitura|\bescrita/, foco: "práticas de alfabetização, compreensão leitora e consolidação da escrita em sala de aula" },
  { padrao: /\binclus|\bacessibil|\baee\b|\bdeficien|\bdua\b/, foco: "diretrizes de educação inclusiva, acessibilidade pedagógica e atendimento especializado" },
  { padrao: /\binfanc|\bcrianc|\beducacao\s+infantil|\bprimeira\s+infanc/, foco: "desenvolvimento infantil, marcos cognitivos e práticas educativas nos anos iniciais" },
  { padrao: /\badolesc|\bjuvent|\bensino\s+medio/, foco: "transformações cognitivas, socioemocionais e engajamento escolar na adolescência" },
  { padrao: /\bemoc|\bansi|\bdepress|\bsaude\s+mental|\bsocioemoc/, foco: "regulação emocional, saúde mental e acolhimento socioemocional no ambiente escolar" },
  { padrao: /\bpsicomotric|\bmotor|\bcorpo|\bmovimento/, foco: "desenvolvimento psicomotor, coordenação e sua relação com a aprendizagem" },
  { padrao: /\blinguag|\bfono|\bfala|\bcomunicac/, foco: "desenvolvimento da linguagem, comunicação funcional e mediação pedagógica" },
  { padrao: /\bavaliac|\bdiagnost|\bintervenc|\bprotocolo/, foco: "critérios de avaliação, observação sistemática e planos práticos de intervenção" },
  { padrao: /\bjogo|\bludic|\bbrinc|\batividad|\boficin/, foco: "atividades práticas, recursos lúdicos e dinâmicas aplicáveis ao cotidiano escolar" },
  { padrao: /\bfamilia|\bpais|\bcuidador/, foco: "parceria entre escola e família com orientações acessíveis para o acompanhamento diário" },
  { padrao: /\bcerebr|\bplasticid|\bsinaps|\bneuro/, foco: "funcionamento cerebral, neuroplasticidade e evidências neurocientíficas aplicadas ao ensino" },
  { padrao: /\bcomportament|\baba\b|\bconduta/, foco: "análise do comportamento, manejo positivo e construção de autonomia em sala" },
  { padrao: /\bdidat|\bcurricul|\bbncc|\bplano\s+de\s+aula|\bmetodolog/, foco: "planejamento didático, metodologias ativas e organização curricular para a prática docente" },
  { padrao: /\bdesenvolviment/, foco: "etapas do desenvolvimento humano e seus reflexos na aprendizagem escolar" },
  { padrao: /\bpsicolog/, foco: "fundamentos psicológicos que explicam motivação, vínculos e processos de aprendizagem" },
];

export function gerarSinopsePedagogica(dados: {
  id?: string | null;
  titulo?: string | null;
  autor?: string | null;
  categoria?: string | null;
  descricao?: string | null;
}): string {
  const existente = typeof dados.descricao === "string" ? dados.descricao.trim() : "";
  if (existente.length >= 12) return existente;

  const idLimpo = typeof dados.id === "string" ? dados.id.trim() : "";
  if (idLimpo && SINOPSES_CUBETECA[idLimpo]) {
    return SINOPSES_CUBETECA[idLimpo];
  }

  const titulo =
    typeof dados.titulo === "string" && dados.titulo.trim()
      ? dados.titulo.trim()
      : "esta obra";
  const autorLimpo =
    typeof dados.autor === "string" && dados.autor.trim() ? dados.autor.trim() : "";
  const cat =
    typeof dados.categoria === "string" && dados.categoria.trim()
      ? dados.categoria.trim()
      : "Pedagogia";

  const textoAnalise = normalizarTexto(`${titulo} ${cat}`);
  const focos: string[] = [];
  for (const tema of TEMAS_TITULO) {
    if (tema.padrao.test(textoAnalise)) {
      focos.push(tema.foco);
      if (focos.length >= 2) break;
    }
  }

  const ehManual = /\b(manual|guia|cartilha|caderno|protocolo|livro\s+de\s+atividades)\b/.test(
    normalizarTexto(titulo),
  );
  const abertura = ehManual
    ? `Guia prático sobre "${titulo}"`
    : `Em "${titulo}"`;
  const autoria = autorLimpo ? `, ${autorLimpo}` : "";

  if (focos.length > 0) {
    const verbo = ehManual
      ? autorLimpo
        ? ` (${autorLimpo}), reunindo `
        : ", reunindo "
      : autorLimpo
        ? " aborda "
        : " explora ";
    const corpo =
      focos.length === 2 ? `${focos[0]}, articulados a ${focos[1]}` : focos[0];
    return `${abertura}${ehManual ? "" : autoria}${verbo}${corpo}, com aplicação direta em ${cat}.`;
  }

  return `${abertura}${autoria} apresenta fundamentos e referências práticas em ${cat}, apoiando estudos, pesquisas e planejamento de aulas sobre o tema.`;
}

export function lerCacheBiblioteca(): MaterialBiblioteca[] | null {
  try {
    if (typeof sessionStorage === "undefined") return null;
    const bruto = sessionStorage.getItem(CACHE_KEY);
    if (!bruto) return null;
    const parsed = JSON.parse(bruto) as { ts?: unknown; itens?: unknown };
    if (
      typeof parsed?.ts !== "number" ||
      Date.now() - parsed.ts > CACHE_TTL_MS ||
      !Array.isArray(parsed?.itens)
    ) {
      return null;
    }
    return normalizarMateriaisLista(parsed.itens);
  } catch {
    return null;
  }
}

function salvarCacheBiblioteca(itens: MaterialBiblioteca[]): void {
  try {
    if (typeof sessionStorage === "undefined") return;
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), itens }));
  } catch {
    // storage indisponível ou cheio
  }
}

function normalizarMateriaisLista(itens: unknown[]): MaterialBiblioteca[] {
  const lista = itens
    .filter((item: unknown): item is Record<string, unknown> => {
      if (!item || typeof item !== "object") return false;
      const id = typeof (item as Record<string, unknown>).id === "string"
        ? ((item as Record<string, unknown>).id as string).trim()
        : "";
      return !id || !IDS_REMOVIDOS_CUBETECA.has(id);
    })
    .map((item: Record<string, unknown>) => {
      const titulo =
        typeof item.titulo === "string" && item.titulo.trim()
          ? item.titulo.trim()
          : "Material sem título";
      const autor = typeof item.autor === "string" ? item.autor.trim() : "";
      const categoria =
        typeof item.categoria === "string" && item.categoria.trim()
          ? item.categoria.trim()
          : "Geral";
      const descricaoBruta =
        typeof item.descricao === "string" ? item.descricao.trim() : "";

      const id = typeof item.id === "string" ? item.id : "";

      return {
        id,
        titulo,
        autor,
        categoria,
        descricao: gerarSinopsePedagogica({
          id,
          titulo,
          autor,
          categoria,
          descricao: descricaoBruta,
        }),
        capa: urlExternaSegura(typeof item.capa === "string" ? item.capa : null),
        url_pdf: urlExternaSegura(typeof item.url_pdf === "string" ? item.url_pdf : null),
      };
    });

  lista.sort(
    (a, b) =>
      a.titulo.localeCompare(b.titulo, "pt-BR", { sensitivity: "base" }) ||
      a.id.localeCompare(b.id, "pt-BR"),
  );

  return lista;
}

async function listarBibliotecaFirestore(): Promise<MaterialBiblioteca[] | null> {
  try {
    const [{ firebaseConfigurado, db }, { collection, getDocs }] = await Promise.all([
      import("./firebase"),
      import("firebase/firestore"),
    ]);
    if (!firebaseConfigurado) return null;

    const snapshot = await getDocs(collection(db, "biblioteca"));
    const brutos = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...(doc.data() as Record<string, unknown>),
    }));
    return normalizarMateriaisLista(brutos);
  } catch {
    return null;
  }
}

export async function listarBiblioteca(_user?: User | null): Promise<MaterialBiblioteca[]> {
  let resposta: Response | null = null;
  let erroRede = false;

  try {
    resposta = await fetch("/api/aura-dados", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ acao: "listar_biblioteca" }),
    });
  } catch {
    erroRede = true;
  }

  if (resposta) {
    const corpo = await resposta.json().catch(() => ({}));
    if (resposta.ok && corpo?.sucesso !== false) {
      if (!Array.isArray(corpo?.materiais)) {
        return [];
      }
      const lista = normalizarMateriaisLista(corpo.materiais);
      salvarCacheBiblioteca(lista);
      return lista;
    }

    // Em ambientes de Preview/Dev sem variáveis privadas de Admin SDK na função serverless,
    // tenta leitura pública sanitizada direto do Firestore Web SDK antes de falhar.
    if (resposta.status >= 500 || resposta.status === 404) {
      const viaFirestore = await listarBibliotecaFirestore();
      if (viaFirestore) {
        salvarCacheBiblioteca(viaFirestore);
        return viaFirestore;
      }
    }

    const mensagem = corpo?.erro ?? corpo?.error;
    const codigo = corpo?.codigo ?? corpo?.code;
    throw new ErroPlataforma(
      typeof mensagem === "string"
        ? mensagem
        : "Não foi possível carregar o acervo da CubeTeca.",
      typeof codigo === "string" ? codigo : "UNKNOWN",
    );
  }

  const viaFirestore = await listarBibliotecaFirestore();
  if (viaFirestore) {
    salvarCacheBiblioteca(viaFirestore);
    return viaFirestore;
  }

  throw new ErroPlataforma(
    erroRede
      ? "Não foi possível conectar ao servidor. Verifique sua internet."
      : "Não foi possível carregar o acervo da CubeTeca.",
    "NETWORK",
  );
}
