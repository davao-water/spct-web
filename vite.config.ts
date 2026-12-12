/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";

import { defineConfig, type Connect, type Plugin } from "vite";
import { vanillaExtractPlugin } from "@vanilla-extract/vite-plugin";

const BASE = "/spct/alumni/";

/**
 * Pages outside `base` open the app instead of Vite's plain "did you mean to
 * visit /spct/alumni/?" text, so the router can show its not-found page — as
 * vercel.json does in production. The bare root goes to the home page.
 * Only page loads (Accept: text/html) are touched; assets and Vite's own
 * requests pass through.
 */
const pagesOutsideBase = (): Plugin => {
  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    const url = req.url ?? "/";
    const isPage = req.method === "GET" && !!req.headers.accept?.includes("text/html");
    // `/spct/alumni` without the slash is outside `base` to Vite but is the
    // app's home page, so it falls through to the rewrite below.
    if (!isPage || url.startsWith(BASE)) return next();
    if (url === "/" || url.startsWith("/?")) {
      res.statusCode = 302;
      res.setHeader("Location", BASE);
      return res.end();
    }
    req.url = BASE;
    next();
  };
  return {
    name: "pages-outside-base",
    configureServer: (server) => void server.middlewares.use(middleware),
    configurePreviewServer: (server) => void server.middlewares.use(middleware),
  };
};

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), vanillaExtractPlugin(), svgr(), pagesOutsideBase()],
  // Must match `appPath` in src/routes/common/main.route.ts. The router has no
  // basename, so its paths are absolute browser paths; `base` is what the
  // built asset URLs and the dev server use. Out of step, the app loads at a
  // URL none of its routes match.
  base: BASE,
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
    // Every worker asks the one Vite server to compile the vanilla-extract
    // styles; with a worker per core it falls behind and workers time out.
    maxWorkers: 4,
  },
});
