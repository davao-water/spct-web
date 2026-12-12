import { useState } from "react";
import { assignInlineVars } from "@vanilla-extract/dynamic";
import { Form } from "antd";
import { useToken } from "../../App";
import { useSendStaffSignInLink } from "../data/auth/staff.auth.hook";
import { useAccountStore } from "../../store/data/account/account.store";
import { getApiErrorMessage } from "../../utils/error.utils";
import { validated } from "../../utils/form.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";
import { colorBgLayout, colorTextHeading } from "../../styles/common/vars.css";

/**
 * Staff sign-in by emailed link (Supabase email login). Any address may ask
 * for a link; only one on the event team (Settings → Users) gets into the
 * staff app, and a refused one comes back here with the reason.
 */
export const useStaffSignInHook = () => {
  const { token } = useToken();
  const [form] = Form.useForm<{ email: string }>();
  const signInError = useAccountStore((state) => state.signInError);
  const setSignInError = useAccountStore((state) => state.setSignInError);
  const send = useSendStaffSignInLink();
  const [sentTo, setSentTo] = useState<string>();

  const submit = async () => {
    const values = await validated(form);
    if (!values) return;
    const email = values.email.trim();
    try {
      await send.mutateAsync(email);
      setSignInError(undefined);
      setSentTo(email);
    } catch (error) {
      form.setFields([{ name: "email", errors: [getApiErrorMessage(error, "Couldn't send the link. Try again.")] }]);
    }
  };

  return {
    // This page sits outside ProtectedLayout, which sets these for admin screens.
    themeVars: {
      ...themeTokenVars(token),
      ...assignInlineVars({ [colorBgLayout]: token.colorBgLayout, [colorTextHeading]: token.colorTextHeading }),
    },
    form,
    submit,
    isSending: send.isPending,
    sentTo,
    signInError,
    differentEmail: () => setSentTo(undefined),
  };
};
