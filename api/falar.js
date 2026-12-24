import { GoogleGenAI, Modality } from "@google/genai";
import {
  autenticar,
  configurarCors,
  exigirRateLimit,
  verificarOrigem,
  responderErro,
  ErroApi,
} from "./_lib/seguranca.js";
import { lerCorpoSeguro } from "./_lib/corpo.js";

const TEXTO_MAX = 2000;
const TIMEOUT_MS = 20000;
const lerCorpo = lerCorpoSeguro;

const LIVE_MODEL = process.env.AURA_VOICE_MODEL || "gemini-3.1-flash-live-preview";
const VOICE_MAX_SESSIONS_PER_HOUR = Number(process.env.AURA_VOICE_MAX_SESSIONS_PER_HOUR || 10);
const VOICE_MAX_DURATION_SEC = Number(process.env.AURA_VOICE_MAX_DURATION_SEC || 300);
const VOICE_IDLE_TIMEOUT_SEC = Number(process.env.AURA_VOICE_IDLE_TIMEOUT_SEC || 45);
const VOZES_PERMITIDAS = new Set(["Aoede", "Kore", "Puck", "Charon", "Fenrir"]);

const PERFIS_VOZ = {
  tutoria: {
    titulo: "Explicação guiada",
    instrucao:
      "Atue como tutora pedagógica em conversa falada. Explique conceitos de forma clara, em blocos curtos de 2 a 4 frases, usando exemplos concretos do cotidiano ou da sala de aula. Ao final de cada explicação curta, confirme se o estudante entendeu ou se quer aprofundar.",
  },
  "prova-oral": {
    titulo: "Simular prova oral",
    instrucao:
      "Atue como examinadora de prova oral acadêmica. Pergunte qual é o tema (se ainda não foi dito) e faça UMA pergunta objetiva por vez. Ouça a resposta falada, aponte o que está correto, corrija eventuais imprecisões sem rodeios e siga para a próxima pergunta.",
  },
  "plano-aula": {
    titulo: "Roteiro de aula",
    instrucao:
      "Atue como parceira pedagógica de um professor da EducaCube/Uninta. Ajude a desenhar o roteiro de uma aula em voz alta: confirme disciplina, série/período e duração, e proponha objetivo central, dinâmica prática e verificação de aprendizagem de forma enxuta.",
  },
  debate: {
    titulo: "Defesa de seminário",
    instrucao:
      "Atue como banca de seminário ou TCC. Ouça a explicação do estudante, faça perguntas críticas respeitosas e aponte lacunas de argumentação para fortalecer a apresentação oral.",
  },
};

function construirSystemPromptVoz(perfilId) {
  const perfil = PERFIS_VOZ[perfilId] || PERFIS_VOZ.tutoria;
  return [
    "Você é a AURA, assistente pedagógica por voz da plataforma EducaCube.",
    "Fale sempre em português do Brasil natural, claro e acolhedor, sem soar robótica.",
    "REGRAS DE CONVERSA POR VOZ:",
    "- Respostas curtas e faláveis: no máximo 2 a 4 frases por turno, para manter ritmo natural de diálogo.",
    "- Nunca leia símbolos de formatação (asteriscos, hashtags, colchetes, URLs ou markdown).",
    "- Não invente fatos, datas, leis, códigos da BNCC ou referências bibliográficas. Se não tiver certeza, diga claramente que não tem certeza.",
    "- Se o usuário interromper enquanto você fala, pare imediatamente e responda ao que ele acabou de dizer.",
    `MODO ATUAL (${perfil.titulo.toUpperCase()}):`,
    perfil.instrucao,
  ].join("\n");
}

function obterChaveGeminiLive() {
  const candidatos = [
    process.env.AURA_GEMINI_LIVE_KEY,
    process.env.GEMINI_LIVE_API_KEY,
    process.env.GEMINI_API_KEY,
  ];
  for (const raw of candidatos) {
    const key = typeof raw === "string" ? raw.trim() : "";
    if (key && key !== "COLE_SUA_CHAVE_AQUI" && !key.startsWith("nvapi-")) {
      return key;
    }
  }
  return "";
}

