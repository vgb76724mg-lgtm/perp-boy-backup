/* Owner tool: "Reset hint" button for the Level 1 first-time gesture hint (PIN-protected Tools dock). Registers itself on import. */
import { useState } from "react";
import { registerOwnerTool } from "../tune/toolsDock";
import { resetFirstTimeHint, HINT_KEY } from "./polish";

function ResetHint() {
  const [done, setDone] = useState(false);
  let seen = false;
  try { seen = window.localStorage.getItem(HINT_KEY) === "1"; } catch { /* ignore */ }
  return (
    <div data-testid="owner-reset-hint" style={{ fontSize: 10 }}>
      <div style={{ marginBottom: 4 }}>First-time Level 1 steer/throw hint: {seen ? "already shown on this phone" : "not shown yet on this phone"}{done ? " (reset ✔)" : ""}</div>
      <button type="button" data-testid="owner-reset-hint-btn" onClick={() => { resetFirstTimeHint(); setDone(true); }} style={{ minHeight: 28, fontSize: 10, borderRadius: 8, border: "1px solid #ffd23f", background: "#141824", color: "#ffd23f", fontWeight: 800, padding: "0 8px" }}>Reset hint (show it again next Level 1)</button>
    </div>
  );
}

registerOwnerTool({ id: "reset-hint", label: "Reset hint", render: () => <ResetHint /> });
