import { validated } from "../../utils/form.utils";
import { useEffect, useLayoutEffect, useState } from "react";
import { Form } from "antd";
import { useNavigate, useSearchParams } from "react-router";
import {
  useCancelRegistration,
  useMyRegistration,
  useReportPayment,
  useSendSignInLink,
  useSite,
} from "../data/public/public.hook";
import type { IPaymentFormValues } from "../../components/public/payment/PaymentForm";
import type { ISignInLinkResponse } from "../../models/data/public/registration.response";
import {
  homePath,
  myRegistrationPath,
  myRegistrationPayPath,
  myRegistrationRecordPath,
} from "../../routes/common/main.route";
import { useToast } from "../../store/common/toast.store";
import { useRegistrantSessionStore } from "../../store/data/public/registrant.session.store";
import { getApiErrorMessage, isApiError } from "../../utils/error.utils";
import { toPaymentReport } from "../../utils/payment.utils";
import { usePassActionsHook } from "./pass.actions.hook";

/** Seconds before another link can be asked for. */
const RESEND_SECONDS = 60;

/**
 * Sign-in by emailed link: ask for the email, then show "check your email"
 * with a resend countdown. The answer never says whether the address is
 * registered.
 */
export const useMyRegistrationSignInHook = () => {
  const [form] = Form.useForm<{ email: string }>();
  const [searchParams] = useSearchParams();
  const token = useRegistrantSessionStore((state) => state.token);
  const site = useSite();
  const send = useSendSignInLink();
  const [sent, setSent] = useState<ISignInLinkResponse & { email: string }>();
  const [left, setLeft] = useState(0);

  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  const request = async (email: string) => {
    if (!site.data) return;
    const result = await send.mutateAsync({ eventId: site.data.eventId, email });
    setSent({ ...result, email });
    setLeft(RESEND_SECONDS);
  };

  const submit = async () => {
    const values = await validated(form);
    if (!values) return;
    const { email } = values;
    try {
      await request(email.trim());
    } catch (error) {
      form.setFields([{ name: "email", errors: [getApiErrorMessage(error, "Couldn't send the link. Try again.")] }]);
    }
  };

  return {
    form,
    signedIn: !!token,
    expired: searchParams.get("expired") === "1",
    // Sending needs the event id, so the button waits for the site to load.
    isSending: send.isPending || !site.data,
    sent,
    submit,
    resendLabel: left > 0 ? `Resend in 0:${String(left).padStart(2, "0")}` : "Resend link",
    canResend: left === 0 && !send.isPending,
    resend: () => sent && left === 0 && request(sent.email).catch(() => undefined),
    differentEmail: () => setSent(undefined),
    // Mock only — there's no inbox to click the link in.
    previewLink: sent?.previewToken
      ? `${myRegistrationRecordPath}?token=${encodeURIComponent(sent.previewToken)}`
      : undefined,
  };
};

/**
 * The registrant's record. Opening the emailed link lands here with
 * `?token=`, which becomes the session and leaves the address bar.
 */
export const useMyRegistrationRecordHook = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const token = useRegistrantSessionStore((state) => state.token);
  const setToken = useRegistrantSessionStore((state) => state.setToken);
  const linkToken = searchParams.get("token");

  // Before paint, so the page never flashes the signed-out state.
  useLayoutEffect(() => {
    if (!linkToken) return;
    setToken(linkToken);
    setSearchParams({}, { replace: true });
  }, [linkToken, setToken, setSearchParams]);

  const mine = useMyRegistration();
  const cancel = useCancelRegistration();
  const actions = usePassActionsHook(mine.data);
  const [cancelOpen, setCancelOpen] = useState(false);

  // A link that no longer works: drop it and ask for a new one.
  const expired = mine.isError && isApiError(mine.error) && mine.error.status === 401;
  useEffect(() => {
    if (expired) {
      setToken(null);
      navigate(`${myRegistrationPath}?expired=1`, { replace: true });
    }
  }, [expired, setToken, navigate]);

  const confirmCancel = async () => {
    try {
      await cancel.mutateAsync();
      setCancelOpen(false);
      toast("Registration cancelled. We’ve emailed you.");
      navigate(homePath);
    } catch (error) {
      toast(getApiErrorMessage(error, "Couldn't cancel. Try again."));
    }
  };

  return {
    signedIn: !!(token || linkToken),
    registration: mine.data,
    isLoading: mine.isLoading,
    loadError: mine.isError && !expired ? getApiErrorMessage(mine.error, "Couldn't load your registration.") : undefined,
    refetch: mine.refetch,
    signOut: () => {
      setToken(null);
      toast("Signed out");
      navigate(myRegistrationPath);
    },
    pay: () => navigate(myRegistrationPayPath),
    cancelOpen,
    askCancel: () => setCancelOpen(true),
    keep: () => setCancelOpen(false),
    confirmCancel,
    isCancelling: cancel.isPending,
    ...actions,
  };
};

/** Paying (again) from My Registration: the same form as step 5. */
export const useMyRegistrationPayHook = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const token = useRegistrantSessionStore((state) => state.token);
  const site = useSite();
  const mine = useMyRegistration();
  const report = useReportPayment();
  const [form] = Form.useForm<IPaymentFormValues>();
  const r = mine.data;

  const submit = async () => {
    const values = await validated(form);
    if (!values) return;
    const payment = toPaymentReport(values);
    if (!payment) {
      toast("Pay at the alumni office; staff will record it.");
      navigate(myRegistrationRecordPath);
      return;
    }
    try {
      await report.mutateAsync(payment);
      toast("Payment sent. We’ll check it soon.");
      navigate(myRegistrationRecordPath);
    } catch (error) {
      toast(getApiErrorMessage(error, "Couldn't send your payment. Try again."));
    }
  };

  return {
    signedIn: !!token,
    registration: r,
    alreadyVerified: r?.paymentStatus === "verified",
    form,
    initialValues: r ? { method: r.method ?? site.data?.payTo[0]?.method, amount: r.amountDue } : undefined,
    payTo: site.data?.payTo ?? [],
    lines: r
      ? [{ label: r.guests.length ? `${r.typeName} · ${r.guests.length} ${r.guests.length === 1 ? "guest" : "guests"}` : r.typeName, amount: r.amountDue }]
      : [],
    total: r?.amountDue ?? 0,
    submit,
    isSubmitting: report.isPending,
    back: () => navigate(myRegistrationRecordPath),
  };
};
