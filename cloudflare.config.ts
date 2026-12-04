import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "scribble",
    entrypoint: "./+server.ts",
    compatibilityDate: "2026-12-04",
    compatibilityFlags: ["nodejs_compat"],
    domains: ["scribble.sevenc7c.com"],
    workersDev: true,
  },
});
