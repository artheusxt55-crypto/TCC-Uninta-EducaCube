import {
  autenticar,
  configurarCors,
  verificarOrigem,
  responderErro,
  ErroApi,
} from "./_lib/seguranca.js";
import {
  executarPipelineRedis,
  extrairIpCliente,
  verificarRateLimit,
} from "./_lib/ratelimit.js";
import { construirMensagensRAG, ehTurnoDeCriacao } from "./_lib/rag/index.js";

                                                            
                           
                                                               

function coletarChaves(...valores) {
  const lista = [];
  for (const val of valores) {
    if (!val || typeof val !== "string") continue;
    for (const parte of val.split(",")) {
      const limpa = parte.trim();
      if (limpa && !lista.includes(limpa)) lista.push(limpa);
    }
  }
  return lista;
}

const AURA_IA_KEYS = coletarChaves(
  process.env.AURA_IA,
  process.env.AURA_IA_2,
  process.env.AURA_IA_3,
  process.env.AURA_IA_4,
  process.env.AURA_IA_KEYS,
  process.env.NVIDIA_API_KEY
);
const AURA_IA_KEY = AURA_IA_KEYS[0] || "";

const AURA_IA_DEPRECATED_MODELS = new Set([
  "nvidia/nemotron-3.5-bolt-e4b",
  "mistralai/mistral-large-4-1t-a52b",
  "meta/llama-3.3-70b-instruct",
  "google/gemma-3-12b-it",
]);

// Prioriza o modelo mais rapido e estavel da NVIDIA NIM (MoE 30B/3B ativos)
const AURA_IA_FALLBACK_MODELS = [
  "nvidia/nemotron-3.5-lightning-30b-a3b",
  "qwen/qwen4-35b-a3b",
  "z-ai/glm-5.3-flash",
];

// Ignora modelos já degradados/removidos do catálogo NVIDIA caso ainda estejam no env.
const AURA_IA_ENV_MODEL =
  process.env.AURA_IA_MODEL &&
  !AURA_IA_DEPRECATED_MODELS.has(process.env.AURA_IA_MODEL.trim())
    ? process.env.AURA_IA_MODEL.trim()
    : null;

const AURA_IA_MODELS = Array.from(
  new Set([
    ...(AURA_IA_ENV_MODEL ? [AURA_IA_ENV_MODEL] : []),
    ...AURA_IA_FALLBACK_MODELS,
  ])
);

const AURA_IA_URL = "https://integrate.api.nvidia.com/v1/chat/completions";

const AURA_TOTAL_DEADLINE_MS = 52000;
const AURA_IA_TIMEOUT_MS = 24000;
const AURA_IA_FALLBACK_TIMEOUT_MS = 14000;
const GROQ_TIMEOUT_MS = 12000;
const NEON_SOFT_TIMEOUT_MS = 2500;
const MODEL_COOLDOWN_MS = 60000;

// Circuit breaker em memória na instância serverless: se um modelo/chave falhar ou der 429,
// entra em cooldown por 60s para as próximas requisições irem direto ao modelo saudável.
const modelCooldownAte = new Map();
let indiceChaveNvidia = 0;
let indiceChaveGroq = 0;

function ordenarModelosPorSaude(modelos) {
  const agora = Date.now();
  const saudaveis = [];
  const emCooldown = [];
  for (const m of modelos) {
    const ate = modelCooldownAte.get(m) || 0;
    if (ate > agora) emCooldown.push(m);
    else saudaveis.push(m);
  }
  return [...saudaveis, ...emCooldown];
}

function marcarCooldownModelo(model) {
  modelCooldownAte.set(model, Date.now() + MODEL_COOLDOWN_MS);
}

function limparCooldownModelo(model) {
  modelCooldownAte.delete(model);
}

function proximaChaveNvidia() {
  if (AURA_IA_KEYS.length === 0) return "";
  const chave = AURA_IA_KEYS[indiceChaveNvidia % AURA_IA_KEYS.length];
  indiceChaveNvidia = (indiceChaveNvidia + 1) % AURA_IA_KEYS.length;
  return chave;
}

function comTimeoutSuave(promise, ms, fallbackValue = null) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(fallbackValue), ms)),
  ]);
}

const GROQ_API_KEYS = coletarChaves(
  process.env.GROQ_API_KEY,
  process.env.GROQ_API_KEY2,
  process.env.GROQ_API_KEY3,
  process.env.GROQ_API_KEYS
);
const GROQ_API_KEY = GROQ_API_KEYS[0] || "";

