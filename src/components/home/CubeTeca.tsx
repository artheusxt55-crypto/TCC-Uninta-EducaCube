import { useState, type MouseEvent } from "react";
import { ArrowRight } from "lucide-react";

import EZPZTypeCube from "../ui/ezpz-type-cube";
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

const CUBE_PALETTES = [
    { top: "#e9d5ff", left: "#6d28d9", right: "#a855f7" },
    { top: "#f5d0fe", left: "#7e22ce", right: "#c084fc" },
    { top: "#ddd6fe", left: "#4c1d95", right: "#8b5cf6" },
] as const;

export default function CubeTeca() {
    const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
    const [paletteIdx, setPaletteIdx] = useState(0);

    const palette = CUBE_PALETTES[paletteIdx];

    const handleCubeMove = (event: MouseEvent<HTMLButtonElement>) => {
        const rect = event.currentTarget.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        setTilt({ rx: -y * 18, ry: x * 22 });
    };

    const handleCubeLeave = () => {
        setTilt({ rx: 0, ry: 0 });
    };

    const handleCubeClick = () => {
        setPaletteIdx((prev) => (prev + 1) % CUBE_PALETTES.length);
    };

    return (
        <section
            className="ec-section ec-cubeteca"
            id="cubeteca"
            aria-labelledby="cubeteca-title"
        >
            <div className="wrap">
                <div className="ec-cubeteca-card">
                    <div className="ec-cubeteca-card__top">
                        <div className="ec-cubeteca-card__main">
                            <div className="ec-cubeteca-card__eyebrow">
                                <img
                                    src="/logo-cubeteca.webp"
                                    alt=""
                                    className="ec-cubeteca-card__mark"
                                    width={20}
                                    height={20}
                                />
                                <span>CUBETECA · ACERVO DIGITAL</span>
                            </div>

                            <h2 id="cubeteca-title" className="ec-h2">
                                Cube<span className="ec-brand__accent">Teca</span>, a biblioteca aberta do EducaCube.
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

                        <div className="ec-cubeteca-cube-slot">
                            <button
                                type="button"
                                className="ec-cubeteca-cube-btn"
                                onMouseMove={handleCubeMove}
                                onMouseLeave={handleCubeLeave}
                                onClick={handleCubeClick}
                                aria-label="Cubo tipográfico interativo EducaCube — clique para alternar a iluminação"
                                title="Clique ou passe o mouse para interagir"
                            >
                                <div
                                    className="ec-cubeteca-cube-stage"
                                    style={{
                                        transform: `perspective(600px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                                    }}
                                >
                                    <EZPZTypeCube
                                        words={["EDUCA", "CUBE", "EDUCA", "CUBE"]}
                                        background="transparent"
                                        topColor={palette.top}
                                        leftColor={palette.left}
                                        rightColor={palette.right}
                                        fontFamily='"Space Grotesk", "Helvetica Neue", Arial, sans-serif'
                                        label="EducaCube"
                                    />
                                </div>
                            </button>
                        </div>
                    </div>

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
                </div>
            </div>
        </section>
    );
}
