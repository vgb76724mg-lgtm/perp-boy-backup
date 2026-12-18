import "./polish/ownerHintTool"; // owner "Reset hint" tool (PIN dock)
import { createRoot } from "react-dom/client";
import { HostApp, PreviewApp } from "./preview/screens";
import { registerPwa, UpdateToast } from "./traffic/pwa";
import TurnPhone from "./traffic/TurnPhone";
import TvOverlay from "./tv/TvOverlay";
import PadApp from "./tv/PadApp";
import { isPadRoute, isTvRoute } from "./tv/room";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("missing root");
const host = window.location.pathname === "/host" || window.location.pathname === "/host/";
const tv = isTvRoute();   // TV MODE v1: big screen, game + pairing code/QR
const pad = isPadRoute(); // TV MODE v1: phone controller (/pad, alias /controller)
if (!host && !tv && !pad) registerPwa();
createRoot(root).render(
  host ? <HostApp /> :
  pad ? <PadApp /> :
  tv ? <><PreviewApp /><TvOverlay /><UpdateToast /></> :
  <><PreviewApp /><UpdateToast /><TurnPhone /></>,
);
