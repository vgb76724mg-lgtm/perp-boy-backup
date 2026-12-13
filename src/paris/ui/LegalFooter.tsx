import type { CSSProperties } from "react";

const style: CSSProperties = {
  position: "fixed",
  left: 0,
  right: 0,
  bottom: "calc(env(safe-area-inset-bottom, 0px) + 8px)",
  textAlign: "center",
  fontFamily: "ui-monospace, 'Cascadia Mono', Menlo, Consolas, monospace",
  fontSize: 9,
  fontWeight: 700,
  letterSpacing: "0.08em",
  color: "#c5cad6",
  opacity: 0.55,
  pointerEvents: "none",
  userSelect: "none",
  WebkitUserSelect: "none",
  lineHeight: 1.2,
  whiteSpace: "nowrap",
};

/** Subtle ownership notice. Fixed to the viewport bottom (pointer-events none) so it never moves the game layout. */
export default function LegalFooter() {
  return <div aria-hidden="true" data-testid="legal-footer" style={style}>PERP BOY™ · © 2026 All Rights Reserved</div>;
}
