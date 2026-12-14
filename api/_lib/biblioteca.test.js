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
  verifyIdToken: async (token, checkRevoked) => {
    ultimoCheckRevoked = checkRevoked;
    if (!TOKENS[token]) throw new Error("token-invalido");
    return { ...TOKENS[token] };
  },
};

const docsFalsos = [
  {
    id: "m2",
    data: () => ({
      titulo: "  Álgebra   Linear ",
      autor: "Prof. Carlos",
      categoria: "Matemática",
      descricao: "Resumo   completo\ncom vetores",
      capa: "javascript:alert(1)",
      url_pdf: "https://drive.google.com/file/d/ABC123xyz/view",
    }),
  },
  {
    id: "m1",
    data: () => ({
      titulo: "Biologia Celular",
      autor: "Dra. Marina",
      categoria: "Biologia",
      descricao: "Mitose e meiose",
      capa: "https://cdn.educacube.online/capas/bio.jpg",
      url_pdf: "data:text/html,<script>alert(1)</script>",
    }),
  },
  {
    id: "m3",
    data: () => ({
      titulo: "",
      autor: "",
      categoria: "",
      descricao: "",
      capa: "//evil.example/capa.png",
      url_pdf: "vbscript:msgbox(1)",
    }),
  },
];

let ultimaColecao = null;
const dbMock = {
  collection: (nome) => {
    ultimaColecao = nome;
    return {
      get: async () => ({ docs: docsFalsos }),
    };
  },
};

let bibliotecaLib;
let handlerAuraDados;

before(async () => {
  mock.module("firebase-admin/app", {
    namedExports: { getApps: () => [1], initializeApp() {}, cert: (x) => x },
  });
  mock.module("firebase-admin/auth", {
    namedExports: { getAuth: () => adminAuth },
  });
  mock.module("firebase-admin/firestore", {
    namedExports: { getFirestore: () => dbMock },
  });
  mock.module(new URL("./neon.js", import.meta.url).href, {
    namedExports: { sql: async () => [] },
  });

  bibliotecaLib = await import("./biblioteca.js");
  handlerAuraDados = (await import("../aura-dados.js")).default;
});

