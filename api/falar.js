import {
  autenticar,
  configurarCors,
  exigirRateLimit,
  verificarOrigem,
  responderErro,
  ErroApi,
} from "./_lib/seguranca.js";

const TEXTO_MAX = 2000;
const TIMEOUT_MS = 20000;

function lerCorpo(req) {
  let b = req.body;
  if (typeof b === "string") {
    try {
      b = JSON.parse(b);
    } catch {
      return {};
    }
  }
  return b && typeof b === "object" && !Array.isArray(b) ? b : {};
}

/* Protegido: origem autorizada + usuário logado com e-mail verificado. */
export default async function handler(req, res) {
  configurarCors(req, res);

  try {
    verificarOrigem(req);
    if (req.method === "OPTIONS") return res.status(204).end();
    if (req.method !== "POST") {
      throw new ErroApi(405, "METHOD_NOT_ALLOWED", "Método não permitido.");
    }

    const { uid } = await autenticar(req);
    await exigirRateLimit({ chave: `rl:falar:${uid}`, limite: 30, janelaSegundos: 300 });

    const corpo = lerCorpo(req);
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
