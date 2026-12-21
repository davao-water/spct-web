import { useRef, useState } from "react";
import { Form } from "antd";
import type { ICorrectNameRequest } from "../../models/data/spct/spct.corrections.request";
import type { IPersonName } from "../../models/data/spct/spct.common.model";
import type { IAttendeeDetailsResponse } from "../../models/data/spct/spct.staff.response";
import { useAttendee } from "../data/spct/spct.hook";
import { useCancelAttendee, useCorrectName, useRestoreAttendee } from "../data/spct/spct.corrections.hook";
import { useStaffAccess } from "./staff.access.hook";
import { isSpctError, spctErrorMessage } from "../../utils/spct.error.utils";

export type CorrectionDialog = "name" | "cancel" | "restore";

export type INameForm = { [K in keyof ICorrectNameRequest]?: string };

export interface ICorrectionNotice {
  tone: "success" | "info" | "warning";
  title: string;
  body: string;
  /** Point the operator to Registrations → Duplicates. */
  duplicates?: boolean;
}

const NAME_KEYS = ["first", "last", "middle", "maiden", "suffix", "city"] as const;

/** The form's values as the API takes them: trimmed, and an empty optional part left out (which clears it). */
export const nameBody = (v: INameForm): ICorrectNameRequest => {
  const body: ICorrectNameRequest = { first: v.first?.trim() ?? "", last: v.last?.trim() ?? "" };
  for (const k of ["middle", "maiden", "suffix", "city"] as const) {
    const part = v[k]?.trim();
    if (part) body[k] = part;
  }
  return body;
};

const nameForm = (n: IPersonName): INameForm => ({
  first: n.first,
  last: n.last,
  middle: n.middle ?? "",
  maiden: n.maiden ?? "",
  suffix: n.suffix ?? "",
  city: n.city ?? "",
});

const FIELD_LABEL: Record<string, string> = {
  first: "first name",
  last: "last name",
  middle: "middle name",
  maiden: "maiden name",
  suffix: "suffix",
  city: "city",
};

