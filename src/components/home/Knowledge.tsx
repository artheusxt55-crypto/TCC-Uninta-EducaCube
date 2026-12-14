import ActionLink from "./ActionLink";
import { EQUATION_TERMS, ROUTES } from "./content";
import type { ModuleId } from "./content";

type KnowledgeProps = {
    onOpenModule: (id: ModuleId) => void;
};

export default function Knowledge({ onOpenModule }: KnowledgeProps) {
    return (
        <section
            className="kl-section kl-knowledge"
            id="conhecimento"
            aria-labelledby="knowledge-title"
        >
            <div className="wrap">
                {/* Asymmetric header */}
                <div className="kl-index-head">
                    <div className="kl-index-head__side">
                        <div className="kl-kicker">
                            <span className="kl-kicker__line" aria-hidden="true" />
                            <span>Fundamentação · BNCC &amp; Acervo</span>
                        </div>

                        <p className="kl-side-note">
                            Planejar com base curricular significa ligar cada
                            atividade em sala às habilidades e referências do
                            acervo pedagógico.
                        </p>
                    </div>

                    <div className="kl-index-head__main">
                        <h2 id="knowledge-title" className="kl-h2">
                            Onde o planejamento{" "}
                            <span className="kl-h2__italic">
                                encontra o fundamento.
                            </span>
                        </h2>
                    </div>
                </div>

                {/* Open hairline ledger inspired by stats-variant-1 */}
                <ol className="kl-ledger">
                    {EQUATION_TERMS.map((item, index) => (
                        <li key={item.term} className="kl-ledger__cell">
                            <span className="kl-ledger__label">
                                {String(index + 1).padStart(2, "0")} · Elemento
                            </span>

                            <span className="kl-ledger__value">
                                {item.term}
                            </span>

                            <span className="kl-ledger__caption">
                                — {item.text}
                            </span>
                        </li>
                    ))}

                    <li className="kl-ledger__cell kl-ledger__cell--result">
                        <span className="kl-ledger__label">
                            Síntese · Sala de aula
                        </span>

                        <span className="kl-ledger__value">
                            Prática
                        </span>

                        <span className="kl-ledger__caption">
                            — O que acontece com a turma, agora com critério e
                            registro contínuo.
                        </span>
                    </li>
                </ol>

                <div className="kl-knowledge__actions">
                    <ActionLink
                        action={{
                            kind: "module",
                            id: "bncc",
                            label: "Consultar a BNCC",
                        }}
                        onOpenModule={onOpenModule}
                        className="kl-editorial-link"
                    >
                        <span>Consultar a BNCC</span>
                        <span className="kl-editorial-link__base" aria-hidden="true" />
                        <span className="kl-editorial-link__accent" aria-hidden="true" />
                    </ActionLink>

                    <a
                        href={ROUTES.biblioteca}
                        className="kl-editorial-link"
                    >
                        <span>Abrir a biblioteca digital</span>
                        <span className="kl-editorial-link__base" aria-hidden="true" />
                        <span className="kl-editorial-link__accent" aria-hidden="true" />
                    </a>
                </div>
            </div>
        </section>
    );
}
