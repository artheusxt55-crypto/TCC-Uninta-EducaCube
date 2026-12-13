import { useRef } from "react";
import type { ReactNode } from "react";
import {
    motion,
    useInView,
    useReducedMotion,
    useScroll,
    useTransform,
} from "motion/react";

import { ROUTES } from "./content";

const OUT_EXPO = [0.16, 1, 0.3, 1] as const;

function ClosingMask({
    children,
    delay = 0,
}: {
    children: ReactNode;
    delay?: number;
}) {
    const ref = useRef<HTMLSpanElement>(null);
    const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
    const prefersReduced = useReducedMotion();

    if (prefersReduced) {
        return <span className="kl-mask__line">{children}</span>;
    }

    return (
        <span ref={ref} className="kl-mask">
            <motion.span
                className="kl-mask__line"
                initial={{ transform: "translateY(108%)" }}
                animate={
                    inView
                        ? { transform: "translateY(0%)" }
                        : { transform: "translateY(108%)" }
                }
                transition={{
                    duration: 1.05,
                    delay,
                    ease: OUT_EXPO,
                }}
            >
                {children}
            </motion.span>
        </span>
    );
}

export default function Closing() {
    const containerRef = useRef<HTMLElement>(null);
    const prefersReduced = useReducedMotion();

    const { scrollYProgress } = useScroll({
        target: containerRef,
        offset: ["start end", "end start"],
    });

    const decoY = useTransform(scrollYProgress, [0, 1], ["14%", "-14%"]);
    const decoX = useTransform(scrollYProgress, [0, 1], ["0%", "-6%"]);
    const decoOpacity = useTransform(
        scrollYProgress,
        [0, 0.3, 0.7, 1],
        [0, 0.075, 0.075, 0]
    );

    return (
        <section
            ref={containerRef}
            className="kl-closing"
            id="encerramento"
            aria-labelledby="closing-title"
        >
            {/* Subtle grain overlay */}
            <div className="kl-grain" aria-hidden="true" />

            {/* Subtle top-left purple wash */}
            <div className="kl-closing__wash" aria-hidden="true" />

            {/* Scroll-driven oversized decorative ampersand */}
            <motion.div
                aria-hidden="true"
                className="kl-closing__deco"
                style={{
                    y: prefersReduced ? "0%" : decoY,
                    x: prefersReduced ? "0%" : decoX,
                    opacity: prefersReduced ? 0.06 : decoOpacity,
                }}
            >
                <span>&amp;</span>
            </motion.div>

            <div className="wrap kl-closing__inner">
                <div className="kl-kicker kl-kicker--accent">
                    <span className="kl-kicker__line" aria-hidden="true" />
                    <span>Acesso à plataforma · UNINTA</span>
                </div>

                <div className="kl-closing__headline-wrap">
                    <h2 id="closing-title" className="kl-closing__title">
                        <ClosingMask delay={0.05}>
                            <span>Do diagnóstico da turma</span>
                        </ClosingMask>
                        <ClosingMask delay={0.18}>
                            <span>ao plano de aula</span>
                        </ClosingMask>
                        <ClosingMask delay={0.3}>
                            <span className="kl-h2__italic">fundamentado.</span>
                        </ClosingMask>
                    </h2>

                    <p className="kl-closing__note">
                        Entre com sua conta institucional ou explore diretamente
                        os módulos e o acervo de referência.
                    </p>
                </div>

                <div className="kl-closing__bottom">
                    <div className="kl-closing__actions">
                        <a
                            href={ROUTES.login}
                            className="kl-btn-primary kl-btn-primary--light"
                        >
                            <span>Entrar na plataforma</span>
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

                        <a
                            href="#modulos"
                            className="kl-editorial-link"
                        >
                            <span>Ver os módulos</span>
                            <span className="kl-editorial-link__base" aria-hidden="true" />
                            <span className="kl-editorial-link__accent" aria-hidden="true" />
                        </a>
                    </div>

                    <div className="kl-closing__meta">
                        <span>Laboratório de Pesquisa</span>
                        <strong>EducaCube · UNINTA</strong>
                    </div>
                </div>
            </div>
        </section>
    );
}
