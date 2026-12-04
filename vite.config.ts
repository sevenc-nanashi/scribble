import { mkdir, rename } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import { cloudflare } from "@cloudflare/vite-plugin";
import vize from "@vizejs/vite-plugin";
import unocss from "unocss/vite";

import vike from "vike/plugin";
import { defineConfig, type Plugin } from "vite";

const cloudflareOutput = new Map<string, string>();

const vikeCloudflareOutput: Plugin = {
  name: "scribble:vike-cloudflare-output",
  apply: "build",
  enforce: "pre",
  // shortcut: Vike needs sibling client/server directories, remove when Vike supports Cloudflare's output layout.
  configResolved: {
    order: "pre",
    handler(config) {
      const outDir = resolve(config.root, ".cloudflare/vike");
      config.build.outDir = outDir;
      for (const name of ["client", "ssr"]) {
        const build = config.environments[name].build;
        cloudflareOutput.set(name, build.outDir);
        build.outDir = resolve(outDir, name === "client" ? "client" : "server");
      }
    },
  },
  buildApp: {
    order: "post",
    async handler(builder) {
      for (const [name, outDir] of cloudflareOutput) {
        const build = builder.environments[name].config.build;
        const destination = resolve(builder.config.root, outDir);
        await mkdir(dirname(destination), { recursive: true });
        await rename(resolve(builder.config.root, build.outDir), destination);
        build.outDir = outDir;
      }
    },
  },
};

export default defineConfig(({ isPreview }) => {
  const workers = cloudflare({ viteEnvironment: { name: "ssr" } });
  return {
    plugins: isPreview ? [workers] : [workers, vike(), vize(), unocss(), vikeCloudflareOutput],
  };
});
