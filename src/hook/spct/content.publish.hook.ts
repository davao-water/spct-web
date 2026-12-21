import { useEffect, useState } from "react";
import { message } from "antd";
import type { Dayjs } from "dayjs";
import { useToken } from "../../App";
import type { IContentPublishRequest } from "../../models/data/spct/spct.content.request";
import { SpctContentServices } from "../../services/data/spct/spct.content.services";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useWriteKey } from "../common/write.key.hook";
import type { IPublishTarget } from "./content.page.hook";
import { manilaIso, manilaWall, sectionInfo } from "./content.form.hook";
import { formatPht } from "../../utils/spct.merch.utils";
import { spctFieldErrors } from "../../utils/spct.error.utils";
import { deskErrorMessage, isStaleError, staleMessage } from "../../utils/spct.raffle.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

export type PublishWhen = "now" | "schedule";

/**
 * "Now" is sent a minute in the past: the server puts anything due live at its own clock, so a
 * device clock running slightly fast never turns "publish now" into a schedule.
 */
const SKEW_MS = 60_000;

/** Publish a draft now or at a Manila time, with an optional end for entries that may expire. */
export const usePublishContentHook = (target: IPublishTarget | undefined, onClose: () => void) => {
  const { token } = useToken();
  const [when, setWhen] = useState<PublishWhen>("now");
  const [publishAt, setPublishAt] = useState<Dayjs | null>(null);
  const [endAt, setEndAt] = useState<Dayjs | null>(null);
  const [formError, setFormError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const send = useWriteKey();
  const publish = useStaffMutation((v: { id: string; version: number; body: IContentPublishRequest }) =>
    send(v, (key) => SpctContentServices.publish(v.id, v.body, v.version, key)),
  );

  const targetKey = target ? `${target.id}:${target.revision}` : "";
  useEffect(() => {
    setWhen("now");
    setPublishAt(null);
    setEndAt(null);
    setFormError(undefined);
    setFieldErrors({});
  }, [targetKey]);

  const canExpire = !!target && !sectionInfo(target.section).singleton;

  const close = () => {
    setFormError(undefined);
    setFieldErrors({});
    onClose();
  };

  const submit = () => {
    if (!target) return;
    setFormError(undefined);
    const now = new Date();
    const errors: Record<string, string> = {};
    if (when === "schedule" && !publishAt) errors.publishAt = "Choose a date and time.";
    else if (when === "schedule" && publishAt && Date.parse(manilaIso(publishAt)) <= now.getTime()) {
      errors.publishAt = "That time has passed. Choose a later time, or publish now.";
    }
    const start = when === "schedule" && publishAt ? Date.parse(manilaIso(publishAt)) : now.getTime();
    if (endAt && Date.parse(manilaIso(endAt)) <= start) errors.endAt = "Choose a time after publication and after now.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    const body: IContentPublishRequest = {
      revision: target.revision,
      publishAt: when === "schedule" && publishAt ? manilaIso(publishAt) : new Date(now.getTime() - SKEW_MS).toISOString(),
      ...(canExpire && endAt ? { endAt: manilaIso(endAt) } : {}),
    };
    publish.mutate(
      { id: target.id, version: target.version, body },
      {
        onSuccess: (r) => {
          close();
          void message.success(
            r.status === "scheduled" ? `${target.title} is scheduled for ${formatPht(r.data.publishAt)} (Manila).` : `${target.title} is on the website.`,
          );
        },
        onError: (e) => {
          if (isStaleError(e)) {
            close();
            void message.warning(staleMessage("entry"));
            return;
          }
          const fields = spctFieldErrors(e);
          setFieldErrors(Object.fromEntries(Object.entries(fields).filter(([k]) => k === "publishAt" || k === "endAt")));
          setFormError(deskErrorMessage(e, "Couldn't publish. Try again.", "entry"));
        },
      },
    );
  };

  return {
    themeVars: themeTokenVars(token),
    open: !!target,
    target,
    canExpire,
    when,
    setWhen: (w: PublishWhen) => {
      setWhen(w);
      // A schedule starts from the next whole hour, Manila time, as a sensible default to adjust.
      if (w === "schedule" && !publishAt) setPublishAt(manilaWall(new Date()).add(1, "hour").startOf("hour"));
    },
    publishAt,
    setPublishAt,
    endAt,
    setEndAt,
    /** Earlier days are greyed out in the pickers (Manila's today stays pickable). */
    disabledDate: (d: Dayjs) => d.isBefore(manilaWall(new Date()).startOf("day")),
    formError,
    fieldErrors,
    isSaving: publish.isPending,
    close,
    submit,
  };
};
