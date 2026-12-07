import type { IRoute } from "../models/common/route.model";
import { buildFullPaths } from "../utils/route.utils";
import { protectedViewsRoutes } from "./protected.view.routes";

/**
 * The sider's entries with full paths, children included (they become the
 * section's tabs). Built once. Only layout code may import this — pages read it
 * through `NavTreeContext`, because this module imports every page.
 */
export const navTree: IRoute[] = buildFullPaths(protectedViewsRoutes).filter(
  (route) => route.label && route.icon && !route.isNotNav,
);
