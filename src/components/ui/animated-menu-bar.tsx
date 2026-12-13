import React from "react";
import { ROUTES } from "../home/content";

export type MenuItemKey =
    | "inicio"
    | "como-funciona"
    | "modulos"
    | "biblioteca"
    | "mapa";

interface AnimatedMenuBarProps {
    active?: MenuItemKey;
    onSelect?: (key: MenuItemKey) => void;
}

interface MenuItem {
    key: MenuItemKey;
    label: string;
    href: string;
}

const MENU_ITEMS: MenuItem[] = [
    {
        key: "inicio",
        label: "Início",
        href: "#inicio",
    },
    {
        key: "como-funciona",
        label: "Como funciona",
        href: "#como-funciona",
    },
    {
        key: "modulos",
        label: "Módulos",
        href: "#modulos",
    },
    {
        key: "biblioteca",
        label: "Biblioteca",
        href: ROUTES.biblioteca,
    },
    {
        key: "mapa",
        label: "Ecossistema",
        href: "#ecossistema",
    },
];

interface MenuItemButtonProps {
    item: MenuItem;
    active: boolean;
    onSelect?: (key: MenuItemKey) => void;
}

function MenuItemButton({
    item,
    active,
    onSelect,
}: MenuItemButtonProps) {
    const handleClick = (
        event: React.MouseEvent<HTMLAnchorElement>
    ) => {
        onSelect?.(item.key);

        if (item.href.startsWith("#")) {
            const target = document.querySelector(item.href);

            if (target) {
                event.preventDefault();

                target.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                });

                window.history.replaceState(
                    null,
                    "",
                    item.href
                );
            }
        }
    };

    return (
        <a
            href={item.href}
            className={[
                "kl-nav-link",
                active ? "is-active" : "",
            ]
                .filter(Boolean)
                .join(" ")}
            aria-current={active ? "page" : undefined}
            onClick={handleClick}
        >
            <span className="kl-nav-link__text">
                {item.label}
                <span className="kl-nav-link__line kl-nav-link__line--base" aria-hidden="true" />
                <span className="kl-nav-link__line kl-nav-link__line--accent" aria-hidden="true" />
            </span>
        </a>
    );
}

export function AnimatedMenuBar({
    active = "inicio",
    onSelect,
}: AnimatedMenuBarProps) {
    return (
        <nav
            className="kl-masthead-nav"
            aria-label="Navegação principal"
        >
            {MENU_ITEMS.map((item) => (
                <MenuItemButton
                    key={item.key}
                    item={item}
                    active={active === item.key}
                    onSelect={onSelect}
                />
            ))}
        </nav>
    );
}

export default AnimatedMenuBar;
