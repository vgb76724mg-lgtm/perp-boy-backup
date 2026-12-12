import { createRoot } from "react-dom/client";
import { HostApp, PreviewApp } from "./preview/screens";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("missing root");
const host = window.location.pathname === "/host" || window.location.pathname === "/host/";
createRoot(root).render(host ? <HostApp /> : <PreviewApp />);
