import { useEffect, useMemo, useRef, useState } from "react";
import { message } from "antd";
import { useToken } from "../../App";
import {
  availability, changedFields, displayValue, errorId, FIELD_LABEL, fieldId, fieldTab, fromServerField, sameValue, STATE_MOVE, STATE_PILL,
  SWITCHES, TAB_FIELDS, TAB_LABEL, TABS, toForm, toPatch, validate, type ISettingsForm, type SettingsErrors, type SettingsField, type SettingsTab,
} from "../../components/spct/settings/settings.utils";
import {
  activityLogPath, settingsControlPath, settingsGeneralPath, settingsMerchPath, settingsRafflePath, settingsRegistrationPath,
} from "../../routes/common/main.route";
import { create } from "../../store/common/reset.store";
import { formatPht, formatPhtClock } from "../../utils/spct.merch.utils";
import { isSpctError, spctErrorMessage, spctFieldErrors } from "../../utils/spct.error.utils";
import { deskErrorMessage } from "../../utils/spct.raffle.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";
import { useEventSettings, useSaveSettings } from "../data/spct/spct.settings.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffProfile } from "../data/spct/spct.hook";
import { useStaffAccess } from "./staff.access.hook";

export const TAB_PATH: Record<SettingsTab, string> = {
  control: settingsControlPath,
  general: settingsGeneralPath,
  registration: settingsRegistrationPath,
  merchandise: settingsMerchPath,
  raffle: settingsRafflePath,
};

interface ISettingsDraft {
  /** The version the first edit was made against: the save names it, so a change in between is refused. */
  baseVersion?: number;
  /** Only fields that differ from the saved settings. */
  edits: Partial<ISettingsForm>;
  errors: SettingsErrors;
  /** The server refused the save because someone else saved first. */
  refused: boolean;
  /** A refusal that belongs to no single field. */
  formError?: string;
  set: (field: SettingsField, value: unknown, saved: ISettingsForm, version: number) => void;
  setErrors: (errors: SettingsErrors, formError?: string) => void;
  setRefused: () => void;
  clear: () => void;
}

/**
 * The edits live outside the tab pages, so moving between the five tabs keeps them, and one review
 * covers every tab. Cleared on logout like every store (reset.store).
 */
const useSettingsDraft = create<ISettingsDraft>()((set) => ({
  edits: {},
  errors: {},
  refused: false,
  set: (field, value, saved, version) =>
    set((s) => {
      const edits = { ...s.edits };
      if (sameValue(field, saved[field], value as ISettingsForm[SettingsField])) delete edits[field];
      else (edits as Record<string, unknown>)[field] = value;
      const errors = { ...s.errors };
      delete errors[field];
      // A window's end is checked against its start: fixing either clears the end's error.
      if (field === "online_from") delete errors.online_until;
      if (field === "sales_from") delete errors.sales_until;
      if (field === "startTime") delete errors.startDate;
      const any = Object.keys(edits).length > 0;
      return { edits, errors, baseVersion: any ? (s.baseVersion ?? version) : undefined };
    }),
  setErrors: (errors, formError) => set({ errors, formError }),
  setRefused: () => set({ refused: true }),
  clear: () => set({ edits: {}, errors: {}, baseVersion: undefined, refused: false, formError: undefined }),
}));

/** Moves focus to a field's control; a group (payment methods, state) focuses its first input. */
const focusField = (field: SettingsField) => {
  const el = document.getElementById(fieldId(field));
  if (!el) return;
  const target = el.matches("input, button, textarea, [tabindex]") ? el : el.querySelector<HTMLElement>("input, button, textarea");
  target?.focus();
};

const NOW_EVERY_MS = 30_000;

/**
 * One hook for the five settings tabs: the saved settings, the edits (shared across tabs), checks,
 * the review dialog and the save. Nothing is called saved until the server has answered with the
 * new version.
 */
