import { getFirestore, FieldValue } from "firebase-admin/firestore";
import {
  autenticar,
  configurarCors,
  exigirRateLimit,
  verificarOrigem,
  responderErro,
  ErroApi,
} from "./_lib/seguranca.js";

/* Registro mínimo de acesso (LGPD — minimização de dados).
   NÃO envia IP para serviços externos (ipwho.is removido) e NÃO persiste IP bruto,
   latitude/longitude nem user-agent em texto puro no Firestore. */
export default async function handler(req, res) {
  configurarCors(req, res);

  try {
    verificarOrigem(req);

    if (req.method === "OPTIONS") {
      return res.status(204).end();
    }

    if (req.method !== "POST") {
      throw new ErroApi(405, "METHOD_NOT_ALLOWED", "Método não permitido.");
    }

    const decodedToken = await autenticar(req);
    await exigirRateLimit({ chave: `rl:acesso:${decodedToken.uid}`, limite: 20, janelaSegundos: 300 });

    const db = getFirestore();
    const uid = decodedToken.uid;
    const usuarioRef = db.collection("usuarios").doc(uid);

    await usuarioRef.set(
      {
        uid,
        ultimoAcesso: FieldValue.serverTimestamp(),
        atualizadoEm: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

    const acessoRef = await usuarioRef.collection("acessos").add({
      data: FieldValue.serverTimestamp(),
      uid,
    });

    return res.status(200).json({
      sucesso: true,
      uid,
      acessoId: acessoRef.id,
    });
  } catch (erro) {
    return responderErro(res, erro);
  }
}
