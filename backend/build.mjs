import { build } from "esbuild";
await build({
  entryPoints: ["src/handler.ts"],
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  outfile: "dist/index.mjs",
  minify: true,
  sourcemap: false,
  legalComments: "none",
  // createRequire shim so bundled CJS deps (AWS SDK) can require node builtins under ESM
  banner: { js: "import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);" },
});
console.log("built dist/index.mjs");
