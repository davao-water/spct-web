import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAccountStore } from "../../store/data/account/account.store";
import { resetAllStores } from "../../store/common/reset.store";
import { portalPath } from "../../routes/common/main.route";
import { clearStoredAuth } from "../../utils/auth.storage.utils";

export const useAccountLogoutHook = () => {
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { setLogout, userDetails } = useAccountStore();

  const logoutMutation = useMutation({
    mutationFn: async () => {
      setLogout(true);

      clearStoredAuth();
      resetAllStores();
      queryClient.clear();

      // The portal lives outside this SPA's base, so this must be a full page
      // load rather than a router navigation.
      window.location.assign(portalPath);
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