/** "first name, last name and city" */
const listOf = (items: string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

const otherRegistrations = (n: number) => (n === 1 ? "another registration" : `${n} other registrations`);

/**
 * The API names a field by its key, sometimes with a leading dot (".first" from the name check).
 * Returns the form field names it can place, and whatever it can't.
 */
const placeFields = <K extends string>(fields: Record<string, string>, known: readonly K[]) => {
  const placed: { name: K; errors: string[] }[] = [];
  const rest: string[] = [];
  for (const [key, msg] of Object.entries(fields)) {
    const name = key.replace(/^\./, "").replace(/^name\./, "");
    if ((known as readonly string[]).includes(name)) placed.push({ name: name as K, errors: [msg] });
    else rest.push(msg);
  }
  return { placed, rest };
};

/**
 * Staff corrections to one person in the registration drawer: correct the name, cancel, restore.
 * Shown only with `edit` and the full record (the server checks both again, and limits a batch
 * coordinator to their own years). Each save sends the version the operator opened the dialog on;
 * a 412 keeps the dialog and what was typed, and offers to reload.
 */
export const useAttendeeCorrectionsHook = (id: string | undefined) => {
  const { can } = useStaffAccess();
  const attendee = useAttendee(id);
  const correct = useCorrectName();
  const cancel = useCancelAttendee();
  const restore = useRestoreAttendee();
  const [nameFormInstance] = Form.useForm<INameForm>();
  const [reasonForm] = Form.useForm<{ reason?: string }>();

  const [dialog, setDialog] = useState<CorrectionDialog>();
  // Kept while the reason dialog animates closed, so its wording doesn't flip.
  const [reasonKind, setReasonKind] = useState<"cancel" | "restore">("cancel");
  // The version on screen when the dialog opened: a save never silently overwrites a newer record.
  const [seenVersion, setSeenVersion] = useState<number>();
  const [error, setError] = useState<string>();
  const [arrived, setArrived] = useState(false);
  const [stale, setStale] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [notice, setNotice] = useState<ICorrectionNotice & { forId: string }>();
  const opener = useRef<HTMLElement | null>(null);
  const noticeRef = useRef<HTMLDivElement | null>(null);
  const focusNoticeNext = useRef(false);
  // The outcome belongs to the person it was for: closing the drawer or opening someone else drops it.
  if (notice && notice.forId !== id) setNotice(undefined);

  const raw = attendee.data;
  const details = raw && typeof raw.data.name !== "string" ? (raw.data as IAttendeeDetailsResponse) : undefined;
  const version = raw?.version;
  const name = details?.displayName ?? "";
  const checkedIn = !!details?.attendance.some((a) => !a.voidedAt);
  const canEdit = can("edit") && !!details && version !== undefined;
  const status = details?.status;

  const clearErrors = () => {
    setError(undefined);
    setArrived(false);
    setStale(false);
  };

  const open = (which: CorrectionDialog) => (from?: HTMLElement | null) => {
    opener.current = from ?? (document.activeElement as HTMLElement | null);
    clearErrors();
    setSeenVersion(version);
    if (which !== "name") setReasonKind(which);
    setDialog(which);
  };

  const close = () => {
    if (correct.isPending || cancel.isPending || restore.isPending) return;
    setDialog(undefined);
    clearErrors();
  };

  const succeeded = (n: ICorrectionNotice) => {
    if (!id) return;
    setNotice({ ...n, forId: id });
    focusNoticeNext.current = true;
    setDialog(undefined);
    clearErrors();
  };

  const failed = (fallback: string, form: "name" | "reason") => (e: unknown) => {
    clearErrors();
    if (!isSpctError(e)) return setError(fallback);
    if (e.status === 412) return setStale(true);
    if (e.status === 428) return setError("The app didn't send this record's version. Reload the page and try again.");
    if (e.code === "already_arrived") return setArrived(true);
    if (e.code === "classmate_limit") {
      return setError(`${e.message} Restore isn't possible until a place in the group frees up, for example by cancelling another classmate.`);
    }
    if (e.status === 422 && e.fields) {
      let placed: number;
      let rest: string[];
      if (form === "name") {
        const r = placeFields(e.fields, NAME_KEYS);
        nameFormInstance.setFields(r.placed);
        [placed, rest] = [r.placed.length, r.rest];
      } else {
        const r = placeFields(e.fields, ["reason"] as const);
        reasonForm.setFields(r.placed);
        [placed, rest] = [r.placed.length, r.rest];
      }
      if (rest.length) setError(rest.join(" "));
      else if (!placed) setError(spctErrorMessage(e, fallback));
      return;
    }
    if (e.status === 0 || e.status >= 500) return setError(fallback);
    setError(spctErrorMessage(e, fallback));
  };

  return {
    canCorrect: canEdit && status !== "merged",
    canCancel: canEdit && (status === "active" || status === "review"),
    canRestore: canEdit && status === "cancelled",
    name,
    checkedIn,
    dialog,
    reasonKind,
    openName: open("name"),
    openCancel: open("cancel"),
    openRestore: open("restore"),
    close,
    /** Focus after a dialog closes: the outcome after a save, otherwise the button that opened it. */
    afterClose: () => {
      const toNotice = focusNoticeNext.current;
      focusNoticeNext.current = false;
      const target = toNotice ? noticeRef.current : opener.current?.isConnected ? opener.current : noticeRef.current;
      target?.focus();
    },
    nameForm: nameFormInstance,
    reasonForm,
    initialName: details ? nameForm(details.name) : undefined,
    error,
    arrived,
    stale,
    reloading,
    /** After a 412: read the record again and take its version (and, for the name, its current values). */
    reload: async () => {
      setReloading(true);
      try {
        const fresh = await attendee.refetch();
        const data = fresh.data;
        if (!data || data.version === undefined) return;
        setSeenVersion(data.version);
        setStale(false);
        setError(undefined);
        if (dialog === "name" && typeof data.data.name !== "string") {
          nameFormInstance.setFieldsValue(nameForm((data.data as IAttendeeDetailsResponse).name));
        }
      } finally {
        setReloading(false);
      }
    },
    isSaving: correct.isPending || cancel.isPending || restore.isPending,

    saveName: (v: INameForm) => {
      if (!id || seenVersion === undefined) return;
      setError(undefined);
      correct.mutate(
        { id, version: seenVersion, body: nameBody(v) },
        {
          onSuccess: (res) => {
            const { changed, reviews } = res.data;
            if (!changed.length) {
              succeeded({ tone: "info", title: "Nothing to change", body: "The name was already exactly like this." });
            } else if (reviews > 0) {
              succeeded({
                tone: "warning",
                title: "Name corrected — now waiting in Duplicates",
                body: `The corrected name matches ${otherRegistrations(reviews)}, so a reviewer checks them in Duplicates. The pass stays valid: the QR carries no name.`,
                duplicates: true,
              });
            } else {
              succeeded({
                tone: "success",
                title: "Name corrected",
                body: `Changed the ${listOf(changed.map((k) => FIELD_LABEL[k] ?? k))}. The pass stays valid: the QR carries no name, so nothing needs reissuing.`,
              });
            }
          },
          onError: failed("Couldn't save the name. Try again.", "name"),
        },
      );
    },

    saveCancel: (reason: string) => {
      if (!id || seenVersion === undefined) return;
      setError(undefined);
      cancel.mutate(
        { id, version: seenVersion, body: { reason } },
        {
          onSuccess: () =>
            succeeded({
              tone: "success",
              title: "Registration cancelled",
              body: `${name}'s pass no longer works. If this was a mistake, restore the registration; it gets a new pass.`,
            }),
          onError: failed("Couldn't cancel the registration. Try again.", "reason"),
        },
      );
    },

    saveRestore: (reason: string) => {
      if (!id || seenVersion === undefined) return;
      setError(undefined);
      restore.mutate(
        { id, version: seenVersion, body: { reason } },
        {
          onSuccess: (res) =>
            succeeded(
              res.data.status === "active"
                ? {
                    tone: "success",
                    title: "Registration restored with a new pass",
                    body: "The old QR stays cancelled. The contact person sees the new pass in My registration.",
                  }
                : {
                    tone: "warning",
                    title: "Restored — waiting in Duplicates",
                    body: `${name}'s name matches someone already registered, so there's no pass yet. It's issued once a reviewer marks them as different people in Duplicates.`,
                    duplicates: true,
                  },
            ),
          onError: failed("Couldn't restore the registration. Try again.", "reason"),
        },
      );
    },

    notice: notice?.forId === id ? notice : undefined,
    noticeRef,
    dismissNotice: () => setNotice(undefined),
  };
};

export type IAttendeeCorrections = ReturnType<typeof useAttendeeCorrectionsHook>;
