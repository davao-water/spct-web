import { useNavigate } from "react-router";
import type { IRegistrationRequest } from "../../models/data/spct/spct.public.request";
import {
  useRegistrationDraftStore,
  type IDraftMerchLine,
  type IPlannedOrder,
  type IRegistrationDraft,
} from "../../store/data/public/registration.draft.store";
import { isSpctError, spctErrorMessage } from "../../utils/spct.error.utils";
import { newIdempotencyKey } from "../../utils/spct.http.utils";
import { cleanName } from "../../utils/registration.utils";
import { choicesTotal, comparableName } from "../../utils/merch.utils";
import { useRegister } from "../data/spct/spct.hook";
import { draftMerch, draftPeople, useRegisterStepHook, type IDraftPerson } from "./register.hook";
import { PASSES_STEP, REVIEW_STEP, stepOfField, stepPath } from "./register.steps";

/** The draft as the API takes it. Classmates are left out, not sent empty: the contract wants 1–100 or none. */
export const toRegistrationRequest = (d: IRegistrationDraft, consentVersion: string): IRegistrationRequest => ({
  contact: {
    name: cleanName(d),
    batch: d.batch!,
    email: d.email.trim(),
    phone: d.phone.trim(),
  },
  attending: !!d.attending,
  ...(d.classmates.length ? { classmates: d.classmates.map((c) => cleanName(c)) } : {}),
  consentVersion,
  authorized: true,
  updates: d.updates,
});

/** One order per person with merchandise, in the list's order, each with its own Idempotency-Key. */
export const plannedOrders = (people: IDraftPerson[], merch: IDraftMerchLine[]): IPlannedOrder[] =>
  people
    .map((p) => ({ person: p, lines: merch.filter((m) => m.owner === p.key) }))
    .filter((x) => x.lines.length > 0)
    .map(({ person, lines }) => ({
      owner: person.key,
      name: person.name,
      apiName: person.apiName,
      unique: people.filter((p) => !p.you && comparableName(p.apiName) === comparableName(person.apiName)).length <= 1,
      organizer: person.you,
      lines,
      key: newIdempotencyKey(),
    }));

const AUTHORIZE = "Confirm the details and that everyone listed agreed to be registered.";

/**
 * Step 3: everything on one page, the two consents, and the submission. The submission keeps
 * one Idempotency-Key per body, so retrying after a dropped connection can't register twice.
 * A field the server refuses sends the person back to the step that asks for it.
 */
export const useRegisterReviewHook = () => {
  const wizard = useRegisterStepHook(REVIEW_STEP);
  const navigate = useNavigate();
  const { draft, event, update, serverErrors } = wizard;
  const fieldErrors = useRegistrationDraftStore((state) => state.fieldErrors);
  const setFieldErrors = useRegistrationDraftStore((state) => state.setFieldErrors);
  const pendingWrite = useRegistrationDraftStore((state) => state.pendingWrite);
  const setPendingWrite = useRegistrationDraftStore((state) => state.setPendingWrite);
  const finish = useRegistrationDraftStore((state) => state.finish);

  const register = useRegister();

  const attendees = draftPeople(draft);
  const merch = draftMerch(draft);

  const submit = async () => {
    if (!event || register.isPending) return;
    if (!draft.authorized) {
      setFieldErrors({ ...fieldErrors, authorized: AUTHORIZE });
      return;
    }
    const body = toRegistrationRequest(draft, event.consentVersion);
    const json = JSON.stringify(body);
    // Same body as the last try: same key, so a lost response doesn't become a second group.
    const key = pendingWrite?.body === json ? pendingWrite.key : newIdempotencyKey();
    setPendingWrite({ key, body: json });
    setFieldErrors({});
    try {
      const result = await register.mutateAsync({ body, key });
      finish({ ...result.data, email: body.contact.email!, batch: body.contact.batch, sentAt: Date.now() }, plannedOrders(attendees, merch));
      navigate(stepPath(PASSES_STEP));
    } catch (error) {
      if (isSpctError(error)) {
        // Only an unknown outcome (no answer at all) may be the same write again.
        if (error.status !== 0) setPendingWrite(undefined);
        const fields = error.fields ?? {};
        const paths = Object.keys(fields);
        if (paths.length) {
          setFieldErrors(fields);
          const first = Math.min(...paths.map(stepOfField));
          if (first < REVIEW_STEP) navigate(stepPath(first));
        }
      }
    }
  };

  const error = register.error;
  const fieldsSent = isSpctError(error) && error.fields && Object.keys(error.fields).length > 0;
  const stepErrors = Object.entries(serverErrors).filter(([path]) => path !== "authorized");

  return {
    draft,
    attendees,
    merch: merch.map((m) => ({ ...m, ownerName: attendees.find((a) => a.key === m.owner)?.name ?? "", amount: m.price * m.quantity })),
    merchTotal: choicesTotal(merch),
    edit: wizard.edit,
    authorized: draft.authorized,
    setAuthorized: (authorized: boolean) => {
      update({ authorized });
      if (authorized && serverErrors.authorized) {
        setFieldErrors(Object.fromEntries(Object.entries(fieldErrors).filter(([path]) => path !== "authorized")));
      }
    },
    updates: draft.updates,
    setUpdates: (updates: boolean) => update({ updates }),
    authorizedError: serverErrors.authorized,
    // A refusal without fields (registration closed, the notice changed, offline), or a field on
    // this step that has no control of its own.
    error:
      error && !fieldsSent
        ? spctErrorMessage(error, "We couldn’t submit your registration. Try again.")
        : stepErrors[0]?.[1],
    isSubmitting: register.isPending,
    ready: !!event,
    back: wizard.back,
    submit,
  };
};
