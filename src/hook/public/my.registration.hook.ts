import { useEffect, useState } from "react";
import { Form } from "antd";
import type { IPersonName } from "../../models/data/spct/spct.common.model";
import type { IMyAttendee } from "../../models/data/spct/spct.public.response";
import { SpctPublicServices } from "../../services/data/spct/spct.public.services";
import { useToast } from "../../store/common/toast.store";
import { validated } from "../../utils/form.utils";
import { cleanName, eventDateLabel } from "../../utils/registration.utils";
import { isSpctError, spctErrorMessage } from "../../utils/spct.error.utils";
import { useEventHome, useMineMutation, useMyPass, useMyRegistration, usePublicLogout } from "../data/spct/spct.hook";
import { useAccessCodeHook, useResendCooldown } from "./access.code.hook";
import { useMyMerchandiseHook } from "./my.merchandise.hook";
import { activeWithPass, usePassesHook } from "./passes.hook";
import { useRehearsalMailHook } from "./rehearsal.mail.hook";
import { useWriteKey } from "./write.key.hook";

interface ISignInValues {
  reference: string;
  email: string;
}

/** Same words whether or not the reference exists: the answer never says which. */
export const SENT_GENERIC = "If those details match a registration, we’ve emailed a code.";

/**
 * My Registration, signed out: reference + email → an emailed code → signed in. The API answers
 * the request the same way whether or not the group exists, and so does this page.
 */
const useSignIn = () => {
  const [form] = Form.useForm<ISignInValues>();
  const access = useAccessCodeHook();
  const [sent, setSent] = useState<{ challengeId: string; reference: string; email: string; at: number } | null>(null);
  const [resent, setResent] = useState("");
  const [requestError, setRequestError] = useState("");
  const rehearsal = useRehearsalMailHook(sent?.email, sent?.at);
  const resendIn = useResendCooldown(sent?.at);

  const request = async () => {
    const values = await validated(form);
    if (!values) return;
    setRequestError("");
    const body = { reference: values.reference.trim(), email: values.email.trim() };
    const at = Date.now();
    const result = await access.requestCode(body);
    if (result.challengeId) setSent({ challengeId: result.challengeId, ...body, at });
    else {
      const fields = result.fields ?? {};
      const named = (["reference", "email"] as const).filter((k) => fields[k]);
      if (named.length) form.setFields(named.map((k) => ({ name: k, errors: [fields[k]] })));
      else setRequestError(result.error ?? "");
    }
  };

  return {
    form,
    sent,
    request,
    requestError,
    isRequesting: access.isRequesting,
    code: access.code,
    setCode: access.setCode,
    codeError: access.error,
    verify: async () => {
      // Signed in: a later sign-out starts from the reference form again, not this code.
      if (sent && (await access.verifyCode(sent.challengeId))) setSent(null);
    },
    isVerifying: access.isVerifying,
    // The form is gone by now: ask again with what was sent.
    resend: async () => {
      if (!sent) return;
      setResent("");
      const at = Date.now();
      const result = await access.requestCode({ reference: sent.reference, email: sent.email });
      if (result.challengeId) {
        setSent({ ...sent, challengeId: result.challengeId, at });
        setResent("If those details match, a new code is on its way. Use the newest one.");
      } else setResent(result.error ?? "");
    },
    resent,
    resendIn,
    startAgain: () => {
      setSent(null);
      setResent("");
      access.setCode("");
    },
    rehearsal,
  };
};

const STATUS: Record<IMyAttendee["status"], string> = {
  active: "Pass ready",
  review: "Waiting for a quick check",
  cancelled: "Cancelled",
  merged: "Merged",
};

