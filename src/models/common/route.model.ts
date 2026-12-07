import type { ComponentType } from "react";
import type { RouteObject } from "react-router";
import type { UserRoleEnum } from "../../enums/roles.enum";

/** Live counts a sider entry can carry, e.g. payments waiting for review. */
export type INavBadge = "paymentsToVerify";

export type IRoute = {
  key?: string;
  isNotNav?: boolean;
  /** Menu icon — a component such as a react-icons icon. */
  icon?: ComponentType;
  label?: string;
  description?: string;
  /** A count shown beside the sider entry; see `useNavBadgesHook`. */
  badge?: INavBadge;
  children?: IRoute[];
  role?: UserRoleEnum[];
} & RouteObject;
