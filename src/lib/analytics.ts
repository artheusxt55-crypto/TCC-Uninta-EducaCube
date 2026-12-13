const GA_MEASUREMENT_ID = "G-3ZRNDZFYER";

declare global {
    interface Window {
        dataLayer: unknown[];
        gtag: (...args: unknown[]) => void;
    }
}

let analyticsInicializado = false;

function prepararGtag() {
    if (typeof window === "undefined") return;

    window.dataLayer = window.dataLayer || [];

    if (typeof window.gtag !== "function") {
        window.gtag = function (...args: unknown[]) {
            window.dataLayer.push(args);
        };
    }
}

export function recusarAnalytics() {
    if (typeof window === "undefined") return;

    prepararGtag();

    window.gtag("consent", "update", {
        analytics_storage: "denied",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
    });
}

export function aceitarAnalytics() {
    if (typeof window === "undefined") return;

    prepararGtag();

    window.gtag("consent", "update", {
        analytics_storage: "granted",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
    });

    if (analyticsInicializado) {
        return;
    }

    window.gtag("config", GA_MEASUREMENT_ID, {
        send_page_view: true,
        anonymize_ip: true,
    });

    analyticsInicializado = true;
}

export function registrarEvento(
    nome: string,
    parametros?: Record<string, unknown>
) {
    if (typeof window === "undefined") return;

    if (!analyticsInicializado) {
        return;
    }

    window.gtag(
        "event",
        nome,
        parametros || {}
    );
}
