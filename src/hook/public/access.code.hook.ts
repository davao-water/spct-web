import { useEffect, useState } from "react";
import type { ICodeRequest } from "../../models/data/spct/spct.public.request";
import { isSpctError, spctErrorMessage } from "../../utils/spct.error.utils";
import { useRequestCode, useVerifyCode } from "../data/spct/spct.hook";
import { useWriteKey } from "./write.key.hook";

const CODE = /^\d{6}$/;

/** Only a write that got no answer at all might have happened; anything else is settled. */
const settled = (error: unknown) => !isSpctError(error) || error.status !== 0;

/**
 * The emailed code: asking for one (reference + email) and entering it. A right code signs the
 * browser in to the group (an HttpOnly cookie), and My Registration is read again.
 */
export const useAccessCodeHook = () => {
  const verify = useVerifyCode();
  const request = useRequestCode();
  const verifyKey = useWriteKey();
  const requestKey = useWriteKey();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  /** Asks for a code; returns the challenge to verify against, or undefined (and the error). */
  const requestCode = async (body: ICodeRequest) => {
    try {
      const result = await request.mutateAsync({ body, key: requestKey.keyFor(body) });
      requestKey.done();
      return { challengeId: result.challengeId };
    } catch (e) {
      if (settled(e)) requestKey.done();
      return { error: spctErrorMessage(e, "We couldn’t send a code. Try again.") , fields: isSpctError(e) ? e.fields : undefined };
    }
  };

  const verifyCode = async (challengeId: string) => {
    if (!CODE.test(code)) {
      setError("Enter the 6-digit code from the email.");
      return false;
    }
    const body = { challengeId, code };
    try {
      await verify.mutateAsync({ body, key: verifyKey.keyFor(body) });
      verifyKey.done();
      setCode("");
      setError("");
      return true;
    } catch (e) {
      if (settled(e)) verifyKey.done();
      setError(spctErrorMessage(e, "We couldn’t check that code. Try again."));
      return false;
    }
  };

  return {
    code,
    setCode: (value: string) => {
      setCode(value);
      setError("");
    },
    error,
    verifyCode,
    isVerifying: verify.isPending,
    requestCode,
    isRequesting: request.isPending,
  };
};

/** The API sends at most one code a minute per registration. */
const RESEND_GAP_MS = 60_000;

const secondsLeft = (sentAt?: number) =>
  sentAt ? Math.max(0, Math.ceil((sentAt + RESEND_GAP_MS - Date.now()) / 1000)) : 0;

/**
 * Seconds until another code can be asked for. The API quietly sends nothing inside the gap
 * (so its answer never reveals a registration), and the id it returns then has no code behind
 * it: asking early would swap a working code for a dead one, so the button waits instead.
 */
export const useResendCooldown = (sentAt?: number) => {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!secondsLeft(sentAt)) return;
    const timer = setInterval(() => {
      tick((n) => n + 1);
      if (!secondsLeft(sentAt)) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [sentAt]);
  return secondsLeft(sentAt);
};
