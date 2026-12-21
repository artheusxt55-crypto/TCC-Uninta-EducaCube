import { ArrowRight } from "lucide-react";

import ActionLink from "./ActionLink";
import AuraFlowBeam from "./AuraFlowBeam";
import { ROUTES, type ModuleId } from "./content";

type ModulesProps = {
    onOpenModule: (id: ModuleId) => void;
};

const MODULE_CARDS: {
    id: ModuleId;
    numero: string;
    nome: string;
    resumo: string;
}[] = [
    {
        id: "diagnostico",
        numero: "01",
        nome: "Diagnóstico",
        resumo: "Identifique lacunas da turma antes de planejar.",
    },
    {
        id: "planejamento",
        numero: "02",
        nome: "Planejamento",
        resumo: "Monte roteiros de aula prontos para aplicar.",
    },
    {
        id: "bncc",
        numero: "03",
        nome: "BNCC",
        resumo: "Encontre habilidades e objetivos curriculares.",
    },
    {
        id: "intervencao",
        numero: "04",
        nome: "Intervenção",
        resumo: "Gere ações práticas para recomposição.",
    },
];

export default function Modules({ onOpenModule }: ModulesProps) {
    return (
        <section
            className="ec-section ec-modules"
            id="modulos"
            aria-labelledby="modules-title"
        >
            <span id="plataforma" className="anchor-mark" aria-hidden="true" />
            <span id="como-funciona" className="anchor-mark" aria-hidden="true" />
            <span id="ferramentas" className="anchor-mark" aria-hidden="true" />

            <div className="wrap">
                <div className="ec-section__head">
                    <h2 id="modules-title" className="ec-h2">
                        Quatro instrumentos. Um único fluxo.
                    </h2>
                    <p className="ec-subtitle">
                        Clique em qualquer módulo para testar agora.
                    </p>
                </div>

                <div
                    className="ec-bento"
                    role="list"
                    aria-label="Módulos interativos"
                >
                    {MODULE_CARDS.map(({ id, numero, nome, resumo }) => (
                        <div key={id} role="listitem" className="ec-bento__cell">
                            <ActionLink
                                action={{
                                    kind: "module",
                                    id,
                                    label: `Abrir ${nome}`,
                                }}
                                onOpenModule={onOpenModule}
                                className="ec-bento-card"
                            >
                                <div className="ec-bento-card__top">
                                    <span className="ec-bento-card__num">
                                        {numero}
                                    </span>
                                    <ArrowRight
                                        size={16}
                                        strokeWidth={1.6}
                                        aria-hidden="true"
                                        className="ec-arrow"
                                    />
                                </div>

                                <h3 className="ec-bento-card__title">{nome}</h3>
                                <p className="ec-bento-card__desc">{resumo}</p>
                            </ActionLink>
                        </div>
                    ))}
                </div>

                <AuraFlowBeam />

                <div id="ecossistema" className="ec-modules__strip">
                    <span className="ec-modules__strip-label">
                        Acervo e acompanhamento
                    </span>

                    <div className="ec-modules__strip-links">
                        <a href={ROUTES.biblioteca} className="ec-strip-link">
                            <span>Biblioteca Digital</span>
                            <ArrowRight
                                size={15}
                                strokeWidth={1.6}
                                aria-hidden="true"
                                className="ec-arrow"
                            />
                        </a>

                        <a href={ROUTES.aura} className="ec-strip-link">
                            <span>Abrir AURA</span>
                            <ArrowRight
                                size={15}
                                strokeWidth={1.6}
                                aria-hidden="true"
                                className="ec-arrow"
                            />
                        </a>
                    </div>
                </div>
            </div>
        </section>
    );
}
