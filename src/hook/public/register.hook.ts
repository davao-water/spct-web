import { useNavigate } from "react-router";
import { useEventHome } from "../data/spct/spct.hook";
import {
  useRegistrationDraftStore,
  type IRegistrationDraft,
} from "../../store/data/public/registration.draft.store";
import { personFullName } from "../../utils/registration.utils";
import { errorsForStep, stepOfField, stepPath } from "./register.steps";

export interface IDraftPerson {
  /** "contact", or the classmate's key. */
  key: string;
  name: string;
  you: boolean;
  /** First, last and suffix: how the API names an attendee, for matching its list to this one. */
  apiName: string;
}

/** Everyone who will attend, in the order the API lists them: the contact (if coming), then classmates. */
export const draftPeople = (d: IRegistrationDraft): IDraftPerson[] => [
  ...(d.attending ? [{ key: "contact", name: personFullName(d), you: true, apiName: personFullName({ first: d.first, last: d.last, suffix: d.suffix }) }] : []),
  ...d.classmates.map((c) => ({ key: c.key, name: personFullName(c), you: false, apiName: personFullName({ first: c.first, last: c.last, suffix: c.suffix }) })),
];

/** Merchandise lines whose person is still on the list (a classmate removed later takes theirs along). */
export const draftMerch = (d: IRegistrationDraft) => {
  const owners = new Set(draftPeople(d).map((p) => p.key));
  return d.merch.filter((m) => owners.has(m.owner));
};

/**
 * What every wizard step shares: the draft, the event, and moving forward
 * (saving the step and dropping the server errors it answered) or back.
 */
export const useRegisterStepHook = (step: number) => {
  const navigate = useNavigate();
  const event = useEventHome();
  const draft = useRegistrationDraftStore((state) => state.draft);
  const fieldErrors = useRegistrationDraftStore((state) => state.fieldErrors);
  const saveStep = useRegistrationDraftStore((state) => state.saveStep);
  const update = useRegistrationDraftStore((state) => state.update);
  const setFieldErrors = useRegistrationDraftStore((state) => state.setFieldErrors);

  /** Forget the server's complaints about this step: the person has just answered them. */
  const clearStepErrors = () => {
    const rest = Object.fromEntries(Object.entries(fieldErrors).filter(([path]) => stepOfField(path) !== step));
    if (Object.keys(rest).length !== Object.keys(fieldErrors).length) setFieldErrors(rest);
  };

  const next = (values: Partial<IRegistrationDraft> = {}) => {
    saveStep(step, values);
    clearStepErrors();
    navigate(stepPath(step + 1));
  };

  const back = () => navigate(stepPath(Math.max(1, step - 1)));

  return {
    event: event.data,
    isLoading: event.isLoading,
    draft,
    update,
    serverErrors: errorsForStep(fieldErrors, step),
    clearStepErrors,
    next,
    back,
    edit: (n: number) => navigate(stepPath(n)),
  };
};