function proximaChaveGroq() {
  if (GROQ_API_KEYS.length === 0) return "";
  const chave = GROQ_API_KEYS[indiceChaveGroq % GROQ_API_KEYS.length];
  indiceChaveGroq = (indiceChaveGroq + 1) % GROQ_API_KEYS.length;
  return chave;
}

const GROQ_MODEL =
  process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

                                                            
                
                                                               

const USER_RATE_LIMIT = 20;
const USER_RATE_WINDOW_SECONDS = 300;

const IP_RATE_LIMIT = 300;
const IP_RATE_WINDOW_SECONDS = 300;

async function checkUserRateLimit(uid) {
  return verificarRateLimit({
    chave: `aura:ratelimit:user:${uid}`,
    limite: USER_RATE_LIMIT,
    janelaSegundos: USER_RATE_WINDOW_SECONDS,
  });
}

async function checkIpRateLimit(ip) {
  return verificarRateLimit({
    chave: `aura:ratelimit:ip:${ip}`,
    limite: IP_RATE_LIMIT,
    janelaSegundos: IP_RATE_WINDOW_SECONDS,
  });
}

async function registrarMetrica(uid, dados = {}) {
  try {
    const key = `aura:metrics:${uid}`;
    const comandos = [["HINCRBY", key, "requests", 1]];

    if (dados.provider === "nemotron") {
      comandos.push(["HINCRBY", key, "nemotron_requests", 1]);
    }
    if (dados.provider === "groq") {
      comandos.push(["HINCRBY", key, "groq_requests", 1]);
    }
    if (dados.fallback) {
      comandos.push(["HINCRBY", key, "fallbacks", 1]);
    }
    if (dados.error) {
      comandos.push(["HINCRBY", key, "errors", 1]);
    }

    await executarPipelineRedis(comandos);
  } catch (error) {
    console.error(
      "[AURA] Erro ao registrar métrica:",
      error?.message
    );
  }
}

                                                            
               
                                                               

function lerCorpo(req) {
  let b = req.body;
  if (typeof b === "string") {
    try {
      b = JSON.parse(b);
    } catch {
      return {};
    }
  }
  return b && typeof b === "object" && !Array.isArray(b) ? b : {};
}

                                                            
                        
                                                               

function sanitizarTexto(
  texto,
  limite = 12000
) {
  if (typeof texto !== "string") {
    return "";
  }

  return texto
    .trim()
    .slice(0, limite);
}

                                                            
                          
                                                               

function sanitizarContexto(contexto) {
  if (!Array.isArray(contexto)) {
    return [];
  }

  return contexto
    .filter(
      (item) =>
        typeof item === "string"
    )
    .map(
      (item) =>
        item.trim()
    )
    .filter(Boolean)
    .slice(-12)
    .map(
      (item) =>
        item.slice(0, 4000)
    );
}

                                                            
        
                                                               

function esperar(ms) {
  return new Promise(
    (resolve) =>
      setTimeout(resolve, ms)
  );
}

                                                            
                                          
                                                               

function erroPodeTentarNovamente(
  status
) {
  return (
    status === 408 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504
  );
}

                                                            
         
                                                               

function limparRaciocinio(texto) {
  if (typeof texto !== "string") {
    return "";
  }

  return texto
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<think>[\s\S]*$/i, "")
    .trim();
}