function chamarAuraDados({ token, headers = {}, method = "POST", body = { acao: "listar_biblioteca" } } = {}) {
  const req = {
    method,
    body,
    headers: {
      host: "educacube.online",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  };
  const saida = { status: 200, json: null, headers: {} };
  const res = {
    setHeader(k, v) {
      saida.headers[k] = v;
    },
    status(c) {
      saida.status = c;
      return this;
    },
    json(j) {
      saida.json = j;
      return this;
    },
    end() {
      return this;
    },
  };
  return handlerAuraDados(req, res).then(() => saida);
}

test("sanitizarUrlBiblioteca aceita apenas http/https e bloqueia esquemas perigosos", () => {
  assert.equal(
    bibliotecaLib.sanitizarUrlBiblioteca("https://drive.google.com/file/d/123/view"),
    "https://drive.google.com/file/d/123/view",
  );
  assert.equal(bibliotecaLib.sanitizarUrlBiblioteca("http://exemplo.org/doc.pdf"), "http://exemplo.org/doc.pdf");
  assert.equal(bibliotecaLib.sanitizarUrlBiblioteca("javascript:alert(1)"), null);
  assert.equal(bibliotecaLib.sanitizarUrlBiblioteca("  JaVaScRiPt:alert(1) "), null);
  assert.equal(bibliotecaLib.sanitizarUrlBiblioteca("data:text/html,<script>alert(1)</script>"), null);
  assert.equal(bibliotecaLib.sanitizarUrlBiblioteca("vbscript:msgbox(1)"), null);
  assert.equal(bibliotecaLib.sanitizarUrlBiblioteca("//evil.example/a.png"), null);
  assert.equal(bibliotecaLib.sanitizarUrlBiblioteca(""), null);
});

test("listarMateriaisBiblioteca normaliza campos, bloqueia URLs inseguras e ordena por título", async () => {
  const lista = await bibliotecaLib.listarMateriaisBiblioteca();
  assert.equal(ultimaColecao, "biblioteca");
  assert.equal(lista.length, 3);

  assert.deepEqual(
    lista.map((m) => m.titulo),
    ["Álgebra Linear", "Biologia Celular", "Material sem título"],
  );

  assert.equal(lista[0].id, "m2");
  assert.equal(lista[0].descricao, "Resumo completo com vetores");
  assert.equal(lista[0].capa, null);
  assert.equal(lista[0].url_pdf, "https://drive.google.com/file/d/ABC123xyz/view");

  assert.equal(lista[1].capa, "https://cdn.educacube.online/capas/bio.jpg");
  assert.equal(lista[1].url_pdf, null);

  assert.equal(lista[2].categoria, "Geral");
  assert.equal(lista[2].capa, null);
  assert.equal(lista[2].url_pdf, null);
});

test("api/aura-dados listar_biblioteca funciona sem token -> 200 com cache e materiais sanitizados", async () => {
  const r = await chamarAuraDados({});
  assert.equal(r.status, 200);
  assert.equal(r.json.sucesso, true);
  assert.equal(r.json.materiais.length, 3);
  assert.equal(r.json.materiais[0].capa, null);
  assert.equal(r.json.materiais[1].url_pdf, null);
  assert.equal(r.headers["Cache-Control"], "public, s-maxage=120, stale-while-revalidate=300");
});

test("api/aura-dados listar_biblioteca continua recusando origem externa -> 403", async () => {
  const r = await chamarAuraDados({ headers: { origin: "https://evil.com" } });
  assert.equal(r.status, 403);
  assert.equal(r.json.codigo, "ORIGIN_NOT_ALLOWED");
});

test("api/aura-dados listar_biblioteca aplica rate limit por IP -> 429", async () => {
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevTok = process.env.UPSTASH_REDIS_REST_TOKEN;
  const prevFetch = globalThis.fetch;

  process.env.UPSTASH_REDIS_REST_URL = "https://upstash.local";
  process.env.UPSTASH_REDIS_REST_TOKEN = "token-teste";

  let chaveConsultada = "";
  globalThis.fetch = async (_url, init) => {
    const comandos = JSON.parse(init.body);
    chaveConsultada = comandos[0][1];
    return {
      ok: true,
      json: async () => [{ result: 61 }, { result: 1 }],
    };
  };

  try {
    const r = await chamarAuraDados({
      headers: { "cf-connecting-ip": "203.0.113.42" },
    });
    assert.equal(chaveConsultada, "rl:bib:203.0.113.42");
    assert.equal(r.status, 429);
    assert.equal(r.json.codigo, "RATE_LIMIT");
  } finally {
    globalThis.fetch = prevFetch;
    if (prevUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    if (prevTok === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = prevTok;
  }
});

test("api/aura-dados outras acoes (listar) continuam exigindo token e email verificado", async () => {
  const semToken = await chamarAuraDados({ body: { acao: "listar", tipo: "prova" } });
  assert.equal(semToken.status, 401);
  assert.equal(semToken.json.codigo, "AUTH_REQUIRED");

  ultimoCheckRevoked = null;
  const tokenInvalido = await chamarAuraDados({
    token: "invalido",
    body: { acao: "listar", tipo: "prova" },
  });
  assert.equal(tokenInvalido.status, 401);
  assert.equal(tokenInvalido.json.codigo, "AUTH_INVALID");
  assert.equal(ultimoCheckRevoked, true);

  const naoVerif = await chamarAuraDados({
    token: "naoverif",
    body: { acao: "listar", tipo: "prova" },
  });
  assert.equal(naoVerif.status, 403);
  assert.equal(naoVerif.json.codigo, "EMAIL_NOT_VERIFIED");
});
