import { useState } from "react";
import { message } from "antd";
import type { IGuestSaveRequest } from "../../models/data/registrant/registrant.request";
import type { IGuestResponse } from "../../models/data/registrant/registrant.response";
import { useDeleteGuest, useSaveGuest } from "../data/registrant/registrant.admin.hook";
import { showSaveError, useAdminThemeVars } from "./registrant.common.hook";

export type IGuestForm = Omit<IGuestSaveRequest, "id" | "registrantId">;

/** Adding, editing and removing one guest; the registration is repriced by the API. */
export const useGuestFormHook = () => {
  const save = useSaveGuest();
  const remove = useDeleteGuest();
  const themeVars = useAdminThemeVars();
  const [editing, setEditing] = useState<{ registrantId: string; guest?: IGuestResponse } | null>(null);

  const submit = (values: IGuestForm) => {
    if (!editing) return;
    save.mutate(
      { ...values, registrantId: editing.registrantId, id: editing.guest?.id },
      {
        onSuccess: (guest) => {
          message.success(editing.guest ? "Guest saved." : `${guest.fullName} added.`);
          setEditing(null);
        },
        onError: showSaveError,
      },
    );
  };

  return {
    themeVars,
    isOpen: editing != null,
    isNew: editing != null && !editing.guest,
    formKey: editing?.guest?.id ?? (editing ? `new-${editing.registrantId}` : "closed"),
    initialValues: editing?.guest
      ? { ...editing.guest }
      : { relationship: "spouse_partner", meal: "regular", raffleEligible: true },
    openNew: (registrantId: string) => setEditing({ registrantId }),
    openEdit: (guest: IGuestResponse) => setEditing({ registrantId: guest.registrantId, guest }),
    close: () => setEditing(null),
    submit,
    isSaving: save.isPending,
    remove: (guest: IGuestResponse) =>
      remove.mutate(guest.id, {
        onSuccess: () => message.success(`${guest.fullName} removed.`),
        onError: showSaveError,
      }),
  };
};

export type IGuestFormHook = ReturnType<typeof useGuestFormHook>;
