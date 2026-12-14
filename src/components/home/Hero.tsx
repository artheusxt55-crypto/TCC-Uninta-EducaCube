import { ArrowRight } from "lucide-react";

import OwlShowcase from "../OwlShowcase";
import { ROUTES } from "./content";

type HeroProps = {
    isFull?: boolean;
};

export default function Hero(_props: HeroProps) {
    return (
        <section
            className="ec-hero"
            id="inicio"
            aria-labelledby="hero-title"
        >
            <div className="wrap ec-hero__grid">
                <div className="ec-hero__content">
                    <h1 id="hero-title" className="ec-hero__title">
                        Conhecimento
                        <span className="ec-hero__title-accent">
                            em prática.
                        </span>
                    </h1>

                    <p className="ec-hero__lede">
                        Planeje aulas na BNCC, crie provas e acompanhe turmas em
                        um só lugar.
                    </p>

                    <div className="ec-hero__actions">
                        <a
                            href={ROUTES.login}
                            className="ec-btn ec-btn--primary"
                        >
                            <span>Entrar na plataforma</span>
                            <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" className="ec-arrow" />
                        </a>

                        <a
                            href="#modulos"
                            className="ec-btn ec-btn--secondary"
                        >
                            Explorar módulos
                        </a>
                    </div>
                </div>

                <div
                    id="brain-viewport"
                    className="ec-hero__owl"
                    aria-hidden="true"
                >
                    <div className="ec-owl-stage">
                        <OwlShowcase />
                    </div>
                </div>
            </div>
        </section>
    );
}
