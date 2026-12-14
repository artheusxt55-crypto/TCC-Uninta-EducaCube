import {
  autenticar,
  configurarCors,
  exigirRateLimit,
  verificarOrigem,
  responderErro,
  ErroApi,
} from "./_lib/seguranca.js";

const SYSTEM_CONTEXT = "Você é o Untbot da UNINTA Tianguá.";
const PROMPT_MAX = 12000;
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

async function tryGroq(apiKey, prompt) {
  if (!apiKey) return null;
  try {
    return await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: SYSTEM_CONTEXT },
          { role: "user", content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return null;
  }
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
    await exigirRateLimit({ chave: `rl:analisar:${uid}`, limite: 30, janelaSegundos: 300 });

    const corpo = lerCorpo(req);
    const prompt = typeof corpo.prompt === "string" ? corpo.prompt.trim().slice(0, PROMPT_MAX) : "";
    if (!prompt) {
      throw new ErroApi(400, "VALIDATION", "Prompt é obrigatório.");
    }

    let result = await tryGroq(process.env.GROQ_API_KEY, prompt);

    if (!result || !result.ok) {
      result = await tryGroq(process.env.GROQ_API_KEY2, prompt);
    }

    if (!result || !result.ok) {
      throw new ErroApi(502, "AI_UNAVAILABLE", "Serviço de análise temporariamente indisponível.");
    }

    const data = await result.json();
    return res.status(200).json(data);
  } catch (erro) {
    return responderErro(res, erro);
  }
}
