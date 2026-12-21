import { ROUTES } from "./content";

const FOOTER_LINKS = [
    { href: ROUTES.biblioteca, label: "Biblioteca" },
    { href: ROUTES.privacidade, label: "Privacidade" },
    { href: ROUTES.cookies, label: "Cookies" },
    { href: ROUTES.login, label: "Entrar" },
] as const;

export default function SiteFooter() {
    return (
        <footer className="ec-footer">
            <div className="wrap ec-footer__inner">
                <div className="ec-footer__brand">
                    <img
                        src="/logo-cubeteca.webp"
                        alt=""
                        className="ec-footer__logo"
                        width={22}
                        height={22}
                    />
                    <span>EducaCube · UNINTA</span>
                </div>

                <nav
                    className="ec-footer__nav"
                    aria-label="Rodapé"
                >
                    {FOOTER_LINKS.map((link) => (
                        <a
                            key={link.href}
                            href={link.href}
                            className="ec-footer__link"
                        >
                            {link.label}
                        </a>
                    ))}
                </nav>
            </div>
        </footer>
    );
}
