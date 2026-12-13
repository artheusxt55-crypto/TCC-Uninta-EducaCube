import { useCallback, useEffect, useState } from "react";

import { usePerformanceMode } from "../hooks/usePerformanceMode";
import { useCookieConsent } from "../hooks/useCookieConsent";

import type { ModuleId } from "../components/home/content";

import SiteHeader from "../components/home/SiteHeader";
import Hero from "../components/home/Hero";
import Problem from "../components/home/Problem";
import Journey from "../components/home/Journey";
import Modules from "../components/home/Modules";
import Aura from "../components/home/Aura";
import Knowledge from "../components/home/Knowledge";
import Closing from "../components/home/Closing";
import SiteFooter from "../components/home/SiteFooter";
import ToolPanels from "../components/home/ToolPanels";
import CookieBanner from "../components/home/CookieBanner";

export default function LabPage() {
    const performanceMode = usePerformanceMode();
    const isFull = performanceMode === "full";

    const [activeModule, setActiveModule] = useState<ModuleId | null>(
        null
    );

    const [menuOpen, setMenuOpen] = useState(false);

    const cookies = useCookieConsent();

    const openModule = useCallback((id: ModuleId) => {
        setActiveModule(id);
    }, []);

    const closeModule = useCallback(() => {
        setActiveModule(null);
    }, []);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setActiveModule(null);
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

            <main className="main-container">
                <Hero isFull={isFull} />

                <Problem />

                <Journey onOpenModule={openModule} />

                <Modules onOpenModule={openModule} />

                <Aura />

                <Knowledge onOpenModule={openModule} />

                <Closing />
            </main>

            <SiteFooter />

            <div
                className={`overlay ${activeModule ? "active" : ""}`}
                onClick={closeModule}
            />

            <ToolPanels
                activeModule={activeModule}
                onClose={closeModule}
            />

            {cookies.showBanner && (
                <CookieBanner
                    onChoose={cookies.saveChoice}
                    onConfigure={cookies.openSettings}
                />
            )}
        </>
    );
}
