import {
  autenticar,
  configurarCors,
  exigirRateLimit,
  verificarOrigem,
  responderErro,
  ErroApi,
} from "./_lib/seguranca.js";

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const REDIS_TIMEOUT_MS = 5000;
const MAX_ITENS_MEMORIA = 50;

const ACOES_PERMITIDAS = new Set(["rpush", "lrange", "ltrim"]);

function normalizarUid(uid) {
  if (typeof uid !== "string" || !uid.trim()) {
    throw new ErroApi(401, "AUTH_INVALID", "Usuário autenticado inválido.");
  }

  const resultado = uid.trim();
  if (!/^[A-Za-z0-9_-]+$/.test(resultado)) {
    throw new ErroApi(401, "AUTH_INVALID", "Usuário autenticado inválido.");
  }

  return resultado;
}

function lerCorpoObjeto(req) {
  let corpo = req.body;
  if (corpo === undefined || corpo === null) {
    return {};
  }
  if (typeof corpo === "string") {
    if (!corpo.trim()) return {};
    try {
      corpo = JSON.parse(corpo);
    } catch {
      throw new ErroApi(400, "INVALID_BODY", "Corpo JSON inválido.");
    }
  }
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) {
    throw new ErroApi(400, "INVALID_BODY", "Corpo da requisição deve ser um objeto.");
  }
  return corpo;
}

export default async function handler(req, res) {
  configurarCors(req, res);

  try {
    verificarOrigem(req);

    if (req.method === "OPTIONS") {
      return res.status(204).end();
    }

    if (req.method !== "POST" && req.method !== "GET") {
      throw new ErroApi(405, "METHOD_NOT_ALLOWED", "Método não permitido.");
    }

    const decodedToken = await autenticar(req);
    const uid = normalizarUid(decodedToken.uid);

    await exigirRateLimit({
      chave: `rl:memoria:${uid}`,
      limite: 30,
      janelaSegundos: 300,
    });

    if (!UPSTASH_URL || !UPSTASH_TOKEN) {
      throw new ErroApi(500, "MEMORY_NOT_CONFIGURED", "Serviço de memória não configurado.");
    }

    const body = lerCorpoObjeto(req);
    const { texto, autor, acao } = body;

    if (typeof acao !== "string" || !ACOES_PERMITIDAS.has(acao)) {
      throw new ErroApi(400, "VALIDATION", "Ação de memória não permitida.");
    }

    const redisKey = `aura:memoria:${uid}`;
    const baseUrl = UPSTASH_URL.replace(/\/$/, "");

    if (acao === "rpush") {
      if (typeof texto !== "string" || !texto.trim()) {
        throw new ErroApi(400, "VALIDATION", "texto é obrigatório para rpush.");
      }
      if (typeof autor !== "string" || !autor.trim()) {
        throw new ErroApi(400, "VALIDATION", "autor é obrigatório para rpush.");
      }

      const textoSeguro = texto.trim().slice(0, 12000);
      const autorSeguro = autor.trim().slice(0, 100);
      const mensagem = `${autorSeguro}: ${textoSeguro}`;

      const resp = await fetch(`${baseUrl}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${UPSTASH_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["RPUSH", redisKey, mensagem],
          ["LTRIM", redisKey, -MAX_ITENS_MEMORIA, -1],
        ]),
        signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
      });

      if (!resp.ok) {
        console.error("[MEMORIA] Erro Redis:", resp.status);
        throw new ErroApi(502, "MEMORY_UNAVAILABLE", "Falha ao acessar a memória.");
      }

      const data = await resp.json();
      return res.status(200).json({
        success: true,
        data: Array.isArray(data) ? data[0] : data,
      });
    }

    let finalUrl = `${baseUrl}/${acao}/${encodeURIComponent(redisKey)}`;
    let method = "POST";

    if (acao === "lrange") {
      finalUrl += "/0/-1";
      method = "GET";
    } else if (acao === "ltrim") {
      finalUrl += `/-${MAX_ITENS_MEMORIA}/-1`;
      method = "POST";
    }

    const resp = await fetch(finalUrl, {
      method,
      headers: {
        Authorization: `Bearer ${UPSTASH_TOKEN}`,
      },
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
    });

    if (!resp.ok) {
      console.error("[MEMORIA] Erro Redis:", resp.status);
      throw new ErroApi(502, "MEMORY_UNAVAILABLE", "Falha ao acessar a memória.");
    }

    const data = await resp.json();
    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return responderErro(res, error);
  }
}
