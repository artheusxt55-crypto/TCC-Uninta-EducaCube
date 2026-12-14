import { ROUTES } from "./content";
import type { CookieChoice } from "../../hooks/useCookieConsent";

type CookieBannerProps = {
    onChoose: (choice: CookieChoice) => void;
    onConfigure: () => void;
};

export default function CookieBanner({
    onChoose,
    onConfigure,
}: CookieBannerProps) {
    return (
        <div
            className="cookie-banner"
            role="dialog"
            aria-label="Aviso de cookies"
        >
            <div className="cookie-content">
                <div className="cookie-text">
                    <div className="cookie-head">
                        <h3>Cookies e privacidade</h3>
                    </div>

                    <p>
                        Usamos cookies essenciais para sessão e preferências.
                        Métricas de uso só rodam se você autorizar.
                    </p>

                    <div className="cookie-links">
                        <a
                            href={ROUTES.privacidade}
                            className="cookie-link"
                        >
                            Privacidade
                        </a>

                        <a
                            href={ROUTES.cookies}
                            className="cookie-link"
                        >
                            Cookies
                        </a>
                    </div>
                </div>

                <div className="cookie-actions">
                    <button
                        type="button"
                        className="cookie-btn"
                        onClick={() => onChoose("recusado")}
                    >
                        Recusar
                    </button>

                    <button
                        type="button"
                        className="cookie-btn"
                        onClick={onConfigure}
                    >
                        Configurar
                    </button>

                    <button
                        type="button"
                        className="cookie-btn cookie-btn-accept"
                        onClick={() => onChoose("aceito")}
                    >
                        Aceitar
                    </button>
                </div>
            </div>
        </div>
    );
}
