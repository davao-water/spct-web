import { redirect } from "react-router";
import {
  LuChartColumn,
  LuCreditCard,
  LuLayoutDashboard,
  LuPanelsTopLeft,
  LuScanLine,
  LuSettings,
  LuTicket,
  LuUsers,
} from "react-icons/lu";
import type { IRoute } from "../models/common/route.model";
import Attendance from "../pages/checkin/Attendance";
import LiveMonitor from "../pages/checkin/LiveMonitor";
import DrawSession from "../pages/raffle/DrawSession";
import Prizes from "../pages/raffle/Prizes";
import AnnouncementEditor from "../pages/cms/AnnouncementEditor";
import AnnouncementsCms from "../pages/cms/AnnouncementsCms";
import FaqsCms from "../pages/cms/FaqsCms";
import GalleryCms from "../pages/cms/GalleryCms";
import HomepageCms from "../pages/cms/HomepageCms";
import ProgramCms from "../pages/cms/ProgramCms";
import SponsorsCms from "../pages/cms/SponsorsCms";
import Dashboard from "../pages/dashboard/Dashboard";
import AttendanceReports from "../pages/report/AttendanceReports";
import Exports from "../pages/report/Exports";
import PaymentReports from "../pages/report/PaymentReports";
import RaffleReports from "../pages/report/RaffleReports";
import RegistrationReports from "../pages/report/RegistrationReports";
import Payments from "../pages/payment/Payments";
import Batches from "../pages/registrant/Batches";
import Guests from "../pages/registrant/Guests";
import RegistrantDetail from "../pages/registrant/RegistrantDetail";
import Registrants from "../pages/registrant/Registrants";
import AuditLog from "../pages/settings/AuditLog";
import EventSettings from "../pages/settings/EventSettings";
import EventsList from "../pages/settings/EventsList";
import RegistrationSettings from "../pages/settings/RegistrationSettings";
import RolesSettings from "../pages/settings/RolesSettings";
import TeamSettings from "../pages/settings/TeamSettings";
import {
  checkInPath,
  cmsPath,
  dashboardPath,
  paymentsPath,
  rafflePath,
  registrantsPath,
  reportsPath,
  settingsPath,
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
 * - `role` limits a route to UserRoleEnum roles (see filterRoutesByRole).
 */
export const protectedViewsRoutes: IRoute[] = [
  openTab(dashboardPath),
  {
    key: "dashboard",
    path: dashboardPath,
    label: "Dashboard",
    icon: LuLayoutDashboard,
    Component: Dashboard,
  },
  {
    key: "registrants",
    path: registrantsPath,
    label: "Registrants",
    icon: LuUsers,
    children: [
      openTab(`${registrantsPath}/all`),
      { key: "all", path: "all", label: "All registrants", Component: Registrants },
      { key: "guests", path: "guests", label: "Guests", Component: Guests },
      { key: "batches", path: "batches", label: "Batches", Component: Batches },
      {
        key: "registrant",
        path: ":registrantId",
        label: "Registrant",
        isNotNav: true,
        Component: RegistrantDetail,
      },
    ],
  },
  {
    key: "payments",
    path: paymentsPath,
    label: "Payments",
    icon: LuCreditCard,
    badge: "paymentsToVerify",
    Component: Payments,
  },
  {
    key: "check-in",
    path: checkInPath,
    label: "Check-In Station",
    icon: LuScanLine,
    children: [
      openTab(`${checkInPath}/live`),
      { key: "live", path: "live", label: "Live monitor", Component: LiveMonitor },
      { key: "attendance", path: "attendance", label: "Attendance", Component: Attendance },
    ],
  },
  {
    key: "raffle",
    path: rafflePath,
    label: "Raffle Control",
    icon: LuTicket,
    children: [
      openTab(`${rafflePath}/draw`),
      { key: "draw", path: "draw", label: "Draw session", Component: DrawSession },
      { key: "prizes", path: "prizes", label: "Prizes", Component: Prizes },
    ],
  },
  {
    key: "cms",
    path: cmsPath,
    label: "CMS",
    icon: LuPanelsTopLeft,
    children: [
      openTab(`${cmsPath}/homepage`),
      { key: "homepage", path: "homepage", label: "Homepage", Component: HomepageCms },
      { key: "announcements", path: "announcements", label: "Announcements", Component: AnnouncementsCms },
      {
        key: "announcement",
        path: "announcements/:announcementId",
        label: "Announcement",
        isNotNav: true,
        Component: AnnouncementEditor,
      },
      { key: "program", path: "program", label: "Program", Component: ProgramCms },
      { key: "sponsors", path: "sponsors", label: "Sponsors", Component: SponsorsCms },
      { key: "faqs", path: "faqs", label: "FAQs", Component: FaqsCms },
      { key: "gallery", path: "gallery", label: "Gallery", Component: GalleryCms },
    ],
  },
  {
    key: "reports",
    path: reportsPath,
    label: "Reports",
    icon: LuChartColumn,
    children: [
      openTab(`${reportsPath}/registrations`),
      { key: "registrations", path: "registrations", label: "Registrations", Component: RegistrationReports },
      { key: "payments", path: "payments", label: "Payments", Component: PaymentReports },
      { key: "attendance", path: "attendance", label: "Attendance", Component: AttendanceReports },
      { key: "raffle", path: "raffle", label: "Raffle", Component: RaffleReports },
      { key: "exports", path: "exports", label: "Exports", Component: Exports },
    ],
  },
  {
    key: "settings",
    path: settingsPath,
    label: "System Settings",
    icon: LuSettings,
    children: [
      openTab(`${settingsPath}/event`),
      { key: "event", path: "event", label: "Event", Component: EventSettings },
      { key: "registration", path: "registration", label: "Registration", Component: RegistrationSettings },
      { key: "team", path: "team", label: "Team", Component: TeamSettings },
      { key: "roles", path: "roles", label: "Roles", Component: RolesSettings },
      { key: "audit", path: "audit", label: "Audit log", Component: AuditLog },
      // Reached from the header's event selector, not a tab.
      { key: "events", path: "events", label: "Events", isNotNav: true, Component: EventsList },
    ],
  },
];
