-- EDUCACUBE — conversas privadas e mensagens cifradas entre Professor e Aluno.
-- Rodar DEPOIS de 001, 002 e 003.
-- Segurança:
--   1. Uma conversa existe apenas no contexto de uma turma onde o aluno tem matrícula ativa.
--   2. O corpo de toda mensagem é gravado CIFRADO (AES-256-GCM + AAD "mensagens.corpo:<conversa_id>").
--   3. Identidades vêm exclusivamente de firebase_uid validado pelo servidor (email_verified = true).

CREATE TABLE IF NOT EXISTS conversas (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  turma_id       uuid        NOT NULL REFERENCES turmas(id) ON DELETE CASCADE,
  professor_uid  text        NOT NULL,
  aluno_uid      text        NOT NULL,
  criada_em      timestamptz NOT NULL DEFAULT now(),
  ultima_msg_em  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (turma_id, aluno_uid)
);

CREATE INDEX IF NOT EXISTS conversas_professor_idx ON conversas (professor_uid, ultima_msg_em DESC);
CREATE INDEX IF NOT EXISTS conversas_aluno_idx     ON conversas (aluno_uid, ultima_msg_em DESC);

CREATE TABLE IF NOT EXISTS mensagens (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  conversa_id     uuid        NOT NULL REFERENCES conversas(id) ON DELETE CASCADE,
  remetente_uid   text        NOT NULL,
  remetente_papel text        NOT NULL CHECK (remetente_papel IN ('aluno', 'professor')),
  corpo_cifrado   text        NOT NULL CHECK (char_length(corpo_cifrado) BETWEEN 1 AND 12000),
  lida_em         timestamptz,
  criada_em       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS mensagens_conversa_criada_idx ON mensagens (conversa_id, criada_em ASC);
CREATE INDEX IF NOT EXISTS mensagens_nao_lidas_idx       ON mensagens (conversa_id, remetente_uid) WHERE lida_em IS NULL;
