import test from "node:test";
import assert from "node:assert/strict";
import { extrairMensagemErroAura } from "../src/lib/aura-engine.ts";

test("extrairMensagemErroAura le campo erro de responderErro e trata codigos especificos", () => {
  assert.equal(
    extrairMensagemErroAura(401, { sucesso: false, erro: "Token inválido ou expirado.", codigo: "AUTH_INVALID" }),
    "Token inválido ou expirado.",
  );
  assert.equal(
    extrairMensagemErroAura(403, { sucesso: false, erro: "Confirme seu e-mail.", codigo: "EMAIL_NOT_VERIFIED" }),
    "Confirme seu e-mail.",
  );
  assert.equal(
    extrairMensagemErroAura(403, { codigo: "ORIGIN_NOT_ALLOWED" }),
    "Origem não autorizada.",
  );
  assert.equal(
    extrairMensagemErroAura(429, { error: "Limite atingido" }),
    "Limite atingido",
  );
  assert.equal(
    extrairMensagemErroAura(503, null),
    "A AURA está temporariamente indisponível. Tente novamente em instantes.",
  );
});
