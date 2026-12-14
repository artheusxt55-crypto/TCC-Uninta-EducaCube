# Skill de Segurança Cloudflare — EducaCube (`educacube.online`)

Guia operacional padrão do time de engenharia do EducaCube para proteger a borda Cloudflare + origem Vercel sem quebrar autenticação Firebase, streaming de IA, microfone da AURA (`/aura`) ou renovação TLS.

> **Regra de Segredos:** **NUNCA** armazene, registre em logs, cole em issues ou commite chaves literais (`CLOUDFLARE_API_TOKEN`, `TURNSTILE_SECRET_KEY`, chaves Firebase ou chaves de IA). Use exclusivamente variáveis de ambiente na Vercel / `.env` local ignorado pelo Git ou OAuth no plugin/Wrangler.

---

## 1. Arquitetura e Integração com o Código Atual

| Camada | Arquivo / Recurso | Responsabilidade |
| :--- | :--- | :--- |
| Cabeçalhos & CSP | `vercel.json` | Define `Permissions-Policy` (`microphone=(self)`), `X-Frame-Options`, `Referrer-Policy` e `Content-Security-Policy` já compatível com Cloudflare Turnstile (`https://challenges.cloudflare.com` em `script-src`, `connect-src` e `frame-src`). |
| Extração de IP Real | `api/_lib/ratelimit.js` | `extrairIpCliente(req)` prioriza `cf-connecting-ip` -> `x-real-ip` -> `x-vercel-forwarded-for` -> `x-forwarded-for` -> `req.socket.remoteAddress`, validando todos via `node:net` `isIP`. |
| Registro de Acesso | `api/registrar-acesso.js` | Reutiliza `extrairIpCliente` e normaliza IP inválido para `null` antes de consultar geolocalização (`AbortSignal.timeout`) e gravar auditoria sem logar PII no console. |
| Origem & Host | `api/_lib/origem.js` | `hostSeguro(req)` prioriza `Host` antes de `X-Forwarded-Host`, rejeita hosts múltiplos/inválidos e exige `ALLOWED_ORIGINS` + `Vary: Origin`. |
| Rate Limit Atômico | `api/_lib/ratelimit.js` | Pipeline atômico `INCR` + `EXPIRE` no Upstash Redis por `uid` e por IP em rotas críticas (`/api/chat`, `/api/analisar`, `/api/falar`, `/api/imagens`, `/api/enviar-verificacao`, `/api/registrar-acesso`, `/api/aura-dados`, `/api/memoria`, `POST /api/plataforma?rota=matriculas`). |
| Corpo & Autenticação | `api/_lib/seguranca.js`, `api/usuario.js` | Exige Firebase ID Token (`checkRevoked = true`), e-mail verificado, `ALLOWED_ORIGINS` e valida objetos JSON não-array. |

---

## 2. Regras Obrigatórias da Camada Cloudflare

1. **SSL/TLS sempre em `Full (Strict)`:**
   - Garante criptografia ponta a ponta validando o certificado emitido pela Vercel.
   - Nunca usar *Flexible* (provoca loop de redirecionamento).
2. **Preservar ACME da Vercel:**
   - Criar exceção (WAF Skip / Rule) para `/.well-known/acme-challenge/*` para que a renovação automática de certificados na Vercel não seja bloqueada por Bot Fight Mode ou Turnstile.
3. **WAF + Edge Rate Limiting:**
   - Ativar *Cloudflare Managed Ruleset* e *OWASP Core Ruleset*.
   - Aplicar *Rate Limiting Rules* na borda para conter bots antes do consumo de execução serverless e APIs de IA:
     - `/api/chat`, `/api/analisar`, `/api/falar`, `/api/imagens`, `/api/aura-dados`
     - `/api/enviar-verificacao` e `/login`
     - `POST /api/plataforma?rota=matriculas` (proteção adicional contra força bruta em códigos de turma de 6 caracteres)
4. **Cloudflare Turnstile no `/login`:**
   - Quando habilitado, enviar `VITE_TURNSTILE_SITE_KEY` no frontend e validar `cf-turnstile-response` no backend via `https://challenges.cloudflare.com/siteverify` usando `TURNSTILE_SECRET_KEY` (variável de ambiente) + `extrairIpCliente(req)`.
5. **Cloudflare Zero Trust (Access):**
   - Proteger URLs de preview/homologação, consoles operacionais ou endpoints internos com Cloudflare Access; nunca confiar apenas na presença de cabeçalhos `CF-Access-*` sem validar o token JWT ou o Firebase ID Token.
6. **Prevenção de Bypass Direto em `*.vercel.app`:**
   - Ativar *Deployment Protection* na Vercel para previews e, quando suportado pelo plano Vercel/Cloudflare, restringir a origem Vercel às faixas de IP da Cloudflare (`https://www.cloudflare.com/ips/`) ou validar segredo de borda rotacionado.
   - Nunca assumir que `CF-Connecting-IP` sozinho garante origem Cloudflare sem bloqueio de acesso direto ao `.vercel.app` — por isso o backend mantém rate limit por `uid` autenticado e validação de `Host`/`Origin`.

---

## 3. Verificação Contínua no Repositório

Sempre que alterar borda, CORS, CSP ou rate limiting:
1. Executar `npm run test:api` e `npm run test:ui`.
2. Garantir que os testes em `api/_lib/ratelimit.test.js`, `api/_lib/rotas-legadas.test.js` e `api/_lib/seguranca.test.js` continuam cobrindo:
   - `cf-connecting-ip` IPv4/IPv6 válido priorizado sobre `x-real-ip` / `x-forwarded-for`.
   - `cf-connecting-ip` spoofado/inválido descartado com fallback seguro.
   - Rejeição de `X-Forwarded-Host` forjado e múltiplos hosts em `origem.js`.
3. Verificar se `vercel.json` mantém `microphone=(self)` para a AURA AI.
