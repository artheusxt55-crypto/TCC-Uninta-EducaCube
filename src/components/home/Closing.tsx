import { ArrowRight } from "lucide-react";

import { ROUTES } from "./content";

export default function Closing() {
    return (
        <section
            className="ec-section ec-closing"
            id="encerramento"
            aria-labelledby="closing-title"
        >
            <div className="wrap ec-closing__inner">
                <h2 id="closing-title" className="ec-closing__title">
                    Pronto para levar para a sala de aula?
                </h2>

                <a
                    href={ROUTES.login}
                    className="ec-btn ec-btn--primary"
                >
                    <span>Entrar na plataforma</span>
                    <ArrowRight
                        size={16}
                        strokeWidth={1.75}
                        aria-hidden="true"
                        className="ec-arrow"
                    />
                </a>
            </div>
        </section>
    );
}
