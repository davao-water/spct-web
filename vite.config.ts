/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";

import { defineConfig } from "vite";
import { vanillaExtractPlugin } from "@vanilla-extract/vite-plugin";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), vanillaExtractPlugin(), svgr()],
  // Must match `appPath` in src/routes/common/main.route.ts. The router has no
  // basename, so its paths are absolute browser paths; `base` is what the
  // built asset URLs and the dev server use. Out of step, the app loads at a
  // URL none of its routes match.
  base: "/spct/alumni/",
  build: {
    outDir: "./build",
    rollupOptions: {
      output: {
        assetFileNames: (assetInfo) => {
          let extType = assetInfo?.names?.[0]?.split(".").pop() ?? "";
          if (/png|jpe?g|svg|tiff|bmp|webp|ico/i.test(extType)) {
            extType = "images";
            return `assets/${extType}/[name]-[hash][extname]`;
          } else if (/woff|woff2|ttf|eot/.test(extType)) {
            extType = "media";
          }
          return `static/${extType}/[name]-[hash][extname]`;
        },
        chunkFileNames: "static/js/[name]-[hash].js",
        entryFileNames: "static/js/[name]-[hash].js",
      },
    },
  },
  test: {
    environment: "jsdom",
  },
});
