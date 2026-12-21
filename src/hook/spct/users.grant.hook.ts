import { useState } from "react";
import { Form, message } from "antd";
import type { IStaffMember } from "../../models/data/spct/spct.admin.response";
import { SpctAdminServices } from "../../services/data/spct/spct.admin.services";
import { useAdminMutation, useRoleTemplates } from "../data/spct/spct.admin.hook";
import { useEventHome } from "../data/spct/spct.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { adminErrorMessage } from "../../components/spct/admin/admin.utils";
import { spctFieldErrors } from "../../utils/spct.error.utils";
import { BATCH_MAX, BATCH_MIN } from "../../utils/spct.format.utils";

export interface IGrantForm {
  role?: string;
  batch?: number;
}

/** Who a role is for: a listed team member, or someone an invitation just returned. */
export type IGrantTarget = Pick<IStaffMember, "id" | "name"> & { held?: string[] };

/**
 * Giving someone a role in this event. Administrator roles (users or settings) are offered only to
 * someone with `settings`; the server decides anyway. A batch coordinator needs the batch they
 * coordinate, within the event's graduation years.
 */
export const useGrantRoleHook = (target: IGrantTarget | undefined, onGranted?: () => void) => {
  const { can } = useStaffAccess();
  const roles = useRoleTemplates(can("users"));
  const event = useEventHome();
  const [form] = Form.useForm<IGrantForm>();
  const chosen = Form.useWatch("role", form);
  const [error, setError] = useState<string>();
  const send = useWriteKey();
  const grant = useAdminMutation((body: { staffId: string; role: string; batch?: number }) =>
    send(body, (key) => SpctAdminServices.grant(body, key)),
  );

  const templates = roles.data?.items ?? [];
  const template = templates.find((r) => r.code === chosen);
  const superAdmin = can("settings");
  const min = event.data?.batches.min ?? BATCH_MIN;
  const max = event.data?.batches.max ?? BATCH_MAX;

  return {
    form,
    isLoadingRoles: roles.isPending,
    rolesError: roles.error ? adminErrorMessage(roles.error, "The roles didn't load.") : undefined,
    // A coordinator may hold several batches, so only other roles count as already held.
    roleOptions: templates.map((r) => {
      const held = !r.needsBatch && !!target?.held?.includes(r.code);
      const locked = r.privileged && !superAdmin;
      return {
        value: r.code,
        label: held ? `${r.name} (already held)` : locked ? `${r.name} (super administrator only)` : r.name,
        disabled: held || locked,
      };
    }),
    needsBatch: !!template?.needsBatch,
    batchOptions: Array.from({ length: max - min + 1 }, (_, i) => ({ value: max - i, label: `Batch ${max - i}` })),
    error,
    isSaving: grant.isPending,
    onChangeRole: () => {
      setError(undefined);
      form.setFieldValue("batch", undefined);
    },
    submit: (v: IGrantForm) => {
      if (!target || !v.role) return;
      setError(undefined);
      const body = { staffId: target.id, role: v.role, ...(template?.needsBatch && v.batch ? { batch: v.batch } : {}) };
      const name = template?.name ?? v.role;
      grant.mutate(body, {
        onSuccess: () => {
          void message.success(`${target.name} is now ${name}${body.batch ? ` for Batch ${body.batch}` : ""}.`);
          form.resetFields();
          onGranted?.();
        },
        onError: (e) => {
          const fields = Object.entries(spctFieldErrors(e)).filter(([k]) => k === "role" || k === "batch");
          if (fields.length) {
            form.setFields(fields.map(([k, msg]) => ({ name: k as "role" | "batch", errors: [msg] })));
            return;
          }
          setError(adminErrorMessage(e, "Couldn't give that role. Try again."));
        },
      });
    },
  };
};

export type IGrantRoleHook = ReturnType<typeof useGrantRoleHook>;
