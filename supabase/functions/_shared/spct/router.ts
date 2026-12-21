import type { Ctx, Reply } from "./context.ts";
import { inEvent } from "./db.ts";
import { ApiError } from "./errors.ts";
import { addClassmate, cancelMyAttendee, getMyPass, getMyRegistration } from "./handlers/mine.ts";
import { logout, requestCode, verifyCode } from "./handlers/access.ts";
import { checkIn, listAttendance, undoCheckIn, walkIn } from "./handlers/attendance.ts";
import { batchTotals, eventHome } from "./handlers/public.ts";
import { registerGroup, staffRegistration } from "./handlers/registration.ts";
import {
  attendeeDetails, dashboard, devLogin, devMail, listAttendees, listDuplicates, listStations, login, reissuePass,
  resolveDuplicates, staffProfile,
} from "./handlers/staff.ts";
import { collectionsSummary, listCollections, recordCashCount } from "./handlers/collections.ts";
import {
  cancelOrder, createOrder, findBuyers, getOrder, handover, listOrders, lookupPass, markReady, placeOrder, recordPayment, reversePayment,
  undoRelease,
} from "./handlers/orders.ts";
import { adjustStock, catalog, createProduct, listInventory, listProducts, updateProduct } from "./handlers/stock.ts";
import { createPairing, displayFeed, monitorSnapshot, pairDisplay, revokePairing, updateDisplay } from "./handlers/monitor.ts";
import { createRecord, getOperation, listOperations, operationsSummary, updateRecord } from "./handlers/operations.ts";
import {
  createPrize, getDraw, listAwards, listDraws, listPrizes, raffleSummary, redraw, releasePrize, runDraw, updatePrize,
} from "./handlers/raffle.ts";
import { addDraft, archive, getContent, listContent, previewContent, publicSite, publish, reviseDraft } from "./handlers/content.ts";
import {
  cancelCampaign, draftCampaign, editCampaign, editTemplate, getCampaign, listCampaigns, listDeliveries, listTemplates, previewRecipients,
  queueCampaign,
} from "./handlers/communications.ts";
import { downloadExport, exportStatus, listAudit, report, requestExport } from "./handlers/reports.ts";
import {
  changeSettings, getSettings, grantRole, inviteStaff, listRoles, listSessions, listStaff, myProfile, revokeRole, revokeSessionHandler,
  setStaffState, updateProfile,
} from "./handlers/admin.ts";
import { cancelAttendee, correctAttendee, restoreAttendee } from "./handlers/corrections.ts";
import type { ApiRequest, Handler, HandlerResult } from "./handlers/types.ts";

interface Route {
  method: string;
  pattern: RegExp;
  keys: string[];
  handler: Handler;
}

function route(method: string, path: string, handler: Handler): Route {
  const keys: string[] = [];
  const source = path.replace(/\{(\w+)\}/g, (_, key: string) => {
    keys.push(key);
    return "([^/]+)";
  });
  return { method, pattern: new RegExp(`^${source}$`), keys, handler };
}

