import type { ComponentType } from "react";

import {
    IconAprendizagem,
    IconAura,
    IconBiblioteca,
    IconBncc,
    IconDiagnostico,
    IconIntervencao,
    IconMapa,
    IconPlanejamento,
} from "./icons";

export type ModuleId =
    | "diagnostico"
    | "bncc"
    | "planejamento"
    | "intervencao";

export type IconComponent = ComponentType<{ className?: string }>;

export type Action =
    | { kind: "module"; id: ModuleId; label: string }
    | { kind: "link"; href: string; label: string };

export const ROUTES = {
    login: "/login",
    aura: "/aura",
    biblioteca: "/biblioteca.html",
    atlas: "/atlas.html",
    privacidade: "/privacidade.html",
    cookies: "/cookies.html",
} as const;

export type Stage = {
    id: string;
    noun: string;
    verb: string;
    summary: string;
    detail: string;
    actions: Action[];
};

export const STAGES: Stage[] = [
    {
        id: "diagnostico",
        noun: "Diagnóstico",
        verb: "Diagnosticar",
        summary:
            "Registrar necessidades da turma, leitura prévia e lacunas de aprendizagem.",
        detail:
            "O trabalho começa pela observação real: o que a turma já domina e em qual habilidade encontra entrave.",
        actions: [
            {
                kind: "module",
                id: "diagnostico",
                label: "Abrir o Diagnóstico",
            },
        ],
    },
    {
        id: "planejamento",
        noun: "Planejamento",
        verb: "Planejar",
        summary:
            "Definir tema, ano escolar, objetivo e sequência da aula.",
        detail:
            "A necessidade observada vira um plano com tempo de abertura, atividade guiada e checagem de compreensão.",
        actions: [
            {
                kind: "module",
                id: "planejamento",
                label: "Abrir o Planejamento",
            },
        ],
    },
    {
        id: "conhecimento",
        noun: "Conhecimento",
        verb: "Fundamentar",
        summary:
            "Vincular habilidades da BNCC e consultar referências da biblioteca.",
        detail:
            "O plano parte dos códigos curriculares e do acervo de estudo da UNINTA, sem precisar alternar entre abas.",
        actions: [
            {
                kind: "module",
                id: "bncc",
                label: "Consultar a BNCC",
            },
            {
                kind: "link",
                href: ROUTES.biblioteca,
                label: "Biblioteca digital",
            },
        ],
    },
    {
        id: "intervencao",
        noun: "Intervenção",
        verb: "Intervir",
        summary:
            "Converter o planejamento em ações práticas para a sala de aula.",
        detail:
            "Com base na dificuldade identificada e no perfil da turma, o professor define estratégias de retomada e apoio.",
        actions: [
            {
                kind: "module",
                id: "intervencao",
                label: "Abrir a Intervenção",
            },
        ],
    },
    {
        id: "aprendizagem",
        noun: "Aprendizagem",
        verb: "Acompanhar",
        summary:
            "Revisar o resultado da aula e registrar o próximo ponto de partida.",
        detail:
            "O que funcionou ou exigiu reforço em sala alimenta o ciclo seguinte de avaliação e acompanhamento.",
        actions: [
            {
                kind: "link",
                href: ROUTES.atlas,
                label: "Mapa da aprendizagem",
            },
        ],
    },
];

export const AUDIENCE = [
    {
        title: "Professores da educação básica",
        text: "Para quem prepara aulas, consulta habilidades da BNCC, elabora avaliações e acompanha turmas todos os dias.",
    },
    {
        title: "Estudantes de licenciatura da UNINTA",
        text: "Para quem está no estágio supervisionado e precisa de estrutura para planejar, fundamentar e revisar a prática docente.",
    },
] as const;

export const PROBLEMS = [
    {
        problem: "Anotações de aula e diagnóstico em arquivos separados",
        answer: "Diagnóstico, planejamento e referências permanecem no mesmo ambiente e com a mesma estrutura.",
    },
    {
        problem: "Planos de aula montados do zero a cada semana",
        answer: "Tema, ano escolar, objetivo e sequência didática seguem um roteiro direto com tempo definido.",
    },
    {
        problem: "Busca lenta por códigos e habilidades da BNCC",
        answer: "A consulta curricular e a biblioteca digital ficam abertas ao lado do planejamento.",
    },
    {
        problem: "Intervenções sem ligação clara com a dificuldade observada",
        answer: "Cada proposta de apoio parte da necessidade registrada e do contexto específico da turma.",
    },
    {
        problem: "Estágio e docência sem registro contínuo",
        answer: "O que foi observado em sala segue para o próximo plano, em vez de se perder em anotações soltas.",
    },
    {
        problem: "Recursos espalhados em ferramentas sem conexão",
        answer: "Módulos, biblioteca digital, mapa da aprendizagem e AURA compartilham a mesma entrada.",
    },
] as const;

export type ModuleEntry = {
    id: ModuleId;
    numero: string;
    nome: string;
    etapa: string;
    descricao: string;
    funcao: string;
    Icone: IconComponent;
};

