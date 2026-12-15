import type { HTMLAttributes } from "react";

export interface MorphingSquareProps
  extends HTMLAttributes<HTMLDivElement> {
  size?: number;
}

export default function MorphingSquare({
  size = 18,
  className = "",
  style,
  ...props
}: MorphingSquareProps) {
  return (
    <div
      className={`aura-morphing-square ${className}`.trim()}
      style={{
        width: size,
        height: size,
        minWidth: size,
        minHeight: size,
        ...style,
      }}
      aria-hidden="true"
      {...props}
    />
  );
}
