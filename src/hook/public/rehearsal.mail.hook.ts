import { useCapturedMail, useGatewaySession } from "../data/spct/spct.hook";

/**
 * In the local rehearsal no email is sent: the newest captured message to this address is shown
 * instead, so the code can be read. Elsewhere this asks for nothing.
 */
export const useRehearsalMailHook = (email?: string, since?: number) => {
  const gateway = useGatewaySession();
  const rehearsal = !!gateway.data?.rehearsal;
  const mail = useCapturedMail(rehearsal && !!email);
  const address = email?.trim().toLowerCase();
  // Only mail sent after the request: a resend can be held back (a minute between codes), and
  // the older, used code must not look like the new one. A little slack for clock rounding.
  const latest = mail.data?.find(
    (m) => m.recipient.toLowerCase() === address && (!since || Date.parse(m.created_at) >= since - 2000),
  );
  return { show: rehearsal && !!email, mail: latest, code: latest?.body.match(/\b\d{6}\b/)?.[0] };
};
