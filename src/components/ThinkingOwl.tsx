import { useEffect, useState } from "react";
import { useRive, useStateMachineInput } from "@rive-app/react-canvas";

interface ThinkingOwlProps {
  awake: boolean;
  size?: number;
}

export default function ThinkingOwl({ awake, size = 64 }: ThinkingOwlProps) {
  const [riveFalhou, setRiveFalhou] = useState(false);

  const { rive, RiveComponent } = useRive({
    src: "/aura-owl.riv",
    artboard: "Main",
    stateMachines: "State Machine 1",
    autoplay: true,
    onLoadError: () => setRiveFalhou(true),
  });

  const awakeInput = useStateMachineInput(
    rive,
    "State Machine 1",
    "awake"
  );

  useEffect(() => {
    if (awakeInput) {
      awakeInput.value = awake;
    }
  }, [awake, awakeInput]);

  return (
    <div
      className="aura-owl-wrap"
      style={{ width: size, height: size }}
    >
      {rive && !riveFalhou ? (
        <RiveComponent />
      ) : (
        <img
          src="/owl-404.png"
          alt=""
          width={size}
          height={size}
          style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
        />
      )}
    </div>
  );
}
