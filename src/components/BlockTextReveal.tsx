"use client";

import * as React from "react";

type RevealType = "blocks" | "lines";
type Direction = "left" | "right" | "center";
type Align = "left" | "center" | "right";
type FontValue = React.CSSProperties & { variant?: string };

interface HighlightItem {
    text: string;
    block?: boolean;
    rounded?: number;
    textColor?: string;
    color?: string;
}

interface Props {
    text: string;
    font?: FontValue;
    align: Align;
    textColor: string;
    blockColor: string;
    revealType: RevealType;
    direction: Direction;
    rounded: number;
    speed: number;
    highlight?: HighlightItem[];
    style?: React.CSSProperties;
}

/**
 * Renderiza o título imediatamente legível no frame 0, preservando a API do componente
 * sem cortinas de bloqueio nem delays de animação.
 */
export default function BlockTextReveal(props: Partial<Props>) {
    const {
        text = "",
        font,
        align = "left",
        textColor = "inherit",
        style,
    } = props;

    return (
        <div
            style={{
                width: "100%",
                display: "flex",
                alignItems: "flex-start",
                justifyContent:
                    align === "center"
                        ? "center"
                        : align === "right"
                          ? "flex-end"
                          : "flex-start",
                ...style,
            }}
        >
            <span
                style={{
                    margin: 0,
                    width: "100%",
                    color: textColor,
                    textAlign: align,
                    ...font,
                }}
            >
                {text}
            </span>
        </div>
    );
}

BlockTextReveal.displayName = "Block Text Reveal";
