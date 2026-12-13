import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { IconCube } from "./icons";
import { ROUTES } from "./content";
import AnimatedMenuBar, {
    type MenuItemKey,
} from "../ui/animated-menu-bar";

type SiteHeaderProps = {
    menuOpen: boolean;
    onToggleMenu: () => void;
    onCloseMenu: () => void;
};

const OUT_EXPO = [0.16, 1, 0.3, 1] as const;

const MOBILE_NAV_LINKS = [
    { href: "#inicio", label: "Início" },
    { href: "#plataforma", label: "A plataforma" },
    { href: "#como-funciona", label: "Como funciona" },
    { href: "#modulos", label: "Módulos" },
    { href: ROUTES.biblioteca, label: "Biblioteca" },
    { href: "#ecossistema", label: "Ecossistema" },
] as const;

function getCurrentMenuItem(): MenuItemKey {
    const hash = window.location.hash;

    switch (hash) {
        case "#como-funciona":
            return "como-funciona";

        case "#modulos":
        case "#ferramentas":
            return "modulos";

        case "#ecossistema":
            return "mapa";

        default:
            return "inicio";
    }
}

export default function SiteHeader({
    menuOpen,
    onToggleMenu,
    onCloseMenu,
}: SiteHeaderProps) {
    const [activeMenu, setActiveMenu] =
        useState<MenuItemKey>("inicio");
    const [scrolled, setScrolled] = useState(false);
    const prefersReduced = useReducedMotion();

    useEffect(() => {
        const handleHashChange = () => {
            setActiveMenu(getCurrentMenuItem());
        };

        handleHashChange();
        window.addEventListener("hashchange", handleHashChange);

        return () => {
            window.removeEventListener("hashchange", handleHashChange);
        };
    }, []);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 40);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    useEffect(() => {
        document.body.style.overflow = menuOpen ? "hidden" : "";
        return () => {
            document.body.style.overflow = "";
        };
    }, [menuOpen]);

    const handleMenuSelect = (key: MenuItemKey) => {
        setActiveMenu(key);
    };

    const handleMobileLinkClick = (href: string) => {
        if (href === "#inicio" || href === "#plataforma") {
            setActiveMenu("inicio");
        }

        if (href === "#como-funciona") {
            setActiveMenu("como-funciona");
        }

        if (href === "#modulos" || href === "#ferramentas") {
            setActiveMenu("modulos");
        }

        if (href === "#ecossistema") {
            setActiveMenu("mapa");
        }

        onCloseMenu();
    };

    return (
        <>
            <header className={`kl-masthead ${scrolled ? "is-scrolled" : ""}`}>
                <div className="kl-masthead__inner">
                    <a
                        href="#inicio"
                        className="kl-brand"
                        aria-label="EducaCube — início"
                    >
                        <IconCube className="kl-brand__cube" />

                        <span className="kl-brand__wordmark">
                            Educa
                            <span className="kl-brand__italic">Cube</span>
                        </span>

                        <span className="kl-brand__divider" aria-hidden="true" />

                        <span className="kl-brand__affiliation">
                            UNINTA · Laboratório
                        </span>
                    </a>

                    <AnimatedMenuBar
                        active={activeMenu}
                        onSelect={handleMenuSelect}
                    />

                    <div className="kl-masthead__actions">
                        <a
                            href={ROUTES.login}
                            className="kl-header-link"
                        >
                            <span>Entrar no Painel</span>
                            <span className="kl-header-link__bar" aria-hidden="true">
                                <span className="kl-header-link__fill" />
                            </span>
                        </a>

                        <a
                            href={ROUTES.aura}
                            className="kl-header-aura"
                        >
                            AURA AI
                        </a>
                    </div>

                    <button
                        type="button"
                        className={`kl-menu-toggle ${menuOpen ? "is-open" : ""}`}
                        aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
                        aria-expanded={menuOpen}
                        onClick={onToggleMenu}
                    >
                        <span className="kl-menu-toggle__label">
                            {menuOpen ? "Fechar" : "Menu"}
                        </span>

                        <span className="kl-menu-toggle__bars" aria-hidden="true">
                            <span className="kl-menu-toggle__bar kl-menu-toggle__bar--top" />
                            <span className="kl-menu-toggle__bar kl-menu-toggle__bar--bottom" />
                        </span>
                    </button>
                </div>

                {/* Scroll-aware hairline */}
                <motion.div
                    aria-hidden="true"
                    initial={false}
                    animate={{ opacity: scrolled ? 1 : 0 }}
                    transition={{
                        duration: prefersReduced ? 0 : 0.45,
                        ease: OUT_EXPO,
                    }}
                    className="kl-masthead__hairline"
                />
            </header>

            <AnimatePresence>
                {menuOpen && (
                    <motion.div
                        initial={{ opacity: prefersReduced ? 1 : 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: prefersReduced ? 1 : 0 }}
                        transition={{
                            duration: prefersReduced ? 0 : 0.35,
                            ease: OUT_EXPO,
                        }}
                        className="kl-mobile-overlay"
                    >
                        <div className="kl-mobile-overlay__inner">
                            <nav
                                className="kl-mobile-overlay__nav"
                                aria-label="Navegação mobile"
                            >
                                <ul>
                                    {MOBILE_NAV_LINKS.map((link, index) => (
                                        <li
                                            key={link.href}
                                            className="kl-mobile-overlay__item"
                                        >
                                            <motion.a
                                                href={link.href}
                                                onClick={() =>
                                                    handleMobileLinkClick(link.href)
                                                }
                                                initial={
                                                    prefersReduced
                                                        ? false
                                                        : { transform: "translateY(110%)" }
                                                }
                                                animate={{ transform: "translateY(0%)" }}
                                                exit={
                                                    prefersReduced
                                                        ? undefined
                                                        : { transform: "translateY(110%)" }
                                                }
                                                transition={{
                                                    duration: prefersReduced ? 0 : 0.75,
                                                    delay: prefersReduced ? 0 : 0.05 + index * 0.05,
                                                    ease: OUT_EXPO,
                                                }}
                                                className="kl-mobile-overlay__link"
                                            >
                                                {link.label}
                                            </motion.a>
                                        </li>
                                    ))}
                                </ul>
                            </nav>

                            <div className="kl-mobile-overlay__footer">
                                <a
                                    href={ROUTES.login}
                                    className="kl-mobile-overlay__cta"
                                    onClick={onCloseMenu}
                                >
                                    Entrar no Painel
                                </a>

                                <a
                                    href={ROUTES.aura}
                                    className="kl-mobile-overlay__cta kl-mobile-overlay__cta--accent"
                                    onClick={onCloseMenu}
                                >
                                    AURA AI
                                </a>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
