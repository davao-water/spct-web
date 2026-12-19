/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";

import { defineConfig, loadEnv, type Connect, type Plugin } from "vite";
import { vanillaExtractPlugin } from "@vanilla-extract/vite-plugin";

const BASE = "/spct/alumni/";

/**
 * The same-origin API at /api/v1 in development (server/dev/local.ts): the gateway plus the
 * Edge code in-process — on PGlite when nothing is configured. Production serves /api from
 * api/v1/[...path].ts on Vercel instead. Server-only variables (no VITE_ prefix) stay here and
 * never reach the browser bundle.
 */
const spctApi = (env: Record<string, string>): Plugin => ({
  name: "spct-api",
  configureServer(server) {
    server.middlewares.use("/api", (req, res) => {
      void server
        .ssrLoadModule("/server/dev/local.ts")
        .then((mod) => mod.handleNode(req, res, env))
        .catch((e: unknown) => {
          server.config.logger.error(`spct-api: ${e instanceof Error ? e.stack : String(e)}`);
          res.statusCode = 500;
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify({ code: "server_error", message: "The local API failed to start. See the terminal." }));
        });
    });
  },
});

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
    if (!isPage || url.startsWith(BASE) || url.startsWith("/api/")) return next();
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
export default defineConfig(({ mode }) => ({
  plugins: [react(), vanillaExtractPlugin(), svgr(), spctApi(loadEnv(mode, process.cwd(), "")), pagesOutsideBase()],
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
    // The API tests open a fresh PGlite and run every migration before each test;
    // with several files at once that can pass the 10 s default.
    hookTimeout: 60_000,
    testTimeout: 30_000,
  },
}));
