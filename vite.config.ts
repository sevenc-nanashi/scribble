import vize from "@vizejs/vite-plugin";
import unocss from "unocss/vite";

import vike from "vike/plugin";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [vike(), vize(), unocss()],
});
