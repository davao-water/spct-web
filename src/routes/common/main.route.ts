// Shared path constants. Keep this a leaf module (it imports nothing):
// importing these from a module that also imports page components creates a
// circular import and a "Cannot access X before initialization" crash at load.

// The DCWD portal that hands out the auth token. It sits outside this SPA, so
// navigating there must be a full page load, not a router navigation.
export const portalPath = "/apps";

// Where the app is served. Must match Vite's `base` in vite.config.ts — the
// router has no `basename`, so these are absolute browser paths.
export const appPath = "/spct/alumni";

// Where the DCWD portal hands over its token, and — with Supabase configured —
// the staff email sign-in page its link comes back to.
export const staffSignInPath = `${appPath}/auth`;

// ─── Staff (admin) app ───────────────────────────────────────────────────────
// Signed-in staff screens live under /admin; the public site has the root.
export const adminPath = `${appPath}/admin`;

export const dashboardPath = `${adminPath}/dashboard`;

// The admin sections, one per sider entry. Their pages are tabs under them.
export const registrantsPath = `${adminPath}/registrants`;
export const paymentsPath = `${adminPath}/payments`;
export const checkInPath = `${adminPath}/check-in`;
export const rafflePath = `${adminPath}/raffle`;
export const cmsPath = `${adminPath}/cms`;
export const reportsPath = `${adminPath}/reports`;
export const settingsPath = `${adminPath}/settings`;

// Version 2 (milestone A): registration to gate. The v1 sections above stay
// for their unrouted pages.
export const registrationsPath = `${adminPath}/registrations`;
export const registrationsAllPath = `${registrationsPath}/all`;
export const registrationsDuplicatesPath = `${registrationsPath}/duplicates`;
export const adminBatchesPath = `${adminPath}/batches`;
export const checkInStationPath = `${checkInPath}/station`;
export const checkInArrivalsPath = `${checkInPath}/arrivals`;

// Version 2 (milestone B): merchandise, offline collections and pickup.
export const adminMerchPath = `${adminPath}/merchandise`;
export const merchOrdersPath = `${adminMerchPath}/orders`;
export const merchProductsPath = `${adminMerchPath}/products`;
export const merchInventoryPath = `${adminMerchPath}/inventory`;
export const merchCollectionsPath = `${adminMerchPath}/collections`;
export const merchReleasingPath = `${adminMerchPath}/releasing`;

// Version 2 (milestone C): raffle, live monitor and venue display, event day.
// raffleDrawPath and rafflePrizesPath (below) are shared with v1.
export const raffleWinnersPath = `${rafflePath}/winners`;
export const raffleHistoryPath = `${rafflePath}/history`;
export const raffleEligibilityPath = `${rafflePath}/eligibility`;
export const monitorPath = `${adminPath}/monitor`;
export const eventDayPath = `${adminPath}/event-day`;
export const eventDayOverviewPath = `${eventDayPath}/overview`;
export const eventDayReadinessPath = `${eventDayPath}/readiness`;
export const eventDayIncidentsPath = `${eventDayPath}/incidents`;
export const eventDayHandoverPath = `${eventDayPath}/handover`;
/** The venue screen: full screen, outside the public layout, paired by code. */
export const displayPath = `${appPath}/display`;
// Milestone D. reportsPath (above) is shared with v1.
export const contentPath = `${adminPath}/content`;
export const communicationsPath = `${adminPath}/communications`;
export const commComposePath = `${communicationsPath}/compose`;
export const commMessagesPath = `${communicationsPath}/messages`;
export const commDeliveriesPath = `${communicationsPath}/deliveries`;
export const commTemplatesPath = `${communicationsPath}/templates`;
// Milestone E. The event settings live at settingsPath (above), which v1 also used.
export const activityLogPath = `${adminPath}/activity`;
export const usersPath = `${adminPath}/users`;
export const usersTeamPath = `${usersPath}/team`;
export const usersRolesPath = `${usersPath}/roles`;
export const usersSessionsPath = `${usersPath}/sessions`;
export const usersSecurityPath = `${usersPath}/security`;
export const profilePath = `${adminPath}/profile`;
export const settingsControlPath = `${settingsPath}/control`;
export const settingsGeneralPath = `${settingsPath}/general`;
export const settingsRegistrationPath = `${settingsPath}/registration`;
export const settingsMerchPath = `${settingsPath}/merchandise`;
export const settingsRafflePath = `${settingsPath}/raffle`;

export const registrantDetailPath = (registrantId: string) =>
  `${registrantsPath}/${registrantId}`;
export const registrantsAllPath = `${registrantsPath}/all`;
export const registrantGuestsPath = `${registrantsPath}/guests`;
export const registrantBatchesPath = `${registrantsPath}/batches`;
export const cmsAnnouncementsPath = `${cmsPath}/announcements`;
export const cmsAnnouncementPath = (id: string) => `${cmsAnnouncementsPath}/${id}`;
export const exportsPath = `${reportsPath}/exports`;
export const eventsPath = `${settingsPath}/events`;
export const checkInLivePath = `${checkInPath}/live`;
export const attendancePath = `${checkInPath}/attendance`;
export const raffleDrawPath = `${rafflePath}/draw`;
export const rafflePrizesPath = `${rafflePath}/prizes`;

// ─── Public site (registrants) ───────────────────────────────────────────────
export const homePath = appPath;
export const homecomingPath = `${appPath}/homecoming`;
export const programPath = `${appPath}/program`;
export const batchesPath = `${appPath}/batches`;
export const announcementsPath = `${appPath}/announcements`;
export const announcementPath = (slug: string) => `${announcementsPath}/${slug}`;
export const sponsorsPath = `${appPath}/sponsors`;
export const faqsPath = `${appPath}/faqs`;
export const contactPath = `${appPath}/contact`;
export const privacyPath = `${appPath}/privacy`;
export const termsPath = `${appPath}/terms`;
// Milestone B: the donation-backed merchandise shop (no online payment).
export const merchandisePath = `${appPath}/merchandise`;

export const registerPath = `${appPath}/register`;
export const registerConfirmedPath = `${registerPath}/confirmed`;
// The v2 wizard's steps (register.steps.ts); the last shows the passes.
export const registerDetailsPath = `${registerPath}/details`;
export const registerClassmatesPath = `${registerPath}/classmates`;
export const registerMerchandisePath = `${registerPath}/merchandise`;
export const registerReviewPath = `${registerPath}/review`;
export const registerPassesPath = `${registerPath}/passes`;

export const myRegistrationPath = `${appPath}/my-registration`;
export const myRegistrationRecordPath = `${myRegistrationPath}/record`;
export const myRegistrationPayPath = `${myRegistrationPath}/pay`;
