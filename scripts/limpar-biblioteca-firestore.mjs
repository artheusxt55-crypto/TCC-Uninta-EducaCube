/**
 * Remove do Firestore (`collection("biblioteca")`) os 155 documentos legados
 * filtrados na curadoria pedagógica da CubeTeca (Gestalt-Terapia, psicologia
 * clínica/geral, psicanálise, behaviorismo, psicopatologia e duplicatas).
 *
 * Uso:
 *   node scripts/limpar-biblioteca-firestore.mjs            # simulação (dry-run)
 *   node scripts/limpar-biblioteca-firestore.mjs --executar # apaga no Firestore
 *
 * Requer variável de ambiente FIREBASE_SERVICE_ACCOUNT_KEY (JSON da conta de serviço).
 */
import { getApps, initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { IDS_REMOVIDOS_CUBETECA } from "../api/_lib/biblioteca-curadoria.js";

const executar = process.argv.includes("--executar");
const ids = Array.from(IDS_REMOVIDOS_CUBETECA);

if (!executar) {
  console.log(`[DRY-RUN] ${ids.length} documentos marcados para remoção em collection("biblioteca").`);
  console.log("Para executar de verdade, defina FIREBASE_SERVICE_ACCOUNT_KEY e rode:");
  console.log("  node scripts/limpar-biblioteca-firestore.mjs --executar");
  process.exit(0);
}

const chave = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
if (!chave) {
  console.error("Erro: defina FIREBASE_SERVICE_ACCOUNT_KEY antes de executar.");
  process.exit(1);
}

if (!getApps().length) {
  initializeApp({ credential: cert(JSON.parse(chave)) });
}

const db = getFirestore();
const BATCH_SIZE = 400;
let removidos = 0;

for (let i = 0; i < ids.length; i += BATCH_SIZE) {
  const lote = ids.slice(i, i + BATCH_SIZE);
  const batch = db.batch();
  for (const id of lote) {
    batch.delete(db.collection("biblioteca").doc(id));
  }
  await batch.commit();
  removidos += lote.length;
  console.log(`Removidos ${removidos}/${ids.length} documentos do Firestore...`);
}

console.log(`Concluído! ${removidos} documentos removidos da coleção "biblioteca".`);
