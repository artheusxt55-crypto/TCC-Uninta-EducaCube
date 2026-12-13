import { AUDIENCE, PROBLEMS } from "./content";

export default function Problem() {
    return (
        <section
            className="kl-section kl-manifesto"
            id="plataforma"
            aria-labelledby="platform-title"
        >
            <span id="problema" className="anchor-mark" aria-hidden="true" />

            <div className="wrap">
                {/* Chapter hairline header (about-variant-1) */}
                <div className="kl-chapter-bar">
                    <div className="kl-chapter-bar__left">
                        <span className="kl-chapter-numeral">i.</span>
                        <span>A plataforma · Diagnóstico</span>
                    </div>
                    <span className="kl-chapter-bar__right">
                        UNINTA · Educação básica e licenciatura
                    </span>
                </div>

                {/* Title spread — asymmetric 7 / 5 */}
                <div className="kl-spread">
                    <div className="kl-spread__title">
                        <h2 id="platform-title" className="kl-h2">
                            O trabalho pedagógico{" "}
                            <span className="kl-h2__italic">
                                em um só percurso.
                            </span>
                        </h2>
                    </div>

                    <div className="kl-spread__aside">
                        <p className="kl-prose">
                            O EducaCube reúne em um único ambiente o que o
                            professor e o estudante de licenciatura fazem todos
                            os dias: observar a aprendizagem, planejar com a
                            BNCC, fundamentar e intervir em sala.
                        </p>

                        <div className="kl-audience-list">
                            {AUDIENCE.map((item) => (
                                <div
                                    key={item.title}
                                    className="kl-audience-row"
                                >
                                    <h3>{item.title}</h3>
                                    <p>{item.text}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Open editorial list of problems — thin hairlines, no boxes */}
                <dl className="kl-problem-list">
                    {PROBLEMS.map((item, index) => (
                        <div
                            key={item.problem}
                            className="kl-problem-row"
                        >
                            <dt className="kl-problem-row__q">
                                <span className="kl-problem-row__num">
                                    {String(index + 1).padStart(2, "0")}
                                </span>
                                <span>{item.problem}</span>
                            </dt>

                            <dd className="kl-problem-row__a">
                                {item.answer}
                            </dd>
                        </div>
                    ))}
                </dl>
            </div>
        </section>
    );
}