async function chamarNemotron({
  mensagensRAG,
  deadlineMs = Date.now() + AURA_TOTAL_DEADLINE_MS,
}) {
  if (AURA_IA_KEYS.length === 0) {
    throw new Error(
      "AURA_IA não configurada."
    );
  }

  let ultimoErro = null;
  let tentativa = 0;
  const modelosOrdenados = ordenarModelosPorSaude(AURA_IA_MODELS);

  for (const model of modelosOrdenados) {
    const restanteMs = deadlineMs - Date.now() - (GROQ_API_KEYS.length > 0 ? 9000 : 2000);
    if (restanteMs < 4000) {
      break;
    }

    tentativa += 1;
    const chaveAtual = proximaChaveNvidia();
    const timeoutTentativa = Math.min(
      tentativa === 1 ? AURA_IA_TIMEOUT_MS : AURA_IA_FALLBACK_TIMEOUT_MS,
      restanteMs
    );

    const messages = model.startsWith("google/gemma")
      ? [
          {
            role: "user",
            content: `${mensagensRAG.system}\n\n${mensagensRAG.user}`,
          },
        ]
      : [
          {
            role: "system",
            content: mensagensRAG.system,
          },
          {
            role: "user",
            content: mensagensRAG.user,
          },
        ];

    const body = {
      model,
      messages,
      temperature: 0.25,
      top_p: 0.85,
      max_tokens: 2200,
      stream: false,
      chat_template_kwargs: { enable_thinking: false },
    };

    try {
      const response = await fetch(
        AURA_IA_URL,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: `Bearer ${chaveAtual}`,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutTentativa),
        }
      );

      if (response.ok) {
        const data = await response.json();
        const texto = limparRaciocinio(
          data?.choices?.[0]?.message?.content
        );

        if (!texto) {
          marcarCooldownModelo(model);
          throw new Error(
            `NVIDIA (${model}) retornou uma resposta vazia.`
          );
        }

        limparCooldownModelo(model);
        return {
          resposta: texto,
          provider: "nemotron",
          model,
          tentativa,
        };
      }

      const erroTexto = await response.text();
      const erro = new Error(
        `NVIDIA ${model} (${response.status}): ${erroTexto.slice(0, 300)}`
      );
      erro.status = response.status;
      marcarCooldownModelo(model);
      throw erro;
    } catch (error) {
      ultimoErro = error;
      marcarCooldownModelo(model);
      console.error("[AURA] Modelo NVIDIA falhou, tentando próximo:", error?.message);

      // Chave inválida (401/403) só interrompe se não houver outra chave para tentar.
      if ((error?.status === 401 || error?.status === 403) && AURA_IA_KEYS.length <= 1) {
        break;
      }
    }
  }

  throw (
    ultimoErro ||
    new Error(
      "Erro desconhecido na API NVIDIA."
    )
  );
}

                                                            
                  
                                                               

async function chamarGroq({
  mensagensRAG,
}) {
  if (GROQ_API_KEYS.length === 0) {
    throw new Error(
      "GROQ_API_KEY não configurada."
    );
  }

  const chaveAtual = proximaChaveGroq();

  const response =
    await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",

          Authorization:
            `Bearer ${chaveAtual}`,
        },

        body: JSON.stringify({
          model: GROQ_MODEL,

          messages: [
            {
              role: "system",
              content:
                mensagensRAG.system,
            },
            {
              role: "user",

              content:
                mensagensRAG.user,
            },
          ],

          temperature: 0.4,

          max_tokens: 2048,
        }),
        signal: AbortSignal.timeout(GROQ_TIMEOUT_MS),
      }
    );

  if (!response.ok) {
    const erroTexto =
      await response.text();

    throw new Error(
      `Groq ${response.status}: ${erroTexto}`
    );
  }

  const data =
    await response.json();

  const texto =
    limparRaciocinio(
      data
        ?.choices?.[0]
        ?.message
        ?.content
    );

  if (!texto) {
    throw new Error(
      "Groq retornou uma resposta vazia."
    );
  }

  return {
    resposta: texto,
    provider: "groq",
    tentativa: 1,
  };
}

                                                            
                    
                                                               

