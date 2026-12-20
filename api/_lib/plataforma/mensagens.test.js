import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { casar } from "./roteador.js";
import { cifrar, decifrar } from "../cripto.js";

process.env.DADOS_CHAVE_CRIPTO = randomBytes(32).toString("base64");

const ROTAS_MSG = [
  { metodo: "GET", caminho: "mensagens/conversas", papeis: ["professor", "aluno"] },
  { metodo: "POST", caminho: "mensagens/conversas", papeis: ["professor", "aluno"] },
  { metodo: "GET", caminho: "mensagens/conversas/:id", papeis: ["professor", "aluno"] },
  { metodo: "POST", caminho: "mensagens/conversas/:id", papeis: ["professor", "aluno"] },
];

test("rotas de mensagens casam corretamente e bloqueiam path traversal", () => {
  assert.equal(casar(ROTAS_MSG, "GET", "mensagens/conversas")?.rota.caminho, "mensagens/conversas");
  assert.equal(casar(ROTAS_MSG, "POST", "mensagens/conversas")?.rota.caminho, "mensagens/conversas");
  const cid = "550e8400-e29b-41d4-a716-446655440000";
  assert.deepEqual(casar(ROTAS_MSG, "GET", `mensagens/conversas/${cid}`)?.params, { id: cid });
  assert.deepEqual(casar(ROTAS_MSG, "POST", `mensagens/conversas/${cid}`)?.params, { id: cid });
  assert.equal(casar(ROTAS_MSG, "GET", "mensagens/conversas/../outra"), null);
  assert.equal(casar(ROTAS_MSG, "DELETE", `mensagens/conversas/${cid}`), null);
});

test("mensagens cifradas ficam vinculadas ao conversa_id via AAD (anti-reaproveitamento)", () => {
  const c1 = "550e8400-e29b-41d4-a716-446655440000";
  const c2 = "660e8400-e29b-41d4-a716-446655440000";
  const segredo = "Professor, tenho dúvida na questão 4 da lista.";
  const cifrado = cifrar(segredo, `mensagens.corpo:${c1}`);

  assert.ok(cifrado.startsWith("enc:v1:"));
  assert.ok(!cifrado.includes("questão"));
  assert.equal(decifrar(cifrado, `mensagens.corpo:${c1}`), segredo);
  assert.throws(() => decifrar(cifrado, `mensagens.corpo:${c2}`), /Unsupported state|unable to authenticate/i);
});
