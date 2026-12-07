import { useEffect } from "react";
import { useMyRegistration } from "../data/public/public.hook";
import { useRegistrantSessionStore } from "../../store/data/public/registrant.session.store";
import { useRegistrationDraftStore } from "../../store/data/public/registration.draft.store";
import { usePassActionsHook } from "./pass.actions.hook";

/**
 * The confirmation page: the new registration's pass and what to do next.
 * Arriving here means the form went through, so the draft is cleared.
 */
export const useRegisterConfirmedHook = () => {
  const token = useRegistrantSessionStore((state) => state.token);
  const resetDraft = useRegistrationDraftStore((state) => state.reset);
  const mine = useMyRegistration();
  const actions = usePassActionsHook(mine.data);

  useEffect(() => {
    resetDraft();
  }, [resetDraft]);

  return {
    signedIn: !!token,
    registration: mine.data,
    isLoading: mine.isLoading,
    ...actions,
  };
};
