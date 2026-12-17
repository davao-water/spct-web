import { useEffect, useState } from "react";
import { assignInlineVars } from "@vanilla-extract/dynamic";
import { Form } from "antd";
import { useLocation } from "react-router";
import { useToken } from "../../App";
import { useGatewaySession, useStaffProfile } from "../data/spct/spct.hook";
import {
  useRehearsalLogin,
  useSendStaffLink,
  useStaffLoginEmail,
  useStaffMfaStep,
  useStaffSessionExchange,
  useStaffSignInRestart,
  useVerifyStaffCode,
} from "../data/spct/spct.staff.hook";
import { SpctStaffAuthServices } from "../../services/data/spct/spct.staff.auth.services";
import { adminPath, dashboardPath } from "../../routes/common/main.route";
import { validated } from "../../utils/form.utils";
import { signInErrorMessage, spctErrorMessage } from "../../utils/spct.error.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";
import { colorBgLayout, colorTextHeading } from "../../styles/common/vars.css";

type IArrival = { from?: string; reason?: string } | null;

export type ISignInStage =
  | "checking"
  | "signedIn"
  | "rehearsal"
  | "unconfigured"
  | "email"
  | "sent"
  | "enroll"
  | "verify"
  | "exchanging"
  | "failed"
  | "unavailable";

/**
 * Staff sign-in. The staff profile (GET /profile) is the source of truth: once
 * it answers, the page moves on. In the local rehearsal a single button signs
 * in as the rehearsal administrator. Otherwise: Supabase emailed link, then an
 * authenticator code (set one up the first time), then the Supabase access
 * token is exchanged for the staff session cookie.
 */
export const useStaffSignInHook = () => {
  const { token } = useToken();
  const location = useLocation();
  const arrival = location.state as IArrival;
  const [emailForm] = Form.useForm<{ email: string }>();
  const [codeForm] = Form.useForm<{ code: string }>();
  const [sentTo, setSentTo] = useState<string>();

  const gateway = useGatewaySession();
  const profile = useStaffProfile();
  const signedIn = !!profile.data;
  const rehearsal = gateway.data?.rehearsal === true;
  const supabase = gateway.isSuccess && !rehearsal && SpctStaffAuthServices.isConfigured;

  const loginEmail = useStaffLoginEmail(supabase && !signedIn);
  const hasLogin = loginEmail.data != null;
  const mfa = useStaffMfaStep(supabase && hasLogin && !signedIn);
  const exchange = useStaffSessionExchange();
  const verify = useVerifyStaffCode();
  const send = useSendStaffLink();
  const restart = useStaffSignInRestart();
  const rehearsalLogin = useRehearsalLogin();

  // Already past MFA (a remembered login): go straight to the exchange.
  const mfaDone = mfa.data === "done";
  const { mutate: exchangeSession, isIdle: exchangeIdle } = exchange;
  useEffect(() => {
    if (mfaDone && exchangeIdle) exchangeSession();
  }, [mfaDone, exchangeIdle, exchangeSession]);

  const stage: ISignInStage = (() => {
    if (signedIn) return "signedIn";
    if (gateway.isError) return "unavailable";
    if (gateway.isPending || profile.isPending) return "checking";
    if (rehearsal) return "rehearsal";
    if (!SpctStaffAuthServices.isConfigured) return "unconfigured";
    if (loginEmail.isPending) return "checking";
    if (!hasLogin) return sentTo ? "sent" : "email";
    if (exchange.isError) return "failed";
    if (exchange.isPending || exchange.isSuccess || mfaDone) return "exchanging";
    if (mfa.isPending) return "checking";
    if (mfa.data && mfa.data !== "done") return mfa.data.kind;
    return "exchanging";
  })();

  const sendLink = async () => {
    const values = await validated(emailForm);
    if (!values) return;
    const email = values.email.trim();
    try {
      await send.mutateAsync(email);
      setSentTo(email);
    } catch (error) {
      emailForm.setFields([{ name: "email", errors: [spctErrorMessage(error, "Couldn't send the link. Try again.")] }]);
    }
  };

  const submitCode = async () => {
    const values = await validated(codeForm);
    if (!values || !mfa.data || mfa.data === "done") return;
    try {
      await verify.mutateAsync({ factorId: mfa.data.factorId, code: values.code.trim() });
      exchange.mutate();
    } catch (error) {
      codeForm.setFields([{ name: "code", errors: [spctErrorMessage(error, "That code didn't work. Try the current one.")] }]);
    }
  };

  const startOver = () => {
    exchange.reset();
    verify.reset();
    setSentTo(undefined);
    codeForm.resetFields();
    restart.mutate();
  };

  const problem =
    (exchange.error && signInErrorMessage(exchange.error)) ||
    (mfa.error && spctErrorMessage(mfa.error, "Couldn't start the authenticator step.")) ||
    (rehearsalLogin.error && signInErrorMessage(rehearsalLogin.error)) ||
    (gateway.error && spctErrorMessage(gateway.error, "Couldn't reach the server.")) ||
    undefined;

  return {
    // This page sits outside ProtectedLayout, which sets these for admin screens.
    themeVars: {
      ...themeTokenVars(token),
      ...assignInlineVars({ [colorBgLayout]: token.colorBgLayout, [colorTextHeading]: token.colorTextHeading }),
    },
    stage,
    next: arrival?.from?.startsWith(`${adminPath}/`) ? arrival.from : dashboardPath,
    // Why the staff app sent this person here (a refused account), until they try again.
    reason: exchange.isIdle && rehearsalLogin.isIdle ? arrival?.reason : undefined,
    problem,
    emailForm,
    codeForm,
    sentTo,
    sendLink,
    isSending: send.isPending,
    differentEmail: () => setSentTo(undefined),
    loginEmail: loginEmail.data ?? "",
    enrollment: mfa.data && mfa.data !== "done" && mfa.data.kind === "enroll" ? mfa.data : undefined,
    submitCode,
    isVerifying: verify.isPending,
    startOver,
    isRestarting: restart.isPending,
    signInRehearsal: () => rehearsalLogin.mutate(),
    isRehearsalPending: rehearsalLogin.isPending,
    retryGateway: () => void gateway.refetch(),
  };
};
