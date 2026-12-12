import { useState } from "react";
import { Form, message } from "antd";
import type { IRegistrantSaveRequest } from "../../models/data/registrant/registrant.request";
import type { IRegistrantDetailResponse } from "../../models/data/registrant/registrant.response";
import { useRegistrationTypes, useSaveRegistrant } from "../data/registrant/registrant.admin.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { showSaveError, useAdminThemeVars } from "./registrant.common.hook";

export type IRegistrantForm = Omit<IRegistrantSaveRequest, "eventId" | "id">;

type IOptions = {
  /** After a save, with the saved record (a new registrant's page, say). */
  onSaved?: (saved: IRegistrantDetailResponse) => void;
};

const fromDetail = (d: IRegistrantDetailResponse): IRegistrantForm => ({
  firstName: d.firstName,
  middleName: d.middleName,
  lastName: d.lastName,
  suffix: d.suffix,
  nickname: d.nickname,
  email: d.email,
  mobile: d.mobile,
  city: d.city,
  country: d.country,
  batch: d.batch,
  department: d.department,
  program: d.program,
  studentNo: d.studentNo,
  typeId: d.typeId,
  shirtSize: d.shirtSize,
  meal: d.meal,
  accessibility: d.accessibility,
  instructions: d.instructions,
  showOnBatch: d.showOnBatch,
});

/**
 * The add / edit registrant form. Adding is the office's walk-in
 * registration, guests included; editing changes the details only, since
 * guests are managed one by one on the record.
 */
export const useRegistrantFormHook = ({ onSaved }: IOptions = {}) => {
  const { eventId, event } = useCurrentEventHook();
  const types = useRegistrationTypes(eventId);
  const save = useSaveRegistrant();
  const themeVars = useAdminThemeVars();
  const [form] = Form.useForm<IRegistrantForm>();
  const [editing, setEditing] = useState<IRegistrantDetailResponse | "new" | null>(null);

  const typeId = Form.useWatch("typeId", form);
  const guests = Form.useWatch("guests", form) ?? [];
  const typeList = types.data ?? [];
  const type = typeList.find((t) => t.id === typeId);
  const isNew = editing === "new";
  const guestCount = isNew ? guests.length : editing ? editing.guests.length : 0;

  const initialValues: Partial<IRegistrantForm> | undefined =
    editing === "new"
      ? { showOnBatch: false, meal: "regular", guests: [], typeId: typeList.find((t) => t.available)?.id }
      : editing
        ? fromDetail(editing)
        : undefined;

  const submit = (values: IRegistrantForm) => {
    const targetEventId = editing === "new" ? eventId : editing?.eventId;
    if (!targetEventId || !editing) return;
    save.mutate(
      { ...values, eventId: targetEventId, id: editing === "new" ? undefined : editing.id },
      {
        onSuccess: (saved) => {
          message.success(isNew ? `${saved.fullName} is registered as ${saved.referenceNo}.` : "Changes saved.");
          setEditing(null);
          onSaved?.(saved);
        },
        onError: showSaveError,
      },
    );
  };

  return {
    form,
    themeVars,
    isOpen: editing != null,
    isNew,
    /** Remounts the form for each opening, so it starts from these values. */
    formKey: editing === "new" ? "new" : (editing?.id ?? "closed"),
    initialValues,
    openNew: () => setEditing("new"),
    openEdit: (registrant: IRegistrantDetailResponse) => setEditing(registrant),
    close: () => setEditing(null),
    submit,
    isSaving: save.isPending,
    typeOptions: typeList.map((t) => ({ value: t.id, label: t.name, disabled: !t.available && t.id !== typeId })),
    type,
    guestCount,
    canAddGuest: isNew && !!type && guests.length < type.maxGuests,
    tooManyGuests: !!type && guestCount > type.maxGuests,
    total: type ? type.fee + Math.min(guestCount, type.maxGuests) * type.guestFee : 0,
    latestBatch: event ? Number(event.startsAt.slice(0, 4)) : new Date().getFullYear(),
  };
};

export type IRegistrantFormHook = ReturnType<typeof useRegistrantFormHook>;
