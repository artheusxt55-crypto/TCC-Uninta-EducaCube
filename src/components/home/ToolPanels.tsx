import { useEffect, useId, useState } from "react";
import type { ReactNode } from "react";

import { ROUTES, type ModuleId } from "./content";

type Resultados = {
    diagnostico?: string;
    bncc?: string;
    planejamento?: string;
    intervencao?: string;
};

type Erros = Partial<Record<ModuleId, string>>;

type ToolPanelsProps = {
    activeModule: ModuleId | null;
    onClose: () => void;
};

const SERIES = Array.from({ length: 9 }, (_, index) => index + 1);

function SerieOptions() {
    return (
        <>
            {SERIES.map((serie) => (
                <option key={serie} value={`${serie}º Ano`}>{serie}º Ano</option>
            ))}
        </>
    );
}

function Panel({
    active,
    eyebrow,
    title,
    subtitle,
    onClose,
    children,
}: {
    active: boolean;
    eyebrow: string;
    title: string;
    subtitle: string;
    onClose: () => void;
    children: ReactNode;
}) {
    return (
        <div className={`tool-panel ${active ? "active" : ""}`}>
            <div className="tool-header">
                <div>
                    <p className="module-eyebrow">{eyebrow}</p>

                    <h3>{title}</h3>

                    <p>{subtitle}</p>
                </div>

                <button
                    type="button"
                    className="close-tool"
                    onClick={onClose}
                    aria-label="Fechar"
                >
                    ×
                </button>
            </div>

            {children}
        </div>
    );
}

function PreviewResult({
    label,
    text,
}: {
    label: string;
    text: string;
}) {
    return (
        <div className="result-box" aria-live="polite">
            <strong>{label}</strong>
            <p>{text}</p>
            <a className="tool-aura-link" href={ROUTES.aura}>
                Aprofundar e gerar documento completo na AURA →
            </a>
        </div>
    );
}

