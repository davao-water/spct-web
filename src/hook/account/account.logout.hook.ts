import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAccountStore } from "../../store/data/account/account.store";
import { resetAllStores } from "../../store/common/reset.store";
import { portalPath, staffSignInPath } from "../../routes/common/main.route";
import StaffAuthServices from "../../services/data/auth/staff.auth.services";
import { clearStoredAuth } from "../../utils/auth.storage.utils";

export const useAccountLogoutHook = () => {
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { setLogout, userDetails } = useAccountStore();

  const logoutMutation = useMutation({
    mutationFn: async () => {
      setLogout(true);

      await StaffAuthServices.signOut();
      clearStoredAuth();
      resetAllStores();
      queryClient.clear();

      // A full page load: the portal lives outside this SPA's base, and the
      // sign-in page needs the app to start over without the old session.
      window.location.assign(StaffAuthServices.usesEmailSignIn ? staffSignInPath : portalPath);
    },
    // No onSuccess reset — the page is navigating away, so leaving the modal in
    // its loading state avoids a flash of "nothing happened". Only a failure
    // needs to hand control back to the user.
    onError: () => setLogout(false),
  });

  return {
    userDetails,
    logoutMutation,
    confirmOpen,
    openConfirm: () => setConfirmOpen(true),
    closeConfirm: () => setConfirmOpen(false),
    handleLogout: () => logoutMutation.mutate(),
  };
};
