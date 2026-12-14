import { ArrowRight, BookOpen, FileText, ShieldCheck } from "lucide-react";

import { ROUTES } from "./content";

const AURA_HIGHLIGHTS = [
    {
        icon: FileText,
        text: "Provas com gabarito em PDF",
    },
    {
        icon: BookOpen,
        text: "Alinhamento direto à BNCC",
    },
    {
        icon: ShieldCheck,
        text: "Biblioteca cifrada por conta",
    },
] as const;

export default function Aura() {
    return (
        <section
            className="ec-section ec-aura"
            id="aura"
            aria-labelledby="aura-title"
        >
            <div className="wrap">
                <div className="ec-aura-card">
                    <div className="ec-aura-card__main">
                        <h2 id="aura-title" className="ec-h2">
                            AURA, sua assistente pedagógica.
                        </h2>

                        <p className="ec-subtitle">
                            Estrutura planos, provas com gabarito separado e
                            atividades sem tirar o controle do professor.
                        </p>

                        <div className="ec-aura-card__cta">
                            <a
                                href={ROUTES.aura}
                                className="ec-btn ec-btn--primary"
                            >
                                <span>Abrir AURA</span>
                                <ArrowRight
                                    size={16}
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                    className="ec-arrow"
                                />
                            </a>
                        </div>
                    </div>

                    <ul className="ec-aura-card__list">
                        {AURA_HIGHLIGHTS.map(({ icon: Icon, text }) => (
                            <li key={text} className="ec-aura-card__item">
                                <Icon
                                    size={16}
                                    strokeWidth={1.6}
                                    aria-hidden="true"
                                    className="ec-aura-card__icon"
                                />
                                <span>{text}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </section>
    );
}
