
import { isIP } from "node:net";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import {
  autenticar,
  configurarCors,
  exigirRateLimit,
  verificarOrigem,
  responderErro,
  ErroApi,
} from "./_lib/seguranca.js";

const GEO_TIMEOUT_MS = 3000;

function pegarIP(req) {
  const realIp = req.headers["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim()) {
    return realIp.trim();
  }

  const vercelForwarded = req.headers["x-vercel-forwarded-for"];
  if (typeof vercelForwarded === "string" && vercelForwarded.trim()) {
    const ip = vercelForwarded.split(",")[0].trim();
    if (ip) return ip;
  }

  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    const ip = forwarded.split(",")[0].trim();
    if (ip) return ip;
  }

  return req.socket?.remoteAddress || null;
}

function normalizarIP(ip) {
  if (!ip) return null;

  let resultado = String(ip).trim();

  if (resultado.startsWith("::ffff:")) {
    resultado = resultado.slice(7);
  }

  return isIP(resultado) ? resultado : null;
}

async function localizarIP(ip) {
  const resultado = {
    pais: "",
    estado: "",
    cidade: "",
    latitude: null,
    longitude: null,
  };

  if (!ip || !isIP(ip)) {
    return resultado;
  }

  try {
    const resposta = await fetch(
      `https://ipwho.is/${encodeURIComponent(ip)}`,
      { signal: AbortSignal.timeout(GEO_TIMEOUT_MS) }
    );

    if (!resposta.ok) {
      return resultado;
    }

    const geo = await resposta.json();

    if (!geo || geo.success !== true) {
      return resultado;
    }

    resultado.pais = geo.country || "";
    resultado.estado = geo.region || "";
    resultado.cidade = geo.city || "";

    if (typeof geo.latitude === "number") {
      resultado.latitude = geo.latitude;
    }

    if (typeof geo.longitude === "number") {
      resultado.longitude = geo.longitude;
    }

    return resultado;
  } catch {
    return resultado;
  }
}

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

    const nome =
      decodedToken.name || "";

    const email =
      decodedToken.email || "";

    const foto =
      decodedToken.picture || "";

    const ip =
      normalizarIP(pegarIP(req));

    const geo =
      await localizarIP(ip);

    const usuarioRef = db
      .collection("usuarios")
      .doc(uid);

    await usuarioRef.set(
      {
        uid,
        nome,
        email,
        foto,

        ultimoAcesso:
          FieldValue.serverTimestamp(),

        ultimoIP: ip,

        ultimoPais:
          geo.pais,

        ultimoEstado:
          geo.estado,

        ultimaCidade:
          geo.cidade,

        ultimaLatitude:
          geo.latitude,

        ultimaLongitude:
          geo.longitude,

        atualizadoEm:
          FieldValue.serverTimestamp(),
      },
      {
        merge: true,
      }
    );

    const acessoRef =
      await usuarioRef
        .collection("acessos")
        .add({
          data:
            FieldValue.serverTimestamp(),

          ip,

          pais:
            geo.pais,

          estado:
            geo.estado,

          cidade:
            geo.cidade,

          latitude:
            geo.latitude,

          longitude:
            geo.longitude,

          userAgent:
            req.headers["user-agent"] || "",

          uid,
        });

    return res.status(200).json({
      sucesso: true,

      uid,

      ip,

      pais: geo.pais,

      estado: geo.estado,

      cidade: geo.cidade,

      latitude: geo.latitude,

      longitude: geo.longitude,

      acessoId: acessoRef.id,

      mensagem:
        "Acesso registrado com sucesso",
    });

  } catch (erro) {
    return responderErro(res, erro);
  }
}
