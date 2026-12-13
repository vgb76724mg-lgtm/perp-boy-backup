import { useState } from "react";
import type { ComponentProps } from "react";
import PerpBoy from "../ui/PerpBoy";
import ParisBoy from "../paris/ui/PerpBoy";

/* PERP BOY 10-LEVEL MERGE: World 1 = Mk 1 Levels 1-5, World 2 = Paris Panic as Levels 6-10.
   Both worlds share ONE pass: the same free-play meter, play counter, Follow unlock and level progress (6-10 reported as 6-10).
   ?dev=1 shows a hidden quick-jump bar (1-10); ?dev=1&lvl=7 opens straight on Level 7. */
type P = ComponentProps<typeof PerpBoy>;
const QS = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
const DEV = QS.get("dev") === "1";
const JUMP = DEV ? Math.floor(Number(QS.get("lvl") || "0")) : 0;
interface W { world: "mk1" | "paris"; idx: number; k: number }
function hush(): void { try { document.querySelectorAll("audio").forEach((a) => { try { a.pause(); } catch { /* ignore */ } }); } catch { /* ignore */ } }

export default function World(props: P) {
  const [w, setW] = useState<W>(() => (JUMP >= 6 && JUMP <= 10 ? { world: "paris", idx: JUMP - 6, k: 0 } : { world: "mk1", idx: JUMP >= 1 && JUMP <= 5 ? JUMP - 1 : 0, k: 0 }));
  const go = (n: number): void => { hush(); setW((p) => (n >= 6 ? { world: "paris", idx: n - 6, k: p.k + 1 } : { world: "mk1", idx: n - 1, k: p.k + 1 })); };
  return (
    <>
      {w.world === "mk1"
        ? <PerpBoy key={"m" + w.k} {...props} startSel={w.idx} onWorldComplete={() => go(6)} />
        : <ParisBoy key={"p" + w.k} {...props} intro startIdx={w.idx} onExitWorld1={() => go(1)} />}
      {DEV && (
        <div data-testid="dev-jump" style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 90, display: "flex", gap: 2, padding: 2, background: "rgba(0,0,0,0.55)", justifyContent: "center" }}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
            <button key={n} data-testid={"dev-l" + n} onClick={() => go(n)} style={{ minWidth: 30, minHeight: 24, fontSize: 11, fontWeight: 800, borderRadius: 6, border: "1px solid #ffd23f", background: n >= 6 ? "#1f4fbf" : "#222", color: "#fff" }}>{n}</button>
          ))}
        </div>
      )}
    </>
  );
}
