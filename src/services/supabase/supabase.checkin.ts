/**
 * The Check-In Station against Supabase: the admin_checkin_* / admin_*_check_in
 * functions in supabase/10_admin_checkin_raffle.sql. Same shapes as the mock
 * (mock.checkin.ts).
 */
import type {
  IAttendanceListRequest,
  ICheckInAttendeeRequest,
  ICheckInLookupRequest,
  ICheckInRequest,
  ICheckInUndoRequest,
  IGatesRequest,
} from "../../models/data/checkin/checkin.request";
import type {
  IAttendanceListResponse,
  ICheckInAttendeeResponse,
  ICheckInMonitorResponse,
} from "../../models/data/checkin/checkin.response";
import { callRpc, staffClient } from "../../utils/supabase.utils";

const rpc = <T>(fn: string, args?: Record<string, unknown>) => callRpc<T>(staffClient(), fn, args);

export const supabaseCheckInApi = {
  getMonitor: (eventId: string) => rpc<ICheckInMonitorResponse>("admin_checkin_monitor", { p_event_id: eventId }),
  getAttendance: (request: IAttendanceListRequest) => rpc<IAttendanceListResponse>("admin_attendance", { p: request }),
  lookup: ({ eventId, query }: ICheckInLookupRequest) =>
    rpc<ICheckInAttendeeResponse[]>("admin_checkin_lookup", { p_event_id: eventId, p_query: query }),
  getAttendee: ({ eventId, registrantId }: ICheckInAttendeeRequest) =>
    rpc<ICheckInAttendeeResponse>("admin_checkin_attendee", { p_event_id: eventId, p_registrant_id: registrantId }),
  checkIn: (request: ICheckInRequest) => rpc<ICheckInAttendeeResponse>("admin_check_in", { p: request }),
  undo: ({ registrantId, guestId }: ICheckInUndoRequest) =>
    rpc<ICheckInAttendeeResponse>("admin_undo_check_in", { p_registrant_id: registrantId, p_guest_id: guestId ?? null }),
  setGates: ({ eventId, open }: IGatesRequest) => rpc<null>("admin_set_gates_open", { p_event_id: eventId, p_open: open }),
};
