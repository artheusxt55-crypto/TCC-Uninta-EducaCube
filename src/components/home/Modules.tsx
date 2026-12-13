import ActionLink from "./ActionLink";
import { IconArrow } from "./icons";
import { MODULES, ROUTES, SUPPORT_RESOURCES } from "./content";
import type { ModuleId } from "./content";

type ModulesProps = {
    onOpenModule: (id: ModuleId) => void;
};

export default function Modules({ onOpenModule }: ModulesProps) {
    return (
        <section
            className="kl-section kl-modules"
            id="modulos"
            aria-labelledby="modules-title"
        >
            <span id="ferramentas" className="anchor-mark" aria-hidden="true" />

            <div className="wrap">
                {/* Asymmetric header (features-variant-1) */}
                <div className="kl-index-head">
                    <div className="kl-index-head__side">
                        <div className="kl-kicker">
                            <span className="kl-kicker__line" aria-hidden="true" />
                            <span>Instrumentos · Quatro módulos</span>
                        </div>

                        <p className="kl-side-note">
                            Selecione qualquer módulo abaixo para abrir o painel
                            interativo de consulta e planejamento.
                        </p>
                    </div>

                    <div className="kl-index-head__main">
                        <h2 id="modules-title" className="kl-h2">
                            Peças do mesmo fluxo,{" "}
                            <span className="kl-h2__italic">
                                sem ferramentas soltas.
                            </span>
                        </h2>
                    </div>
                </div>

                {/* Editorial Index rows opening ToolPanels */}
                <ol
                    className="kl-index-list"
                    aria-label="Módulos de trabalho pedagógico"
                >
                    {MODULES.map(({ id, numero, nome, etapa, descricao, funcao }) => (
                        <li
                            key={id}
                            className="kl-index-row kl-index-row--interactive"
                        >
                            <ActionLink
                                action={{
                                    kind: "module",
                                    id,
                                    label: `Abrir ${nome}`,
                                }}
                                onOpenModule={onOpenModule}
                                className="kl-module-trigger"
                            >
                                <span className="kl-module-trigger__wash" aria-hidden="true" />

                                <span className="kl-index-row__grid">
                                    <span className="kl-index-row__num">
                                        <span>{numero}</span>
                                    </span>

                                    <span className="kl-index-row__title">
                                        <span className="kl-module-name">{nome}</span>
                                        <span className="kl-index-row__caption">
                                            {etapa}
                                        </span>
                                    </span>

                                    <span className="kl-index-row__desc">
                                        <span className="kl-module-desc">
                                            {descricao} {funcao}
                                        </span>
                                    </span>

                                    <span className="kl-module-cta">
                                        <span>Abrir módulo</span>
                                        <IconArrow className="kl-module-cta__arrow" />
                                    </span>
                                </span>
                            </ActionLink>
                        </li>
                    ))}
                </ol>

                {/* Spotlight row: Ecossistema integrado (features-variant-1 SpotlightRow) */}
                <div
                    id="ecossistema"
                    className="kl-spotlight"
                >
                    <div className="kl-spotlight__wash" aria-hidden="true" />

                    <div className="kl-spotlight__grid">
                        <div className="kl-spotlight__left">
                            <div className="kl-kicker kl-kicker--accent">
                                <span className="kl-kicker__line" aria-hidden="true" />
                                <span>Ecossistema integrado</span>
                            </div>

                            <div className="kl-spotlight__numeral-row">
                                <span className="kl-spotlight__numeral">05–07</span>
                                <span className="kl-spotlight__sub">
                                    acervo &amp; apoio
                                </span>
                            </div>
                        </div>

                        <div className="kl-spotlight__right">
                            <h3 className="kl-spotlight__heading">
                                Um ecossistema contínuo,{" "}
                                <span className="kl-h2__italic">
                                    não uma lista isolada.
                                </span>
                            </h3>

                            <p className="kl-spotlight__lead">
                                Biblioteca digital, Mapa da Aprendizagem e AURA AI
                                conversam diretamente com os quatro módulos ao longo
                                de todo o ano letivo.
                            </p>

                            <ul className="kl-spotlight__resources">
                                {SUPPORT_RESOURCES.map((resource) => (
                                    <li
                                        key={resource.nome}
                                        className="kl-spotlight__item"
                                    >
                                        <div>
                                            <strong>{resource.nome}</strong>
                                            <p>{resource.funcao}</p>
                                        </div>

                                        <a
                                            href={resource.href}
                                            className="kl-editorial-link"
                                        >
                                            <span>{resource.cta}</span>
                                            <span className="kl-editorial-link__base" aria-hidden="true" />
                                            <span className="kl-editorial-link__accent" aria-hidden="true" />
                                        </a>
                                    </li>
                                ))}
                            </ul>

                            <a
                                href={ROUTES.aura}
                                className="kl-spotlight__cta"
                            >
                                <span>Conhecer a AURA AI</span>
                                <span className="kl-header-link__bar" aria-hidden="true">
                                    <span className="kl-header-link__fill" />
                                </span>
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
