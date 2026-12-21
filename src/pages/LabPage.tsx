import { useEffect, useState } from "react";

import { usePerformanceMode } from "../hooks/usePerformanceMode";
import { useCookieConsent } from "../hooks/useCookieConsent";

import HomeBackground from "../components/home/HomeBackground";
import SiteHeader from "../components/home/SiteHeader";
import Hero from "../components/home/Hero";
import Modules from "../components/home/Modules";
import CubeTeca from "../components/home/CubeTeca";
import Aura from "../components/home/Aura";
import Closing from "../components/home/Closing";
import SiteFooter from "../components/home/SiteFooter";
import CookieBanner from "../components/home/CookieBanner";

export default function LabPage() {
    const performanceMode = usePerformanceMode();
    const isFull = performanceMode === "full";

    const [menuOpen, setMenuOpen] = useState(false);

    const cookies = useCookieConsent();

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setMenuOpen(false);
            }
        };

        document.addEventListener("keydown", handleKeyDown);

        return () =>
            document.removeEventListener("keydown", handleKeyDown);
    }, []);

    return (
        <>
            <SiteHeader
                menuOpen={menuOpen}
                onToggleMenu={() => setMenuOpen((value) => !value)}
                onCloseMenu={() => setMenuOpen(false)}
            />

            <HomeBackground />

            <main className="main-container">
                <Hero isFull={isFull} />

                <Modules />

                <CubeTeca />

                <Aura />

                <Closing />
            </main>

            <SiteFooter />

            {cookies.showBanner && (
                <CookieBanner
                    onChoose={cookies.saveChoice}
                    onConfigure={cookies.openSettings}
                />
            )}
        </>
    );
}
