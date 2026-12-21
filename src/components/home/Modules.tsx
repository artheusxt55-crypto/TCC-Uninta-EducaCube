import { ArrowRight } from "lucide-react";

import AuraFlowBeam from "./AuraFlowBeam";
import { ROUTES } from "./content";

export default function Modules() {
    return (
        <section
            className="ec-section ec-connect"
            id="modulos"
            aria-labelledby="modules-title"
        >
            <span id="plataforma" className="anchor-mark" aria-hidden="true" />
            <span id="como-funciona" className="anchor-mark" aria-hidden="true" />
            <span id="ferramentas" className="anchor-mark" aria-hidden="true" />
            <span id="ecossistema" className="anchor-mark" aria-hidden="true" />

            <div className="wrap">
                <div className="ec-connect__head">
                    <h2 id="modules-title" className="ec-h2 ec-connect__title">
                        EducaCube{" "}
                        <span className="ec-flow-panel__accent">Connect.</span>
                    </h2>
                    <p className="ec-subtitle ec-connect__subtitle">
                        Conecte suas aulas ou estudos sem sair da plataforma.
                    </p>
                </div>

                <AuraFlowBeam />

                <div className="ec-connect__actions">
                    <a href={ROUTES.biblioteca} className="ec-connect__link ec-connect__link--primary">
                        <span>CubeTeca</span>
                        <ArrowRight
                            size={15}
                            strokeWidth={1.7}
                            aria-hidden="true"
                            className="ec-arrow"
                        />
                    </a>

                    <span className="ec-connect__sep" aria-hidden="true" />

                    <a href={ROUTES.aura} className="ec-connect__link">
                        <span>Abrir AURA</span>
                        <ArrowRight
                            size={15}
                            strokeWidth={1.7}
                            aria-hidden="true"
                            className="ec-arrow"
                        />
                    </a>
                </div>
            </div>
        </section>
    );
}
