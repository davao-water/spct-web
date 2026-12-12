import { useState } from "react";
import { Form, message } from "antd";
import type { IPrizeSaveRequest } from "../../models/data/raffle/raffle.request";
import type { IRafflePrizeResponse } from "../../models/data/raffle/raffle.response";
import type { IStoredImage } from "../../models/data/cms/cms.response";
import { formatCount } from "../../utils/format.utils";
import { useCmsSponsors } from "../data/cms/cms.hook";
import { useDeletePrize, useMovePrize, useRafflePrizes, useSavePrize } from "../data/raffle/raffle.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { showCmsError, useCmsThemeVars } from "../cms/cms.common.hook";

export type IPrizeForm = Omit<IPrizeSaveRequest, "eventId" | "id" | "imagePath"> & { image?: IStoredImage };

const plural = (n: number, word: string) => `${formatCount(n)} ${word}${n === 1 ? "" : "s"}`;

/** Raffle Control · Prizes: the prizes in draw order, and the form to add or edit one. */
export const usePrizesHook = () => {
  const { eventId } = useCurrentEventHook();
  const prizes = useRafflePrizes(eventId);
  // Only to suggest sponsor names; a role without CMS access just types them.
  const sponsors = useCmsSponsors(eventId);
  const save = useSavePrize();
  const move = useMovePrize();
  const remove = useDeletePrize();
  const themeVars = useCmsThemeVars();
  const [form] = Form.useForm<IPrizeForm>();
  const [editing, setEditing] = useState<IRafflePrizeResponse | "new" | null>(null);

  const list = prizes.data ?? [];
  const units = list.reduce((n, p) => n + p.quantity, 0);
  const editingDrawn = editing && editing !== "new" ? editing.drawn : 0;

  const openForm = (prize: IRafflePrizeResponse | "new") => {
    setEditing(prize);
    form.resetFields();
    form.setFieldsValue(prize === "new" ? { tier: "minor", quantity: 1 } : { ...prize });
  };

  const submit = ({ image, ...values }: IPrizeForm) => {
    if (!eventId) return;
    save.mutate(
      { ...values, imagePath: image?.path, eventId, id: editing === "new" ? undefined : editing?.id },
      {
        onSuccess: () => {
          message.success(editing === "new" ? "Prize added." : "Prize saved.");
          setEditing(null);
        },
        onError: showCmsError,
      },
    );
  };

  return {
    subtitle: prizes.data ? `${plural(list.length, "prize")} · ${plural(units, "unit")} · drawn in this order` : "",
    prizes: list,
    isLoading: prizes.isLoading,
    error: prizes.error,
    refetch: prizes.refetch,
    themeVars,
    form,
    editing,
    editingDrawn,
    openForm,
    closeForm: () => setEditing(null),
    submit,
    isSaving: save.isPending,
    sponsorOptions: (sponsors.data ?? []).flatMap((tier) => [
      { value: `${tier.name} sponsor` },
      ...tier.sponsors.map((s) => ({ value: s.name })),
    ]),
    move: (id: string, direction: "up" | "down") => move.mutate({ id, direction }, { onError: showCmsError }),
    isMoving: move.isPending,
    remove: (id: string) =>
      remove.mutate(id, { onSuccess: () => message.success("Prize removed."), onError: showCmsError }),
  };
};
