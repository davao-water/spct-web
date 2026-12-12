import { useState } from "react";
import dayjs from "dayjs";
import { useNavigate } from "react-router";
import { useSubmitRegistration } from "../data/public/public.hook";
import { useToast } from "../../store/common/toast.store";
import { registerConfirmedPath } from "../../routes/common/main.route";
import { getApiErrorMessage } from "../../utils/error.utils";
import { needsProof } from "../../utils/payment.utils";
import { useRegisterStepHook } from "./register.hook";
import { stepPath } from "./register.steps";

export type IConsent = "privacy" | "terms" | "data";

/** Step 6: the summary, the three agreements, and submitting. */
export const useRegisterReviewHook = () => {
  const wizard = useRegisterStepHook(6);
  const navigate = useNavigate();
  const toast = useToast();
  const submitRegistration = useSubmitRegistration();
  const [consents, setConsents] = useState<Record<IConsent, boolean>>({
    privacy: false,
    terms: false,
    data: false,
  });
  const [error, setError] = useState<string>();

  const { draft, type, price, site } = wizard;
  const agreed = Object.values(consents).filter(Boolean).length;
  const paid = !draft.payLater && needsProof(draft.method);

  const name = [draft.firstName, draft.middleName, draft.lastName, draft.suffix === "—" ? "" : draft.suffix]
    .filter(Boolean)
    .join(" ");

  const rows = [
    { key: "you", eyebrow: "YOU", value: name, sub: `${draft.email} · ${draft.countryCode} ${draft.mobile}`, step: 1 },
    {
      key: "alumni",
      eyebrow: "ALUMNI",
      value: [draft.batch && `Batch ${draft.batch}`, draft.department, draft.section].filter(Boolean).join(" · "),
      step: 2,
    },
    {
      key: "registration",
      eyebrow: "REGISTRATION",
      value: `${type?.name ?? ""} · ${draft.shirtSize} · ${draft.meal} meal`,
      step: 3,
    },
    ...(wizard.allowsGuests
      ? [{ key: "guests", eyebrow: "GUESTS", value: draft.guests.map((g) => g.name).join(", ") || "No guests", step: 4 }]
      : []),
    {
      key: "payment",
      eyebrow: "PAYMENT",
      value: draft.payLater
        ? "Paying later"
        : paid
          ? `${site?.payTo.find((p) => p.method === draft.method)?.name ?? draft.method} · Ref ${draft.reference}`
          : "Cash at the alumni office",
      sub: paid && draft.receiptFileName ? "✓ Proof uploaded" : undefined,
      step: 5,
    },
  ];

  const submit = async () => {
    if (agreed < 3 || !site || !draft.batch) return;
    setError(undefined);
    try {
      await submitRegistration.mutateAsync({
        eventId: site.eventId,
        firstName: draft.firstName.trim(),
        middleName: draft.middleName.trim() || undefined,
        lastName: draft.lastName.trim(),
        suffix: draft.suffix === "—" ? undefined : draft.suffix,
        email: draft.email.trim(),
        countryCode: draft.countryCode,
        mobile: draft.mobile.trim(),
        city: draft.city.trim(),
        country: draft.country,
        batch: draft.batch,
        department: draft.department,
        program: draft.program.trim(),
        studentNo: draft.studentNo.trim() || undefined,
        section: draft.section.trim(),
        nickname: draft.nickname.trim() || undefined,
        showOnBatch: draft.showOnBatch,
        type: draft.type,
        shirtSize: draft.shirtSize,
        meal: draft.meal,
        accessibility: draft.accessibility.trim() || undefined,
        instructions: draft.instructions.trim() || undefined,
        guests: draft.guests.map((g) => ({
          name: g.name.trim(),
          relationship: g.relationship ?? "Other",
          meal: g.meal,
          mobile: g.mobile?.trim() || undefined,
        })),
        payment: paid
          ? {
              method: draft.method,
              reference: draft.reference,
              paidOn: draft.paidOn ?? dayjs().toISOString(),
              amount: draft.amount ?? price.total,
              receiptFileName: draft.receiptFileName,
              receiptPath: draft.receiptPath || undefined,
            }
          : undefined,
        consents,
      });
      // The confirmation page clears the draft; clearing it here would send
      // this step back to step 1 before the navigation lands.
      navigate(registerConfirmedPath);
    } catch (err) {
      const text = getApiErrorMessage(err, "Couldn't submit your registration. Try again.");
      setError(text);
      toast(text);
    }
  };

  return {
    rows,
    total: price.total,
    consents,
    toggle: (key: IConsent) => setConsents((c) => ({ ...c, [key]: !c[key] })),
    remaining: 3 - agreed,
    ready: !!site,
    edit: (step: number) => navigate(stepPath(step)),
    back: wizard.back,
    submit,
    isSubmitting: submitRegistration.isPending,
    error,
  };
};
