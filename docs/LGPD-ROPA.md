# EducaCube — Registro de Operações de Tratamento (ROPA) e Adequação LGPD

> **Base regulatória:** Lei nº 13.709/2018 (LGPD, Art. 37), Lei nº 12.965/2014 (Marco Civil da Internet), Lei nº 15.211/2025 (ECA Digital) e Decreto nº 12.880/2026, Resoluções CD/ANPD nº 2/2022 (ATPP), nº 15/2024 (Incidentes), nº 18/2024 (Encarregado/DPO), nº 19/2024 (Transferência Internacional) e nº 32/2026 (Adequação UE), e Guia Orientativo de Cookies da ANPD.
> **Última revisão técnica:** dezembro de 2026.

---

## 1. Inventário de Operações de Tratamento (ROPA — Art. 37, LGPD)

| # | Operação / Fluxo | Dados Pessoais Tratados | Titulares | Finalidade | Base Legal (LGPD) | Armazenamento / Operadores | Retenção |
|---|---|---|---|---|---|---|---|
| 1 | **Cadastro e Autenticação** (`/login`, Firebase Auth, `api/usuario.js`) | Nome, e-mail, status `email_verified`, foto de perfil, UID, papel (`aluno`/`professor`) | Alunos e Professores | Criar conta, autenticar sessões com token revogável (`checkRevoked`) e validar identidade | Execução de contrato (Art. 7º, V); Menores: Art. 14 | Firebase Auth (Google) + Neon PostgreSQL (campos protegidos cifrados com AES-256-GCM) | Enquanto a conta estiver ativa ou até pedido de eliminação |
| 2 | **Gestão de Turmas e Atividades** (`api/turmas`, `api/atividades`, `api/entregas`) | UID, nome, papel, respostas de atividades, notas e feedback docente | Alunos e Professores | Entrega da funcionalidade educacional de turmas e correção | Execução de contrato (Art. 7º, V); Menores: Art. 14 | Neon PostgreSQL + Vercel Serverless | Enquanto a conta/turma estiver ativa ou até eliminação |
| 3 | **Mensagens Professor ↔ Aluno** (`db/006_mensagens.sql`, `api/_lib/plataforma/rotas.js`) | Remetente/destinatário (UID), vínculo de turma, conteúdo da mensagem | Alunos e Professores da mesma turma | Comunicação pedagógica privada, restrita a usuários verificados da mesma turma | Execução de contrato (Art. 7º, V); Menores: Art. 14 (privacidade por padrão) | Neon PostgreSQL (texto cifrado AES-256-GCM + HKDF-SHA256 + AAD) | Enquanto a conta/turma estiver ativa ou até eliminação |
| 4 | **Assistente Educacional AURA** (`api/chat.js`, `api/analisar.js`, `api/aura-dados.js`) | Prompts pedagógicos, histórico e memórias salvas voluntariamente | Alunos e Professores | Apoio pedagógico com IA generativa | Execução de contrato (Art. 7º, V) | Neon PostgreSQL (memória) + NVIDIA NIM / Groq (inferência efêmera) | Até exclusão pelo usuário (há exclusão direta na UI) ou encerramento da conta |
| 5 | **Biblioteca CubeTeca** (`public/biblioteca.html`, `src/pages/BibliotecaPage.tsx`) | Favoritos e preferências locais de leitura | Visitantes, Alunos e Professores | Acesso a materiais didáticos e preservação de preferências locais | Execução de contrato (Art. 7º, V) / Funcional local | `localStorage` do navegador + Google Drive (conteúdo público) | Sob controle direto do navegador do usuário |
| 6 | **E-mails Transacionais** (`api/enviar-verificacao.js`, `api/enviar-boas-vindas.js`) | Nome e e-mail | Alunos e Professores | Verificação de conta, segurança e boas-vindas | Execução de contrato (Art. 7º, V) | Resend | Efêmero (logs operacionais do provedor) |
| 7 | **Segurança, Rate Limit e Registro Mínimo de Acesso** (`api/_lib/ratelimit.js`, `api/registrar-acesso.js`) | UID e timestamp de último acesso; IP processado apenas em memória/Redis para rate limit | Todos os usuários | Prevenção de abuso, força bruta e proteção de custos de API | Legítimo interesse (Art. 7º, IX e Art. 10) | Upstash Redis (TTL segundos/minutos) / memória local + Firestore (sem IP ou geolocalização em texto puro) | Segundos a minutos (rate limit); último acesso sobrescrito |
| 8 | **Métricas de Uso Opcionais (GA4)** (`src/lib/analytics.ts`, `src/hooks/useCookieConsent.ts`) | Eventos agregados de navegação com `anonymize_ip: true` e sinais de anúncios bloqueados (`denied`) | Visitantes que optarem por "Aceitar" | Melhoria da experiência da plataforma | Consentimento prévio (Art. 7º, I) — **opt-in** | Google Analytics 4 (`G-3ZRNDZFYER`) | Conforme política do GA4; revogável a qualquer momento em `/cookies.html` |

