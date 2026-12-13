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
  const saida = { status: 200, json: null };
  const res = {
    setHeader() {},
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

test("api/aura-dados listar_biblioteca recusa sem token -> 401", async () => {
  const r = await chamarAuraDados({});
  assert.equal(r.status, 401);
  assert.equal(r.json.codigo, "AUTH_REQUIRED");
});

test("api/aura-dados listar_biblioteca recusa token inválido -> 401 com checkRevoked=true", async () => {
  ultimoCheckRevoked = null;
  const r = await chamarAuraDados({ token: "invalido" });
  assert.equal(r.status, 401);
  assert.equal(r.json.codigo, "AUTH_INVALID");
  assert.equal(ultimoCheckRevoked, true);
});

test("api/aura-dados listar_biblioteca recusa e-mail não verificado -> 403", async () => {
  const r = await chamarAuraDados({ token: "naoverif" });
  assert.equal(r.status, 403);
  assert.equal(r.json.codigo, "EMAIL_NOT_VERIFIED");
});

test("api/aura-dados listar_biblioteca recusa origem externa -> 403 mesmo com token válido", async () => {
  const r = await chamarAuraDados({ token: "ok", headers: { origin: "https://evil.com" } });
  assert.equal(r.status, 403);
  assert.equal(r.json.codigo, "ORIGIN_NOT_ALLOWED");
});

test("api/aura-dados listar_biblioteca retorna materiais sanitizados para usuário autenticado", async () => {
  const r = await chamarAuraDados({ token: "ok" });
  assert.equal(r.status, 200);
  assert.equal(r.json.sucesso, true);
  assert.equal(r.json.materiais.length, 3);
  assert.equal(r.json.materiais[0].capa, null);
  assert.equal(r.json.materiais[1].url_pdf, null);
});
