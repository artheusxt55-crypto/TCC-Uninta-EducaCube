import React, { forwardRef, useRef } from "react";

import { AnimatedBeam } from "../ui/animated-beam";
import { cn } from "../../lib/utils";

const FlowNode = forwardRef<
    HTMLDivElement,
    {
        className?: string;
        label: string;
        sublabel?: string;
        isCenter?: boolean;
        children?: React.ReactNode;
    }
>(({ className, label, sublabel, isCenter, children }, ref) => {
    return (
        <div className={cn("ec-flow-node-wrap", isCenter && "ec-flow-node-wrap--center")}>
            <div
                ref={ref}
                className={cn(
                    "ec-flow-node",
                    isCenter && "ec-flow-node--aura",
                    className
                )}
            >
                {children}
            </div>
            <span className={cn("ec-flow-node__label", isCenter && "ec-flow-node__label--aura")}>
                {label}
            </span>
            {sublabel && <span className="ec-flow-node__sub">{sublabel}</span>}
        </div>
    );
});

FlowNode.displayName = "FlowNode";

export default function AuraFlowBeam() {
    const containerRef = useRef<HTMLDivElement>(null);
    const driveRef = useRef<HTMLDivElement>(null);
    const docsRef = useRef<HTMLDivElement>(null);
    const auraRef = useRef<HTMLDivElement>(null);
    const wordRef = useRef<HTMLDivElement>(null);

    return (
        <div className="ec-flow-panel" aria-label="Fluxo de integração da AURA com Google Drive, Google Docs e Microsoft Word">
            <div className="ec-flow-panel__head">
                <h3 className="ec-flow-panel__title">
                    EducaCube <span className="ec-flow-panel__accent">Connect.</span>
                </h3>
                <p className="ec-flow-panel__desc">
                    Conecte suas aulas ou estudos sem sair da plataforma.
                </p>
            </div>

            <div className="ec-flow-canvas" ref={containerRef}>
                <div className="ec-flow-grid">
                    <div className="ec-flow-col ec-flow-col--left">
                        <FlowNode ref={driveRef} label="Google Drive" sublabel="Acervo e PDFs">
                            <FlowIcons.googleDrive />
                        </FlowNode>

                        <FlowNode ref={docsRef} label="Google Docs" sublabel="Planos e textos">
                            <FlowIcons.googleDocs />
                        </FlowNode>
                    </div>

                    <div className="ec-flow-col ec-flow-col--center">
                        <FlowNode ref={auraRef} label="AURA" sublabel="Núcleo IA" isCenter>
                            <img
                                src="/aura-logo-fluxo.webp"
                                alt="Logo da AURA"
                                className="ec-flow-aura-img"
                                width={76}
                                height={76}
                            />
                        </FlowNode>
                    </div>

                    <div className="ec-flow-col ec-flow-col--right">
                        <FlowNode ref={wordRef} label="Microsoft Word" sublabel="Documentos .docx">
                            <FlowIcons.word />
                        </FlowNode>
                    </div>
                </div>

                {/* Fluxo 1: Google Drive -> AURA */}
                <AnimatedBeam
                    containerRef={containerRef}
                    fromRef={driveRef}
                    toRef={auraRef}
                    curvature={-55}
                    endYOffset={-10}
                    duration={4.2}
                    gradientStartColor="#c084fc"
                    gradientStopColor="#7c3aed"
                />

                {/* Fluxo 2: Google Docs -> AURA */}
                <AnimatedBeam
                    containerRef={containerRef}
                    fromRef={docsRef}
                    toRef={auraRef}
                    curvature={55}
                    endYOffset={10}
                    delay={0.6}
                    duration={4.5}
                    gradientStartColor="#a78bfa"
                    gradientStopColor="#6d28d9"
                />

                {/* Fluxo 3: Microsoft Word -> AURA */}
                <AnimatedBeam
                    containerRef={containerRef}
                    fromRef={wordRef}
                    toRef={auraRef}
                    curvature={0}
                    reverse
                    delay={0.3}
                    duration={4.0}
                    gradientStartColor="#e879f9"
                    gradientStopColor="#8b5cf6"
                />
            </div>
        </div>
    );
}

const FlowIcons = {
    googleDrive: () => (
        <svg width="28" height="28" viewBox="0 0 87.3 78" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path
                d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z"
                fill="#0066da"
            />
            <path
                d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z"
                fill="#00ac47"
            />
            <path
                d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z"
                fill="#ea4335"
            />
            <path
                d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z"
                fill="#00832d"
            />
            <path
                d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z"
                fill="#2684fc"
            />
            <path
                d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z"
                fill="#ffba00"
            />
        </svg>
    ),
    googleDocs: () => (
        <svg width="24" height="30" viewBox="0 0 47 65" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path
                d="M29.375,0 L4.40625,0 C1.9828125,0 0,1.99431818 0,4.43181818 L0,60.5681818 C0,63.0056818 1.9828125,65 4.40625,65 L42.59375,65 C45.0171875,65 47,63.0056818 47,60.5681818 L47,17.7272727 L29.375,0 Z"
                fill="#4285F4"
            />
            <path
                d="M29.375,0 L29.375,13.2954545 C29.375,15.7440341 31.3467969,17.7272727 33.78125,17.7272727 L47,17.7272727 L29.375,0 Z"
                fill="#A1C2FA"
            />
            <path
                d="M11.75,32.5 L35.25,32.5 L35.25,35.45 L11.75,35.45 Z M11.75,38.41 L35.25,38.41 L35.25,41.36 L11.75,41.36 Z M11.75,44.32 L35.25,44.32 L35.25,47.27 L11.75,47.27 Z M11.75,50.23 L29.375,50.23 L29.375,53.18 L11.75,53.18 Z"
                fill="#F1F1F1"
            />
        </svg>
    ),
    word: () => (
        <svg width="28" height="28" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <rect x="14" y="6" width="28" height="36" rx="3" fill="#2B579A" />
            <rect x="14" y="6" width="28" height="9" rx="2" fill="#41A5EE" />
            <rect x="14" y="15" width="28" height="9" fill="#2B7CD3" />
            <rect x="14" y="24" width="28" height="9" fill="#185ABD" />
            <rect x="14" y="33" width="28" height="9" rx="2" fill="#103F91" />
            <rect x="4" y="12" width="22" height="24" rx="3" fill="#185ABD" />
            <path
                d="M8.6 17.5h2.55l1.65 8.1 2.05-8.1h2.3l2.05 8.1 1.65-8.1h2.55l-2.95 13h-2.45l-2-7.85-2 7.85h-2.45l-2.95-13z"
                fill="#FFFFFF"
            />
        </svg>
    ),
};
