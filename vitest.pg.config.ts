import { defineConfig } from "vitest/config";

// `npm run test:pg`: the API suite on a real PostgreSQL 17 cluster (server/pg/cluster.ts), plus the
// race, worker and load tests that PGlite's single connection can't run. Not part of `npm test`.
export default defineConfig({
  test: {
    environment: "node",
    include: ["server/tests/**/*.test.ts", "server/pg/**/*.pg.ts"],
    globalSetup: ["server/pg/cluster.ts"],
    hookTimeout: 120_000,
    testTimeout: 300_000,
    maxWorkers: 4,
  },
});
