import { useState } from "react";
import { useAccountStore } from "../../store/data/account/account.store";
import { resetAllStores } from "../../store/common/reset.store";
import { staffSignInPath } from "../../routes/common/main.route";
import { clearStoredAuth } from "../../utils/auth.storage.utils";
import { useStaffLogout } from "../data/spct/spct.staff.hook";

/** Log out: the event session (gateway cookie), the Supabase login, and every staff query. */
export const useAccountLogoutHook = () => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const setLogout = useAccountStore((state) => state.setLogout);
  const logout = useStaffLogout();

  const handleLogout = () => {
    setLogout(true);
    logout.mutate(undefined, {
      onSettled: () => {
        clearStoredAuth();
        resetAllStores();
        // A full page load: the next person starts with a fresh guest session and CSRF token.
        window.location.assign(staffSignInPath);
      },
    });
  };

  return {
    // Left in its loading state while the page navigates away, so nothing flashes.
    isPending: logout.isPending || logout.isSuccess,
    confirmOpen,
    openConfirm: () => setConfirmOpen(true),
    closeConfirm: () => setConfirmOpen(false),
    handleLogout,
  };
};
