import { useEffect, useState } from "react";
import { Form, message } from "antd";
import { SpctAdminServices } from "../../services/data/spct/spct.admin.services";
import { useAdminMutation, useProfileDetails, useRoleTemplates } from "../data/spct/spct.admin.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { adminErrorMessage, isStale, orderPermissions, PERMISSION_LABEL, signInResult } from "../../components/spct/admin/admin.utils";
import { spctErrorMessage, spctFieldErrors } from "../../utils/spct.error.utils";

export interface IProfileForm {
  name: string;
  email: string;
}

/**
 * My profile: the signed-in person's own record. Only the display name changes here. The email is
 * the sign-in identity, owned by Supabase Auth: it is shown read-only and sent back as it is, and
 * the server refuses any other address.
 */
export const useProfilePageHook = () => {
  const { profile, can } = useStaffAccess();
  const details = useProfileDetails();
  // Permission descriptions come from the role templates when this person may read them.
  const roles = useRoleTemplates(can("users", "settings"));
  const [form] = Form.useForm<IProfileForm>();
  const [error, setError] = useState<string>();
  const send = useWriteKey();
  const update = useAdminMutation((v: { version: number; body: IProfileForm }) =>
    send(v, (key) => SpctAdminServices.updateProfile(v.body, v.version, key)),
  );

  const d = details.data?.data;
  const version = details.data?.version;
  // Fill the form when the record arrives or changes on the server, but never over what the person
  // is typing: after a 412 their wording stays, and the retry carries the newer version.
  useEffect(() => {
    if (d && !form.isFieldsTouched()) form.setFieldsValue({ name: d.name, email: d.email ?? "" });
  }, [form, d]);

  const described = roles.data?.permissions ?? {};
  const batches = profile?.batches ?? [];

  return {
    isFirstLoad: details.isPending,
    loadError: details.error ? spctErrorMessage(details.error, "Your profile didn't load.") : undefined,
    refetch: () => void details.refetch(),
    form,
    /** Without an address on file (an account from before milestone E that hasn't signed in since), it is typed in once. */
    emailReadOnly: !!d?.email,
    roles: d?.roles ?? [],
    permissions: orderPermissions(d?.permissions ?? []).map((code) => {
      const label = described[code] ?? PERMISSION_LABEL[code] ?? code;
      return { code, label: code === "batch" && batches.length ? `${label} · ${batches.map((b) => `Batch ${b}`).join(", ")}` : label };
    }),
    signIns: (d?.recentSignIns ?? []).map((s) => ({ ...s, ...signInResult(s.result) })),
    openSessions: d?.openSessions ?? 0,
    error,
    isSaving: update.isPending,
    reset: () => {
      setError(undefined);
      if (d) form.setFieldsValue({ name: d.name, email: d.email ?? "" });
    },
    save: (v: IProfileForm) => {
      if (version === undefined) return;
      setError(undefined);
      update.mutate(
        { version, body: { name: v.name.trim(), email: v.email.trim() } },
        {
          onSuccess: () => void message.success("Profile saved."),
          onError: (e) => {
            if (isStale(e)) {
              setError(adminErrorMessage(e, ""));
              return;
            }
            const fields = Object.entries(spctFieldErrors(e)).filter(([k]) => k === "name" || k === "email");
            if (fields.length) {
              form.setFields(fields.map(([k, msg]) => ({ name: k as "name" | "email", errors: [msg] })));
              return;
            }
            setError(adminErrorMessage(e, "Couldn't save your profile. Try again."));
          },
        },
      );
    },
  };
};
