import type { UserRoleEnum } from "../enums/roles.enum";
import type { IRoute } from "../models/common/route.model";

export const routesFlatten = (routes: IRoute[]): IRoute[] => {
  const list = routes.flatMap((route) => {
    if (route.children)
      return route.children.filter((child) => !!child.Component);

    return route.Component ? [route] : [];
  });

  return list;
};

const isChildRoute = (
  route: IRoute
): route is IRoute & { children: IRoute[] } => {
  return Array.isArray(route.children);
};
export const filterRoutesByRole = (
  routes: IRoute[],
  userRoles: UserRoleEnum[]
): IRoute[] => {
  return routes
    .filter((route) => {
      if (!route.role) return true;
      return route.role.some((role) => userRoles.includes(role));
    })
    .map((route): IRoute => {
      if (isChildRoute(route)) {
        const filteredChildren = filterRoutesByRole(route.children, userRoles);
        return {
          ...route,
          children: filteredChildren,
        } as IRoute;
      }

      return { ...route } as IRoute;
    })
    .filter(
      (route) =>
        (route.label && route.icon) ||
        route.path ||
        (isChildRoute(route) && route.children.length > 0)
    );
};

export const addCrumbsToRoutes = (routes: IRoute[]): IRoute[] => {
  return routes.map((route) => {
    const newRoute = {
      ...route,
      handle: {
        ...(route.handle || {}),
        crumb: () => route.label,
      },
    } as IRoute;

    if (route.children) {
      newRoute.children = addCrumbsToRoutes(route.children);
    }

    return newRoute;
  });
};

export const buildFullPaths = (
  routes: IRoute[],
  parentPath: string = ""
): IRoute[] => {
  return routes.map((route) => {
    let currentPath = "";

    if (route.path)
      currentPath = `${parentPath}/${route.path}`.replace(/\/+/g, "/");
    else if (route.key)
      currentPath = `${parentPath}/${route.key}`.replace(/\/+/g, "/");

    const newRoute: IRoute = {
      ...route,
      path: route.path === undefined ? route.path : currentPath,
    };

    if (route.children)
      newRoute.children = buildFullPaths(route.children, currentPath);

    return newRoute;
  });
};
/**
 * Drops the routes (and tabs) whose `permissions` the staff member holds none
 * of. Routes without `permissions` stay. Used for the sider and the tabs only:
 * the server refuses the data anyway.
 */
export const filterRoutesByPermission = (routes: IRoute[], permissions: readonly string[]): IRoute[] =>
  routes
    .filter((route) => !route.permissions || route.permissions.some((p) => permissions.includes(p)))
    .map((route) =>
      route.children ? ({ ...route, children: filterRoutesByPermission(route.children, permissions) } as IRoute) : route,
    );
