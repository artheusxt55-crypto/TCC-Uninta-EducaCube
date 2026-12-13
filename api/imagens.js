import {
  autenticar,
  configurarCors,
  exigirRateLimit,
  verificarOrigem,
  responderErro,
  ErroApi,
} from "./_lib/seguranca.js";

const PROMPT_MAX = 1000;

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
    await exigirRateLimit({ chave: `rl:imagens:${uid}`, limite: 15, janelaSegundos: 300 });

    const corpo = lerCorpo(req);
    const prompt = typeof corpo.prompt === "string" ? corpo.prompt.trim().slice(0, PROMPT_MAX) : "";
    if (!prompt) {
      throw new ErroApi(400, "VALIDATION", "Prompt é obrigatório.");
    }

    const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?model=flux&width=1024&height=1024&nologo=true&seed=${Math.floor(Math.random() * 1000000)}`;
    return res.status(200).json({ url: imageUrl });
  } catch (erro) {
    return responderErro(res, erro);
  }
}
