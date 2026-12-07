import { useNavigate } from "react-router";
import { useSite } from "../data/public/public.hook";
import {
  useRegistrationDraftStore,
  type IRegistrationDraft,
} from "../../store/data/public/registration.draft.store";
import { priceRegistration } from "../../utils/registration.pricing.utils";
import { stepPath } from "./register.steps";

/** The guests step only applies to types that allow guests. */
const GUESTS_STEP = 4;

/**
 * What every wizard step shares: the draft, the event's fees, the running
 * price, and moving forward (saving the step) or back. Alumni Only skips the
 * guests step both ways.
 */
export const useRegisterStepHook = (step: number) => {
  const navigate = useNavigate();
  const site = useSite();
  const draft = useRegistrationDraftStore((state) => state.draft);
  const saveStep = useRegistrationDraftStore((state) => state.saveStep);
  const update = useRegistrationDraftStore((state) => state.update);

  const type = site.data?.types.find((t) => t.id === draft.type);
  const allowsGuests = (type?.maxGuests ?? 0) > 0;
  const price = priceRegistration(type, draft.guests.length);

  const next = (values: Partial<IRegistrationDraft> = {}) => {
    saveStep(step, values);
    let target = step + 1;
    // The type may have just changed on this very step.
    const nextType = site.data?.types.find((t) => t.id === (values.type ?? draft.type));
    if (target === GUESTS_STEP && !(nextType && nextType.maxGuests > 0)) {
      saveStep(GUESTS_STEP, { guests: [] });
      target += 1;
    }
    navigate(stepPath(target));
  };

  const back = () => {
    let target = step - 1;
    if (target === GUESTS_STEP && !allowsGuests) target -= 1;
    navigate(stepPath(Math.max(1, target)));
  };

  return { site: site.data, isLoading: site.isLoading, draft, update, type, allowsGuests, price, next, back };
};
