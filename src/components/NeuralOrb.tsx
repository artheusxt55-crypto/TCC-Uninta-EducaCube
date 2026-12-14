import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";

import {
  useRive,
  useViewModelInstanceBoolean,
  useViewModelInstanceTrigger,
  Layout,
  Fit,
  Alignment,
} from "@rive-app/react-canvas";

export type AuraState =
  | "idle"
  | "listening"
  | "sending"
  | "thinking"
  | "generating"
  | "complete"
  | "speaking"
  | "error"
  | "offline";

interface NeuralOrbProps {
  state: AuraState;
  size?: number;
  audioLevel?: number;
}

export default function NeuralOrb({
  state,
  size = 48,
  audioLevel = 0,
}: NeuralOrbProps) {
  const reducedMotion = useReducedMotion();

  const previousStateRef = useRef<AuraState>(state);
  const [riveFalhou, setRiveFalhou] = useState(false);

  const { rive, RiveComponent } = useRive({
    src: "/ai-orb-mascot.riv",
    autoplay: !reducedMotion,
    autoBind: true,
    onLoadError: () => setRiveFalhou(true),

    layout: new Layout({
      fit: Fit.Cover,
      alignment: Alignment.Center,
    }),
  });

  const vmInstance = rive?.viewModelInstance;

    
                                                                 
                      
                                                                 
     

  const { setValue: setLoading } =
    useViewModelInstanceBoolean(
      "loadingBoolean",
      vmInstance
    );

  const { setValue: setTyping } =
    useViewModelInstanceBoolean(
      "typingBoolean",
      vmInstance
    );

  const { trigger: fireCorrect } =
    useViewModelInstanceTrigger(
      "correct",
      vmInstance
    );

  const { trigger: fireWrong } =
    useViewModelInstanceTrigger(
      "wrong",
      vmInstance
    );

  const { trigger: fireJump } =
    useViewModelInstanceTrigger(
      "jump",
      vmInstance
    );

    
                                                                 
                
    
                                                   
                                                                 
     

  useEffect(() => {
    if (!setLoading || !setTyping) return;

    switch (state) {
        
                                                    
         
      case "sending":
      case "thinking":
      case "generating":
        setLoading(true);
        setTyping(false);
        break;

        
                                      
         
      case "speaking":
        setLoading(false);
        setTyping(true);
        break;

        
                         
         
      case "idle":
      case "complete":
      case "offline":
      case "error":
      case "listening":
      default:
        setLoading(false);
        setTyping(false);
        break;
    }
  }, [
    state,
    setLoading,
    setTyping,
  ]);

    
                                                                 
                     
                                                                 
     

  useEffect(() => {
    const previousState =
      previousStateRef.current;

      
                         
       
    if (
      previousState !== "complete" &&
      state === "complete"
    ) {
      fireCorrect?.();
    }

      
           
       
    if (
      previousState !== "error" &&
      state === "error"
    ) {
      fireWrong?.();
    }

      
                              
       
    if (
      previousState !== "listening" &&
      state === "listening"
    ) {
      fireJump?.();
    }

    previousStateRef.current = state;
  }, [
    state,
    fireCorrect,
    fireWrong,
    fireJump,
  ]);

    
                                                                 
              
                                                                 
     

  useEffect(() => {
    if (!rive) return;

    if (reducedMotion) {
      rive.pause();
    } else {
      rive.play();
    }
  }, [
    rive,
    reducedMotion,
  ]);

    
                                                                 
                
    
                                           
                                                
                                     
                                                                 
     

  useEffect(() => {
    void audioLevel;
  }, [audioLevel]);

    
                                                                 
           
                                                                 
     

  return (
    <div
      className={`aura-orb aura-orb-${state}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        minWidth: `${size}px`,
        minHeight: `${size}px`,
        position: "relative",
        display: "block",
        flex: "0 0 auto",
        overflow: "visible",
        lineHeight: 0,
      }}
      aria-hidden="true"
    >
      {rive && !riveFalhou ? (
        <RiveComponent
          style={{
            width: "100%",
            height: "100%",
            minWidth: "100%",
            minHeight: "100%",
            display: "block",
          }}
        />
      ) : (
        <svg viewBox="0 0 120 120" className="aura-orb-svg" aria-hidden="true">
          <defs>
            <radialGradient id="auraOrbFallbackGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(167, 139, 250, 0.42)" />
              <stop offset="65%" stopColor="rgba(133, 61, 219, 0.14)" />
              <stop offset="100%" stopColor="rgba(133, 61, 219, 0)" />
            </radialGradient>
          </defs>
          <circle cx="60" cy="60" r="54" fill="url(#auraOrbFallbackGrad)" className="aura-orb-glow" />
          <g className="aura-orb-core">
            <circle cx="60" cy="60" r="44" className="aura-orb-shell aura-orb-shell-outer" />
            <circle cx="60" cy="60" r="30" className="aura-orb-shell aura-orb-shell-inner" />
            <line x1="20" y1="60" x2="100" y2="60" className="aura-orb-line" />
            <line x1="60" y1="20" x2="60" y2="100" className="aura-orb-line" />
            <line x1="32" y1="32" x2="88" y2="88" className="aura-orb-line" />
          </g>
          <circle cx="60" cy="60" r="8" className="aura-orb-core-dot" />
        </svg>
      )}
    </div>
  );
}
