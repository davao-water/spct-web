import { useRef, useState } from "react";
import { Form } from "antd";
import type { StaffState } from "../../models/data/spct/spct.admin.response";
import { SpctAdminServices } from "../../services/data/spct/spct.admin.services";
import { useAdminMutation } from "../data/spct/spct.admin.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useGrantRoleHook } from "./users.grant.hook";
import { adminErrorMessage } from "../../components/spct/admin/admin.utils";
import { spctFieldErrors } from "../../utils/spct.error.utils";

export interface IInviteForm {
  name: string;
  email: string;
}

interface IInvited {
  id: string;
  name: string;
  email: string;
  existing: boolean;
  status?: StaffState;
}

/**
 * Inviting a team member: a team record here, then a role. The portal sends no email: the operator
 * also invites the same address in Supabase Auth, and the first sign-in links the two. The dialog
 * says so rather than claiming an invitation went out.
 */
export const useInviteHook = () => {
  const [form] = Form.useForm<IInviteForm>();
  const [invited, setInvited] = useState<IInvited>();
  const [error, setError] = useState<string>();
  const [granted, setGranted] = useState(false);
  const resultRef = useRef<HTMLHeadingElement>(null);
  const send = useWriteKey();
  const invite = useAdminMutation((body: IInviteForm) => send(body, (key) => SpctAdminServices.invite(body, key)));
  const grant = useGrantRoleHook(invited, () => setGranted(true));

  return {
    form,
    resultRef,
    invited,
    granted,
    error,
    isSaving: invite.isPending,
    grant,
    submit: (v: IInviteForm) => {
      setError(undefined);
      const body = { name: v.name.trim(), email: v.email.trim() };
      invite.mutate(body, {
        onSuccess: (r) => {
          setInvited({ id: r.id!, name: r.data.name, email: body.email, existing: r.data.existing, status: r.status as StaffState | undefined });
          // The button that was focused is gone: put focus on the outcome so it is read out.
          requestAnimationFrame(() => resultRef.current?.focus());
        },
        onError: (e) => {
          const fields = Object.entries(spctFieldErrors(e)).filter(([k]) => k === "name" || k === "email");
          if (fields.length) {
            form.setFields(fields.map(([k, msg]) => ({ name: k as "name" | "email", errors: [msg] })));
            return;
          }
          setError(adminErrorMessage(e, "Couldn't add that person. Try again."));
        },
      });
    },
  };
};