export default function ToolPanels({
    activeModule,
    onClose,
}: ToolPanelsProps) {
    const uid = useId();

    const [diagSerie, setDiagSerie] = useState("6º Ano");
    const [diagComponente, setDiagComponente] = useState("Língua Portuguesa");
    const [diagDescricao, setDiagDescricao] = useState("");
    const [buscaBNCC, setBuscaBNCC] = useState("");
    const [temaPlano, setTemaPlano] = useState("");
    const [planoSerie, setPlanoSerie] = useState("6º Ano");
    const [objetivoPlano, setObjetivoPlano] = useState("");
    const [necessidadeIntervencao, setNecessidadeIntervencao] =
        useState("");
    const [contextoIntervencao, setContextoIntervencao] =
        useState("");
    const [resultado, setResultado] = useState<Resultados>({});
    const [erros, setErros] = useState<Erros>({});

    useEffect(() => {
        setErros({});
    }, [activeModule]);

    const limparErro = (modulo: ModuleId) => {
        setErros((prev) => (prev[modulo] ? { ...prev, [modulo]: undefined } : prev));
    };

    const executarDiagnostico = () => {
        const desc = diagDescricao.trim();
        if (!desc) {
            setErros((prev) => ({
                ...prev,
                diagnostico: "Descreva a habilidade ou necessidade observada antes de analisar.",
            }));
            return;
        }

        limparErro("diagnostico");
        setResultado((prev) => ({
            ...prev,
            diagnostico: `Prévia para ${diagComponente} (${diagSerie}): 1) Verifique conhecimentos prévios ligados a "${desc}"; 2) Proponha uma atividade diagnóstica curta com retorno imediato; 3) Agrupe os estudantes por nível de consolidação para orientar a próxima etapa.`,
        }));
    };

    const consultarBNCC = () => {
        const termo = buscaBNCC.trim();
        if (!termo) {
            setErros((prev) => ({
                ...prev,
                bncc: "Informe uma habilidade, código ou palavra-chave para consultar.",
            }));
            return;
        }

        limparErro("bncc");
        setResultado((prev) => ({
            ...prev,
            bncc: `Recorte sugerido para "${termo}": organize a busca combinando objeto de conhecimento, ano escolar e habilidade cognitiva esperada (compreender, analisar, aplicar) para alinhar objetivos e avaliação.`,
        }));
    };

    const gerarPlano = () => {
        const tema = temaPlano.trim();
        const objetivo = objetivoPlano.trim();
        if (!tema || !objetivo) {
            setErros((prev) => ({
                ...prev,
                planejamento: "Preencha o tema e o objetivo de aprendizagem para montar o roteiro.",
            }));
            return;
        }

        limparErro("planejamento");
        setResultado((prev) => ({
            ...prev,
            planejamento: `Roteiro inicial — ${tema} (${planoSerie}): • Abertura (10 min): contextualização e sondagem prévia; • Desenvolvimento (25 min): prática guiada voltada para "${objetivo}"; • Fechamento (15 min): checagem rápida de compreensão e registro.`,
        }));
    };

    const gerarIntervencao = () => {
        const necessidade = necessidadeIntervencao.trim();
        if (!necessidade) {
            setErros((prev) => ({
                ...prev,
                intervencao: "Descreva a necessidade identificada para gerar uma proposta.",
            }));
            return;
        }

        limparErro("intervencao");
        const ctx = contextoIntervencao.trim();
        setResultado((prev) => ({
            ...prev,
            intervencao: `Estratégia sugerida para "${necessidade}"${ctx ? ` (${ctx})` : ""}: divida a tarefa em passos curtos com exemplo resolvido, utilize apoio visual na primeira tentativa e programe nova verificação após duas aulas.`,
        }));
    };

    return (
        <>
            <Panel
                active={activeModule === "diagnostico"}
                eyebrow="Módulo 01"
                title="Diagnóstico da Aprendizagem"
                subtitle="Estrutura preparada para leitura pedagógica assistida."
                onClose={onClose}
            >
                <div className="tool-grid">
                    <div className="tool-card tool-card--field">
                        <label
                            className="field-label"
                            htmlFor={`${uid}-diag-serie`}
                        >
                            Ano / série
                        </label>

                        <select
                            id={`${uid}-diag-serie`}
                            value={diagSerie}
                            onChange={(event) => setDiagSerie(event.target.value)}
                        >
                            <SerieOptions />
                        </select>
                    </div>

                    <div className="tool-card tool-card--field">
                        <label
                            className="field-label"
                            htmlFor={`${uid}-diag-componente`}
                        >
                            Componente
                        </label>

                        <select
                            id={`${uid}-diag-componente`}
                            value={diagComponente}
                            onChange={(event) => setDiagComponente(event.target.value)}
                        >
                            <option value="Língua Portuguesa">Língua Portuguesa</option>
                            <option value="Matemática">Matemática</option>
                            <option value="Ciências">Ciências</option>
                            <option value="História">História</option>
                            <option value="Geografia">Geografia</option>
                        </select>
                    </div>
                </div>

                <label
                    className="field-label"
                    htmlFor={`${uid}-diag-descricao`}
                >
                    Habilidade / necessidade observada
                </label>

                <textarea
                    id={`${uid}-diag-descricao`}
                    value={diagDescricao}
                    onChange={(event) => {
                        setDiagDescricao(event.target.value);
                        limparErro("diagnostico");
                    }}
                    aria-invalid={Boolean(erros.diagnostico)}
                    placeholder="Descreva o que foi observado no processo de aprendizagem..."
                />

                {erros.diagnostico && (
                    <p className="tool-error" role="alert">
                        {erros.diagnostico}
                    </p>
                )}

                <button
                    type="button"
                    className="btn-ink"
                    onClick={executarDiagnostico}
                >
                    Analisar
                </button>

                {resultado.diagnostico && (
                    <PreviewResult
                        label="Leitura pedagógica"
                        text={resultado.diagnostico}
                    />
                )}
            </Panel>

            <Panel
                active={activeModule === "bncc"}
                eyebrow="Módulo 03"
                title="Consulta Curricular"
                subtitle="Pesquisa de habilidades e organização curricular."
                onClose={onClose}
            >
                <label
                    className="field-label"
                    htmlFor={`${uid}-bncc-busca`}
                >
                    Habilidade ou palavra-chave
                </label>

                <input
                    id={`${uid}-bncc-busca`}
                    type="text"
                    value={buscaBNCC}
                    onChange={(event) => {
                        setBuscaBNCC(event.target.value);
                        limparErro("bncc");
                    }}
                    aria-invalid={Boolean(erros.bncc)}
                    placeholder="Ex.: interpretação de texto, frações..."
                />

                {erros.bncc && (
                    <p className="tool-error" role="alert">
                        {erros.bncc}
                    </p>
                )}

                <div className="tool-grid">
                    <div className="tool-card">
                        <h4>Habilidades</h4>

                        <p>
                            Consulta estruturada de habilidades e
                            competências curriculares.
                        </p>
                    </div>

                    <div className="tool-card">
                        <h4>Contexto pedagógico</h4>

                        <p>
                            Use a habilidade selecionada como
                            referência para suas análises.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    className="btn-ink"
                    onClick={consultarBNCC}
                >
                    Consultar
                </button>

                {resultado.bncc && (
                    <PreviewResult
                        label="Resultado"
                        text={resultado.bncc}
                    />
                )}
            </Panel>

            <Panel
                active={activeModule === "planejamento"}
                eyebrow="Módulo 02"
                title="Planejamento Pedagógico"
                subtitle="Estruture objetivos e estratégias para sua prática."
                onClose={onClose}
            >
                <label
                    className="field-label"
                    htmlFor={`${uid}-plano-tema`}
                >
                    Tema
                </label>

                <input
                    id={`${uid}-plano-tema`}
                    value={temaPlano}
                    onChange={(event) => {
                        setTemaPlano(event.target.value);
                        limparErro("planejamento");
                    }}
                    aria-invalid={Boolean(erros.planejamento)}
                    placeholder="Ex.: interpretação textual"
                />

                <label
                    className="field-label"
                    htmlFor={`${uid}-plano-serie`}
                >
                    Ano / série
                </label>

                <select
                    id={`${uid}-plano-serie`}
                    value={planoSerie}
                    onChange={(event) => setPlanoSerie(event.target.value)}
                >
                    <SerieOptions />
                </select>

                <label
                    className="field-label"
                    htmlFor={`${uid}-plano-objetivo`}
                >
                    Objetivo
                </label>

                <textarea
                    id={`${uid}-plano-objetivo`}
                    value={objetivoPlano}
                    onChange={(event) => {
                        setObjetivoPlano(event.target.value);
                        limparErro("planejamento");
                    }}
                    aria-invalid={Boolean(erros.planejamento)}
                    placeholder="O que o aluno deverá desenvolver?"
                />

                {erros.planejamento && (
                    <p className="tool-error" role="alert">
                        {erros.planejamento}
                    </p>
                )}

                <button
                    type="button"
                    className="btn-ink"
                    onClick={gerarPlano}
                >
                    Gerar planejamento
                </button>

                {resultado.planejamento && (
                    <PreviewResult
                        label="Planejamento"
                        text={resultado.planejamento}
                    />
                )}
            </Panel>

            <Panel
                active={activeModule === "intervencao"}
                eyebrow="Módulo 04"
                title="Intervenção Pedagógica"
                subtitle="Converta evidências de aprendizagem em ações para a turma."
                onClose={onClose}
            >
                <label
                    className="field-label"
                    htmlFor={`${uid}-interv-necessidade`}
                >
                    Necessidade identificada
                </label>

                <textarea
                    id={`${uid}-interv-necessidade`}
                    value={necessidadeIntervencao}
                    onChange={(event) => {
                        setNecessidadeIntervencao(event.target.value);
                        limparErro("intervencao");
                    }}
                    aria-invalid={Boolean(erros.intervencao)}
                    placeholder="Descreva a dificuldade ou necessidade observada..."
                />

                {erros.intervencao && (
                    <p className="tool-error" role="alert">
                        {erros.intervencao}
                    </p>
                )}

                <label
                    className="field-label"
                    htmlFor={`${uid}-interv-contexto`}
                >
                    Contexto
                </label>

                <textarea
                    id={`${uid}-interv-contexto`}
                    value={contextoIntervencao}
                    onChange={(event) =>
                        setContextoIntervencao(event.target.value)
                    }
                    placeholder="Informe o contexto da turma ou do estudante..."
                />

                <button
                    type="button"
                    className="btn-ink"
                    onClick={gerarIntervencao}
                >
                    Propor intervenção
                </button>

                {resultado.intervencao && (
                    <PreviewResult
                        label="Proposta pedagógica"
                        text={resultado.intervencao}
                    />
                )}
            </Panel>
        </>
    );
}