export const MODULES: ModuleEntry[] = [
    {
        id: "diagnostico",
        numero: "01",
        nome: "Diagnóstico",
        etapa: "Diagnosticar",
        descricao: "Leitura do processo de aprendizagem.",
        funcao: "Descreve a habilidade observada na turma ou no estudante antes de montar a aula.",
        Icone: IconDiagnostico,
    },
    {
        id: "planejamento",
        numero: "02",
        nome: "Planejamento",
        etapa: "Planejar",
        descricao: "Construção de planos de aula.",
        funcao: "Organiza tema, ano escolar, objetivo e etapas de tempo em um roteiro executável.",
        Icone: IconPlanejamento,
    },
    {
        id: "bncc",
        numero: "03",
        nome: "BNCC",
        etapa: "Fundamentar",
        descricao: "Consulta à base curricular.",
        funcao: "Localiza habilidades e objetos de conhecimento para alinhar objetivos e avaliação.",
        Icone: IconBncc,
    },
    {
        id: "intervencao",
        numero: "04",
        nome: "Intervenção",
        etapa: "Intervir",
        descricao: "Estratégias pedagógicas dirigidas.",
        funcao: "Define ações de retomada e apoio a partir da dificuldade registrada em sala.",
        Icone: IconIntervencao,
    },
];

export type SupportEntry = {
    numero: string;
    nome: string;
    etapa: string;
    descricao: string;
    funcao: string;
    href: string;
    cta: string;
    Icone: IconComponent;
};

export const SUPPORT_RESOURCES: SupportEntry[] = [
    {
        numero: "05",
        nome: "Biblioteca digital",
        etapa: "Fundamentar",
        descricao: "Referências e documentos para consulta.",
        funcao: "Reúne textos, autores e materiais de estudo que sustentam o planejamento.",
        href: ROUTES.biblioteca,
        cta: "Abrir a biblioteca",
        Icone: IconBiblioteca,
    },
    {
        numero: "06",
        nome: "Mapa da aprendizagem",
        etapa: "Acompanhar",
        descricao: "Visão contínua do percurso da turma.",
        funcao: "Ajuda a revisar o processo de aprendizagem após a aplicação em sala.",
        href: ROUTES.atlas,
        cta: "Explorar o mapa",
        Icone: IconMapa,
    },
    {
        numero: "07",
        nome: "AURA AI",
        etapa: "Todo o percurso",
        descricao: "Assistente pedagógica integrada.",
        funcao: "Estrutura rascunhos de planos, atividades e avaliações mantendo a decisão com o professor.",
        href: ROUTES.aura,
        cta: "Abrir a AURA",
        Icone: IconAura,
    },
];

export const AURA_HELPS = [
    "Organizar registros de diagnóstico por turma e série.",
    "Estruturar planos de aula vinculados a habilidades da BNCC.",
    "Gerar roteiros de avaliação com gabarito e sugestão de intervenção.",
] as const;

export const TEACHER_DECIDES = [
    "Define o ritmo, os exemplos e a abordagem adequada à turma.",
    "Revisa, adapta ou descarta qualquer trecho antes de usar em sala.",
    "Conduz a aula e avalia o retorno real dos estudantes.",
] as const;

export const EQUATION_TERMS = [
    {
        term: "BNCC",
        text: "Códigos, habilidades e competências do ano escolar.",
    },
    {
        term: "Referências",
        text: "Autores e materiais da biblioteca digital da UNINTA.",
    },
    {
        term: "Conhecimento",
        text: "Leitura pedagógica organizada para consulta rápida.",
    },
    {
        term: "Planejamento",
        text: "Objetivos, sequência didática e critérios de avaliação.",
    },
] as const;

export type EcoNode = {
    nome: string;
    papel: string;
    action: Action;
    Icone: IconComponent;
};

export const ECO_NODES: EcoNode[] = [
    {
        nome: "Diagnóstico",
        papel: "Diagnosticar",
        action: { kind: "module", id: "diagnostico", label: "Abrir o Diagnóstico" },
        Icone: IconDiagnostico,
    },
    {
        nome: "Planejamento",
        papel: "Planejar",
        action: { kind: "module", id: "planejamento", label: "Abrir o Planejamento" },
        Icone: IconPlanejamento,
    },
    {
        nome: "BNCC",
        papel: "Fundamentar",
        action: { kind: "module", id: "bncc", label: "Consultar a BNCC" },
        Icone: IconBncc,
    },
    {
        nome: "Biblioteca",
        papel: "Fundamentar",
        action: { kind: "link", href: ROUTES.biblioteca, label: "Abrir a biblioteca" },
        Icone: IconBiblioteca,
    },
    {
        nome: "AURA",
        papel: "Apoiar",
        action: { kind: "link", href: ROUTES.aura, label: "Abrir a AURA" },
        Icone: IconAura,
    },
    {
        nome: "Intervenção",
        papel: "Intervir",
        action: { kind: "module", id: "intervencao", label: "Abrir a Intervenção" },
        Icone: IconIntervencao,
    },
    {
        nome: "Aprendizagem",
        papel: "Acompanhar",
        action: { kind: "link", href: ROUTES.atlas, label: "Explorar o mapa da aprendizagem" },
        Icone: IconAprendizagem,
    },
];