// The milestone A to E operations from openapi.yaml, plus the few marked extensions. Each handler checks its own access.
// The first route matching both path and method wins, so a fixed path sits before a {id} one.
const ROUTES: Route[] = [
  route("GET", "/events/{event}/public", eventHome),
  route("GET", "/events/{event}/public/batches", batchTotals),
  route("POST", "/events/{event}/registrations", registerGroup),
  route("POST", "/events/{event}/access/request", requestCode),
  route("POST", "/events/{event}/access/verify", verifyCode),
  route("GET", "/events/{event}/mine", getMyRegistration),
  route("POST", "/events/{event}/mine/classmates", addClassmate),
  route("POST", "/events/{event}/mine/attendees/{id}/cancel", cancelMyAttendee),
  route("GET", "/events/{event}/mine/attendees/{id}/pass", getMyPass),
  route("POST", "/events/{event}/staff/login", login),
  route("POST", "/events/{event}/logout", logout),
  route("GET", "/events/{event}/profile", staffProfile),
  route("PATCH", "/events/{event}/profile", updateProfile),
  route("GET", "/events/{event}/profile/details", myProfile), // extension: My profile (email, roles, recent sign-ins)
  route("GET", "/events/{event}/dashboard", dashboard),
  route("GET", "/events/{event}/attendees", listAttendees),
  route("POST", "/events/{event}/attendees", staffRegistration),
  route("GET", "/events/{event}/attendees/{id}", attendeeDetails),
  route("PATCH", "/events/{event}/attendees/{id}", correctAttendee),
  route("POST", "/events/{event}/attendees/{id}/cancel", cancelAttendee),
  route("POST", "/events/{event}/attendees/{id}/restore", restoreAttendee),
  route("POST", "/events/{event}/attendees/{id}/passes", reissuePass),
  route("GET", "/events/{event}/duplicates", listDuplicates),
  route("POST", "/events/{event}/duplicates/{id}/resolve", resolveDuplicates),
  route("POST", "/events/{event}/walk-ins", walkIn),
  route("POST", "/events/{event}/attendance", checkIn),
  route("GET", "/events/{event}/attendance", listAttendance),
  route("POST", "/events/{event}/attendance/{id}/void", undoCheckIn),
  route("GET", "/events/{event}/stations", listStations),
  // Milestone B: merchandise, collections and pickup.
  route("GET", "/events/{event}/public/products", catalog),
  route("POST", "/events/{event}/mine/orders", placeOrder),
  route("GET", "/events/{event}/orders", listOrders),
  route("POST", "/events/{event}/orders", createOrder),
  route("GET", "/events/{event}/orders/buyers", findBuyers), // extension: desk search without registration access
  route("POST", "/events/{event}/orders/lookup", lookupPass), // extension: scanned pass at the merchandise desk
  route("GET", "/events/{event}/orders/{id}", getOrder),
  route("POST", "/events/{event}/orders/{id}/cancel", cancelOrder),
  route("POST", "/events/{event}/orders/{id}/payments", recordPayment),
  route("POST", "/events/{event}/payments/{id}/reverse", reversePayment),
  route("POST", "/events/{event}/orders/{id}/ready", markReady),
  route("POST", "/events/{event}/orders/{id}/releases", handover),
  route("POST", "/events/{event}/releases/{id}/undo", undoRelease),
  route("GET", "/events/{event}/collections", listCollections),
  route("GET", "/events/{event}/collections/summary", collectionsSummary), // extension: daily reconciliation worksheet
  route("POST", "/events/{event}/cash-counts", recordCashCount),
  route("GET", "/events/{event}/stock", listInventory),
  route("POST", "/events/{event}/stock/{id}/adjust", adjustStock),
  route("GET", "/events/{event}/products", listProducts), // extension: hidden products and exact stock for staff
  route("POST", "/events/{event}/products", createProduct),
  route("PATCH", "/events/{event}/products/{id}", updateProduct),
  // Milestone C: raffle, live monitor and venue display, event day.
  route("GET", "/events/{event}/prizes", listPrizes),
  route("POST", "/events/{event}/prizes", createPrize),
  route("PATCH", "/events/{event}/prizes/{id}", updatePrize),
  route("GET", "/events/{event}/raffle/summary", raffleSummary), // extension: cards and the eligible count for chosen filters
  route("GET", "/events/{event}/draws", listDraws),
  route("POST", "/events/{event}/draws", runDraw),
  route("GET", "/events/{event}/draws/{id}", getDraw), // extension: a stored draw, for replay (never draws)
  route("GET", "/events/{event}/awards", listAwards), // extension: winners and claiming
  route("POST", "/events/{event}/awards/{id}/redraw", redraw),
  route("POST", "/events/{event}/awards/{id}/claim", releasePrize),
  route("GET", "/events/{event}/monitor", monitorSnapshot),
  route("PATCH", "/events/{event}/monitor", updateDisplay),
  route("POST", "/events/{event}/monitor/pairings", createPairing), // extension: display pairing (Workflows.md asks to extend the contract)
  route("POST", "/events/{event}/monitor/pairings/{id}/revoke", revokePairing), // extension
  route("POST", "/events/{event}/display/pair", pairDisplay), // extension: the venue screen redeems its code
  route("GET", "/events/{event}/display", displayFeed), // extension: the public-safe projection, display grant only
  route("GET", "/events/{event}/operations", listOperations),
  route("POST", "/events/{event}/operations", createRecord),
  route("GET", "/events/{event}/operations/summary", operationsSummary), // extension: overview and shift summary
  route("GET", "/events/{event}/operations/{id}", getOperation), // extension: a record with its history
  route("PATCH", "/events/{event}/operations/{id}", updateRecord),
  // Milestone D: website content, communications, reports and the activity log.
  route("GET", "/events/{event}/public/content", publicSite), // extension: the published website content
  route("GET", "/events/{event}/content", listContent),
  route("POST", "/events/{event}/content", addDraft),
  route("GET", "/events/{event}/content/{id}", getContent), // extension: an entry with every revision
  route("PATCH", "/events/{event}/content/{id}", reviseDraft),
  route("GET", "/events/{event}/content/{id}/preview", previewContent), // extension: the site with one revision in place
  route("POST", "/events/{event}/content/{id}/publish", publish),
  route("POST", "/events/{event}/content/{id}/archive", archive),
  route("GET", "/events/{event}/templates", listTemplates),
  route("PATCH", "/events/{event}/templates/{id}", editTemplate),
  route("GET", "/events/{event}/campaigns", listCampaigns),
  route("POST", "/events/{event}/campaigns", draftCampaign),
  route("GET", "/events/{event}/campaigns/{id}", getCampaign), // extension: one message
  route("PATCH", "/events/{event}/campaigns/{id}", editCampaign),
  route("GET", "/events/{event}/campaigns/{id}/preview", previewRecipients),
  route("POST", "/events/{event}/campaigns/{id}/approve", queueCampaign),
  route("POST", "/events/{event}/campaigns/{id}/cancel", cancelCampaign),
  route("GET", "/events/{event}/deliveries", listDeliveries),
  route("GET", "/events/{event}/reports/{report}", report),
  route("POST", "/events/{event}/exports/{report}", requestExport),
  route("GET", "/events/{event}/exports/{id}", exportStatus),
  route("GET", "/events/{event}/exports/{id}/file", downloadExport), // extension: the file, permission checked again
  route("GET", "/events/{event}/audit", listAudit),
  // Milestone E: user management, sessions, profile and event settings.
  route("GET", "/events/{event}/staff", listStaff),
  route("POST", "/events/{event}/staff", inviteStaff),
  route("PATCH", "/events/{event}/staff/{id}", setStaffState),
  route("GET", "/events/{event}/roles", listRoles), // extension: the read-only role templates for the grant form
  route("POST", "/events/{event}/assignments", grantRole),
  route("DELETE", "/events/{event}/assignments/{id}", revokeRole),
  route("GET", "/events/{event}/sessions", listSessions),
  route("DELETE", "/events/{event}/sessions/{id}", revokeSessionHandler),
  route("GET", "/events/{event}/settings", getSettings),
  route("PATCH", "/events/{event}/settings", changeSettings),
  // Local development only; both refuse unless the server runs with SPCT_DEV_TOOLS.
  route("POST", "/events/{event}/dev/login", devLogin),
  route("GET", "/events/{event}/dev/mail", devMail),
];

