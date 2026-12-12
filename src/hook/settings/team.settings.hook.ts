import { useState } from "react";
import { Form, message } from "antd";
import type { IStaffSaveRequest } from "../../models/data/settings/settings.request";
import type { IStaffUserResponse } from "../../models/data/settings/settings.response";
import { formatFromNow } from "../../utils/format.utils";
import { useRemoveStaff, useRoles, useSaveStaff, useSetStaffStatus, useTeam } from "../data/settings/settings.hook";
import { plural, showSettingsError, useSettingsThemeVars } from "./settings.common.hook";

export type IStaffForm = Omit<IStaffSaveRequest, "id">;

/** "Now" within the last minute, then "12 minutes ago"; "—" before the first sign-in. */
export const lastActiveLabel = (iso?: string) => {
  if (!iso) return "—";
  return Date.now() - Date.parse(iso) < 60_000 ? "Now" : formatFromNow(iso);
};

/** Settings · Team: who can sign in to the staff app, with which role. */
export const useTeamSettingsHook = () => {
  const team = useTeam();
  const roles = useRoles();
  const save = useSaveStaff();
  const setStatus = useSetStaffStatus();
  const remove = useRemoveStaff();
  const themeVars = useSettingsThemeVars();
  const [form] = Form.useForm<IStaffForm>();
  const [editing, setEditing] = useState<IStaffUserResponse | "new" | null>(null);

  const members = team.data ?? [];

  const open = (member: IStaffUserResponse | "new") => {
    setEditing(member);
    form.resetFields();
    form.setFieldsValue(member === "new" ? { roleId: roles.data?.[0]?.id } : { ...member });
  };

  const submit = (values: IStaffForm) => {
    const isNew = editing === "new";
    save.mutate(
      { ...values, id: isNew ? undefined : editing?.id, email: isNew ? values.email : (editing?.email ?? "") },
      {
        onSuccess: (saved) => {
          message.success(isNew ? `${saved.fullName} is invited. They sign in with an email link sent to ${saved.email}.` : "Team member saved.");
          setEditing(null);
        },
        onError: showSettingsError,
      },
    );
  };

  const toggleAccess = (member: IStaffUserResponse) => {
    const enabled = member.status === "disabled";
    setStatus.mutate(
      { id: member.id, enabled },
      {
        onSuccess: (saved) => {
          message.success(enabled ? "Access turned back on." : "Access turned off.");
          setEditing(saved);
        },
        onError: showSettingsError,
      },
    );
  };

  return {
    subtitle: team.data ? `${plural(members.length, "user")} · sign-in by email link` : "",
    members,
    roleOptions: (roles.data ?? []).map((r) => ({ value: r.id, label: r.name })),
    isLoading: team.isLoading,
    error: team.error,
    refetch: team.refetch,
    themeVars,
    form,
    editing,
    open,
    close: () => setEditing(null),
    submit,
    isSaving: save.isPending,
    toggleAccess,
    isTogglingAccess: setStatus.isPending,
    remove: (member: IStaffUserResponse) =>
      remove.mutate(member.id, {
        onSuccess: () => {
          message.success(`${member.fullName} was removed from the team.`);
          setEditing(null);
        },
        onError: showSettingsError,
      }),
    isRemoving: remove.isPending,
  };
};
