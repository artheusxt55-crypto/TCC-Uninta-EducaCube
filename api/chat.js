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

                                                            
                           
                                                               

const AURA_IA_KEY = process.env.AURA_IA;

const AURA_IA_DEPRECATED_MODELS = new Set([
  "nvidia/nemotron-3.5-bolt-e4b",
  "mistralai/mistral-large-4-1t-a52b",
  "meta/llama-3.3-70b-instruct",
]);

const AURA_IA_FALLBACK_MODELS = [
  "qwen/qwen4-35b-a3b",
  "nvidia/nemotron-3.5-lightning-30b-a3b",
  "z-ai/glm-5.3-flash",
  "google/gemma-3-12b-it",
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

const AURA_IA_TIMEOUT_MS = 20000;
const AURA_IA_FALLBACK_TIMEOUT_MS = 14000;
const GROQ_TIMEOUT_MS = 10000;
const NEON_SOFT_TIMEOUT_MS = 2500;

function comTimeoutSuave(promise, ms, fallbackValue = null) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(fallbackValue), ms)),
  ]);
}

const GROQ_API_KEY =
  process.env.GROQ_API_KEY || process.env.GROQ_API_KEY2;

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
}) {
  if (!AURA_IA_KEY) {
    throw new Error(
      "AURA_IA não configurada."
    );
  }

  let ultimoErro = null;
  let tentativa = 0;

  for (const model of AURA_IA_MODELS) {
    tentativa += 1;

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
      temperature: 0.4,
      max_tokens: 3072,
      stream: false,
    };

    try {
      const response = await fetch(
        AURA_IA_URL,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: `Bearer ${AURA_IA_KEY}`,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(
            tentativa === 1 ? AURA_IA_TIMEOUT_MS : AURA_IA_FALLBACK_TIMEOUT_MS
          ),
        }
      );

      if (response.ok) {
        const data = await response.json();
        const texto = limparRaciocinio(
          data?.choices?.[0]?.message?.content
        );

        if (!texto) {
          throw new Error(
            `NVIDIA (${model}) retornou uma resposta vazia.`
          );
        }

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
      throw erro;
    } catch (error) {
      ultimoErro = error;
      console.error("[AURA] Modelo NVIDIA falhou, tentando próximo:", error?.message);

      // Chave inválida (401/403) falha em todos os modelos da mesma conta.
      if (error?.status === 401 || error?.status === 403) {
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
  if (!GROQ_API_KEY) {
    throw new Error(
      "GROQ_API_KEY não configurada."
    );
  }

  const response =
    await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",

          Authorization:
            `Bearer ${GROQ_API_KEY}`,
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
