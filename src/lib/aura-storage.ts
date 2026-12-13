export const AURA_STORAGE_PREFIX = "educacube_aura_conversations";

export function chaveConversasAura(uid?: string | null): string | null {
  return uid ? `${AURA_STORAGE_PREFIX}:${uid}` : null;
}

export function limparConversasLocaisAura() {
  if (typeof window === "undefined") return;
  try {
    const remover: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && (k === AURA_STORAGE_PREFIX || k.startsWith(`${AURA_STORAGE_PREFIX}:`))) {
        remover.push(k);
      }
    }
    for (const k of remover) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignora falhas de acesso ao localStorage (ex.: modo privado restrito).
  }
}

export function carregarConversasAura<T>(uid?: string | null): T[] {
  if (typeof window === "undefined") return [];
  const chave = chaveConversasAura(uid);
  if (!chave) return [];

  try {
    // Remove eventual chave legada sem escopo por usuário para evitar vazamento entre contas.
    if (window.localStorage.getItem(AURA_STORAGE_PREFIX) !== null) {
      window.localStorage.removeItem(AURA_STORAGE_PREFIX);
    }

    const bruto = window.localStorage.getItem(chave);
    if (!bruto) return [];
    const parsed = JSON.parse(bruto) as T[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function salvarConversasAura<T>(uid: string | null | undefined, conversas: T[]) {
  if (typeof window === "undefined") return;
  const chave = chaveConversasAura(uid);
  if (!chave) return;

  try {
    window.localStorage.setItem(chave, JSON.stringify(conversas));
  } catch {
    // Ignora cota excedida ou bloqueio de storage.
  }
}
