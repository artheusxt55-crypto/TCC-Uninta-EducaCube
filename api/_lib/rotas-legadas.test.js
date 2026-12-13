import test, { mock, before } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

process.env.DADOS_CHAVE_CRIPTO = randomBytes(32).toString("base64");
process.env.FIREBASE_SERVICE_ACCOUNT_KEY = "{}";
process.env.ALLOWED_ORIGINS = "https://educacube.online";

const TOKENS = {
  ok: { uid: "u1", email: "ana@x.com", email_verified: true },
  naoverif: { uid: "u2", email: "bia@x.com", email_verified: false },
};

let ultimoCheckRevoked = null;
const adminAuth = {
  verifyIdToken: async (t, checkRevoked) => {
    ultimoCheckRevoked = checkRevoked;
    if (!TOKENS[t]) throw new Error("token-invalido");
    return { ...TOKENS[t] };
  },
  generateEmailVerificationLink: async () => "https://educacube.online/verif",
};

const firestoreWrites = [];
const dbMock = {
  collection: () => ({
    doc: () => ({
      set: async (dados) => { firestoreWrites.push({ tipo: "set", dados }); },
      collection: () => ({
        add: async (dados) => {
          firestoreWrites.push({ tipo: "add", dados });
          return { id: "acesso-1" };
        },
      }),
    }),
  }),
};

const H = {};
before(async () => {
  mock.module("firebase-admin/app", { namedExports: { getApps: () => [1], initializeApp() {}, cert: (x) => x } });
  mock.module("firebase-admin/auth", { namedExports: { getAuth: () => adminAuth } });
  mock.module("firebase-admin/firestore", {
    namedExports: {
      getFirestore: () => dbMock,
      FieldValue: { serverTimestamp: () => "TS" },
    },
  });
  mock.module(new URL("./neon.js", import.meta.url).href, { namedExports: { sql: async () => [] } });
  H.chat = (await import("../chat.js")).default;
  H.verificacao = (await import("../enviar-verificacao.js")).default;
  H.acesso = (await import("../registrar-acesso.js")).default;
  H.memoria = (await import("../memoria.js")).default;
});

function chamar(handler, { token, headers = {}, method = "POST", body = { prompt: "oi" }, socket } = {}) {
  const req = {
    method,
    body,
    socket,
    headers: { host: "educacube.online", ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
  };
  const saida = { status: 200, json: null, headers: {} };
  const res = {
    setHeader(k, v) { saida.headers[k] = v; },
    status(c) { saida.status = c; return this; },
    json(j) { saida.json = j; return this; },
    end() { return this; },
  };
  return handler(req, res).then(() => saida);
}

for (const nome of ["chat", "verificacao", "acesso", "memoria"]) {
  test(`${nome}: sem token -> 401`, async () => {
    const r = await chamar(H[nome], {});
    assert.equal(r.status, 401);
  });

  test(`${nome}: token inválido -> 401 e checkRevoked = true`, async () => {
    ultimoCheckRevoked = null;
    const r = await chamar(H[nome], { token: "invalido" });
    assert.equal(r.status, 401);
    assert.equal(ultimoCheckRevoked, true);
  });

  test(`${nome}: origem de terceiros -> 403 mesmo com token válido`, async () => {
    const r = await chamar(H[nome], { token: "ok", headers: { origin: "https://evil.com" } });
    assert.equal(r.status, 403);
    assert.equal(r.json.codigo, "ORIGIN_NOT_ALLOWED");
  });

  test(`${nome}: método inválido e OPTIONS -> 204`, async () => {
    const metodoInvalido = nome === "memoria" ? "DELETE" : "GET";
    assert.equal((await chamar(H[nome], { method: metodoInvalido, token: "ok" })).status, 405);
    assert.equal((await chamar(H[nome], { method: "OPTIONS", headers: { origin: "https://educacube.online" } })).status, 204);
  });
}

for (const nome of ["chat", "acesso", "memoria"]) {
  test(`${nome}: e-mail não verificado -> 403`, async () => {
    const r = await chamar(H[nome], { token: "naoverif" });
    assert.equal(r.status, 403);
    assert.equal(r.json.codigo, "EMAIL_NOT_VERIFIED");
  });
}

test("registrar-acesso: descarta IP sintaticamente inválido sem consultar ipwho.is", async () => {
  const fetchOrig = globalThis.fetch;
  let chamouGeo = false;
  globalThis.fetch = async () => {
    chamouGeo = true;
    throw new Error("não deveria chamar geo");
  };
  try {
    firestoreWrites.length = 0;
    const r = await chamar(H.acesso, {
      token: "ok",
      headers: { "x-forwarded-for": "127.0.0.1/../../admin" },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.ip, null);
    assert.equal(chamouGeo, false);
    assert.equal(firestoreWrites.length, 2);
  } finally {
    globalThis.fetch = fetchOrig;
  }
});

test("registrar-acesso: prioriza cf-connecting-ip valido e ignora cf-connecting-ip spoofado", async () => {
  const fetchOrig = globalThis.fetch;
  let urlGeo = "";
  globalThis.fetch = async (url) => {
    urlGeo = String(url);
    return {
      ok: true,
      json: async () => ({ success: true, country: "Brasil", region: "CE", city: "Tianguá" }),
    };
  };
  try {
    firestoreWrites.length = 0;
    const r = await chamar(H.acesso, {
      token: "ok",
      headers: {
        "cf-connecting-ip": "198.51.100.88",
        "x-real-ip": "203.0.113.5",
        "x-forwarded-for": "203.0.113.9",
      },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.ip, "198.51.100.88");
    assert.equal(urlGeo, "https://ipwho.is/198.51.100.88");

    const rSpoof = await chamar(H.acesso, {
      token: "ok",
      headers: {
        "cf-connecting-ip": "999.999.999.999/../../evil",
        "x-real-ip": "203.0.113.5",
      },
    });
    assert.equal(rSpoof.status, 200);
    assert.equal(rSpoof.json.ip, "203.0.113.5");
  } finally {
    globalThis.fetch = fetchOrig;
  }
});
