import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "scribble",
    entrypoint: "./+server.ts",
    compatibilityDate: "2026-12-04",
    compatibilityFlags: ["nodejs_compat"],
    env: {
      SYNC_ROOT: bindings.secret(),
      SYNC_USER: bindings.secret(),
      SYNC_PASS: bindings.secret(),
      IMAGE_SIGNING_SECRET: bindings.secret(),
    },
    domains: ["scribble.sevenc7c.com"],
    workersDev: true,
  },
});
