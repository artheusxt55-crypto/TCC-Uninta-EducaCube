import test from "node:test";
import assert from "node:assert/strict";
import {
  carregarFavoritos,
  carregarRecentes,
  criarUrlPreviewPdf,
  extrairCategorias,
  extrairDriveId,
  filtrarMateriais,
  normalizarTexto,
  obterCandidatosCapa,
  registrarRecente,
  salvarFavoritos,
  urlExternaSegura,
  type MaterialBiblioteca,
} from "../src/lib/biblioteca.ts";

const MATERIAIS: MaterialBiblioteca[] = [
  {
    id: "b1",
    titulo: "Neurociência da Aprendizagem",
    autor: "Dra. Clara Mendes",
    categoria: "Neuroeducação",
    descricao: "Plasticidade sináptica e consolidação de memória.",
    capa: "https://cdn.exemplo.com/neuro.jpg",
    url_pdf: "https://drive.google.com/file/d/ID_NEURO_1/view?usp=sharing",
  },
  {
    id: "b2",
    titulo: "Álgebra Linear Aplicada",
    autor: "Prof. Rafael Souza",
    categoria: "Matemática",
    descricao: "Espaços vetoriais e transformações lineares.",
    capa: "https://drive.google.com/file/d/ID_ALG_2/view",
    url_pdf: "https://drive.google.com/open?id=ID_ALG_2",
  },
  {
    id: "b3",
    titulo: "Didática e Avaliação",
    autor: "Profa. Beatriz Lima",
    categoria: "Neuroeducação",
    descricao: "Instrumentos avaliativos com foco em aprendizagem.",
    capa: "javascript:alert(1)",
    url_pdf: "https://educacube.online/pdfs/didatica.pdf",
  },
  {
    id: "b4",
    titulo: "Biologia Molecular",
    autor: "Dr. Marcos Silva",
    categoria: "Ciências",
    descricao: "Replicação do DNA e síntese proteica.",
    capa: null,
    url_pdf: null,
  },
];

test("urlExternaSegura aceita apenas http/https", () => {
  assert.equal(urlExternaSegura("https://educacube.online/a.pdf"), "https://educacube.online/a.pdf");
  assert.equal(urlExternaSegura("http://exemplo.org/capa.png"), "http://exemplo.org/capa.png");
  assert.equal(urlExternaSegura("javascript:alert(1)"), null);
  assert.equal(urlExternaSegura("data:text/html,<script>alert(1)</script>"), null);
  assert.equal(urlExternaSegura("//evil.com/x.png"), null);
  assert.equal(urlExternaSegura(null), null);
});

test("extrairDriveId reconhece links do Google Drive e ignora links não-Drive ou inseguros", () => {
  assert.equal(
    extrairDriveId("https://drive.google.com/file/d/1AbC_23-xyz/view?usp=sharing"),
    "1AbC_23-xyz",
  );
  assert.equal(extrairDriveId("https://drive.google.com/open?id=XYZ_987"), "XYZ_987");
  assert.equal(extrairDriveId("https://drive.google.com/uc?export=view&id=UC_456"), "UC_456");
  assert.equal(extrairDriveId("https://docs.google.com/document/d/DOC_111/edit"), "DOC_111");
  assert.equal(extrairDriveId("https://lh3.googleusercontent.com/d/LH_222=w600"), "LH_222");
  assert.equal(extrairDriveId("https://exemplo.com/file/d/NAO_DRIVE/view"), null);
  assert.equal(extrairDriveId("javascript:alert(1)?id=NOPE"), null);
});

test("criarUrlPreviewPdf converte Drive em /preview e bloqueia URLs perigosas", () => {
  assert.equal(
    criarUrlPreviewPdf("https://drive.google.com/file/d/1AbC_23-xyz/view"),
    "https://drive.google.com/file/d/1AbC_23-xyz/preview",
  );
  assert.equal(
    criarUrlPreviewPdf("https://educacube.online/pdfs/didatica.pdf"),
    "https://educacube.online/pdfs/didatica.pdf",
  );
  assert.equal(criarUrlPreviewPdf("javascript:alert(1)"), null);
  assert.equal(criarUrlPreviewPdf("data:application/pdf;base64,AAA"), null);
});

