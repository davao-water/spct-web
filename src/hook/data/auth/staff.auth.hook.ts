import { useMutation } from "@tanstack/react-query";
import StaffAuthServices from "../../../services/data/auth/staff.auth.services";

/** Emails a staff member their sign-in link. */
export const useSendStaffSignInLink = () =>
  useMutation<void, unknown, string>({
    mutationFn: (email) => StaffAuthServices.sendSignInLink(email),
  });
