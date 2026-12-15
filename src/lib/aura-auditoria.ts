import type { TipoDocumento } from "./aura-documento";

const GABARITO_HEADER_RE =
  /^\s*(?:#{1,6}\s*|\*\*\s*)(?:gabarito|respostas?|resolu[cç][aã]o)\b/im;

function dividirGabarito(conteudo: string): { questoes: string; gabarito: string | null } {
  const texto = (conteudo || "").replace(/\r\n/g, "\n");
  const match = GABARITO_HEADER_RE.exec(texto);
  if (!match || match.index === undefined) {
    return { questoes: texto, gabarito: null };
  }
  return {
    questoes: texto.slice(0, match.index).trim(),
    gabarito: texto.slice(match.index).trim(),
  };
}

function inferirTipoDocumento(conteudo: string): TipoDocumento {
  const inicio = (conteudo || "").slice(0, 400).toLowerCase();
  if (/\b(prova|avalia[cç][aã]o|simulado|teste)\b/.test(inicio)) return "prova";
  if (/\b(lista de exerc[ií]cios|exerc[ií]cios|question[aá]rio)\b/.test(inicio)) return "exercicios";
  if (/\bplano de aula\b|\bplano de ensino\b|\bsequ[eê]ncia did[aá]tica\b/.test(inicio)) return "plano";
  if (/\b(material|apostila|resumo|roteiro|guia de estudo)\b/.test(inicio)) return "material";
  return "documento";
}

export type StatusAuditoriaItem = "ok" | "aviso" | "erro";

export interface ItemAuditoria {
  id: string;
  titulo: string;
  status: StatusAuditoriaItem;
  detalhe: string;
  sugestaoCorrecao?: string;
}

export interface RelatorioAuditoriaDocumento {
  tipo: TipoDocumento;
  pontuacao: number;
  nivel: "aprovado" | "revisar" | "atencao";
  resumo: string;
  metricas: {
    questoes: number;
    respostasGabarito: number;
    palavras: number;
    temBncc: boolean;
  };
  itens: ItemAuditoria[];
  promptCorrecao: string | null;
}

function extrairNumerosQuestoes(texto: string): number[] {
  // Aceita todos os formatos comuns em Markdown:
  // "1. ...", "1) ...", "**1.** ...", "### Questão 1", "**Questão 01**", "Questão 1 — ...", "Questão 1 (2 pts)"
  const regexQuestaoExplicita =
    /^\s*(?:[-*]\s*)?(?:#{1,6}\s*)?(?:\*{1,2}|_{1,2})?\s*quest[aã]o\s*0?(\d{1,2})\b/gim;
  const regexNumerada =
    /^\s*(?:[-*]\s*)?(?:#{1,6}\s*)?(?:\*{1,2})?\s*0?(\d{1,2})\s*(?:\*{1,2})?\s*[.):\-–—]\s*\S/gim;

  const numsExplicita: number[] = [];
  let match: RegExpExecArray | null;
  while ((match = regexQuestaoExplicita.exec(texto)) !== null) {
    const n = Number(match[1]);
    if (Number.isFinite(n) && n > 0 && n <= 99) {
      numsExplicita.push(n);
    }
  }
  if (numsExplicita.length > 0) return numsExplicita;

  const nums: number[] = [];
  while ((match = regexNumerada.exec(texto)) !== null) {
    const n = Number(match[1]);
    if (Number.isFinite(n) && n > 0 && n <= 99) {
      nums.push(n);
    }
  }
  return nums;
}

function verificarSequencia(nums: number[]): { saltos: number[]; duplicadas: number[] } {
  const vistos = new Set<number>();
  const duplicadas = new Set<number>();
  for (const n of nums) {
    if (vistos.has(n)) duplicadas.add(n);
    vistos.add(n);
  }
  const unicos = Array.from(vistos).sort((a, b) => a - b);
  const saltos: number[] = [];
  if (unicos.length > 0) {
    const max = unicos[unicos.length - 1];
    for (let i = 1; i <= max; i++) {
      if (!vistos.has(i)) saltos.push(i);
    }
  }
  return { saltos, duplicadas: Array.from(duplicadas) };
}

function contarRespostasNoGabarito(gabarito: string): number {
  const linhas = gabarito.split("\n");
  let total = 0;
  for (const linha of linhas) {
    if (
      /^\s*(?:[-*]\s*)?(?:#{1,6}\s*)?(?:\*{1,2})?\s*(?:quest[aã]o\s*)?0?\d{1,2}\b(?:\s*(?:\*{1,2})?\s*[.):\-–—]|\s*\*{1,2}\s*$|\s+[-–—])/i.test(
        linha
      ) ||
      /^\s*\|\s*0?\d{1,2}\s*\|/.test(linha)
    ) {
      total += 1;
    }
  }
  return total;
}

function temPlaceholderOuVazamento(texto: string): boolean {
  return (
    /<think>|<\/think>/i.test(texto) ||
    /\[\s*(?:inserir|colocar|escrever|nome d[oa]|data|escola|todo|pendente)[^\]]*\]/i.test(
      texto
    ) ||
    /\blorem ipsum\b|\bTODO:\b/i.test(texto)
  );
}

function detectarAlinhamentoPedagogico(texto: string): { ok: boolean; detalhe: string } {
  const temCodigoBncc = /\b(?:EI\d{2}[A-Z]{2}\d{2}|EF\d{2}[A-Z]{2}\d{2}|EM13[A-Z]{3}\d{3})\b/.test(
    texto
  );
  if (temCodigoBncc) {
    return {
      ok: true,
      detalhe: "Códigos explícitos de habilidades da BNCC presentes no documento.",
    };
  }
  if (/\bbncc\b/i.test(texto)) {
    return {
      ok: true,
      detalhe: "Referência a habilidades ou diretrizes da BNCC detectada.",
    };
  }
  const ehSuperior =
    /\b(ensino\s+superior|gradua[cç][aã]o|p[oó]s-gradua[cç][aã]o|licenciatura|bacharelado|semestre|faculdade|universit[aá]ri[oa]|dcn|diretrizes\s+curriculares)\b/i.test(
      texto
    );
  const temCompetenciaOuObjetivo =
    /\b(objetivos?\s+de\s+aprendizagem|compet[eê]ncias?|habilidades?\s+avaliadas?|diretrizes\s+curriculares|dcn)\b/i.test(
      texto
    );
  if (ehSuperior && temCompetenciaOuObjetivo) {
    return {
      ok: true,
      detalhe: "Alinhamento pedagógico de Ensino Superior (competências/objetivos) presente.",
    };
  }
  return {
    ok: false,
    detalhe: "Sem referência explícita a códigos/habilidades da BNCC.",
  };
}

function detectarBncc(texto: string): boolean {
  return detectarAlinhamentoPedagogico(texto).ok;
}

function auditarProvaOuExercicios(
  conteudo: string,
  tipo: TipoDocumento
): Omit<RelatorioAuditoriaDocumento, "pontuacao" | "nivel" | "resumo" | "promptCorrecao"> {
  const { questoes: corpoQuestoes, gabarito } = dividirGabarito(conteudo);
  const textoQuestoes = corpoQuestoes || conteudo;
  const numsQuestoes = extrairNumerosQuestoes(textoQuestoes);
  const { saltos, duplicadas } = verificarSequencia(numsQuestoes);
  const totalQuestoes = new Set(numsQuestoes).size;
  const respostasGabarito = gabarito ? contarRespostasNoGabarito(gabarito) : 0;
  const palavras = conteudo.trim().split(/\s+/).filter(Boolean).length;
  const temBncc = detectarBncc(conteudo);

  const itens: ItemAuditoria[] = [];

  // 1. Cabeçalho e instruções
  const temTitulo = /^\s{0,3}#{1,3}\s+\S+/m.test(conteudo);
  const temInstrucoes = /instru[cç][oõ]es|orienta[cç][oõ]es|leia\s+atentamente|tempo\s+previsto|valor|pontua[cç][aã]o|disciplina|turma/i.test(
    conteudo.slice(0, 900)
  );
  itens.push({
    id: "cabecalho",
    titulo: "Cabeçalho e orientações ao aluno",
    status: temTitulo && temInstrucoes ? "ok" : temTitulo ? "aviso" : "erro",
    detalhe:
      temTitulo && temInstrucoes
        ? "Título e orientações iniciais presentes."
        : temTitulo
          ? "Há título, mas faltam instruções iniciais (disciplina, tempo ou orientações)."
          : "Documento sem título principal estruturado.",
    sugestaoCorrecao:
      temTitulo && temInstrucoes
        ? undefined
        : "Adicione um cabeçalho limpo com título, disciplina/nível e breves instruções ao aluno antes da questão 1.",
  });

  // 2. Numeração e integridade das questões
  if (totalQuestoes === 0) {
    itens.push({
      id: "numeracao",
      titulo: "Numeração das questões",
      status: "erro",
      detalhe: "Nenhuma questão numerada foi detectada no corpo do documento.",
      sugestaoCorrecao: "Numere todas as questões de forma sequencial (1., 2., 3., ...).",
    });
  } else if (saltos.length > 0 || duplicadas.length > 0) {
    const partes: string[] = [];
    if (saltos.length > 0) partes.push(`números pulados: ${saltos.join(", ")}`);
    if (duplicadas.length > 0) partes.push(`números repetidos: ${duplicadas.join(", ")}`);
    itens.push({
      id: "numeracao",
      titulo: "Sequência numérica das questões",
      status: "erro",
      detalhe: `${totalQuestoes} questões detectadas com falha na ordem (${partes.join("; ")}).`,
      sugestaoCorrecao: `Corrija a numeração das questões para ficar estritamente sequencial de 1 a ${totalQuestoes}, sem saltos ou duplicações.`,
    });
  } else {
    itens.push({
      id: "numeracao",
      titulo: "Sequência numérica das questões",
      status: "ok",
      detalhe: `${totalQuestoes} questões numeradas em ordem contínua (1 a ${totalQuestoes}).`,
    });
  }

  // 3. Alternativas (quando houver múltipla escolha)
  const alternativas =
    textoQuestoes.match(/^\s*(?:[-*]\s*)?(?:\*{1,2})?\(?([a-e])\s*[.)]\s*(?:\*{1,2})?\s*\S/gim) ||
    [];
  if (alternativas.length > 0) {
    const porQuestao = totalQuestoes > 0 ? alternativas.length / totalQuestoes : 0;
    const balanceado = porQuestao >= 3.5 && porQuestao <= 5.5;
    itens.push({
      id: "alternativas",
      titulo: "Estrutura das alternativas",
      status: balanceado ? "ok" : "aviso",
      detalhe: balanceado
        ? `${alternativas.length} alternativas distribuídas de forma equilibrada (~${Math.round(porQuestao)} por questão).`
        : `${alternativas.length} alternativas detectadas para ${totalQuestoes} questões — verifique se alguma questão ficou incompleta.`,
      sugestaoCorrecao: balanceado
        ? undefined
        : "Padronize todas as questões de múltipla escolha com exatamente 4 ou 5 alternativas (a até d/e).",
    });
  }

  // 4. Gabarito e correspondência 1:1
  if (!gabarito) {
    itens.push({
      id: "gabarito",
      titulo: "Seção de gabarito",
      status: "aviso",
      detalhe: "Nenhuma seção de gabarito separada foi encontrada.",
      sugestaoCorrecao:
        "Adicione uma seção final '## Gabarito' separada com a resposta correta e breve justificativa para cada questão.",
    });
  } else if (totalQuestoes > 0 && respostasGabarito < totalQuestoes) {
    itens.push({
      id: "gabarito",
      titulo: "Correspondência do gabarito",
      status: "erro",
      detalhe: `O gabarito lista ${respostasGabarito} resposta(s) para ${totalQuestoes} questões.`,
      sugestaoCorrecao: `Complete a seção de Gabarito garantindo exatamente ${totalQuestoes} respostas numeradas (1 a ${totalQuestoes}), uma para cada questão.`,
    });
  } else {
    const comentado = gabarito.length > Math.max(180, totalQuestoes * 45);
    itens.push({
      id: "gabarito",
      titulo: "Integridade do gabarito",
      status: "ok",
      detalhe: comentado
        ? `Gabarito comentado separado com ${respostasGabarito || totalQuestoes} respostas conferidas.`
        : `Gabarito separado presente com ${respostasGabarito || totalQuestoes} respostas.`,
    });
  }

  // 5. Alinhamento pedagógico / BNCC
  const alinhamento = detectarAlinhamentoPedagogico(conteudo);
  itens.push({
    id: "pedagogico",
    titulo: "Alinhamento pedagógico / BNCC",
    status: alinhamento.ok ? "ok" : "aviso",
    detalhe: alinhamento.detalhe,
    sugestaoCorrecao: alinhamento.ok
      ? undefined
      : "Inclua no cabeçalho ou no gabarito os códigos/habilidades da BNCC trabalhadas nas questões (ou competências/DCN no Ensino Superior).",
  });

  // 6. Higienização / Placeholders
  const temLixo = temPlaceholderOuVazamento(conteudo);
  itens.push({
    id: "higienizacao",
    titulo: "Pronto para impressão / uso",
    status: temLixo ? "erro" : "ok",
    detalhe: temLixo
      ? "Detectados marcações temporárias, placeholders ou blocos de raciocínio vazados."
      : "Texto limpo, sem placeholders inacabados ou tags internas.",
    sugestaoCorrecao: temLixo
      ? "Remova qualquer placeholder (ex.: [inserir...]) ou marcação interna e entregue o texto pronto para uso."
      : undefined,
  });

  return {
    tipo,
    metricas: {
      questoes: totalQuestoes,
      respostasGabarito,
      palavras,
      temBncc,
    },
    itens,
  };
}

function auditarPlanoOuMaterial(
  conteudo: string,
  tipo: TipoDocumento
): Omit<RelatorioAuditoriaDocumento, "pontuacao" | "nivel" | "resumo" | "promptCorrecao"> {
  const palavras = conteudo.trim().split(/\s+/).filter(Boolean).length;
  const temBncc = detectarBncc(conteudo);
  const secoes = (conteudo.match(/^\s{0,3}#{1,3}\s+\S+/gm) || []).length;
  const temObjetivos = /objetivos?|habilidades?|compet[eê]ncias?/i.test(conteudo);
  const temMetodologia = /metodologia|desenvolvimento|etapas?|atividades?|procedimentos?|sequ[eê]ncia/i.test(
    conteudo
  );
  const temAvaliacao = /avalia[cç][aã]o|crit[eé]rios?|rubrica|refer[eê]ncias?|recursos?/i.test(
    conteudo
  );
  const temLixo = temPlaceholderOuVazamento(conteudo);

  const itens: ItemAuditoria[] = [
    {
      id: "estrutura",
      titulo: "Estrutura em seções",
      status: secoes >= 3 ? "ok" : "aviso",
      detalhe:
        secoes >= 3
          ? `${secoes} seções organizadas com hierarquia clara.`
          : `Apenas ${secoes} seção(ões) detectada(s); dividir em blocos melhora a leitura.`,
      sugestaoCorrecao:
        secoes >= 3
          ? undefined
          : "Organize o documento em seções claras com subtítulos (Objetivos, Desenvolvimento, Recursos e Avaliação).",
    },
    {
      id: "objetivos",
      titulo: "Objetivos de aprendizagem",
      status: temObjetivos ? "ok" : "erro",
      detalhe: temObjetivos
        ? "Objetivos ou competências pedagógicas definidos."
        : "Não foram identificados objetivos de aprendizagem explícitos.",
      sugestaoCorrecao: temObjetivos
        ? undefined
        : "Inclua uma seção de Objetivos de Aprendizagem claros e mensuráveis.",
    },
    {
      id: "metodologia",
      titulo: "Desenvolvimento e metodologia",
      status: temMetodologia ? "ok" : "aviso",
      detalhe: temMetodologia
        ? "Etapas didáticas e abordagem pedagógica presentes."
        : "Detalhe melhor as etapas ou metodologia de condução.",
      sugestaoCorrecao: temMetodologia
        ? undefined
        : "Adicione o passo a passo metodológico com estimativa de tempo para cada etapa.",
    },
    {
      id: "avaliacao",
      titulo: "Avaliação e recursos",
      status: temAvaliacao ? "ok" : "aviso",
      detalhe: temAvaliacao
        ? "Critérios de avaliação, recursos ou referências incluídos."
        : "Faltam critérios de avaliação ou lista de recursos didáticos.",
      sugestaoCorrecao: temAvaliacao
        ? undefined
        : "Inclua os recursos necessários e critérios objetivos de avaliação da aprendizagem.",
    },
    {
      id: "bncc",
      titulo: "Alinhamento BNCC",
      status: temBncc ? "ok" : "aviso",
      detalhe: temBncc
        ? "Códigos ou diretrizes da BNCC identificados."
        : "Sem menção explícita a habilidades da BNCC.",
      sugestaoCorrecao: temBncc
        ? undefined
        : "Relacione o conteúdo às habilidades correspondentes da BNCC.",
    },
    {
      id: "higienizacao",
      titulo: "Pronto para uso",
      status: temLixo ? "erro" : "ok",
      detalhe: temLixo
        ? "Detectados placeholders ou marcações inacabadas."
        : "Texto limpo e pronto para exportação em PDF.",
      sugestaoCorrecao: temLixo
        ? "Remova placeholders ou tags inacabadas e entregue o texto final completo."
        : undefined,
    },
  ];

  return {
    tipo,
    metricas: {
      questoes: 0,
      respostasGabarito: 0,
      palavras,
      temBncc,
    },
    itens,
  };
}

export function auditarDocumentoAura(
  conteudo: string,
  tipoInformado?: TipoDocumento
): RelatorioAuditoriaDocumento {
  const tipo: TipoDocumento = tipoInformado || inferirTipoDocumento(conteudo);

  const base =
    tipo === "prova" || tipo === "exercicios"
      ? auditarProvaOuExercicios(conteudo, tipo)
      : auditarPlanoOuMaterial(conteudo, tipo);

  const pesos = base.itens.length || 1;
  const soma = base.itens.reduce((acc, item) => {
    if (item.status === "ok") return acc + 1;
    if (item.status === "aviso") return acc + 0.55;
    return acc;
  }, 0);

  const pontuacao = Math.round((soma / pesos) * 100);
  const erros = base.itens.filter((i) => i.status === "erro");
  const avisos = base.itens.filter((i) => i.status === "aviso");

  const nivel: RelatorioAuditoriaDocumento["nivel"] =
    erros.length > 0 || pontuacao < 65
      ? "atencao"
      : avisos.length > 0 || pontuacao < 90
        ? "revisar"
        : "aprovado";

  const resumo =
    nivel === "aprovado"
      ? "Documento auditado e pronto para aplicar ou exportar em PDF."
      : erros.length > 0
        ? `${erros.length} ponto(s) crítico(s) encontrado(s) na auditoria.`
        : `${avisos.length} ponto(s) de melhoria sugerido(s) pela auditoria.`;

  const sugestoes = base.itens
    .map((i) => i.sugestaoCorrecao)
    .filter((s): s is string => Boolean(s));

  const promptCorrecao =
    sugestoes.length > 0
      ? `Revise e corrija o documento seguindo exatamente esta auditoria:\n${sugestoes
          .map((s, idx) => `${idx + 1}. ${s}`)
          .join("\n")}\nEntregue o documento completo já corrigido.`
      : null;

  return {
    ...base,
    pontuacao,
    nivel,
    resumo,
    promptCorrecao,
  };
}

export interface AnexoParaAuditoria {
  nome: string;
  texto: string;
}

const VERBOS_AUDITORIA_EXTERNA_RE =
  /\b(audit\w*|melhor\w*|corrig\w*|revis\w*|refaz\w*|refa[çc]a|recri\w*|aprimor\w*|otimiz\w*|analis\w*|reestrutur\w*|consert\w*|enrique[çc]\w*)\b/i;

const CABECALHO_DOCUMENTO_EXTERNO_RE =
  /\b(prova|avalia[çc][ãa]o|simulado|plano de aula|plano de ensino|sequ[êe]ncia did[áa]tica|lista de exerc[íi]cios|question[áa]rio|gabarito|quest[ãa]o\s*1)\b/i;

/**
 * Decide se um documento gerado pela própria AURA precisa passar pelo loop
 * silencioso de autocorreção antes de ser exibido ao usuário.
 */
export function precisaAutocorrecao(relatorio: RelatorioAuditoriaDocumento): boolean {
  if (!relatorio.promptCorrecao) return false;
  const temErroCritico = relatorio.itens.some((item) => item.status === "erro");
  return temErroCritico || relatorio.pontuacao < 85;
}

/**
 * Detecta quando o usuário enviou um documento externo (PDF, DOCX, etc.) para a
 * AURA auditar, corrigir falhas e recriar uma versão superior.
 */
export function ehPedidoAuditoriaDocumentoExterno(
  prompt: string,
  anexos: AnexoParaAuditoria[]
): boolean {
  const validos = anexos.filter((a) => a && typeof a.texto === "string" && a.texto.trim().length >= 80);
  if (validos.length === 0) return false;

  const textoPrompt = (prompt || "").trim();
  if (VERBOS_AUDITORIA_EXTERNA_RE.test(textoPrompt)) {
    return true;
  }

  // Mesmo com prompt curto ou vazio, se o arquivo enviado é uma prova/plano/lista,
  // ativa o modo de auditoria externa automaticamente.
  return validos.some((anexo) => {
    const inicio = anexo.texto.slice(0, 800);
    if (CABECALHO_DOCUMENTO_EXTERNO_RE.test(inicio)) return true;
    return auditarDocumentoAura(anexo.texto).metricas.questoes >= 2;
  });
}

/**
 * Audita os documentos externos anexados e gera uma diretriz estruturada para
 * que a AURA corrija todos os erros encontrados e entregue uma versão superior.
 */
export function construirDiretrizAuditoriaExterna(anexos: AnexoParaAuditoria[]): string {
  const validos = anexos.filter((a) => a && typeof a.texto === "string" && a.texto.trim().length >= 80);
  if (validos.length === 0) return "";

  const blocos: string[] = [];

  for (const anexo of validos.slice(0, 3)) {
    const rel = auditarDocumentoAura(anexo.texto);
    const problemas = rel.itens
      .filter((i) => i.status !== "ok")
      .map((i) => `- [${i.status.toUpperCase()}] ${i.titulo}: ${i.detalhe}`);

    blocos.push(
      [
        `Arquivo externo analisado: "${anexo.nome}" (tipo detectado: ${rel.tipo}, nota estrutural inicial: ${rel.pontuacao}/100, ${rel.metricas.questoes} questão(ões), ${rel.metricas.respostasGabarito} resposta(s) no gabarito).`,
        problemas.length > 0
          ? `Pontos críticos detectados na auditoria inicial:\n${problemas.join("\n")}`
          : "Estrutura inicial íntegra; realize auditoria pedagógica profunda (clareza, rigor conceitual, nível cognitivo e alinhamento BNCC).",
      ].join("\n")
    );
  }

  return [
    "",
    "",
    "[AUDITORIA DE DOCUMENTO EXTERNO ENVIADO PELO USUÁRIO]",
    blocos.join("\n\n"),
    "",
    "TAREFA OBRIGATÓRIA:",
    "1. Analise criticamente o documento externo anexado (numeração, clareza dos enunciados, qualidade dos distratores/alternativas, correção factual do gabarito e alinhamento à BNCC).",
    "2. Recrie e entregue uma VERSÃO COMPLETA, CORRIGIDA E APRIMORADA do documento pronta para impressão em PDF, mantendo o tema/objetivo original mas corrigindo todos os erros estruturais e pedagógicos (numeração contínua 1..N, gabarito 1:1 completo e conferido, cabeçalho institucional, códigos BNCC pertinentes e zero placeholders).",
    "3. Ao final (após o gabarito), inclua uma seção curta '## Resumo da Auditoria e Melhorias Aplicadas' explicando exatamente quais erros do arquivo original foram corrigidos.",
  ].join("\n");
}
