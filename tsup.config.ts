import { defineConfig } from "tsup";

export default defineConfig({
  entry: { index: "cli/src/index.ts" },
  outDir: "cli/dist",
  format: ["esm"],
  target: "node20",
  platform: "node",
  clean: true,
  sourcemap: false,
  dts: false,
  banner: {
    js: "#!/usr/bin/env node",
  },
});
