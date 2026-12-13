/* Recusa chamadas do navegador vindas de OUTROS sites. Não impede curl/scripts:
   contra isso valem o token do Firebase e o e-mail verificado. */

const ORIGENS = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

const HOST_VALIDO = /^[a-z0-9.-]+(?::\d{1,5})?$/i;

function hostSeguro(req) {
  // Prefere Host (definido pela borda TLS/proxy) antes de X-Forwarded-Host para evitar spoofing.
  const bruto = req.headers?.host || req.headers?.["x-forwarded-host"];
  if (typeof bruto !== "string") return "";
  const limpo = bruto.trim().toLowerCase();
  return HOST_VALIDO.test(limpo) ? limpo : "";
}

function normalizarOrigem(valor) {
  if (typeof valor !== "string") return "";
  const texto = valor.trim().replace(/\/$/, "");
  if (!texto) return "";
  try {
    const u = new URL(texto);
    if (u.protocol !== "https:" && u.protocol !== "http:") return "";
    return u.origin === texto ? u.origin : "";
  } catch {
    return "";
  }
}

export function origemAutorizada(req) {
  const origem = req.headers?.origin;
  if (!origem) return true;

  const limpa = normalizarOrigem(origem);
  if (!limpa) return false;
  if (ORIGENS.includes(limpa)) return true;

  const host = hostSeguro(req);
  if (!host) return false;

  if (limpa === `https://${host}`) return true;
  return /^localhost(:\d{1,5})?$/.test(host) && limpa === `http://${host}`;
}

/** Nunca usa "*": só ecoa a origem se ela for autorizada. */
export function configurarCors(req, res) {
  const limpa = normalizarOrigem(req.headers?.origin);

  res.setHeader("Vary", "Origin");
  if (limpa && origemAutorizada(req)) {
    res.setHeader("Access-Control-Allow-Origin", limpa);
  }

  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
}
