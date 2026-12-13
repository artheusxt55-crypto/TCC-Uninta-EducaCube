const REDIS_TIMEOUT_MS = 2500;

export function extrairIpCliente(req) {
  const realIp = req.headers?.["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim()) {
    return realIp.trim();
  }
  const vercelForwarded = req.headers?.["x-vercel-forwarded-for"];
  if (typeof vercelForwarded === "string" && vercelForwarded.trim()) {
    const primeiro = vercelForwarded.split(",")[0].trim();
    if (primeiro) return primeiro;
  }
  const forwarded = req.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    const primeiro = forwarded.split(",")[0].trim();
    if (primeiro) return primeiro;
  }
  return req.socket?.remoteAddress || "unknown";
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
