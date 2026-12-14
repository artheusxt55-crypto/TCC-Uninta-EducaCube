import ActionLink from "./ActionLink";
import { STAGES } from "./content";
import type { ModuleId } from "./content";

type JourneyProps = {
    onOpenModule: (id: ModuleId) => void;
};

export default function Journey({ onOpenModule }: JourneyProps) {
    return (
        <section
            className="kl-section kl-index-section"
            id="como-funciona"
            aria-labelledby="journey-title"
        >
            <div className="wrap">
                {/* Asymmetric header (features-variant-1) */}
                <div className="kl-index-head">
                    <div className="kl-index-head__side">
                        <div className="kl-kicker">
                            <span className="kl-kicker__line" aria-hidden="true" />
                            <span>Método · Cinco etapas</span>
                        </div>

                        <p className="kl-side-note">
                            Cada etapa aproveita o registro da anterior e devolve
                            evidências reais para a próxima aula.
                        </p>
                    </div>

                    <div className="kl-index-head__main">
                        <h2 id="journey-title" className="kl-h2">
                            Como o percurso{" "}
                            <span className="kl-h2__italic">
                                ganha forma em sala.
                            </span>
                        </h2>
                    </div>
                </div>

                {/* Editorial Index rows */}
                <ol className="kl-index-list">
                    {STAGES.map((stage, index) => {
                        const numero = String(index + 1).padStart(2, "0");

                        return (
                            <li
                                key={stage.id}
                                className="kl-index-row"
                            >
                                <div className="kl-index-row__grid">
                                    <div className="kl-index-row__num">
                                        <span>{numero}</span>
                                    </div>

                                    <div className="kl-index-row__title">
                                        <h3>{stage.verb}</h3>
                                        <span className="kl-index-row__caption">
                                            {stage.noun}
                                        </span>
                                    </div>

                                    <div className="kl-index-row__desc">
                                        <p className="kl-index-row__summary">
                                            {stage.summary}
                                        </p>
                                        <p className="kl-index-row__detail">
                                            {stage.detail}
                                        </p>
                                    </div>

                                    <div className="kl-index-row__action">
                                        {stage.actions.map((action) => (
                                            <ActionLink
                                                key={action.label}
                                                action={action}
                                                onOpenModule={onOpenModule}
                                                className="kl-editorial-link"
                                            >
                                                <span>{action.label}</span>
                                                <span className="kl-editorial-link__base" aria-hidden="true" />
                                                <span className="kl-editorial-link__accent" aria-hidden="true" />
                                            </ActionLink>
                                        ))}
                                    </div>
                                </div>
                            </li>
                        );
                    })}
                </ol>
            </div>
        </section>
    );
}