export interface RouterInput {
  method: string;
  /** Path after /api/v1, with or without a query string. */
  url: string;
  body: unknown;
  /** Unique per signed request; a reused one is refused. */
  nonce: string;
}

const errorBody = (ctx: Ctx, code: string, message: string, fields?: Record<string, string>) => ({
  code,
  message,
  requestId: ctx.requestId,
  ...(fields ? { fields } : {}),
});

/** Matches the route, runs it in one event-scoped transaction, then runs after-commit work (mail). */
export async function handle(ctx: Ctx, input: RouterInput): Promise<Reply> {
  const [path, search = ""] = input.url.split("?");
  const matches = ROUTES.filter((r) => r.pattern.test(path));
  const found = matches.find((r) => r.method === input.method);
  if (!found) {
    return matches.length
      ? { status: 405, body: errorBody(ctx, "method_not_allowed", "That method isn’t allowed here.") }
      : { status: 404, body: errorBody(ctx, "not_found", "That address doesn’t exist.") };
  }
  const values = found.pattern.exec(path)!.slice(1).map(decodeURIComponent);
  const params = Object.fromEntries(found.keys.map((k, i) => [k, values[i]]));
  const req: ApiRequest = { method: input.method, path, params, query: new URLSearchParams(search), body: input.body };

  let outcome: HandlerResult;
  try {
    outcome = await inEvent(ctx.db, params.event, async (scope) => {
      const fresh = await scope.tx.query(
        `insert into spct_private.requests (event_id, id, scope_key, request_key, body_hash, expires_at)
         values ($1, $2, 'envelope', $3, '-', $4)
         on conflict (event_id, scope_key, request_key) do nothing returning id`,
        [scope.eventId, crypto.randomUUID(), input.nonce, new Date(ctx.now().getTime() + 5 * 60 * 1000).toISOString()],
      );
      if (!fresh.length) throw new ApiError(401, "replayed", "This request was already received.");
      return found.handler(scope, ctx, req);
    });
  } catch (e) {
    if (e instanceof ApiError) return { status: e.status, body: errorBody(ctx, e.code, e.message, e.fields) };
    console.error(`spct ${ctx.requestId} ${input.method} ${found.pattern}`, e instanceof Error ? e.message : e);
    return { status: 500, body: errorBody(ctx, "server_error", "Something went wrong. Try again.") };
  }

  for (const task of outcome.after ?? []) {
    // The work is committed; a mail failure is logged, and the person can ask for the code again.
    await task().catch((e) => console.error(`spct ${ctx.requestId} after-commit`, e instanceof Error ? e.message : e));
  }
  const body = outcome.status >= 400 && outcome.body && typeof outcome.body === "object"
    ? { ...(outcome.body as object), requestId: ctx.requestId }
    : outcome.body;
  return { status: outcome.status, body, sessions: outcome.sessions };
}
