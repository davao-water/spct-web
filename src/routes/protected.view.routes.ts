import { redirect } from "react-router";
import {
  LuChartColumn, LuClipboardCheck, LuGift, LuHistory, LuLayoutDashboard, LuListOrdered, LuMail, LuMonitorPlay, LuNewspaper, LuScanLine, LuSettings,
  LuShieldCheck, LuShoppingBag, LuUserRound, LuUsers,
} from "react-icons/lu";
import type { IRoute } from "../models/common/route.model";
import StaffDashboard from "../pages/spct/dashboard/StaffDashboard";
import Registrations from "../pages/spct/registrations/Registrations";
import Duplicates from "../pages/spct/registrations/Duplicates";
import BatchTotals from "../pages/spct/batches/BatchTotals";
import CheckInStation from "../pages/spct/checkin/CheckInStation";
import Arrivals from "../pages/spct/checkin/Arrivals";
import MerchOrders from "../pages/spct/merch/MerchOrders";
import MerchProducts from "../pages/spct/merch/MerchProducts";
import MerchInventory from "../pages/spct/merch/MerchInventory";
import MerchCollections from "../pages/spct/merch/MerchCollections";
import MerchReleasing from "../pages/spct/merch/MerchReleasing";
import RaffleDraw from "../pages/spct/raffle/RaffleDraw";
import RafflePrizes from "../pages/spct/raffle/RafflePrizes";
import RaffleWinners from "../pages/spct/raffle/RaffleWinners";
import RaffleHistory from "../pages/spct/raffle/RaffleHistory";
import RaffleEligibility from "../pages/spct/raffle/RaffleEligibility";
import LiveMonitor from "../pages/spct/monitor/LiveMonitor";
import EventDayOverview from "../pages/spct/eventday/EventDayOverview";
import EventDayReadiness from "../pages/spct/eventday/EventDayReadiness";
import EventDayIncidents from "../pages/spct/eventday/EventDayIncidents";
import EventDayHandover from "../pages/spct/eventday/EventDayHandover";
import WebsiteContent from "../pages/spct/content/WebsiteContent";
import CommCompose from "../pages/spct/communications/CommCompose";
import CommMessages from "../pages/spct/communications/CommMessages";
import CommDeliveries from "../pages/spct/communications/CommDeliveries";
import CommTemplates from "../pages/spct/communications/CommTemplates";
import Reports from "../pages/spct/reports/Reports";
import ActivityLog from "../pages/spct/admin/ActivityLog";
import UsersTeam from "../pages/spct/admin/UsersTeam";
import UsersRoles from "../pages/spct/admin/UsersRoles";
import UsersSessions from "../pages/spct/admin/UsersSessions";
import UsersSecurity from "../pages/spct/admin/UsersSecurity";
import MyProfile from "../pages/spct/admin/MyProfile";
import SettingsControl from "../pages/spct/settings/SettingsControl";
import SettingsGeneral from "../pages/spct/settings/SettingsGeneral";
import SettingsRegistration from "../pages/spct/settings/SettingsRegistration";
import SettingsMerch from "../pages/spct/settings/SettingsMerch";
import SettingsRaffle from "../pages/spct/settings/SettingsRaffle";
import {
  adminBatchesPath,
  adminMerchPath,
  checkInStationPath,
  checkInPath,
  commComposePath,
  communicationsPath,
  contentPath,
  dashboardPath,
  eventDayOverviewPath,
  eventDayPath,
  merchOrdersPath,
  monitorPath,
  raffleDrawPath,
  rafflePath,
  registrationsAllPath,
  registrationsPath,
  reportsPath,
  activityLogPath,
  usersPath,
  usersTeamPath,
  profilePath,
  settingsPath,
  settingsControlPath,
} from "./common/main.route";

/** A section's bare URL opens its first tab. */
const openTab = (path: string): IRoute => ({
  index: true,
  isNotNav: true,
  loader: () => redirect(path),
});

/**
 * The navigation tree, declared as data. `buildFullPaths` prefixes each child
 * path with its parent's, `addCrumbsToRoutes` gives every route a breadcrumb,
 * the sider draws its entries from the top level, and `PageHeader` draws a
 * section's children as the tabs under its title — so a page is added here
 * once and appears in the router, the menu and the tabs together.
 *
 * - Top-level entries need `label` + `icon` to show in the sider.
 * - Children with a `label` show as tabs; `isNotNav` hides a route from both
 *   (detail pages, redirects).
 * - `badge` puts a live count beside the sider entry.
 * - `permissions` shows an entry only to staff holding one of them (see
 *   ProtectedLayout); the server checks every request anyway.
 *
 * Version 2, milestones A (registration to gate), B (merchandise), C (raffle, monitor, event day) and
 * D (website content, communications, reports), E (activity log, user management, my profile, event settings).
 * The v1 pages (payments, v1 raffle, CMS, reports, settings) stay in the repository, unrouted.
 */
