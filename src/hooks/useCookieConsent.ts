import { useEffect, useState } from "react";

import {
    aceitarAnalytics,
    recusarAnalytics,
} from "../lib/analytics";

export type CookieChoice = "aceito" | "recusado";

const STORAGE_KEY = "educacube_cookie_consent";

   
                                        
                                                                   
                                            
   
export function useCookieConsent() {
    const [showBanner, setShowBanner] = useState(false);

    useEffect(() => {
        const consentimento = localStorage.getItem(STORAGE_KEY);

        if (!consentimento) {
            setShowBanner(true);
            recusarAnalytics();
            return;
        }

        if (consentimento === "aceito") {
            aceitarAnalytics();
        } else {
            recusarAnalytics();
        }
    }, []);

    const saveChoice = (escolha: CookieChoice) => {
        localStorage.setItem(STORAGE_KEY, escolha);

        const secureFlag = window.location.protocol === "https:" ? "; Secure" : "";
        document.cookie =
            `${STORAGE_KEY}=${escolha}; ` +
            `Max-Age=31536000; ` +
            `Path=/; ` +
            `SameSite=Lax${secureFlag}`;

        if (escolha === "aceito") {
            aceitarAnalytics();
        } else {
            recusarAnalytics();
        }

        setShowBanner(false);
    };

    const openSettings = () => {
        window.location.href = "/cookies.html";
    };

    return { showBanner, saveChoice, openSettings };
}
