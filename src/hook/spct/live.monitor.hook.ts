import { useEffect, useState } from "react";
import { Form, message } from "antd";
import { useQueryClient } from "@tanstack/react-query";
import { useToken } from "../../App";
import type { ISpctResult } from "../../models/data/spct/spct.common.model";
import type { IDisplayUpdateRequest } from "../../models/data/spct/spct.eventday.request";
import type { DisplayScene, IDisplayState, IMonitorSnapshot } from "../../models/data/spct/spct.eventday.response";
import { SpctEventDayServices } from "../../services/data/spct/spct.eventday.services";
import type { ISlide } from "../../components/spct/display/LiveSlides";
import { eventDayKeys, useMonitorSnapshot } from "../data/spct/spct.eventday.hook";
import { useEventHome, useStaffMutation } from "../data/spct/spct.hook";
import { useNow } from "../common/now.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { isSpctError, spctErrorMessage, spctFieldErrors } from "../../utils/spct.error.utils";
import { BATCH_MAX, BATCH_MIN } from "../../utils/spct.format.utils";
import { isStale } from "../../utils/spct.merch.utils";
import { clockOffset, currentSlide, rotationLabel, SCENE_LABEL, stepScene } from "../../utils/spct.display.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

export interface IDisplayForm {
  seconds: NonNullable<IDisplayUpdateRequest["seconds"]>;
  program: string;
  upNext: string;
  notice: string;
  shareNames: boolean;
}

const FORM_FIELDS: (keyof IDisplayForm)[] = ["seconds", "program", "upNext", "notice", "shareNames"];

export const DISPLAY_STALE_MESSAGE = "Someone else changed the display first. It has been reloaded — check it and try again.";

const formValues = (s: IDisplayState): IDisplayForm => ({
  seconds: s.seconds as IDisplayForm["seconds"],
  program: s.program,
  upNext: s.upNext,
  notice: s.notice,
  shareNames: s.shareNames,
});

/**
 * Live event monitor: the audience preview, the operator's controls and the display settings.
 * Every control is one PATCH with the display state's version; rotation itself needs no writes,
 * so the preview works out the current slide from the stored scene and `changedAt`.
 */
