import type { ComponentType } from "react";
import type { RouteObject } from "react-router";
import type { UserRoleEnum } from "../../enums/roles.enum";
import type { SpctPermission } from "../data/spct/spct.staff.response";

/** Live counts a sider entry can carry, e.g. duplicate pairs waiting for review. */
export type INavBadge = "paymentsToVerify" | "duplicates";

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
  /**
   * Shown only to staff whose profile holds one of these. A courtesy: the
   * server checks every request again.
   */
  permissions?: SpctPermission[];
} & RouteObject;
