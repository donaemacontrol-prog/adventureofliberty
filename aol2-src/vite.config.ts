import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

// Transplante AOL2 (espaço -> oficial): build estático servido na raiz do
// domínio oficial. Os bundles saem em /aol2-assets/ para não colidir com
// /assets/ (mídias oficiais) nem com o restante do site atual.
export default defineConfig({
  base: "/",
  plugins: [tailwindcss()],
  esbuild: { jsx: "automatic" },
  build: {
    outDir: "dist",
    assetsDir: "aol2-assets",
    emptyOutDir: true,
  },
});