test("obterCandidatosCapa retorna URLs seguras e fallbacks do Google Drive", () => {
  assert.deepEqual(obterCandidatosCapa(MATERIAIS[0]), [
    "https://cdn.exemplo.com/neuro.jpg",
    "https://lh3.googleusercontent.com/d/ID_NEURO_1=w600",
    "https://drive.google.com/thumbnail?id=ID_NEURO_1&sz=w600",
  ]);

  assert.deepEqual(obterCandidatosCapa(MATERIAIS[1]), [
    "https://lh3.googleusercontent.com/d/ID_ALG_2=w600",
    "https://drive.google.com/thumbnail?id=ID_ALG_2&sz=w600",
  ]);

  assert.deepEqual(obterCandidatosCapa(MATERIAIS[2]), []);
});

test("normalizarTexto e extrairCategorias agrupam e ordenam corretamente", () => {
  assert.equal(normalizarTexto("  Neuroeducação & Álgebra "), "neuroeducacao & algebra");
  assert.deepEqual(extrairCategorias(MATERIAIS), [
    { nome: "Neuroeducação", total: 2 },
    { nome: "Ciências", total: 1 },
    { nome: "Matemática", total: 1 },
  ]);
});

test("filtrarMateriais aplica busca sem acento, categoria, favoritos e ordenações", () => {
  const porBusca = filtrarMateriais(MATERIAIS, {
    busca: "algebra transformacoes",
    categoria: null,
    apenasFavoritos: false,
    favoritos: new Set(),
    recentes: [],
    ordenacao: "relevancia",
  });
  assert.deepEqual(
    porBusca.map((m) => m.id),
    ["b2"],
  );

  const porRelevanciaTitulo = filtrarMateriais(MATERIAIS, {
    busca: "aprendizagem",
    categoria: null,
    apenasFavoritos: false,
    favoritos: new Set(),
    recentes: [],
    ordenacao: "relevancia",
  });
  assert.deepEqual(
    porRelevanciaTitulo.map((m) => m.id),
    ["b1", "b3"],
  );

  const porCategoriaEFav = filtrarMateriais(MATERIAIS, {
    busca: "",
    categoria: "Neuroeducação",
    apenasFavoritos: true,
    favoritos: new Set(["b3", "b4"]),
    recentes: [],
    ordenacao: "az",
  });
  assert.deepEqual(
    porCategoriaEFav.map((m) => m.id),
    ["b3"],
  );

  const az = filtrarMateriais(MATERIAIS, {
    busca: "",
    categoria: null,
    apenasFavoritos: false,
    favoritos: new Set(),
    recentes: [],
    ordenacao: "az",
  });
  assert.deepEqual(
    az.map((m) => m.id),
    ["b2", "b4", "b3", "b1"],
  );

  const recentes = filtrarMateriais(MATERIAIS, {
    busca: "",
    categoria: null,
    apenasFavoritos: false,
    favoritos: new Set(),
    recentes: ["b4", "b1"],
    ordenacao: "recentes",
  });
  assert.deepEqual(
    recentes.map((m) => m.id),
    ["b4", "b1", "b2", "b3"],
  );
});

test("favoritos e recentes isolam por uid e mantêm limite de 8 recentes únicos", () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;

  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
  };

  try {
    salvarFavoritos("user-a", ["b1", "b2", "b1"]);
    salvarFavoritos("user-b", ["b3"]);
    assert.deepEqual(carregarFavoritos("user-a"), ["b1", "b2"]);
    assert.deepEqual(carregarFavoritos("user-b"), ["b3"]);
    assert.deepEqual(carregarFavoritos(null), []);

    for (let i = 1; i <= 10; i += 1) {
      registrarRecente("user-a", `m${i}`);
    }
    const lista = registrarRecente("user-a", "m5");
    assert.equal(lista.length, 8);
    assert.equal(lista[0], "m5");
    assert.equal(lista[1], "m10");
    assert.deepEqual(carregarRecentes("user-a"), lista);
    assert.deepEqual(carregarRecentes("user-b"), []);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});
