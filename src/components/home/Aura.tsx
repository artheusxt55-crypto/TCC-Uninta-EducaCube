import {
    AURA_HELPS,
    ROUTES,
    STAGES,
    TEACHER_DECIDES,
} from "./content";

export default function Aura() {
    return (
        <section
            className="kl-section kl-manifesto kl-aura"
            id="aura"
            aria-labelledby="aura-title"
        >
            <div className="wrap">
                {/* Chapter hairline header (about-variant-1) */}
                <div className="kl-chapter-bar">
                    <div className="kl-chapter-bar__left">
                        <span className="kl-chapter-numeral">ii.</span>
                        <span>AURA AI · Inteligência pedagógica</span>
                    </div>
                    <span className="kl-chapter-bar__right">
                        Autonomia docente em primeiro plano
                    </span>
                </div>

                {/* Title spread */}
                <div className="kl-spread">
                    <div className="kl-spread__title">
                        <h2 id="aura-title" className="kl-h2">
                            Apoio de inteligência{" "}
                            <span className="kl-h2__italic">
                                sem tirar a sua decisão.
                            </span>
                        </h2>
                    </div>

                    <div className="kl-spread__aside">
                        <p className="kl-prose">
                            A AURA prepara rascunhos de diagnóstico, roteiros de
                            aula vinculados à BNCC e propostas de intervenção.
                            Quem conhece a turma, adapta o ritmo e conduz a sala
                            continua sendo você.
                        </p>

                        <div className="kl-aura__action">
                            <a
                                href={ROUTES.aura}
                                className="kl-btn-primary"
                            >
                                <span>Abrir a AURA AI</span>
                                <svg
                                    width="14"
                                    height="14"
                                    viewBox="0 0 14 14"
                                    fill="none"
                                    aria-hidden="true"
                                    className="kl-arrow-icon"
                                >
                                    <path
                                        d="M1 7h12M7 1l6 6-6 6"
                                        stroke="currentColor"
                                        strokeWidth="1.2"
                                        strokeLinecap="square"
                                    />
                                </svg>
                            </a>
                        </div>
                    </div>
                </div>

                {/* Two-column editorial manifesto + pull quote (about-variant-1) */}
                <div className="kl-aura__columns">
                    <div className="kl-aura__col">
                        <blockquote className="kl-pull-quote">
                            <p>
                                A inteligência organiza o ponto de partida; o
                                critério pedagógico pertence sempre ao professor.
                            </p>
                            <footer>· Princípio do laboratório</footer>
                        </blockquote>

                        <div className="kl-aura__block">
                            <h3 className="kl-micro-heading">
                                O que a AURA estrutura
                            </h3>

                            <ul className="kl-manifesto-list">
                                {AURA_HELPS.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        </div>
                    </div>

                    <div className="kl-aura__col">
                        <div className="kl-aura__block">
                            <h3 className="kl-micro-heading">
                                O que segue com o professor
                            </h3>

                            <ul className="kl-manifesto-list kl-manifesto-list--muted">
                                {TEACHER_DECIDES.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        </div>

                        <div className="kl-aura__journey-note">
                            <span className="kl-micro-heading">
                                Presente em todo o percurso
                            </span>
                            <ol className="kl-aura__stages">
                                {STAGES.map((stage) => (
                                    <li key={stage.id}>{stage.noun}</li>
                                ))}
                            </ol>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
