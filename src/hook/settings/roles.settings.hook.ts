import { useState } from "react";
import { Form, message } from "antd";
import type { IRoleSaveRequest } from "../../models/data/settings/settings.request";
import type { IPermissionMatrix, IRoleResponse } from "../../models/data/settings/settings.response";
import { useDeleteRole, useRoles, useSaveRole } from "../data/settings/settings.hook";
import { PERMISSION_MODULES, showSettingsError, useSettingsThemeVars } from "./settings.common.hook";

export type IRoleForm = Omit<IRoleSaveRequest, "id">;

const NO_ACCESS = Object.fromEntries(PERMISSION_MODULES.map((m) => [m.key, "none"])) as IPermissionMatrix;

/** Settings · Roles: the matrix of what each role can view or edit. */
export const useRolesSettingsHook = () => {
  const roles = useRoles();
  const save = useSaveRole();
  const remove = useDeleteRole();
  const themeVars = useSettingsThemeVars();
  const [form] = Form.useForm<IRoleForm>();
  const [editing, setEditing] = useState<IRoleResponse | "new" | null>(null);

  const open = (role: IRoleResponse | "new") => {
    setEditing(role);
    form.resetFields();
    form.setFieldsValue(role === "new" ? { permissions: NO_ACCESS } : { ...role });
  };

  const submit = (values: IRoleForm) => {
    const isNew = editing === "new";
    save.mutate(
      { ...values, id: isNew ? undefined : editing?.id },
      {
        onSuccess: () => {
          message.success(isNew ? "Role added." : "Role saved.");
          setEditing(null);
        },
        onError: showSettingsError,
      },
    );
  };

  return {
    roles: roles.data ?? [],
    isLoading: roles.isLoading,
    error: roles.error,
    refetch: roles.refetch,
    themeVars,
    form,
    editing,
    open,
    close: () => setEditing(null),
    submit,
    isSaving: save.isPending,
    remove: (role: IRoleResponse) =>
      remove.mutate(role.id, {
        onSuccess: () => {
          message.success(`${role.name} was deleted.`);
          setEditing(null);
        },
        onError: showSettingsError,
      }),
    isRemoving: remove.isPending,
  };
};