---

## 2. Transferências Internacionais (Art. 33, LGPD · Res. CD/ANPD nº 19/2024 e nº 32/2026)

| Operador | Finalidade | Jurisdição Principal | Mecanismo / Salvaguarda |
|---|---|---|---|
| Google LLC (Firebase / GA4 / Drive) | Autenticação, métricas opt-in, arquivos públicos | EUA / UE | Cláusulas-Padrão Contratuais (DPA Google) + TLS/AES + Res. 32/2026 (UE) |
| Neon, Inc. | Banco PostgreSQL serverless | EUA / UE | DPA + TLS + criptografia de campo AES-256-GCM na aplicação |
| Vercel, Inc. | Hospedagem e funções serverless | EUA / Edge Global | DPA + HTTPS/HSTS + CSP |
| Upstash, Inc. | Redis efêmero para rate limiting | EUA / UE | DPA + dados efêmeros com TTL curto |
| NVIDIA NIM / Groq | Inferência da assistente AURA | EUA | API empresarial de inferência (sem venda/publicidade) |
| Resend | Envio de e-mails transacionais | EUA | DPA + TLS |
| Cloudflare, Inc. | Proteção de borda / Turnstile | EUA / Edge Global | DPA + Res. 32/2026 (UE quando aplicável) |

---

## 3. Controles Técnicos Implementados no Código

- **Criptografia de campo:** `api/_lib/cripto.js` usa `AES-256-GCM` com derivação `HKDF-SHA256` e `AAD` (usado para dados protegidos de usuários e mensagens Professor ↔ Aluno).
- **Minimização de dados (LGPD Art. 6º, III):** `api/registrar-acesso.js` não consulta serviços externos de geolocalização (`ipwho.is` removido) e não grava IP, latitude/longitude, cidade ou user-agent em texto puro no Firestore.
- **Consentimento de cookies sem dark patterns:** `src/components/home/CookieBanner.tsx` e `src/hooks/useCookieConsent.ts` mantêm `analytics_storage: "denied"`, `ad_storage: "denied"`, `ad_user_data: "denied"` e `ad_personalization: "denied"` por padrão até clique explícito em **Aceitar**, com botões **Recusar** e **Configurar** no primeiro nível.
- **Proteção de menores (Art. 14 + ECA Digital Lei nº 15.211/2025):** contas sem indexação pública, zero anúncios/perfilamento, comunicação restrita a turmas com professor autenticado e verificação de e-mail obrigatória no servidor.

---

## 4. Pendências Formais Antes de Publicação Definitiva (Ação do Controlador)

Os documentos oficiais [privacidade.html](../public/privacidade.html) e [cookies.html](../public/cookies.html) foram atualizados, mas **3 campos legais não existem no repositório** e precisam ser preenchidos com os dados reais do controlador antes de publicar em produção:

1. **Seção 01 de `public/privacidade.html`:** substituir `[PREENCHER: NOME DO RESPONSÁVEL OU RAZÃO SOCIAL]` e `[PREENCHER: CPF OU CNPJ, SE APLICÁVEL]`.
2. **Seções 01 e 21 de `public/privacidade.html`:** substituir `[PREENCHER: E-MAIL OFICIAL]` (ex.: `privacidade@educacube.online` ou e-mail institucional ativo).
3. **Seção 18 de `public/privacidade.html`:** substituir `[PREENCHER: NOME DO ENCARREGADO OU RESPONSÁVEL]` e `[PREENCHER: E-MAIL DE PRIVACIDADE]` conforme a **Resolução CD/ANPD nº 18/2024** (ou manter apenas o canal oficial de comunicação com titulares caso a operação se enquadre como agente de pequeno porte pela **Resolução CD/ANPD nº 2/2022, Art. 11**).
4. **Fluxo operacional DSAR (Art. 18 e 19):** garantir que o e-mail de privacidade seja monitorado para responder requisições gratuitas de titulares em até **15 dias corridos** (ou prazo aplicável a ATPP).
