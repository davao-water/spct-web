import type { ISpctPage, ISpctResult } from "../../../models/data/spct/spct.common.model";
import type {
  IAwardListRequest, IDisplayUpdateRequest, IDrawFilter, IDrawListRequest, IDrawRequest, IOperationCreateRequest, IOperationListRequest,
  IOperationUpdateRequest, IPairingRequest, IPrizeCreateRequest, IPrizeListRequest, IPrizeUpdateRequest, IRedrawRequest,
} from "../../../models/data/spct/spct.eventday.request";
import type {
  IAward, IDisplayFeed, IDisplayState, IDraw, IMonitorSnapshot, IOperation, IOperationDetail, IOperationsSummary, IPairingCode, IPrize,
  IRaffleSummary,
} from "../../../models/data/spct/spct.eventday.response";
import { spctApi, withKey, withKeyAndVersion } from "../../../utils/spct.http.utils";

/**
 * Raffle, live monitor and venue display, event day. Winners are picked on the server: the browser
 * only asks for a draw and shows the stored result. Versioned writes send If-Match; a 412 means
 * someone else acted first, so reload.
 */
export const SpctEventDayServices = {
  raffleSummary: (filter: IDrawFilter) => spctApi.get<ISpctResult<IRaffleSummary>>("/raffle/summary", { params: filter }).then((r) => r.data.data),
  prizes: (params: IPrizeListRequest) => spctApi.get<ISpctPage<IPrize>>("/prizes", { params }).then((r) => r.data),
  createPrize: (body: IPrizeCreateRequest, key: string) => spctApi.post<ISpctResult<IPrize>>("/prizes", body, withKey(key)).then((r) => r.data),
  updatePrize: (id: string, body: IPrizeUpdateRequest, version: number, key: string) =>
    spctApi.patch<ISpctResult<IPrize>>(`/prizes/${id}`, body, withKeyAndVersion(key, version)).then((r) => r.data),
  draws: (params: IDrawListRequest) => spctApi.get<ISpctPage<IDraw>>("/draws", { params }).then((r) => r.data),
  /** A stored draw, for replay. Never draws. */
  draw: (id: string) => spctApi.get<ISpctResult<IDraw>>(`/draws/${id}`).then((r) => r.data.data),
  runDraw: (body: IDrawRequest, key: string) => spctApi.post<ISpctResult<IDraw>>("/draws", body, withKey(key)).then((r) => r.data),
  awards: (params: IAwardListRequest) => spctApi.get<ISpctPage<IAward>>("/awards", { params }).then((r) => r.data),
  /** `version` is the award's (1 while open). Returns the replacement draw. */
  redraw: (awardId: string, body: IRedrawRequest, version: number, key: string) =>
    spctApi.post<ISpctResult<IDraw>>(`/awards/${awardId}/redraw`, body, withKeyAndVersion(key, version)).then((r) => r.data),
  claim: (awardId: string, version: number, key: string) =>
    spctApi.post<ISpctResult<IAward>>(`/awards/${awardId}/claim`, {}, withKeyAndVersion(key, version)).then((r) => r.data),

  monitor: () => spctApi.get<ISpctResult<IMonitorSnapshot>>("/monitor").then((r) => r.data),
  /** `version` is the display state's (0 before the first change). */
  updateDisplay: (body: IDisplayUpdateRequest, version: number, key: string) =>
    spctApi.patch<ISpctResult<IDisplayState>>("/monitor", body, withKeyAndVersion(key, version)).then((r) => r.data),
  createPairing: (body: IPairingRequest, key: string) =>
    spctApi.post<ISpctResult<IPairingCode>>("/monitor/pairings", body, withKey(key)).then((r) => r.data.data),
  revokePairing: (id: string, key: string) => spctApi.post<ISpctResult<{ id: string }>>(`/monitor/pairings/${id}/revoke`, {}, withKey(key)).then((r) => r.data),

  /** The venue screen, no sign-in: trade the code for a display-only grant (an HttpOnly cookie). */
  pairDisplay: (code: string) => spctApi.post<ISpctResult<{ label: string; expiresAt: string }>>("/display/pair", { code }).then((r) => r.data.data),
  /** The public-safe projection. 401 `display_unpaired` when the grant ended. */
  displayFeed: () => spctApi.get<ISpctResult<IDisplayFeed>>("/display").then((r) => r.data.data),

  operationsSummary: (download = false) =>
    spctApi.get<ISpctResult<IOperationsSummary>>("/operations/summary", { params: download ? { download: 1 } : {} }).then((r) => r.data.data),
  operations: (params: IOperationListRequest) => spctApi.get<ISpctPage<IOperation>>("/operations", { params }).then((r) => r.data),
  operation: (id: string) => spctApi.get<ISpctResult<IOperationDetail>>(`/operations/${id}`).then((r) => r.data.data),
  /** A station update needs the station's version; the other kinds take none. */
  createRecord: (body: IOperationCreateRequest, key: string, stationVersion?: number) =>
    spctApi
      .post<ISpctResult<IOperation>>("/operations", body, stationVersion === undefined ? withKey(key) : withKeyAndVersion(key, stationVersion))
      .then((r) => r.data),
  updateRecord: (id: string, body: IOperationUpdateRequest, version: number, key: string) =>
    spctApi.patch<ISpctResult<IOperation>>(`/operations/${id}`, body, withKeyAndVersion(key, version)).then((r) => r.data),
};
