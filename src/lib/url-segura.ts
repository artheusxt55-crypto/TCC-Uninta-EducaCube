/**
 * Valida URLs de links Markdown contra XSS (javascript:, data:, vbscript:, protocol-relative //).
 * Aceita apenas http:, https:, mailto: ou caminhos relativos simples começando com "/".
 */
export function sanitizarUrlMarkdown(url: string): string | null {
  if (typeof url !== "string") return null;

  const limpa = url.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!limpa) return null;

  if (limpa.startsWith("/")) {
    if (limpa.startsWith("//") || limpa.startsWith("/\\")) {
      return null;
    }
    return limpa;
  }

  try {
    const parsed = new URL(limpa);
    if (
      parsed.protocol === "http:" ||
      parsed.protocol === "https:" ||
      parsed.protocol === "mailto:"
    ) {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}
