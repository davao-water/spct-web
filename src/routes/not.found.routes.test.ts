import { matchRoutes, type RouteObject } from "react-router";
import { describe, expect, it } from "vitest";
import { mainLayoutRoutes } from "./main.routes";
import { protectedLayoutRoutes } from "./protected.route";
import { publicRoutes } from "./public.routes";
import PublicNotFound from "../pages/public/not-found/PublicNotFound";
import ErrorView from "../pages/Error/ErrorView";
import Home from "../pages/public/home/Home";
import Announcements from "../pages/public/announcements/Announcements";
import Article from "../pages/public/announcements/Article";
import Homecoming from "../pages/public/homecoming/Homecoming";
import Program from "../pages/public/program/Program";
import Batches from "../pages/public/batches/Batches";
import Sponsors from "../pages/public/sponsors/Sponsors";
import Faqs from "../pages/public/faqs/Faqs";

// The same list, in the same order, that view.hook hands to the router.
const routes = [...mainLayoutRoutes, ...protectedLayoutRoutes, ...publicRoutes] as RouteObject[];

const pageFor = (path: string) => matchRoutes(routes, path)?.at(-1)?.route.Component;

describe("unknown addresses", () => {
  it("show the public 404 under the public site", () => {
    expect(pageFor("/spct/alumni/nope")).toBe(PublicNotFound);
    expect(pageFor("/spct/alumni/register/nope/deeper")).toBe(PublicNotFound);
  });

  it("keep the staff error page under the staff app", () => {
    expect(pageFor("/spct/alumni/admin/nope")).toBe(ErrorView);
  });

  it("show the public 404 outside the app too", () => {
    expect(pageFor("/somewhere-else")).toBe(PublicNotFound);
    expect(pageFor("/spct/other")).toBe(PublicNotFound);
  });

  it("leave real pages alone", () => {
    expect(pageFor("/spct/alumni")).toBe(Home);
    expect(pageFor("/spct/alumni/homecoming")).toBe(Homecoming);
    expect(pageFor("/spct/alumni/program")).toBe(Program);
    expect(pageFor("/spct/alumni/batches")).toBe(Batches);
    expect(pageFor("/spct/alumni/sponsors")).toBe(Sponsors);
    expect(pageFor("/spct/alumni/faqs")).toBe(Faqs);
    expect(pageFor("/spct/alumni/announcements")).toBe(Announcements);
    expect(pageFor("/spct/alumni/announcements/verify-your-payment-early")).toBe(Article);
    expect(pageFor("/spct/alumni/announcements/a/b")).toBe(PublicNotFound);
    expect(pageFor("/spct/alumni/admin/dashboard")).not.toBe(ErrorView);
  });
});
