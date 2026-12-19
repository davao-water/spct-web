import { useMemo, useState } from "react";
import { message } from "antd";
import { useNavigate } from "react-router";
import type { IPrize } from "../../models/data/spct/spct.eventday.response";
import { raffleDrawPath } from "../../routes/common/main.route";
import { SpctEventDayServices } from "../../services/data/spct/spct.eventday.services";
import { useRaffleDeskStore } from "../../store/data/spct/raffle.desk.store";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useAllPrizes } from "./raffle.top.hook";
import { useStaffAccess } from "./staff.access.hook";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { deskErrorMessage, isStaleError } from "../../utils/spct.raffle.utils";

/** Raffle · Prizes: every prize with what is left, select for drawing, edit, pause and resume. */
export const useRafflePrizesHook = () => {
  const navigate = useNavigate();
  const { can } = useStaffAccess();
  const prizes = useAllPrizes();
  const editPrize = useRaffleDeskStore((s) => s.editPrize);
  const choosePrize = useRaffleDeskStore((s) => s.choosePrize);
  const [search, setSearch] = useState("");
  const send = useWriteKey();
  const toggle = useStaffMutation((v: { id: string; version: number; hidden: boolean }) =>
    send(v, (key) => SpctEventDayServices.updatePrize(v.id, { hidden: v.hidden }, v.version, key)),
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const all = prizes.data?.items ?? [];
    return q ? all.filter((p) => [p.name, p.category, p.sponsor].join(" ").toLowerCase().includes(q)) : all;
  }, [prizes.data, search]);

  return {
    isFirstLoad: prizes.isPending,
    isFetching: prizes.isFetching,
    error: prizes.error ? spctErrorMessage(prizes.error, "The prizes didn't load.") : undefined,
    refetch: () => void prizes.refetch(),
    rows,
    search,
    setSearch,
    isFiltered: !!search.trim(),
    clear: () => setSearch(""),
    canEdit: can("raffle"),
    togglingId: toggle.isPending ? toggle.variables?.id : undefined,
    select: (p: IPrize) => {
      choosePrize(p.id);
      navigate(raffleDrawPath);
    },
    edit: (p: IPrize) => editPrize(p),
    toggle: (p: IPrize) => {
      const hidden = p.status !== "paused";
      toggle.mutate(
        { id: p.id, version: p.version, hidden },
        {
          onSuccess: () => void message.success(hidden ? `${p.name} paused. It can't be drawn until resumed.` : `${p.name} resumed.`),
          onError: (e) => {
            if (isStaleError(e)) void prizes.refetch();
            void message.error(deskErrorMessage(e, `Couldn't ${hidden ? "pause" : "resume"} the prize. Try again.`, "prize"));
          },
        },
      );
    },
  };
};
