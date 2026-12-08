import type { CSSProperties } from "react";
import ruwalBadge from "../assets/ruwal.webp";
import "./brand.css";

type GameLogoProps = {
  variant?: "dark" | "light" | "stamp";
  size?: CSSProperties["fontSize"];
};

export function GameLogo({ variant = "dark", size }: GameLogoProps) {
  return (
    <span
      className="vm-game-logo"
      data-variant={variant}
      style={{ fontSize: size }}
      role="img"
      aria-label="Vuelve Mañana"
    >
      <span className="vm-game-logo-words" aria-hidden="true">
        <span>VUELVE</span>{" "}<span>MAÑANA</span>
      </span>
      {variant === "stamp" && (
        <span className="vm-game-logo-caption" aria-hidden="true">
          VENTANILLA 07
        </span>
      )}
    </span>
  );
}

type DevMarkProps = {
  variant?: "wordmark" | "badge";
  surface?: "dark" | "light";
};

export function DevMark({ variant = "wordmark", surface = "dark" }: DevMarkProps) {
  return (
    <span
      className="vm-dev-mark"
      data-variant={variant}
      data-surface={surface}
      role="img"
      aria-label="RUWAL"
    >
      {variant === "badge" ? (
        <img src={ruwalBadge} width={192} height={192} alt="" />
      ) : (
        <span aria-hidden="true">RUWAL</span>
      )}
    </span>
  );
}