export const useLiveMonitorHook = () => {
  const { token } = useToken();
  const client = useQueryClient();
  const { can } = useStaffAccess();
  const snapshot = useMonitorSnapshot();
  const home = useEventHome();
  const localNow = useNow(1000);
  const send = useWriteKey();
  const [form] = Form.useForm<IDisplayForm>();
  const [overlay, setOverlay] = useState(false);
  const [formError, setFormError] = useState<string>();
  const [controlError, setControlError] = useState<string>();

  const snap = snapshot.data?.data;
  const version = snapshot.data?.version ?? 0;
  const state = snap?.state;
  const now = localNow + clockOffset(snap?.serverTime, snapshot.dataUpdatedAt);
  const slide = snap && state ? currentSlide(state, snap.scenes, now) : undefined;

  const update = useStaffMutation((v: { body: IDisplayUpdateRequest; version: number }) =>
    send(v, (key) => SpctEventDayServices.updateDisplay(v.body, v.version, key)),
  );

  // Someone else's change arrives with the 10-second refresh: show it in the fields the operator
  // hasn't started editing, and leave their unsaved edits alone.
  useEffect(() => {
    if (!state) return;
    const values = formValues(state);
    const untouched = FORM_FIELDS.filter((name) => !form.isFieldTouched(name));
    form.setFieldsValue(Object.fromEntries(untouched.map((name) => [name, values[name]])));
    // Only when the stored state changes, not on every poll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, !!state]);

  /** The PATCH result is the new state: show it at once, before the refetch. */
  const applyResult = (r: ISpctResult<IDisplayState>) =>
    client.setQueryData<ISpctResult<IMonitorSnapshot>>(eventDayKeys.monitor, (old) =>
      old ? { ...old, version: r.version ?? old.version, data: { ...old.data, state: r.data } } : old,
    );

  const patch = (body: IDisplayUpdateRequest) => {
    setControlError(undefined);
    update.mutate(
      { body, version },
      {
        onSuccess: applyResult,
        onError: (error) => {
          if (isStale(error)) void snapshot.refetch();
          setControlError(isStale(error) ? DISPLAY_STALE_MESSAGE : spctErrorMessage(error, "Couldn't update the display. Try again."));
        },
      },
    );
  };

  const unhold = state?.hold ? { hold: false } : {};
  const pick = (scene: DisplayScene) => patch({ scene, cycle: false, ...unhold });

  const canControl = can("monitor") && !!state;

  const saveSettings = (values: IDisplayForm) => {
    if (!state || !slide) return;
    setFormError(undefined);
    const next: IDisplayForm = { ...values, program: values.program.trim(), upNext: (values.upNext ?? "").trim(), notice: values.notice.trim() };
    const current = formValues(state);
    const body: IDisplayUpdateRequest = {};
    for (const name of FORM_FIELDS) if (next[name] !== current[name]) Object.assign(body, { [name]: next[name] });
    if (!Object.keys(body).length) {
      void message.info("The display already shows these settings.");
      return;
    }
    // A new pace restarts the rotation clock: carry on from the slide on screen now.
    if (body.seconds !== undefined && slide.scene !== state.scene) body.scene = slide.scene;
    update.mutate(
      { body, version },
      {
        onSuccess: (r) => {
          applyResult(r);
          form.setFields(FORM_FIELDS.map((name) => ({ name, value: formValues(r.data)[name], touched: false, errors: [] })));
          void message.success("Display updated.");
        },
        onError: (error) => {
          if (isStale(error)) {
            // Show the other person's settings; the operator checks them and saves again.
            form.resetFields();
            void snapshot.refetch();
            setFormError(DISPLAY_STALE_MESSAGE);
            return;
          }
          const fields = spctFieldErrors(error);
          const known = FORM_FIELDS.filter((name) => fields[name]);
          form.setFields(known.map((name) => ({ name, errors: [fields[name]] })));
          if (!known.length) setFormError(spctErrorMessage(error, "Couldn't update the display."));
        },
      },
    );
  };

  /** Exactly what the audience sees: names only when the operator shares them. */
  const audience: ISlide | undefined =
    snap && state && slide
      ? !snap.wallOpen
        ? { kind: "closed" }
        : state.hold
          ? { kind: "hold", slogan: home.data?.slogan ?? null }
          : {
              kind: "scene",
              scene: slide.scene,
              stats: snap.stats,
              program: state.program,
              upNext: state.upNext,
              notice: state.notice,
              raffle: snap.raffle && {
                ...snap.raffle,
                winners: snap.raffle.winners.map((w) => ({ name: state.shareNames ? w.name : null, batch: w.batch })),
              },
              sponsors: snap.sponsors,
            }
      : undefined;

  const forbidden = isSpctError(snapshot.error) && snapshot.error.status === 403;
  const years = home.data ? home.data.batches.max - home.data.batches.min + 1 : BATCH_MAX - BATCH_MIN + 1;
  const stats = snap?.stats;
  const leadBatch = stats?.topBatches[0]?.n || 1;

  return {
    themeVars: themeTokenVars(token),
    form,
    isFirstLoad: snapshot.isPending,
    forbidden,
    error: snapshot.error && !forbidden ? spctErrorMessage(snapshot.error, "The live monitor didn't load.") : undefined,
    refetch: () => void snapshot.refetch(),
    snap,
    state,
    venue: home.data?.venue,
    title: home.data?.title ?? "SPCT Homecoming 2027",
    host: home.data ? { label: home.data.host.label, batch: home.data.host.batch } : undefined,
    now,
    wallOpen: snap?.wallOpen ?? true,

    cards: stats
      ? [
          { title: "Registered", value: stats.registered, foot: "All active Petreans" },
          { title: "Checked in", value: stats.present, foot: `${Math.max(0, stats.registered - stats.present).toLocaleString("en-PH")} still expected` },
          { title: "Attendance", value: `${stats.percent}%`, foot: "Of registered Petreans" },
          { title: "Batches present", value: stats.batchesPresent, foot: `Of ${years} possible batches` },
        ]
      : [],
    batches: (stats?.topBatches ?? []).slice(0, 5).map((b) => ({ ...b, width: `${(b.n / leadBatch) * 100}%` })),
    arrivals: snap?.arrivals ?? [],

    audience,
    sceneLabel: state?.hold ? "Holding screen" : !snap?.wallOpen ? "Display switched off" : slide ? SCENE_LABEL[slide.scene] : "",
    timing: state && slide ? rotationLabel(state, slide, now) : "",
    scenes: (snap?.scenes ?? []).map((scene) => ({ scene, label: SCENE_LABEL[scene], pressed: !!slide && !state?.hold && slide.scene === scene })),
    cycle: !!state?.cycle,
    hold: !!state?.hold,
    canControl,
    isUpdating: update.isPending,
    controlError,
    clearControlError: () => setControlError(undefined),
    previous: () => slide && snap && pick(stepScene(snap.scenes, slide.index, -1)),
    next: () => slide && snap && pick(stepScene(snap.scenes, slide.index, 1)),
    pick,
    toggleCycle: () => slide && state && patch({ scene: slide.scene, cycle: !state.cycle, ...unhold }),
    toggleHold: () =>
      slide && state && patch(state.hold ? { hold: false } : { hold: true, scene: slide.scene }),

    saveSettings,
    formError,
    initialValues: state ? formValues(state) : undefined,

    overlay,
    openOverlay: () => setOverlay(true),
    closeOverlay: () => setOverlay(false),
  };
};
