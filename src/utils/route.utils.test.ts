import { describe, expect, it } from "vitest";
import { buildFullPaths, filterRoutesByRole } from "./route.utils";
import type { IRoute } from "../models/common/route.model";

describe("buildFullPaths", () => {
  it("prefixes children with the parent path and collapses double slashes", () => {
    const [parent] = buildFullPaths([
      { key: "reports", path: "//app/reports", children: [{ key: "daily", path: "daily" }] },
    ] as IRoute[]);

    expect(parent.path).toBe("/app/reports");
    expect(parent.children?.[0].path).toBe("/app/reports/daily");
  });

  it("leaves an index route without a path", () => {
    const [route] = buildFullPaths([{ index: true }] as IRoute[]);
    expect(route.path).toBeUndefined();
  });
});

describe("filterRoutesByRole", () => {
  it("drops a route whose roles the user lacks", () => {
    const routes = filterRoutesByRole(
      [
        { key: "open", path: "/open" },
        { key: "admin", path: "/admin", role: ["Admin"] },
      ] as IRoute[],
      [],
    );
    expect(routes.map((r) => r.key)).toEqual(["open"]);
  });
});