export const protectedViewsRoutes: IRoute[] = [
  openTab(dashboardPath),
  {
    key: "dashboard",
    path: dashboardPath,
    label: "Dashboard",
    icon: LuLayoutDashboard,
    permissions: ["dashboard"],
    Component: StaffDashboard,
  },
  {
    key: "registrations",
    path: registrationsPath,
    label: "Registrations",
    icon: LuUsers,
    badge: "duplicates",
    permissions: ["registrations", "batch"],
    children: [
      openTab(registrationsAllPath),
      { key: "all", path: "all", label: "All registrations", Component: Registrations },
      {
        key: "duplicates",
        path: "duplicates",
        label: "Duplicates",
        permissions: ["registrations"],
        Component: Duplicates,
      },
    ],
  },
  {
    key: "batches",
    path: adminBatchesPath,
    label: "Batches",
    icon: LuListOrdered,
    permissions: ["registrations", "batch", "dashboard"],
    Component: BatchTotals,
  },
  {
    key: "check-in",
    path: checkInPath,
    label: "Check-in",
    icon: LuScanLine,
    permissions: ["check", "undo"],
    children: [
      openTab(checkInStationPath),
      { key: "station", path: "station", label: "Station", permissions: ["check"], Component: CheckInStation },
      { key: "arrivals", path: "arrivals", label: "Arrivals", Component: Arrivals },
    ],
  },
  {
    key: "merchandise",
    path: adminMerchPath,
    label: "Merchandise",
    icon: LuShoppingBag,
    permissions: ["orders", "stock", "own", "all"],
    children: [
      openTab(merchOrdersPath),
      { key: "orders", path: "orders", label: "Orders", permissions: ["orders"], Component: MerchOrders },
      { key: "products", path: "products", label: "Products", permissions: ["orders", "stock"], Component: MerchProducts },
      { key: "inventory", path: "inventory", label: "Inventory", permissions: ["orders", "stock"], Component: MerchInventory },
      { key: "collections", path: "collections", label: "Collections", permissions: ["own", "all"], Component: MerchCollections },
      { key: "releasing", path: "releasing", label: "Releasing", permissions: ["release"], Component: MerchReleasing },
    ],
  },
  {
    key: "raffle",
    path: rafflePath,
    label: "Raffle",
    icon: LuGift,
    permissions: ["raffle"],
    children: [
      openTab(raffleDrawPath),
      { key: "draw", path: "draw", label: "Draw", Component: RaffleDraw },
      { key: "prizes", path: "prizes", label: "Prizes", Component: RafflePrizes },
      { key: "winners", path: "winners", label: "Winners & claiming", Component: RaffleWinners },
      { key: "history", path: "history", label: "Draw history", Component: RaffleHistory },
      { key: "eligibility", path: "eligibility", label: "Eligibility", Component: RaffleEligibility },
    ],
  },
  {
    key: "monitor",
    path: monitorPath,
    label: "Live event monitor",
    icon: LuMonitorPlay,
    permissions: ["monitor"],
    Component: LiveMonitor,
  },
  {
    key: "event-day",
    path: eventDayPath,
    label: "Event day",
    icon: LuClipboardCheck,
    permissions: ["operations"],
    children: [
      openTab(eventDayOverviewPath),
      { key: "overview", path: "overview", label: "Overview", Component: EventDayOverview },
      { key: "readiness", path: "readiness", label: "Readiness", Component: EventDayReadiness },
      { key: "incidents", path: "incidents", label: "Incidents", Component: EventDayIncidents },
      { key: "handover", path: "handover", label: "Handover", Component: EventDayHandover },
    ],
  },
  {
    key: "content",
    path: contentPath,
    label: "Website content",
    icon: LuNewspaper,
    permissions: ["content"],
    Component: WebsiteContent,
  },
  {
    key: "communications",
    path: communicationsPath,
    label: "Communications",
    icon: LuMail,
    permissions: ["communication"],
    children: [
      openTab(commComposePath),
      { key: "compose", path: "compose", label: "Compose", Component: CommCompose },
      { key: "messages", path: "messages", label: "Messages", Component: CommMessages },
      { key: "deliveries", path: "deliveries", label: "Delivery log", Component: CommDeliveries },
      { key: "templates", path: "templates", label: "Templates", Component: CommTemplates },
    ],
  },
  {
    key: "reports",
    path: reportsPath,
    label: "Reports",
    icon: LuChartColumn,
    // Every report needs `reports` on the server; the administration reports also need `logs`.
    permissions: ["reports"],
    Component: Reports,
  },
  {
    key: "activity",
    path: activityLogPath,
    label: "Activity log",
    icon: LuHistory,
    permissions: ["logs"],
    Component: ActivityLog,
  },
  {
    key: "users",
    path: usersPath,
    label: "User management",
    icon: LuShieldCheck,
    permissions: ["users"],
    children: [
      openTab(usersTeamPath),
      { key: "team", path: "team", label: "Users", Component: UsersTeam },
      { key: "roles", path: "roles", label: "Roles & permissions", Component: UsersRoles },
      { key: "sessions", path: "sessions", label: "Sessions", Component: UsersSessions },
      { key: "security", path: "security", label: "Security", Component: UsersSecurity },
    ],
  },
  {
    key: "settings",
    path: settingsPath,
    label: "Event settings",
    icon: LuSettings,
    permissions: ["settings"],
    children: [
      openTab(settingsControlPath),
      { key: "control", path: "control", label: "Control panel", Component: SettingsControl },
      { key: "general", path: "general", label: "General", Component: SettingsGeneral },
      { key: "registration", path: "registration", label: "Registration", Component: SettingsRegistration },
      { key: "merchandise", path: "merchandise", label: "Merchandise", Component: SettingsMerch },
      { key: "raffle", path: "raffle", label: "Raffle", Component: SettingsRaffle },
    ],
  },
  {
    // Everyone signed in has a profile; it opens from the user menu rather than the rail.
    key: "profile",
    path: profilePath,
    label: "My profile",
    icon: LuUserRound,
    isNotNav: true,
    Component: MyProfile,
  },
];
