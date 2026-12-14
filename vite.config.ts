import { defineConfig } from "vite";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";

// One id per build: baked into the bundle and written to /version.json so the "New edition" toast can spot a fresh deploy.
const BUILD_ID = process.env.PB_BUILD_ID || new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
const versionFile = (): Plugin => ({
  name: "pb-version-file",
  generateBundle() { this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ build: BUILD_ID }) }); },
});

export default defineConfig({
  plugins: [react(), versionFile()],
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  server: { host: "127.0.0.1", port: 5173 },
  preview: { host: "127.0.0.1", port: 4173 },
});
