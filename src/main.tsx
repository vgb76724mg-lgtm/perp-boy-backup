import { createRoot } from "react-dom/client";
import { HostApp, PreviewApp } from "./preview/screens";
import { registerPwa, UpdateToast } from "./traffic/pwa";
import TurnPhone from "./traffic/TurnPhone";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("missing root");
const host = window.location.pathname === "/host" || window.location.pathname === "/host/";
if (!host) registerPwa();
createRoot(root).render(host ? <HostApp /> : <><PreviewApp /><UpdateToast /><TurnPhone /></>);
