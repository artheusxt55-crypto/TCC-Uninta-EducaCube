# Checklist de Segurança Cloudflare — `educacube.online`

Guia prático passo a passo para configurar o painel da Cloudflare na frente da hospedagem Vercel do EducaCube, alinhado às proteções implementadas no backend (`api/_lib/ratelimit.js`, `api/_lib/origem.js`, `api/registrar-acesso.js` e `vercel.json`).

> **Segurança de credenciais:** Nunca registre tokens da Cloudflare (`CLOUDFLARE_API_TOKEN`) ou chaves secretas do Turnstile (`TURNSTILE_SECRET_KEY`) em código, prints, commits ou documentos. Configure todas as chaves somente nas variáveis de ambiente da Vercel (e localmente via `.env` fora do Git).

---

## 1. DNS e SSL/TLS
- [ ] **DNS com Proxy ativo (nuvem laranja):** confirmar que `educacube.online` (`@`) e `www` apontam para a Vercel (`cname.vercel-dns.com` / registro A recomendado pela Vercel) com **Proxy status = Proxied**.
- [ ] **Modo SSL/TLS = Full (strict):** em **SSL/TLS -> Overview**, selecionar **Full (strict)**. Nunca usar *Flexible* (gera loop de redirecionamento `ERR_TOO_MANY_REDIRECTS`).
- [ ] **Always Use HTTPS & Minimum TLS Version:** habilitar **Always Use HTTPS** e definir **Minimum TLS Version = TLS 1.2** (preferencialmente TLS 1.3 habilitado).
- [ ] **Exceção ACME para renovação de certificado da Vercel:** criar uma regra de **WAF Custom Rule (Skip)** ou **Configuration Rule** para que `http.request.uri.path starts_with "/.well-known/acme-challenge/"` **não** receba Managed Challenge, JS Challenge, Bot Fight nem bloqueio WAF.

---

## 2. WAF Gerenciado e Proteção contra Bots Abusivos
Em **Security -> WAF**:
- [ ] **Managed Rules:** manter habilitados **Cloudflare Managed Ruleset** e **Cloudflare OWASP Core Ruleset** (disponíveis conforme o plano).
- [ ] **Bot Fight Mode:** habilitar em **Security -> Bots** para conter scrapers e clientes headless automatizados, mantendo exceção para `/.well-known/acme-challenge/*`.
- [ ] **Bloqueio de métodos inesperados na API:** criar Custom Rule bloqueando métodos fora de `{"GET" "POST" "PUT" "PATCH" "DELETE" "OPTIONS"}` quando `starts_with(http.request.uri.path, "/api/")`.
- [ ] **Proteção específica para rotas de IA e verificação:** criar Custom Rule aplicando *Managed Challenge* ou *Block* para tráfego suspeito/score de bot alto (ou User-Agent vazio/automatizado conhecido) em:
  - `/api/chat`
  - `/api/analisar`
  - `/api/falar`
  - `/api/imagens`
  - `/api/aura-dados`
  - `/api/enviar-verificacao`

---

## 3. Rate Limiting na Borda (Edge)
Em **Security -> WAF -> Rate limiting rules** (Complementa o rate limit atômico por `uid` e IP já ativo no Upstash Redis em `api/_lib/ratelimit.js`):

| Rota / Expressão | Limite Sugerido (por IP) | Ação | Objetivo |
| :--- | :--- | :--- | :--- |
| `http.request.uri.path eq "/api/chat"` | 30 req / 1 min | Managed Challenge ou Block (429) | Evitar abuso de LLM e consumo de cota/serverless |
| `http.request.uri.path in {"/api/analisar" "/api/falar" "/api/imagens" "/api/aura-dados"}` | 20 req / 1 min | Block (429) | Proteger geração/análise de mídia e parsing de arquivos |
| `http.request.uri.path eq "/api/enviar-verificacao"` | 5 req / 5 min | Block (429) | Evitar spam de disparo de verificação de conta |
| `http.request.uri.path eq "/api/plataforma" and http.request.uri.query contains "rota=matriculas" and http.request.method eq "POST"` | 10 req / 5 min | Managed Challenge / Block | Mitigar força bruta distribuída em códigos de turma de 6 caracteres |
| `http.request.uri.path eq "/login"` (POST/GET abusivo) | 20 req / 1 min | Managed Challenge | Conter *credential stuffing* e automação na tela de login |

