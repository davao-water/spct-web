import { useNavigate } from "react-router";
import { useEventHome } from "../data/spct/spct.hook";
import {
  useRegistrationDraftStore,
  type IRegistrationDraft,
} from "../../store/data/public/registration.draft.store";
import { errorsForStep, stepOfField, stepPath } from "./register.steps";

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
