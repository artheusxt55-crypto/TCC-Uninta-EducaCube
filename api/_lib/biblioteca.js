import { getApps, initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { IDS_REMOVIDOS_CUBETECA } from "./biblioteca-curadoria.js";

function garantirAdmin() {
  if (getApps().length) return;
  const chave = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!chave) throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY não está configurada.");
  let conta;
  try {
    conta = JSON.parse(chave);
  } catch {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY possui JSON inválido.");
  }
  initializeApp({ credential: cert(conta) });
}

export function sanitizarUrlBiblioteca(url) {
  if (typeof url !== "string") return null;
  const limpa = url.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!limpa) return null;

  try {
    const parsed = new URL(limpa);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function normalizarTextoBiblioteca(valor, max = 500) {
  if (typeof valor !== "string") return "";
  return valor
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function mapearMaterialBiblioteca(id, dados = {}) {
  const bruto = dados && typeof dados === "object" ? dados : {};
  const titulo = normalizarTextoBiblioteca(bruto.titulo, 240) || "Material sem título";
  const autor = normalizarTextoBiblioteca(bruto.autor, 180);
  const categoria = normalizarTextoBiblioteca(bruto.categoria, 100) || "Geral";
  const descricao = normalizarTextoBiblioteca(bruto.descricao, 2000);

  return {
    id: normalizarTextoBiblioteca(String(id || ""), 160),
    titulo,
    autor,
    categoria,
    descricao,
    capa: sanitizarUrlBiblioteca(bruto.capa),
    url_pdf: sanitizarUrlBiblioteca(bruto.url_pdf),
  };
}

export async function listarMateriaisBiblioteca() {
  garantirAdmin();
  const db = getFirestore();
  const snapshot = await db.collection("biblioteca").get();

  const materiais = snapshot.docs
    .filter((doc) => !IDS_REMOVIDOS_CUBETECA.has(String(doc.id)))
    .map((doc) =>
      mapearMaterialBiblioteca(doc.id, typeof doc.data === "function" ? doc.data() : {}),
    );

  materiais.sort(
    (a, b) =>
      a.titulo.localeCompare(b.titulo, "pt-BR", { sensitivity: "base" }) ||
      a.id.localeCompare(b.id, "pt-BR"),
  );

  return materiais;
}