export default async function handler(
  req,
  res
) {
  configurarCors(req, res);

  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  let uid = null;

  try {
    verificarOrigem(req);

    if (req.method === "OPTIONS") {
      return res.status(204).end();
    }

    if (req.method !== "POST") {
      throw new ErroApi(405, "METHOD_NOT_ALLOWED", "Método não permitido.");
    }

    const usuario =
      await autenticar(req);

    uid = usuario.uid;

                                                            
                               
                                                               

    const ip = extrairIpCliente(req);

    const [limiteUsuario, limiteIp] = await Promise.all([
      checkUserRateLimit(uid),
      checkIpRateLimit(ip),
    ]);

    if (!limiteUsuario.allowed) {
      return res.status(429).json({
        error:
          "Você atingiu o limite temporário de uso da AURA. Tente novamente em alguns minutos.",

        code:
          "USER_RATE_LIMIT",

        remaining: 0,
      });
    }

    if (!limiteIp.allowed) {
      return res.status(429).json({
        error:
          "Muitas solicitações foram realizadas a partir desta rede. Tente novamente em alguns minutos.",

        code:
          "IP_RATE_LIMIT",
      });
    }

                                                            
                       
                                                               

    const {
      prompt:
        promptOriginal,

      contexto:
        contextoOriginal = [],

      anexos:
        anexosOriginais = [],
    } = lerCorpo(req);

                                                            
                     
                                                               

    const prompt =
      sanitizarTexto(
        promptOriginal
      );

    const contexto =
      sanitizarContexto(
        contextoOriginal
      );

    if (!prompt) {
      return res.status(400).json({
        error:
          "A pergunta não pode estar vazia.",
      });
    }

                                                            
                       
                                                               

      
                                                   
      
                                        
                                          
       

    // Memória, config e anexos (Neon). Fail-soft e em paralelo com timeout curto
    // para nunca travar o chat caso o banco esteja lento ou fora do ar.
    let memoria = null;
    let config = null;
    let anexos = [];

    const comando = prompt.trim().toLowerCase();
    const temMarcaCriacaoFinal =
      /\n\n\[ENTENDIMENTO DO SISTEMA SOBRE ESTE PEDIDO DE CRIAÇÃO — [^\[\]\r\n]+\]$/.test(
        prompt
      );

    try {
      const [modMemoria, modDados] = await Promise.all([
        import("./_lib/aura-memoria.js").catch(() => null),
        import("./_lib/aura-dados.js").catch(() => null),
      ]);

      if (modMemoria?.COMANDOS_MEMORIA?.has(comando)) {
        const resposta = await modMemoria.executarComandoMemoria(comando, uid);

        return res.status(200).json({
          resposta,
          provider: "memoria",
          usage: { remaining: limiteUsuario.remaining },
        });
      }

      if (modDados) {
        anexos = modDados.limparAnexos(anexosOriginais);
      }

      const [memoriaRes, configRes] = await Promise.all([
        modMemoria && !(temMarcaCriacaoFinal && ehTurnoDeCriacao(prompt))
          ? comTimeoutSuave(
              modMemoria.lerMemoriaParaPrompt(uid).catch(() => null),
              NEON_SOFT_TIMEOUT_MS,
              null
            )
          : Promise.resolve(null),
        modDados
          ? comTimeoutSuave(
              modDados.lerConfigParaPrompt(uid).catch(() => null),
              NEON_SOFT_TIMEOUT_MS,
              null
            )
          : Promise.resolve(null),
      ]);

      memoria = memoriaRes;
      config = configRes;
    } catch (erroAux) {
      console.error("[AURA] Memória/config indisponíveis:", erroAux?.message);
    }

    const mensagensRAG =
      construirMensagensRAG({
        pergunta: prompt,

        contexto,

        uid,

        memoria,

        config,

        anexos,
      });

                                                            
                
                                                               

    try {
      const resultado =
        await chamarNemotron({
          mensagensRAG,
        });

      await registrarMetrica(
        uid,
        {
          provider:
            "nemotron",
        }
      );

      return res.status(200).json({
        resposta:
          resultado.resposta,

        provider:
          "nemotron",

        attempts:
          resultado.tentativa,

        usage: {
          remaining:
            limiteUsuario.remaining,
        },
      });
    } catch (nemotronError) {
      console.error(
        "[AURA] Nemotron falhou:",
        nemotronError?.message
      );

                                                          
                         
                                                             

      try {
        const resultado =
          await chamarGroq({
            mensagensRAG,
          });

        await registrarMetrica(
          uid,
          {
            provider:
              "groq",

            fallback:
              true,
          }
        );

        return res.status(200).json({
          resposta:
            resultado.resposta,

          provider:
            "groq",

          fallback:
            true,

          attempts:
            resultado.tentativa,

          usage: {
            remaining:
              limiteUsuario.remaining,
          },
        });
      } catch (groqError) {
        console.error(
          "[AURA] Groq também falhou:",
          groqError?.message
        );

        await registrarMetrica(
          uid,
          {
            error:
              true,
          }
        );

        return res.status(503).json({
          error:
            "A AURA está temporariamente indisponível. Tente novamente em instantes.",

          code:
            "AI_UNAVAILABLE",
        });
      }
    }
  } catch (error) {
    if (error instanceof ErroApi) {
      return responderErro(res, error);
    }

    console.error(
      "[AURA] Erro:",
      error?.message
    );

    if (uid) {
      await registrarMetrica(
        uid,
        {
          error:
            true,
        }
      );
    }

    return responderErro(res, error);
  }
}
