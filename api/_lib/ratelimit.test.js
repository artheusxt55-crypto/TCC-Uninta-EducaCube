import test from "node:test";
import assert from "node:assert/strict";
import { extrairIpCliente, verificarRateLimit } from "./ratelimit.js";

test("verificarRateLimit falha aberto sem env do Upstash", async () => {
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevTok = process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  try {
    const r = await verificarRateLimit({ chave: "rl:teste:1", limite: 5, janelaSegundos: 60 });
    assert.deepEqual(r, { allowed: true, remaining: 5, count: 0 });
  } finally {
    if (prevUrl !== undefined) process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    if (prevTok !== undefined) process.env.UPSTASH_REDIS_REST_TOKEN = prevTok;
  }
});

test("verificarRateLimit envia pipeline atômico INCR + EXPIRE NX e bloqueia acima do limite", async () => {
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevTok = process.env.UPSTASH_REDIS_REST_TOKEN;
  const fetchOrig = globalThis.fetch;
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.com";
  process.env.UPSTASH_REDIS_REST_TOKEN = "tok";

  const chamadas = [];
  let contador = 0;
  globalThis.fetch = async (url, opts) => {
    contador += 1;
    chamadas.push({ url, body: JSON.parse(opts.body) });
    return {
      ok: true,
      json: async () => [{ result: contador }, { result: contador === 1 ? 1 : 0 }],
    };
  };

  try {
    const r1 = await verificarRateLimit({ chave: "rl:u1", limite: 2, janelaSegundos: 300 });
    const r2 = await verificarRateLimit({ chave: "rl:u1", limite: 2, janelaSegundos: 300 });
    const r3 = await verificarRateLimit({ chave: "rl:u1", limite: 2, janelaSegundos: 300 });

    assert.equal(chamadas[0].url, "https://redis.example.com/pipeline");
    assert.deepEqual(chamadas[0].body, [
      ["INCR", "rl:u1"],
      ["EXPIRE", "rl:u1", 300, "NX"],
    ]);
    assert.deepEqual(r1, { allowed: true, remaining: 1, count: 1 });
    assert.deepEqual(r2, { allowed: true, remaining: 0, count: 2 });
    assert.deepEqual(r3, { allowed: false, remaining: 0, count: 3 });
  } finally {
    globalThis.fetch = fetchOrig;
    if (prevUrl !== undefined) process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    else delete process.env.UPSTASH_REDIS_REST_URL;
    if (prevTok !== undefined) process.env.UPSTASH_REDIS_REST_TOKEN = prevTok;
    else delete process.env.UPSTASH_REDIS_REST_TOKEN;
  }
});

test("extrairIpCliente prioriza cf-connecting-ip valido e ignora spoof/invalido", () => {
  assert.equal(
    extrairIpCliente({
      headers: {
        "cf-connecting-ip": "198.51.100.42",
        "x-real-ip": "10.0.0.1",
        "x-vercel-forwarded-for": "10.0.0.2",
        "x-forwarded-for": "10.0.0.3, 10.0.0.4",
      },
    }),
    "198.51.100.42",
  );

  assert.equal(
    extrairIpCliente({
      headers: {
        "cf-connecting-ip": "2001:db8::1",
        "x-forwarded-for": "10.0.0.3",
      },
    }),
    "2001:db8::1",
  );

  // cf-connecting-ip invalido cai para o proximo cabecalho valido
  assert.equal(
    extrairIpCliente({
      headers: {
        "cf-connecting-ip": "127.0.0.1/../../admin",
        "x-real-ip": "198.51.100.77",
      },
    }),
    "198.51.100.77",
  );

  assert.equal(
    extrairIpCliente({
      headers: {
        "cf-connecting-ip": "invalido",
        "x-forwarded-for": "spoof<script>",
      },
    }),
    "unknown",
  );
});

test("verificarRateLimit aplica fallback in-memory quando fallbackMemoria=true sem Upstash", async () => {
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevTok = process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  try {
    const chave = `rl:mem:${Date.now()}`;
    const r1 = await verificarRateLimit({ chave, limite: 2, janelaSegundos: 60, fallbackMemoria: true });
    const r2 = await verificarRateLimit({ chave, limite: 2, janelaSegundos: 60, fallbackMemoria: true });
    const r3 = await verificarRateLimit({ chave, limite: 2, janelaSegundos: 60, fallbackMemoria: true });
    assert.deepEqual(r1, { allowed: true, remaining: 1, count: 1 });
    assert.deepEqual(r2, { allowed: true, remaining: 0, count: 2 });
    assert.deepEqual(r3, { allowed: false, remaining: 0, count: 3 });
  } finally {
    if (prevUrl !== undefined) process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    if (prevTok !== undefined) process.env.UPSTASH_REDIS_REST_TOKEN = prevTok;
  }
});