export const useSettingsFormHook = (tab: SettingsTab) => {
  const { token } = useToken();
  const profile = useStaffProfile();
  const { can } = useStaffAccess();
  const allowed = can("settings");
  const query = useEventSettings(allowed);
  const draft = useSettingsDraft();
  const send = useWriteKey();
  const save = useSaveSettings(send);

  const [reviewing, setReviewing] = useState(false);
  const [dialogError, setDialogError] = useState<string>();
  const [archiveAck, setArchiveAck] = useState(false);
  const [note, setNote] = useState<string>();
  const [savedNote, setSavedNote] = useState<string>();
  const focusAfterClose = useRef<SettingsField | undefined>(undefined);
  const reviewButton = useRef<HTMLButtonElement>(null);

  // Availability depends on the clock (windows open and close); re-read it now and then.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), NOW_EVERY_MS);
    return () => clearInterval(t);
  }, []);

  const data = query.data?.data;
  const version = query.data?.version;
  const saved = useMemo(() => (data ? toForm(data) : undefined), [data]);
  const current = useMemo(() => (saved ? { ...saved, ...draft.edits } : undefined), [saved, draft.edits]);
  const changes = useMemo(() => (saved && current ? changedFields(saved, current) : []), [saved, current]);

  // Someone saved since the first edit (seen on a background refresh), or the server said so.
  const behind = changes.length > 0 && draft.baseVersion !== undefined && version !== undefined && draft.baseVersion !== version;
  const stale = draft.refused || behind;

  const errorsHere = TAB_FIELDS[tab].filter((f) => draft.errors[f]);
  const errorsElsewhere = (Object.keys(draft.errors) as SettingsField[])
    .filter((f) => draft.errors[f] && fieldTab(f) !== tab)
    .map((f) => ({ field: f, label: FIELD_LABEL[f], tab: TAB_LABEL[fieldTab(f)], path: TAB_PATH[fieldTab(f)], message: draft.errors[f]! }));
  const tabsWithEdits = TABS.filter((t) => t !== tab && changes.some((f) => fieldTab(f) === t)).map((t) => TAB_LABEL[t]);
  const archiving = changes.includes("state") && current?.state === "archived";

  const reviewGroups = useMemo(
    () =>
      !saved || !current
        ? []
        : TABS.map((t) => ({
            tab: TAB_LABEL[t],
            rows: changes
              .filter((f) => fieldTab(f) === t)
              .map((f) => ({ field: f, label: FIELD_LABEL[f], before: displayValue(f, saved), after: displayValue(f, current) })),
          })).filter((g) => g.rows.length),
    [saved, current, changes],
  );

  const closeReview = (focus?: SettingsField) => {
    focusAfterClose.current = focus;
    setReviewing(false);
  };

  const confirm = () => {
    if (!saved || !current || version === undefined) return;
    setDialogError(undefined);
    const count = changes.length;
    save.mutate(
      { body: toPatch(saved, current), version: draft.baseVersion ?? version },
      {
        onSuccess: () => {
          draft.clear();
          setArchiveAck(false);
          const text = `Saved ${count} ${count === 1 ? "change" : "changes"} at ${formatPhtClock(new Date().toISOString())} PHT.`;
          setSavedNote(text);
          void message.success("Event settings saved.");
          closeReview();
        },
        onError: (e) => {
          if (isSpctError(e) && e.status === 412) {
            draft.setRefused();
            closeReview();
            return;
          }
          if (isSpctError(e) && e.status === 422) {
            const mapped: SettingsErrors = {};
            const unmapped: string[] = [];
            for (const [k, msg] of Object.entries(spctFieldErrors(e))) {
              const f = fromServerField(k);
              if (f) mapped[f] = msg;
              else unmapped.push(msg);
            }
            if (Object.keys(mapped).length) {
              draft.setErrors(mapped, unmapped.length ? unmapped.join(" ") : undefined);
              closeReview(TAB_FIELDS[tab].find((f) => mapped[f]));
              return;
            }
          }
          // A refused state move (409) or anything else the operator can read and act on.
          if (isSpctError(e) && (e.status === 409 || e.status === 422)) {
            draft.setErrors({}, spctErrorMessage(e, "The settings weren't saved."));
            closeReview();
            return;
          }
          setDialogError(deskErrorMessage(e, "The settings weren't saved. Check your connection and try again.", "event settings"));
        },
      },
    );
  };

  const enabledCount = data ? SWITCHES.filter((k) => data.settings[k]).length : 0;
  const ev = data?.event;

  return {
    themeVars: themeTokenVars(token),
    isProfileLoading: profile.isPending,
    noAccess: !profile.isPending && !allowed,
    isFirstLoad: query.isPending,
    loadError: query.error ? spctErrorMessage(query.error, "The event settings didn't load.") : undefined,
    retry: () => void query.refetch(),
    isRefreshing: query.isFetching,

    banner: ev && data
      ? {
          kicker: `SPCT Alumni · ${ev.hostLabel} · Batch ${ev.hostBatch}`,
          title: ev.title,
          when: data.settings.time_unconfirmed
            ? `${formatPht(ev.startsAt).split(",")[0]} · time to be announced · ${ev.venue}`
            : `${formatPht(ev.startsAt)} PHT · ${ev.venue}`,
          motto: [data.settings.theme, data.settings.slogan].filter(Boolean).join(" · "),
          enabled: `${enabledCount} / ${SWITCHES.length} enabled`,
          state: STATE_PILL[ev.state],
        }
      : undefined,
    availability: data ? availability(data, now) : [],
    activityLogPath: can("logs") ? activityLogPath : undefined,
    readOnly: ev ? { batches: `${ev.minBatch}–${ev.maxBatch}`, hostBatch: String(ev.hostBatch), zone: ev.zone } : undefined,
    stateOptions: ev
      ? [ev.state, ...ev.nextStates].map((s) => ({
          value: s,
          label: s === ev.state ? `${STATE_PILL[s].label} (now)` : STATE_PILL[s].label,
          help: s === ev.state ? "Stays as it is." : STATE_MOVE[s],
        }))
      : [],

    values: current,
    errors: draft.errors,
    errorsHere,
    errorsElsewhere,
    formError: draft.formError,
    fieldId,
    errorId,
    set: (field: SettingsField, value: unknown) => {
      if (!saved || version === undefined) return;
      setNote(undefined);
      setSavedNote(undefined);
      draft.set(field, value, saved, version);
    },
    hasEdits: changes.length > 0,
    isChanged: (field: SettingsField) => changes.includes(field),
    tabsWithEdits,
    note,
    savedNote,
    stale,
    staleBecauseRefused: draft.refused,
    reload: () => {
      draft.clear();
      setNote(undefined);
      void query.refetch();
    },
    discard: () => {
      draft.clear();
      setNote("Edits discarded. The fields show the saved settings.");
    },

    reviewButton,
    review: () => {
      if (!current || stale) return;
      setSavedNote(undefined);
      const errors = validate(current);
      if (Object.keys(errors).length) {
        draft.setErrors(errors);
        setNote(undefined);
        const first = TAB_FIELDS[tab].find((f) => errors[f]);
        if (first) focusField(first);
        return;
      }
      draft.setErrors({});
      if (!changes.length) {
        setNote("Nothing has changed yet.");
        return;
      }
      setDialogError(undefined);
      setArchiveAck(false);
      setReviewing(true);
    },
    reviewing,
    reviewGroups,
    changeCount: changes.length,
    archiving,
    archiveAck,
    setArchiveAck,
    dialogError,
    isSaving: save.isPending,
    canConfirm: !save.isPending && (!archiving || archiveAck),
    confirm,
    cancelReview: () => closeReview(),
    afterReviewClose: () => {
      const f = focusAfterClose.current;
      focusAfterClose.current = undefined;
      if (f) focusField(f);
      else reviewButton.current?.focus();
    },
  };
};

export type ISettingsFormHook = ReturnType<typeof useSettingsFormHook>;
