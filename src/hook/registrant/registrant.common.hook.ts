import { message } from "antd";
import { useToken } from "../../App";
import { getApiErrorMessage } from "../../utils/error.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

/** Modals and drawers are portalled outside the layout, so they carry the theme vars themselves. */
export const useAdminThemeVars = () => {
  const { token } = useToken();
  return themeTokenVars(token);
};

/** Shows the API's reason for a failed change. */
export const showSaveError = (error: unknown) => {
  message.error(getApiErrorMessage(error, "That didn’t save. Try again."));
};

/** "1 guest", "2 guests". */
export const plural = (count: number, word: string) => `${count.toLocaleString("en-PH")} ${word}${count === 1 ? "" : "s"}`;
