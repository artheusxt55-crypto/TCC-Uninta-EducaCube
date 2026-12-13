import { lazy, Suspense, useRef } from "react";
import type { ReactNode } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";

import { IconCube } from "./icons";
import { ROUTES } from "./content";

const OwlShowcase = lazy(() => import("../OwlShowcase"));

const OUT_EXPO = [0.16, 1, 0.3, 1] as const;

type HeroProps = {
    isFull: boolean;
};

function HeroMask({
    children,
    delay = 0,
}: {
    children: ReactNode;
    delay?: number;
}) {
    const prefersReduced = useReducedMotion();

    if (prefersReduced) {
        return <span className="kl-mask__line">{children}</span>;
    }

    return (
        <span className="kl-mask">
            <motion.span
                className="kl-mask__line"
                initial={{ transform: "translateY(108%)" }}
                animate={{ transform: "translateY(0%)" }}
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

export default function Hero({ isFull }: HeroProps) {
    const containerRef = useRef<HTMLElement>(null);
    const prefersReduced = useReducedMotion();

    const { scrollYProgress } = useScroll({
        target: containerRef,
        offset: ["start start", "end start"],
    });

    const decoY = useTransform(scrollYProgress, [0, 1], ["0%", "-14%"]);
    const decoOpacity = useTransform(scrollYProgress, [0, 0.65], [0.045, 0]);

    return (
        <section
            ref={containerRef}
            className="kl-hero"
            id="inicio"
            aria-labelledby="hero-title"
        >
            {/* Camada 1: grain editorial ultra-sutil */}
            <div className="kl-grain" aria-hidden="true" />

            {/* Camada 2: wash radial roxo muito sutil apenas no canto do Hero */}
            <div className="kl-hero__wash" aria-hidden="true" />

            {/* Camada 3: caractere display monumental movido pelo scroll */}
            <motion.div
                aria-hidden="true"
                className="kl-hero__deco"
                style={{
                    y: prefersReduced ? "0%" : decoY,
                    opacity: prefersReduced ? 0.045 : decoOpacity,
                }}
            >
                <span>§</span>
            </motion.div>

            {/* Camada 4: composição assimétrica em 12 colunas */}
            <div className="wrap kl-hero__grid">
                <div className="kl-hero__content">
                    <div className="kl-kicker">
                        <span className="kl-kicker__line" aria-hidden="true" />
                        <span>UNINTA · Prática e Formação Docente</span>
                    </div>

                    <p className="kl-hero__identity">
                        <IconCube className="kl-hero__cube" />
                        <span>
                            Educa
                            <span className="kl-brand__italic">Cube</span>
                        </span>
                    </p>

                    <h1 id="hero-title" className="kl-hero__title">
                        <HeroMask delay={0.05}>
                            <span>Do diagnóstico</span>
                        </HeroMask>
                        <HeroMask delay={0.18}>
                            <span className="kl-hero__title-accent">
                                à prática em sala.
                            </span>
                        </HeroMask>
                    </h1>

                    <p className="kl-hero__lede">
                        Ambiente editorial e pedagógico para professores da
                        educação básica e licenciandos da UNINTA reunirem
                        observação da turma, planejamento com a BNCC, referências
                        e intervenções em um único percurso.
                    </p>

                    <div className="kl-hero__actions">
                        <a
                            href="#plataforma"
                            className="kl-btn-primary"
                        >
                            <span>Explorar a plataforma</span>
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
                            href={ROUTES.login}
                            className="kl-btn-secondary"
                        >
                            Entrar na plataforma
                        </a>
                    </div>

                    <div className="kl-hero__links">
                        <a
                            href={ROUTES.biblioteca}
                            className="kl-editorial-link"
                        >
                            <span>Biblioteca digital</span>
                            <span className="kl-editorial-link__base" aria-hidden="true" />
                            <span className="kl-editorial-link__accent" aria-hidden="true" />
                        </a>

                        <a
                            href="#ecossistema"
                            className="kl-editorial-link"
                        >
                            <span>Explorar o ecossistema</span>
                            <span className="kl-editorial-link__base" aria-hidden="true" />
                            <span className="kl-editorial-link__accent" aria-hidden="true" />
                        </a>
                    </div>
                </div>

                {/* Direita: Coruja integrada com respiro, sem caixa dura nem cantoneiras */}
                <figure
                    id="brain-viewport"
                    className="kl-hero__figure"
                    aria-label="A coruja do EducaCube"
                >
                    <div className="kl-owl-stage">
                        {isFull ? (
                            <Suspense
                                fallback={
                                    <div
                                        className="kl-owl-fallback"
                                        aria-hidden="true"
                                    />
                                }
                            >
                                <OwlShowcase />
                            </Suspense>
                        ) : (
                            <img
                                src="/educacubelogo.webp"
                                alt="Coruja do EducaCube"
                                width={380}
                                height={380}
                                className="owl-mobile-image"
                            />
                        )}
                    </div>

                    <figcaption className="kl-hero__caption">
                        <span className="kl-hero__caption-kicker">
                            Guardiã do laboratório
                        </span>
                        <span className="kl-hero__caption-title">
                            A coruja do EducaCube
                        </span>
                    </figcaption>
                </figure>
            </div>
        </section>
    );
}
