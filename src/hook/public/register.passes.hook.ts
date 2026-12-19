import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useRegistrationDraftStore } from "../../store/data/public/registration.draft.store";
import { useMyRegistration } from "../data/spct/spct.hook";
import { useAccessCodeHook, useResendCooldown } from "./access.code.hook";
import { usePassesHook } from "./passes.hook";
import { useRegisterOrdersHook } from "./register.orders.hook";
import { useRehearsalMailHook } from "./rehearsal.mail.hook";
import { stepPath } from "./register.steps";

/**
 * Step 5: the acknowledgement, then the emailed code, then the passes and the merchandise reservations. The passes only show once
 * this browser is signed in to this very group (a code for another group doesn't count).
 */
export const useRegisterPassesHook = () => {
  const navigate = useNavigate();
  const done = useRegistrationDraftStore((state) => state.done);
  const setChallenge = useRegistrationDraftStore((state) => state.setChallenge);
  const reset = useRegistrationDraftStore((state) => state.reset);
  const closeSteps = useRegistrationDraftStore((state) => state.closeSteps);
  const mine = useMyRegistration();
  const access = useAccessCodeHook();
  const [resent, setResent] = useState("");
  const [resentAt, setResentAt] = useState<number>();
  const rehearsal = useRehearsalMailHook(done?.email, resentAt);

  // Submitted: the form steps are closed until a new registration starts.
  useEffect(() => closeSteps(), [closeSteps]);

  const resendIn = useResendCooldown(done?.sentAt);
  const verified = !!done && mine.data?.reference === done.reference;
  const registration = verified ? mine.data : undefined;
  const passes = usePassesHook(registration);
  const waiting = registration?.attendees.filter((a) => a.status === "review") ?? [];
  const merch = useRegisterOrdersHook(registration);

  const verify = () => {
    if (done) void access.verifyCode(done.challengeId);
  };

  const resend = async () => {
    if (!done) return;
    setResent("");
    const at = Date.now();
    const result = await access.requestCode({ reference: done.reference, email: done.email });
    if (result.challengeId) {
      setChallenge(result.challengeId, at);
      setResentAt(at);
      setResent(`A new code is on its way to ${done.email}. Use the newest one.`);
    } else setResent(result.error ?? "");
  };

  return {
    done,
    verified,
    checking: mine.isLoading,
    registration,
    waiting,
    code: access.code,
    setCode: access.setCode,
    codeError: access.error,
    verify,
    isVerifying: access.isVerifying,
    resend,
    isResending: access.isRequesting,
    resent,
    resendIn,
    rehearsal,
    merch,
    ...passes,
    startOver: () => {
      reset();
      navigate(stepPath(1));
    },
  };
};