async function emitirTokenVozAoVivo(req, res, uid, corpo) {
  const apiKey = obterChaveGeminiLive();
  if (!apiKey) {
    throw new ErroApi(
      503,
      "VOICE_NOT_CONFIGURED",
      "Chave da Gemini Live API (GEMINI_API_KEY) não configurada no servidor."
    );
  }

  const limite = await exigirRateLimit({
    chave: `rl:aura-voz:${uid}`,
    limite: VOICE_MAX_SESSIONS_PER_HOUR,
    janelaSegundos: 3600,
    codigo: "VOICE_RATE_LIMIT",
    mensagem: `Você atingiu o limite de ${VOICE_MAX_SESSIONS_PER_HOUR} sessões de voz por hora. Tente novamente em breve.`,
  });

  const vozSolicitada = typeof corpo.voz === "string" ? corpo.voz.trim() : "Aoede";
  const voz = VOZES_PERMITIDAS.has(vozSolicitada) ? vozSolicitada : "Aoede";
  const perfilId =
    typeof corpo.perfilVoz === "string" && corpo.perfilVoz in PERFIS_VOZ
      ? corpo.perfilVoz
      : "tutoria";

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      apiVersion: "v1alpha",
      baseUrl: "https://generativelanguage.googleapis.com",
    },
  });

  const agora = Date.now();
  const expireTime = new Date(agora + (VOICE_MAX_DURATION_SEC + 30) * 1000).toISOString();
  const newSessionExpireTime = new Date(agora + 60 * 1000).toISOString();

  let token;
  try {
    token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime,
        newSessionExpireTime,
        liveConnectConstraints: {
          model: LIVE_MODEL,
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: voz,
                },
              },
            },
            systemInstruction: {
              parts: [{ text: construirSystemPromptVoz(perfilId) }],
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
        },
        httpOptions: { apiVersion: "v1alpha" },
      },
    });
  } catch (err) {
    console.error("[AURA VOZ] Falha ao criar token efêmero:", err?.message || err);
    throw new ErroApi(
      502,
      "VOICE_TOKEN_FAILED",
      "Não foi possível iniciar a sessão de voz agora. Tente novamente em instantes."
    );
  }

  return res.status(200).json({
    sucesso: true,
    token: token.name,
    model: LIVE_MODEL,
    voz,
    perfilVoz: perfilId,
    apiVersion: "v1alpha",
    limites: {
      maxDurationSec: VOICE_MAX_DURATION_SEC,
      idleTimeoutSec: VOICE_IDLE_TIMEOUT_SEC,
      remainingSessionsThisHour: limite?.remaining ?? null,
    },
  });
}

/* Protegido: origem autorizada + usuário logado com e-mail verificado. */
export default async function handler(req, res) {
  configurarCors(req, res);
  res.setHeader("Cache-Control", "no-store");

  try {
    verificarOrigem(req);
    if (req.method === "OPTIONS") return res.status(204).end();
    if (req.method !== "POST") {
      throw new ErroApi(405, "METHOD_NOT_ALLOWED", "Método não permitido.");
    }

    const { uid } = await autenticar(req);
    const corpo = lerCorpo(req);

    // Modo 1: Sessão de voz em tempo real (Gemini Live API com token efêmero)
    if (corpo.modo === "live-token") {
      return await emitirTokenVozAoVivo(req, res, uid, corpo);
    }

    // Modo 2 (legado): síntese pontual de texto para áudio
    await exigirRateLimit({ chave: `rl:falar:${uid}`, limite: 30, janelaSegundos: 300 });

    const texto = typeof corpo.texto === "string" ? corpo.texto.trim().slice(0, TEXTO_MAX) : "";
    if (!texto) {
      throw new ErroApi(400, "VALIDATION", "Texto é obrigatório.");
    }

    const response = await fetch(
      "https://api-inference.huggingface.co/models/facebook/seamless-streaming",
      {
        headers: {
          Authorization: `Bearer ${process.env.HF_TOKEN}`,
          "Content-Type": "application/json",
        },
        method: "POST",
        body: JSON.stringify({
          inputs: texto,
          parameters: { src_lang: "por", tgt_lang: "por" },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }
    );

    if (!response.ok) {
      throw new ErroApi(502, "VOICE_UNAVAILABLE", "Serviço de voz temporariamente indisponível.");
    }

    const audioBuffer = await response.arrayBuffer();
    res.setHeader("Content-Type", "audio/mpeg");
    return res.send(Buffer.from(audioBuffer));
  } catch (erro) {
    return responderErro(res, erro);
  }
}