/** My Registration: sign in with a code, then the group, its passes, and the few changes allowed. */
export const useMyRegistrationHook = () => {
  const toast = useToast();
  const mine = useMyRegistration();
  const event = useEventHome();
  const logout = usePublicLogout();
  const signIn = useSignIn();
  const signedOut = isSpctError(mine.error) && mine.error.status === 401;
  // A failed refetch keeps the last data; once the session has ended, it is not ours to show.
  const registration = signedOut ? undefined : mine.data;

  const merch = useMyMerchandiseHook(registration);

  // ─ Show one pass ─
  const [shownId, setShownId] = useState<string>();
  const shown = useMyPass(shownId);
  const shownPerson = registration?.attendees.find((a) => a.id === shownId);

  // ─ Print every active pass: the tokens load only when asked for ─
  const [printing, setPrinting] = useState(false);
  const passes = usePassesHook(registration, printing);
  const ready = printing && passes.passes.length > 0 && passes.passes.every((p) => p.token || p.error);
  useEffect(() => {
    if (!ready) return;
    // Let the print sheet paint its QR codes first.
    const timer = setTimeout(() => {
      window.print();
      setPrinting(false);
    }, 150);
    return () => clearTimeout(timer);
  }, [ready]);

  // ─ Add a classmate ─
  const [addForm] = Form.useForm<IPersonName>();
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState("");
  const addKey = useWriteKey();
  const add = useMineMutation(({ body, key }: { body: IPersonName; key: string }) => SpctPublicServices.addClassmate(body, key));
  const submitAdd = async () => {
    const values = await validated(addForm);
    if (!values) return;
    const body = cleanName(values);
    setAddError("");
    try {
      const result = await add.mutateAsync({ body, key: addKey.keyFor(body) });
      addKey.done();
      setAdding(false);
      addForm.resetFields();
      toast(result.data.status === "review" ? "Added. Their pass is waiting for a quick check." : "Added. Their pass is ready.");
    } catch (e) {
      if (!isSpctError(e) || e.status !== 0) addKey.done();
      const fields = isSpctError(e) ? e.fields ?? {} : {};
      const named = (["first", "middle", "last", "maiden", "suffix"] as const).filter((k) => fields[k]);
      if (named.length) addForm.setFields(named.map((k) => ({ name: k, errors: [fields[k]] })));
      else setAddError(spctErrorMessage(e, "We couldn’t add your classmate. Try again."));
    }
  };

  // ─ Cancel someone's attendance ─
  const [cancelling, setCancelling] = useState<IMyAttendee>();
  const [reason, setReason] = useState("");
  const [cancelError, setCancelError] = useState("");
  const cancelKey = useWriteKey();
  const cancel = useMineMutation(({ id, reason, key }: { id: string; reason: string; key: string }) =>
    SpctPublicServices.cancelAttendee(id, { reason }, key),
  );
  const submitCancel = async () => {
    if (!cancelling) return;
    const why = reason.trim();
    if (!why) {
      setCancelError("Tell us why, in a few words.");
      return;
    }
    const args = { id: cancelling.id, reason: why };
    try {
      await cancel.mutateAsync({ ...args, key: cancelKey.keyFor(args) });
      cancelKey.done();
      toast(`${cancelling.name} is no longer on the list.`);
      setCancelling(undefined);
    } catch (e) {
      if (!isSpctError(e) || e.status !== 0) cancelKey.done();
      setCancelError(spctErrorMessage(e, "We couldn’t cancel that. Try again."));
    }
  };

  const active = registration?.attendees.filter((a) => a.status === "active" || a.status === "review") ?? [];
  const e = event.data;

  return {
    isLoading: mine.isLoading,
    signedOut,
    loadError: !signedOut && mine.error ? spctErrorMessage(mine.error, "We couldn’t load your registration.") : "",
    retry: () => void mine.refetch(),
    signIn,
    registration,
    merch,
    attending: active.length,
    attendees: (registration?.attendees ?? []).filter((a) => a.status !== "merged").map((a) => ({
      ...a,
      statusLabel: STATUS[a.status],
      arrivedLabel: a.arrivedAt
        ? new Date(a.arrivedAt).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: e?.zone ?? "Asia/Manila" })
        : undefined,
      canShowPass: a.status === "active" && a.hasPass,
      canCancel: (a.status === "active" || a.status === "review") && !a.arrivedAt,
    })),
    dateLabel: e ? eventDateLabel(e.startsAt, e.zone) : "",
    // ─ pass dialog ─
    showPass: setShownId,
    closePass: () => setShownId(undefined),
    shownPerson,
    shownPass: shown.data,
    shownLoading: shown.isLoading,
    shownError: shown.error ? spctErrorMessage(shown.error, "This pass couldn’t be loaded.") : "",
    card: passes.card,
    // ─ print ─
    canPrint: activeWithPass(registration).length > 0,
    printAll: () => setPrinting(true),
    printing,
    printPasses: passes.passes,
    // ─ add ─
    canAdd: !!registration && registration.classmatesLeft > 0 && !!e?.open.registration,
    classmatesLeft: registration?.classmatesLeft ?? 0,
    addForm,
    adding,
    openAdd: () => {
      addForm.resetFields();
      setAddError("");
      setAdding(true);
    },
    closeAdd: () => setAdding(false),
    submitAdd,
    isAdding: add.isPending,
    addError,
    // ─ cancel ─
    cancelling,
    openCancel: (a: IMyAttendee) => {
      setReason("");
      setCancelError("");
      setCancelling(a);
    },
    closeCancel: () => setCancelling(undefined),
    reason,
    setReason: (value: string) => {
      setReason(value);
      setCancelError("");
    },
    submitCancel,
    isCancelling: cancel.isPending,
    cancelError,
    // ─ sign out ─
    signOut: () => logout.mutate(),
    isSigningOut: logout.isPending,
  };
};
