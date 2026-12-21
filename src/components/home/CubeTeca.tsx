import { ArrowRight } from "lucide-react";

import { ROUTES } from "./content";

const CUBETECA_INDEX = [
    {
        code: "01",
        title: "Leitura direta sem cadastro",
        detail: "Abra apostilas, livros e PDFs no navegador ou baixe em um clique — acervo público acessível a qualquer hora.",
    },
    {
        code: "02",
        title: "Curadoria por área e sinopse",
        detail: "Filtros por disciplina, busca rápida sem acento e resumo pedagógico pronto antes mesmo de abrir o arquivo.",
    },
    {
        code: "03",
        title: "Favoritos e histórico no seu ritmo",
        detail: "Salve os materiais que usa em aula e retome os acessos recentes sincronizados com a sua navegação.",
    },
] as const;

export default function CubeTeca() {
    return (
        <section
            className="ec-section ec-cubeteca"
            id="cubeteca"
            aria-labelledby="cubeteca-title"
        >
            <div className="wrap">
                <div className="ec-cubeteca-card">
                    <div className="ec-cubeteca-card__index" aria-label="Recursos da CubeTeca">
                        {CUBETECA_INDEX.map(({ code, title, detail }) => (
                            <div key={code} className="ec-cubeteca-row">
                                <span className="ec-cubeteca-row__code">{code}</span>
                                <div className="ec-cubeteca-row__body">
                                    <h3 className="ec-cubeteca-row__title">{title}</h3>
                                    <p className="ec-cubeteca-row__detail">{detail}</p>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="ec-cubeteca-card__main">
                        <div className="ec-cubeteca-card__eyebrow">
                            <img
                                src="/logo-cubeteca.webp"
                                alt=""
                                className="ec-cubeteca-card__mark"
                                width={22}
                                height={22}
                            />
                            <span>CUBETECA · ACERVO DIGITAL</span>
                        </div>

                        <h2 id="cubeteca-title" className="ec-h2">
                            CubeTeca, a biblioteca aberta do EducaCube.
                        </h2>

                        <p className="ec-subtitle">
                            Materiais didáticos, livros e roteiros reunidos em um
                            acervo organizado para consulta imediata — feito para
                            estudar, preparar aula e compartilhar sem fricção.
                        </p>

                        <div className="ec-cubeteca-card__cta">
                            <a
                                href={ROUTES.biblioteca}
                                className="ec-btn ec-btn--secondary"
                            >
                                <span>Explorar CubeTeca</span>
                                <ArrowRight
                                    size={16}
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                    className="ec-arrow"
                                />
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
