import React from "react";
import { ROUTES } from "../home/content";

export type MenuItemKey =
    | "inicio"
    | "modulos"
    | "aura"
    | "biblioteca";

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
        key: "modulos",
        label: "Módulos",
        href: "#modulos",
    },
    {
        key: "aura",
        label: "AURA",
        href: "#aura",
    },
    {
        key: "biblioteca",
        label: "Biblioteca",
        href: ROUTES.biblioteca,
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
                "ec-nav__link",
                active ? "is-active" : "",
            ]
                .filter(Boolean)
                .join(" ")}
            aria-current={active ? "page" : undefined}
            onClick={handleClick}
        >
            {item.label}
        </a>
    );
}

export function AnimatedMenuBar({
    active = "inicio",
    onSelect,
}: AnimatedMenuBarProps) {
    return (
        <nav
            className="ec-nav"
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
