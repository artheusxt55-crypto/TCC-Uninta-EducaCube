import { useEffect, useState } from "react";

import { IconClose, IconMenu } from "./icons";
import { ROUTES } from "./content";
import AnimatedMenuBar, {
    type MenuItemKey,
} from "../ui/animated-menu-bar";

type SiteHeaderProps = {
    menuOpen: boolean;
    onToggleMenu: () => void;
    onCloseMenu: () => void;
};

const MOBILE_NAV_LINKS = [
    { href: "#inicio", label: "Início" },
    { href: "#modulos", label: "Módulos" },
    { href: "#aura", label: "AURA" },
    { href: ROUTES.biblioteca, label: "Biblioteca" },
] as const;

function getCurrentMenuItem(): MenuItemKey {
    const hash = window.location.hash;

    switch (hash) {
        case "#modulos":
        case "#ferramentas":
        case "#plataforma":
        case "#como-funciona":
        case "#ecossistema":
            return "modulos";

        case "#aura":
            return "aura";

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
        document.body.style.overflow = menuOpen ? "hidden" : "";
        return () => {
            document.body.style.overflow = "";
        };
    }, [menuOpen]);

    const handleMenuSelect = (key: MenuItemKey) => {
        setActiveMenu(key);
    };

    const handleMobileLinkClick = (href: string) => {
        if (href === "#inicio") {
            setActiveMenu("inicio");
        } else if (href === "#modulos") {
            setActiveMenu("modulos");
        } else if (href === "#aura") {
            setActiveMenu("aura");
        }

        onCloseMenu();
    };

    return (
        <>
            <header className="ec-header">
                <div className="ec-header__inner">
                    <a
                        href="#inicio"
                        className="ec-brand"
                        aria-label="EducaCube — início"
                    >
                        <img
                            src="/logo-cubeteca.webp"
                            alt=""
                            className="ec-brand__logo"
                            width={30}
                            height={30}
                        />

                        <span className="ec-brand__name">
                            Educa
                            <span className="ec-brand__accent">Cube</span>
                        </span>
                    </a>

                    <AnimatedMenuBar
                        active={activeMenu}
                        onSelect={handleMenuSelect}
                    />

                    <div className="ec-header__actions">
                        <a
                            href={ROUTES.login}
                            className="ec-header__login"
                        >
                            Entrar
                        </a>

                        <a
                            href={ROUTES.aura}
                            className="ec-header__cta"
                        >
                            Abrir AURA
                        </a>
                    </div>

                    <button
                        type="button"
                        className="ec-menu-toggle"
                        aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
                        aria-expanded={menuOpen}
                        onClick={onToggleMenu}
                    >
                        {menuOpen ? <IconClose /> : <IconMenu />}
                    </button>
                </div>
            </header>

            {menuOpen && (
                <div
                    className="ec-mobile-drawer"
                    role="dialog"
                    aria-label="Menu de navegação"
                >
                    <nav className="ec-mobile-drawer__nav" aria-label="Navegação mobile">
                        {MOBILE_NAV_LINKS.map((link) => (
                            <a
                                key={link.href}
                                href={link.href}
                                className="ec-mobile-drawer__link"
                                onClick={() => handleMobileLinkClick(link.href)}
                            >
                                {link.label}
                            </a>
                        ))}
                    </nav>

                    <div className="ec-mobile-drawer__actions">
                        <a
                            href={ROUTES.login}
                            className="ec-btn ec-btn--secondary"
                            onClick={onCloseMenu}
                        >
                            Entrar
                        </a>

                        <a
                            href={ROUTES.aura}
                            className="ec-btn ec-btn--primary"
                            onClick={onCloseMenu}
                        >
                            Abrir AURA
                        </a>
                    </div>
                </div>
            )}
        </>
    );
}
