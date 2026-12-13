import { isIP } from "node:net";

const REDIS_TIMEOUT_MS = 2500;

function limparIpValido(valor) {
  if (typeof valor !== "string") return null;
  let ip = valor.trim();
  if (!ip) return null;
  if (ip.startsWith("::ffff:")) {
    ip = ip.slice(7);
  }
  return isIP(ip) ? ip : null;
}

export function extrairIpCliente(req) {
  const headers = req?.headers || {};
  const candidatos = [
    headers["cf-connecting-ip"],
    headers["x-real-ip"],
    typeof headers["x-vercel-forwarded-for"] === "string"
      ? headers["x-vercel-forwarded-for"].split(",")[0]
      : null,
    typeof headers["x-forwarded-for"] === "string"
      ? headers["x-forwarded-for"].split(",")[0]
      : null,
    req?.socket?.remoteAddress,
  ];

  for (const candidato of candidatos) {
    const valido = limparIpValido(candidato);
    if (valido) return valido;
  }

  return "unknown";
}

export async function executarPipelineRedis(comandos) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token || !Array.isArray(comandos) || !comandos.length) {
    return null;
  }

  try {
    const endpoint = `${url.replace(/\/$/, "")}/pipeline`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(comandos),
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
    });

    if (!response.ok) return null;
    const data = await response.json();
    return Array.isArray(data) ? data : null;
  } catch (error) {
    console.error("[RATELIMIT] Erro no Redis:", error?.message || "falha");
    return null;
  }
}

/**
 * Rate limit atômico via pipeline Redis: INCR + EXPIRE ... NX em uma única ida.
 * Quando Upstash não está configurado ou está indisponível, falha aberto para não derrubar a API.
 */
export async function verificarRateLimit({ chave, limite, janelaSegundos }) {
  if (!chave || !Number.isFinite(limite) || limite <= 0 || !Number.isFinite(janelaSegundos) || janelaSegundos <= 0) {
    return { allowed: true, remaining: limite || 0, count: 0 };
  }

  const resultados = await executarPipelineRedis([
    ["INCR", chave],
    ["EXPIRE", chave, Math.floor(janelaSegundos), "NX"],
  ]);

  if (!resultados || resultados[0]?.result === undefined) {
    return { allowed: true, remaining: limite, count: 0 };
  }

  const count = Number(resultados[0].result);
  if (!Number.isFinite(count) || count <= 0) {
    return { allowed: true, remaining: limite, count: 0 };
  }

  return {
    allowed: count <= limite,
    remaining: Math.max(limite - count, 0),
    count,
  };
}
