/**
 * Raffle Control against Supabase: the admin_raffle_* functions in
 * supabase/10_admin_checkin_raffle.sql. The draw itself happens in the
 * database, so the winner can't be chosen by the browser. Same shapes as the
 * mock (mock.raffle.ts).
 */
import type { IStoredImage } from "../../models/data/cms/cms.response";
import type {
  IPrizeMoveRequest,
  IPrizeSaveRequest,
  IRaffleDrawRequest,
  IRaffleRedrawRequest,
  IRaffleRulesRequest,
} from "../../models/data/raffle/raffle.request";
import type {
  IRaffleDrawResponse,
  IRafflePrizeResponse,
  IRaffleSessionResponse,
} from "../../models/data/raffle/raffle.response";
import { callRpc, publicFileUrl, staffClient } from "../../utils/supabase.utils";

const rpc = <T>(fn: string, args?: Record<string, unknown>) => callRpc<T>(staffClient(), fn, args);

/** The database stores "bucket/file"; the screens need a URL to show. */
const withUrl = (image?: IStoredImage): IStoredImage | undefined =>
  image && { path: image.path, url: publicFileUrl(image.path) ?? image.path };

const prizeWithUrl = (prize: IRafflePrizeResponse): IRafflePrizeResponse => ({ ...prize, image: withUrl(prize.image) });

export const supabaseRaffleApi = {
  getSession: async (eventId: string) => {
    const session = await rpc<IRaffleSessionResponse>("admin_raffle_session", { p_event_id: eventId });
    return { ...session, prizes: session.prizes.map(prizeWithUrl) };
  },
  saveRules: ({ eventId, requirePaymentVerified, guestsEligible }: IRaffleRulesRequest) =>
    rpc<null>("admin_raffle_save_rules", {
      p_event_id: eventId,
      p_require_payment_verified: requirePaymentVerified,
      p_guests_eligible: guestsEligible,
    }),
  draw: ({ eventId, prizeId }: IRaffleDrawRequest) =>
    rpc<IRaffleDrawResponse>("admin_raffle_draw", { p_event_id: eventId, p_prize_id: prizeId }),
  confirm: (drawId: string) => rpc<IRaffleDrawResponse>("admin_raffle_confirm", { p_draw_id: drawId }),
  redraw: ({ drawId, reason }: IRaffleRedrawRequest) =>
    rpc<IRaffleDrawResponse>("admin_raffle_redraw", { p_draw_id: drawId, p_reason: reason }),
  undo: (drawId: string) => rpc<null>("admin_raffle_undo_draw", { p_draw_id: drawId }),

  prizes: {
    getAll: async (eventId: string) =>
      (await rpc<IRafflePrizeResponse[]>("admin_raffle_prizes", { p_event_id: eventId })).map(prizeWithUrl),
    save: async (request: IPrizeSaveRequest) =>
      prizeWithUrl(await rpc<IRafflePrizeResponse>("admin_save_raffle_prize", { p: request })),
    move: ({ id, direction }: IPrizeMoveRequest) =>
      rpc<null>("admin_move_raffle_prize", { p_id: id, p_direction: direction }),
    remove: (id: string) => rpc<null>("admin_delete_raffle_prize", { p_id: id }),
  },
};