> **Observação técnica:** O backend do EducaCube já prioriza `cf-connecting-ip` (validado com `node:net` `isIP`) em `api/_lib/ratelimit.js` e `api/registrar-acesso.js`, garantindo que o IP real do visitante chegue tanto às métricas de auditoria quanto às chaves de rate limit.

---

## 4. Cloudflare Turnstile em `/login` (Opcional / Recomendado)
O arquivo `vercel.json` já inclui `https://challenges.cloudflare.com` nas diretivas `script-src`, `connect-src` e `frame-src` da `Content-Security-Policy`, pronto para ativação do Turnstile sem relaxar a segurança do restante da aplicação.

Para ativar:
1. Criar o widget no painel **Turnstile** da Cloudflare restrito aos hostnames `educacube.online` e `www.educacube.online` (modo *Managed* ou *Invisible*).
2. Configurar na Vercel:
   - `VITE_TURNSTILE_SITE_KEY` (pública, usada no widget em `/login`)
   - `TURNSTILE_SECRET_KEY` (secreta, somente ambiente server-side)
3. Validar o token `cf-turnstile-response` no backend via `POST https://challenges.cloudflare.com/siteverify` (com `AbortSignal.timeout(5000)` e `remoteip: extrairIpCliente(req)`) antes de concluir fluxos críticos ou envios de verificação.

---

## 5. Prevenção de Bypass Direto no Domínio `.vercel.app`
Mesmo com o proxy Cloudflare ativo em `educacube.online`, se um atacante descobrir o subdomínio padrão `*.vercel.app`, poderá enviar requisições direto à Vercel ignorando WAF, Edge Rate Limiting e podendo tentar forjar `CF-Connecting-IP`.

Medidas recomendadas em camadas:
1. **Vercel Deployment Protection:**
   - Na Vercel (**Project Settings -> Deployment Protection**), habilitar proteção para **Preview Deployments** (Vercel Authentication ou Cloudflare Zero Trust Access), impedindo indexação e acesso público às URLs intermediárias `*.vercel.app`.
2. **Restrição de Origem / Firewall (conforme plano Vercel/Cloudflare):**
   - No plano com **Vercel Firewall / IP Blocking** ou **Cloudflare Authenticated Origin Pulls / Custom Header Secret**, configurar regra aceitando tráfego de produção apenas vindo das faixas IPv4/IPv6 públicas da Cloudflare (`https://www.cloudflare.com/ips/`) ou mediante cabeçalho secreto rotacionado injetado por **Cloudflare Transform Rule** e verificado antes da aplicação.
3. **Redirecionamento e Origem Estrita (`ALLOWED_ORIGINS`):**
   - Manter `ALLOWED_ORIGINS=https://educacube.online,https://www.educacube.online` configurado na Vercel. O módulo `api/_lib/origem.js` rejeita origens não listadas, valida sintaxe de `Host` e prioriza `Host` sobre `X-Forwarded-Host`, evitando cache/CORS poisoning.
4. **Confiança zero em cabeçalhos sem token:**
   - Toda rota sensível continua exigindo token Firebase verificado (`checkRevoked = true`) + e-mail verificado + rate limit por `uid` no Upstash Redis, que não podem ser burlados mesmo fora da borda Cloudflare.

---

## 6. Validação Pós-Configuração
- [ ] Acessar `https://educacube.online` e confirmar certificado válido, sem aviso de conteúdo misto nem loop de redirecionamento.
- [ ] Testar `/aura` e confirmar que o microfone funciona normalmente (`Permissions-Policy: camera=(), microphone=(self), geolocation=()`).
- [ ] Testar uma requisição com `Origin: https://evil.example` ou `X-Forwarded-Host: evil.example` para `/api/chat` e confirmar resposta `403` (`ORIGIN_NOT_ALLOWED`).
- [ ] Disparo repetido em `/api/plataforma?rota=matriculas` ou `/api/enviar-verificacao` deve acionar `429` (`RATE_LIMIT`).
- [ ] Confirmar nos eventos de segurança da Cloudflare que `/.well-known/acme-challenge/*` não está sendo desafiado.
