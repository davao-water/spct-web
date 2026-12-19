import { useNavigate } from "react-router";
import { useToken } from "../../App";
import type { IPrizeListRequest } from "../../models/data/spct/spct.eventday.request";
import {
  raffleDrawPath, raffleEligibilityPath, rafflePrizesPath, raffleWinnersPath, registrationsDuplicatesPath,
} from "../../routes/common/main.route";
import { useRaffleDeskStore } from "../../store/data/spct/raffle.desk.store";
import { usePrizes, useRaffleSummary } from "../data/spct/spct.eventday.hook";
import { useStaffAccess } from "./staff.access.hook";
import { formatCount } from "../../utils/format.utils";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { ruleText } from "../../utils/spct.raffle.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

/** Every prize, for the draw's prize select, the Prizes tab and the sponsor suggestions. One shared query. */
export const ALL_PRIZES: IPrizeListRequest = { page: 1, pageSize: 100, sort: "name" };

/** The summary for the filters applied on the Eligibility tab: what a draw would use now. */
export const useAppliedSummary = () => {
  const { can } = useStaffAccess();
  const filter = useRaffleDeskStore((s) => s.filter);
  return useRaffleSummary(filter, can("raffle"));
};

export const useAllPrizes = () => {
  const { can } = useStaffAccess();
  return usePrizes(ALL_PRIZES, can("raffle"));
};

/** The head of every raffle tab: four cards, the duplicate and closed-draw notices, Add prize. */
export const useRaffleTopHook = () => {
  const { token } = useToken();
  const navigate = useNavigate();
  const { can } = useStaffAccess();
  const summary = useAppliedSummary();
  const editPrize = useRaffleDeskStore((s) => s.editPrize);
  const s = summary.data;
  const value = (n: number | undefined) => (n === undefined ? "—" : formatCount(n));

  return {
    themeVars: themeTokenVars(token),
    error: summary.error ? spctErrorMessage(summary.error, "The raffle summary didn't load.") : undefined,
    retry: () => void summary.refetch(),
    isLoading: summary.isPending,
    drawOpen: s?.drawOpen,
    pendingDuplicates: s?.pendingDuplicates ?? 0,
    canReviewDuplicates: can("registrations"),
    reviewDuplicates: () => navigate(registrationsDuplicatesPath),
    canEdit: can("raffle"),
    addPrize: () => editPrize("new"),
    metrics: [
      {
        key: "eligible",
        title: "Eligible Petreans",
        value: value(s?.eligible),
        foot: s ? ruleText(s.rules) : "",
        go: () => navigate(raffleEligibilityPath),
      },
      { key: "left", title: "Prizes left", value: value(s?.prizesLeft), foot: "Available to draw", go: () => navigate(rafflePrizesPath) },
      { key: "winners", title: "Winners", value: value(s?.winners), foot: "Current awards", go: () => navigate(raffleWinnersPath) },
      {
        key: "unclaimed",
        title: "Unclaimed",
        value: value(s?.unclaimed),
        foot: "Awaiting collection",
        go: () => navigate(`${raffleWinnersPath}?status=unclaimed`),
      },
    ],
    goDraw: () => navigate(raffleDrawPath),
  };
};
