/**
 * Lê o corpo JSON de uma requisição serverless de forma segura.
 * Sempre devolve um objeto simples (nunca null, array ou primitivo).
 */
export function lerCorpoSeguro(req) {
  let b = req?.body;
  if (typeof b === "string") {
    try {
      b = JSON.parse(b);
    } catch {
      return {};
    }
  }
  return b && typeof b === "object" && !Array.isArray(b) ? b : {};
}
