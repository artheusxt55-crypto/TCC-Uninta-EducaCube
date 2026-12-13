import { IconCube } from "./icons";
import { ROUTES } from "./content";

const PLATFORM_LINKS = [
    { href: "#plataforma", label: "A plataforma" },
    { href: "#como-funciona", label: "Como funciona" },
    { href: "#modulos", label: "Módulos" },
    { href: "#ecossistema", label: "Ecossistema" },
] as const;

const RESOURCE_LINKS = [
    { href: ROUTES.biblioteca, label: "Biblioteca digital" },
    { href: ROUTES.atlas, label: "Mapa da aprendizagem" },
    { href: ROUTES.aura, label: "AURA AI" },
    { href: ROUTES.login, label: "Área do Aluno" },
] as const;

const LEGAL_LINKS = [
    { href: ROUTES.privacidade, label: "Política de Privacidade" },
    { href: ROUTES.cookies, label: "Política de Cookies" },
] as const;

export default function SiteFooter() {
    return (
        <footer className="kl-footer">
            <div className="wrap">
                {/* Top manifesto spread (footer-variant-1) */}
                <div className="kl-footer__top">
                    <div className="kl-kicker kl-kicker--accent">
                        <span className="kl-kicker__line" aria-hidden="true" />
                        <span>EducaCube · Laboratório de Pesquisa</span>
                    </div>

                    <p className="kl-footer__statement">
                        Feito para quem diagnostica, planeja e{" "}
                        <span className="kl-h2__italic">
                            ensina todos os dias.
                        </span>
                    </p>

                    <div className="kl-footer__top-actions">
                        <a
                            href={ROUTES.login}
                            className="kl-btn-primary kl-btn-primary--light"
                        >
                            <span>Entrar na plataforma</span>
                            <svg
                                width="14"
                                height="14"
                                viewBox="0 0 14 14"
                                fill="none"
                                aria-hidden="true"
                                className="kl-arrow-icon"
                            >
                                <path
                                    d="M1 7h12M7 1l6 6-6 6"
                                    stroke="currentColor"
                                    strokeWidth="1.2"
                                    strokeLinecap="square"
                                />
                            </svg>
                        </a>

                        <a
                            href={ROUTES.aura}
                            className="kl-editorial-link"
                        >
                            <span>Conhecer a AURA AI</span>
                            <span className="kl-editorial-link__base" aria-hidden="true" />
                            <span className="kl-editorial-link__accent" aria-hidden="true" />
                        </a>
                    </div>
                </div>

                {/* Mid sitemap */}
                <div className="kl-footer__mid">
                    <div className="kl-footer__col">
                        <h3 className="kl-footer__col-heading">percurso</h3>
                        <ul className="kl-footer__list">
                            {PLATFORM_LINKS.map((link) => (
                                <li key={link.href}>
                                    <a href={link.href} className="kl-footer__link">
                                        <span>{link.label}</span>
                                        <span className="kl-footer__link-line" aria-hidden="true" />
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="kl-footer__col">
                        <h3 className="kl-footer__col-heading">recursos</h3>
                        <ul className="kl-footer__list">
                            {RESOURCE_LINKS.map((link) => (
                                <li key={link.href}>
                                    <a href={link.href} className="kl-footer__link">
                                        <span>{link.label}</span>
                                        <span className="kl-footer__link-line" aria-hidden="true" />
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="kl-footer__col">
                        <h3 className="kl-footer__col-heading">institucional</h3>
                        <ul className="kl-footer__list">
                            {LEGAL_LINKS.map((link) => (
                                <li key={link.href}>
                                    <a href={link.href} className="kl-footer__link">
                                        <span>{link.label}</span>
                                        <span className="kl-footer__link-line" aria-hidden="true" />
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                {/* Bottom colophon */}
                <div className="kl-footer__bottom">
                    <div className="kl-footer__wordmark">
                        <IconCube className="kl-footer__cube" />
                        <span>
                            Educa
                            <span className="kl-brand__italic">Cube.</span>
                        </span>
                    </div>

                    <span className="kl-footer__affiliation">
                        UNINTA · Laboratório de Pesquisa · Educação Básica &amp; Licenciatura
                    </span>
                </div>
            </div>
        </footer>
    );
}
