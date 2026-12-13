const GA_MEASUREMENT_ID = "G-3ZRNDZFYER";
const GTAG_SCRIPT_ID = "educacube-gtag-js";
const GTAG_SCRIPT_SRC = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;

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

function carregarScriptAnalytics() {
    if (typeof document === "undefined") return;
    if (
        document.getElementById(GTAG_SCRIPT_ID) ||
        document.querySelector(`script[src="${GTAG_SCRIPT_SRC}"]`)
    ) {
        return;
    }

    const script = document.createElement("script");
    script.id = GTAG_SCRIPT_ID;
    script.async = true;
    script.src = GTAG_SCRIPT_SRC;
    document.head.appendChild(script);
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

    carregarScriptAnalytics();
    window.gtag("js", new Date());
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
