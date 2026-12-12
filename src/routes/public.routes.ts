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
import RegisterAbout from "../pages/public/register/RegisterAbout";
import RegisterYears from "../pages/public/register/RegisterYears";
import RegisterComing from "../pages/public/register/RegisterComing";
import RegisterGuests from "../pages/public/register/RegisterGuests";
import RegisterPayment from "../pages/public/register/RegisterPayment";
import RegisterReview from "../pages/public/register/RegisterReview";
import RegisterConfirmed from "../pages/public/register/RegisterConfirmed";
import MyRegistrationSignIn from "../pages/public/my-registration/MyRegistrationSignIn";
import MyRegistrationRecord from "../pages/public/my-registration/MyRegistrationRecord";
import MyRegistrationPay from "../pages/public/my-registration/MyRegistrationPay";
import Announcements from "../pages/public/announcements/Announcements";
import Article from "../pages/public/announcements/Article";
import PublicNotFound from "../pages/public/not-found/PublicNotFound";
import { createPublicPlaceholder } from "../pages/public/PublicPlaceholder";
import { REGISTER_STEPS, stepPath } from "../hook/public/register.steps";
import { appPath } from "./common/main.route";

const STEP_PAGES = [
  RegisterAbout,
  RegisterYears,
  RegisterComing,
  RegisterGuests,
  RegisterPayment,
  RegisterReview,
];

/**
 * The registrant-facing site, at the app's root. Open to everyone; My
 * Registration uses the registrant's own session (registrant.session.store),
 * not the staff portal token. Child paths are relative to /spct/alumni.
 */
export const publicRoutes: IRoute[] = [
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
      { path: "contact", Component: createPublicPlaceholder("Contact") },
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
      { path: "register/confirmed", Component: RegisterConfirmed },
      { path: "my-registration", Component: MyRegistrationSignIn },
      { path: "my-registration/record", Component: MyRegistrationRecord },
      { path: "my-registration/pay", Component: MyRegistrationPay },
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
