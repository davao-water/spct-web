import { redirect } from "react-router";
import type { IRoute } from "../models/common/route.model";
import PublicLayout from "../layouts/PublicLayout";
import RegisterLayout from "../layouts/RegisterLayout";
import Home from "../pages/public/home/Home";
import Homecoming from "../pages/public/homecoming/Homecoming";
import Program from "../pages/public/program/Program";
import Batches from "../pages/public/batches/Batches";
import Sponsors from "../pages/public/sponsors/Sponsors";
import Faqs from "../pages/public/faqs/Faqs";
import RegisterDetails from "../pages/public/register/RegisterDetails";
import RegisterClassmates from "../pages/public/register/RegisterClassmates";
import RegisterMerchandise from "../pages/public/register/RegisterMerchandise";
import RegisterReview from "../pages/public/register/RegisterReview";
import RegisterPasses from "../pages/public/register/RegisterPasses";
import Merchandise from "../pages/public/merchandise/Merchandise";
import MyRegistration from "../pages/public/my-registration/MyRegistration";
import Announcements from "../pages/public/announcements/Announcements";
import Article from "../pages/public/announcements/Article";
import Contact from "../pages/public/contact/Contact";
import PublicNotFound from "../pages/public/not-found/PublicNotFound";
import VenueDisplay from "../pages/display/VenueDisplay";
import { createPublicPlaceholder } from "../pages/public/PublicPlaceholder";
import { REGISTER_STEPS, stepPath } from "../hook/public/register.steps";
import { appPath, displayPath, myRegistrationPath } from "./common/main.route";

const STEP_PAGES = [RegisterDetails, RegisterClassmates, RegisterMerchandise, RegisterReview, RegisterPasses];

/**
 * The registrant-facing site, at the app's root. Open to everyone; My
 * Registration uses the organizer session the API sets as an HttpOnly cookie
 * once an emailed code is entered. Child paths are relative to /spct/alumni.
 */
export const publicRoutes: IRoute[] = [
  // The venue screen: full screen, no site header, paired with a code from the Live event monitor.
  { id: "venue_display", path: displayPath, Component: VenueDisplay },
  {
    id: "public_route",
    path: appPath,
    Component: PublicLayout,
    children: [
      { index: true, Component: Home },
      { path: "homecoming", Component: Homecoming },
      { path: "program", Component: Program },
      { path: "batches", Component: Batches },
      { path: "announcements", Component: Announcements },
      { path: "announcements/:slug", Component: Article },
      { path: "sponsors", Component: Sponsors },
      { path: "faqs", Component: Faqs },
      { path: "merchandise", Component: Merchandise },
      { path: "contact", Component: Contact },
      { path: "privacy", Component: createPublicPlaceholder("Privacy Notice") },
      { path: "terms", Component: createPublicPlaceholder("Event Terms") },
      {
        path: "register",
        Component: RegisterLayout,
        children: [
          { index: true, loader: () => redirect(stepPath(1)) },
          ...STEP_PAGES.map((Component, i) => ({
            path: REGISTER_STEPS[i].key,
            handle: { step: REGISTER_STEPS[i] },
            Component,
          })),
        ],
      },
      { path: "my-registration", Component: MyRegistration },
      // v1 addresses (old emails, bookmarks) land on the one My Registration page.
      { path: "my-registration/*", loader: () => redirect(myRegistrationPath) },
      // Any other address under /spct/alumni (the staff app's own splat in
      // protected.route outranks this one for /admin/…).
      { path: "*", Component: PublicNotFound },
    ],
  },
  {
    // Addresses outside /spct/alumni altogether (the dev server and
    // vercel.json send them to the app) get the same page and layout.
    id: "public_outside_app",
    Component: PublicLayout,
    children: [{ path: "*", Component: PublicNotFound }],
  },
];
