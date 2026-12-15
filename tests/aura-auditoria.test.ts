import test from "node:test";
import assert from "node:assert/strict";
import {
  auditarDocumentoAura,
  construirDiretrizAuditoriaExterna,
  ehPedidoAuditoriaDocumentoExterno,
  precisaAutocorrecao,
} from "../src/lib/aura-auditoria.ts";

test("auditarDocumentoAura aprova prova completa com BNCC, alternativas e gabarito 1:1", () => {
  const prova = `# Avaliação de Pedagogia — Construtivismo
Disciplina: Pedagogia · Turma: 3º semestre · Tempo previsto: 50 minutos · Habilidade BNCC: EF05LP01
Instruções: Leia atentamente cada questão antes de marcar a alternativa correta.

1. Qual conceito define a zona entre o desenvolvimento real e potencial em Vygotsky?
a) Assimilação
b) Zona de Desenvolvimento Proximal
c) Acomodação
d) Equilibração

2. Para Piaget, a adaptação cognitiva ocorre por meio de:
a) Reforço positivo e punição
b) Assimilação e acomodação
c) Repetição mecânica
d) Memorização isolada

3. Na pedagogia de Paulo Freire, a educação problematizadora opõe-se à:
a) Educação bancária
b) Aprendizagem significativa
c) Mediação simbólica
d) Avaliação formativa

## Gabarito
1. b) A Zona de Desenvolvimento Proximal (ZDP) representa o espaço em que a mediação docente impulsiona o aprendizado.
2. b) Piaget descreve a adaptação como equilíbrio dinâmico entre assimilação de novos dados e acomodação de esquemas.
3. a) Paulo Freire critica a educação bancária baseada apenas na deposição passiva de conteúdos.`;

  const relatorio = auditarDocumentoAura(prova, "prova");
  assert.equal(relatorio.nivel, "aprovado");
  assert.equal(relatorio.pontuacao, 100);
  assert.equal(relatorio.metricas.questoes, 3);
  assert.equal(relatorio.metricas.respostasGabarito, 3);
  assert.equal(relatorio.metricas.temBncc, true);
  assert.equal(relatorio.promptCorrecao, null);
});

test("auditarDocumentoAura detecta salto na numeração e gabarito incompleto", () => {
  const provaComFalha = `# Prova de História
1. Pergunta um?
a) Opção A
b) Opção B
c) Opção C
d) Opção D

3. Pergunta três (pulou a dois)?
a) Opção A
b) Opção B
c) Opção C
d) Opção D

## Gabarito
1. a)`;

  const relatorio = auditarDocumentoAura(provaComFalha, "prova");
  assert.equal(relatorio.nivel, "atencao");
  const num = relatorio.itens.find((i) => i.id === "numeracao");
  const gab = relatorio.itens.find((i) => i.id === "gabarito");
  assert.equal(num?.status, "erro");
  assert.equal(gab?.status, "erro");
  assert.ok(relatorio.promptCorrecao && relatorio.promptCorrecao.includes("sequencial"));
});

test("auditarDocumentoAura detecta plano de aula completo e placeholders vazados", () => {
  const planoComPlaceholder = `# Plano de Aula — Alfabetização
## Objetivos
Desenvolver a leitura inicial alinhada à BNCC (EF01LP05).
## Metodologia
Roda de conversa e leitura compartilhada [inserir texto aqui].
## Avaliação
Observação formativa dos avanços de leitura.`;

  const relatorio = auditarDocumentoAura(planoComPlaceholder, "plano");
  const hig = relatorio.itens.find((i) => i.id === "higienizacao");
  assert.equal(hig?.status, "erro");
  assert.ok(relatorio.promptCorrecao);
  assert.equal(precisaAutocorrecao(relatorio), true);
});

test("auditoria externa detecta prova anexada e gera diretriz com pontos críticos", () => {
  const provaExternaComErros = `PROVA DE CIÊNCIAS - 7º ANO
1. O que é fotossíntese?
a) Processo de respiração
b) Produção de glicose com luz solar
c) Digestão celular

3. Qual organela realiza a fotossíntese?
a) Mitocôndria
b) Cloroplasto
c) Ribossomo`;

  const anexos = [{ nome: "prova-ciencias-7ano.pdf", texto: provaExternaComErros }];
  assert.equal(ehPedidoAuditoriaDocumentoExterno("melhore esta prova", anexos), true);
  assert.equal(ehPedidoAuditoriaDocumentoExterno("", anexos), true);

  const diretriz = construirDiretrizAuditoriaExterna(anexos);
  assert.ok(diretriz.includes("[AUDITORIA DE DOCUMENTO EXTERNO ENVIADO PELO USUÁRIO]"));
  assert.ok(diretriz.includes("prova-ciencias-7ano.pdf"));
  assert.ok(diretriz.includes("Resumo da Auditoria e Melhorias Aplicadas"));
});

test("auditarDocumentoAura reconhece Questão 1 em negrito/heading e 10 questões com 40 alternativas (100/100)", () => {
  const blocos = Array.from({ length: 10 }, (_, idx) => {
    const n = idx + 1;
    return `### **Questão ${n}**
Enunciado claro da questão número ${n} sobre desenvolvimento infantil.
a) Alternativa A da questão ${n}
b) Alternativa B da questão ${n}
c) Alternativa C da questão ${n}
d) Alternativa D da questão ${n}`;
  }).join("\n\n");

  const gabarito = Array.from({ length: 10 }, (_, idx) => {
    const n = idx + 1;
    return `**Questão ${n}** — Alternativa b) Justificativa pedagógica clara e objetiva.`;
  }).join("\n");

  const prova = `# Avaliação de Pedagogia — Ensino Superior
Disciplina: Psicologia da Educação · 3º Semestre · Tempo previsto: 60 min
Instruções: Leia atentamente cada questão.
Objetivos de aprendizagem: Avaliar a compreensão das teorias do desenvolvimento.

${blocos}

## Gabarito
${gabarito}`;

  const relatorio = auditarDocumentoAura(prova, "prova");
  assert.equal(relatorio.metricas.questoes, 10);
  assert.equal(relatorio.metricas.respostasGabarito, 10);
  assert.equal(relatorio.pontuacao, 100);
  assert.equal(relatorio.nivel, "aprovado");
});
