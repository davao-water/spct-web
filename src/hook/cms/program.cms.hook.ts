import { useState } from "react";
import { Form, message } from "antd";
import type { IProgramItemSaveRequest } from "../../models/data/cms/cms.request";
import type { IAdminProgramItemResponse, IProgramItemStatus } from "../../models/data/cms/cms.response";
import type { IStatusTone } from "../../components/common/status/StatusPill";
import { formatLongDate } from "../../utils/format.utils";
import { useCmsProgram, useDeleteProgramItem, useSaveProgramItem, useSetProgramStatus } from "../data/cms/cms.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { showCmsError, useCmsThemeVars } from "./cms.common.hook";

export const PROGRAM_STATUSES: { value: IProgramItemStatus; label: string; tone: IStatusTone }[] = [
  { value: "upcoming", label: "Upcoming", tone: "neutral" },
  { value: "happening_now", label: "Happening now", tone: "brand" },
  { value: "completed", label: "Completed", tone: "success" },
  { value: "cancelled", label: "Cancelled", tone: "error" },
];

export const programStatus = (status: IProgramItemStatus) =>
  PROGRAM_STATUSES.find((s) => s.value === status) ?? PROGRAM_STATUSES[0];

/** "17:00" → "5:00 PM". */
export const clock12 = (time?: string) => {
  if (!time) return "";
  const [h, m] = time.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

export type IProgramForm = Omit<IProgramItemSaveRequest, "eventId" | "id">;

/** The CMS Program screen: the timeline, its live statuses, and the item form. */
export const useProgramCmsHook = () => {
  const { event, eventId } = useCurrentEventHook();
  const program = useCmsProgram(eventId);
  const save = useSaveProgramItem();
  const setStatus = useSetProgramStatus();
  const remove = useDeleteProgramItem();
  const themeVars = useCmsThemeVars();
  const [form] = Form.useForm<IProgramForm>();

  // The design's switch: with it on, the status column becomes the live control.
  const [liveStatus, setLiveStatus] = useState(true);
  const [editing, setEditing] = useState<IAdminProgramItemResponse | "new" | null>(null);

  const items = program.data ?? [];
  const day = event ? formatLongDate(event.startsAt) : "";

  const openForm = (item: IAdminProgramItemResponse | "new") => {
    setEditing(item);
    form.resetFields();
    form.setFieldsValue(
      item === "new"
        ? { status: "upcoming", startTime: items.at(-1)?.endTime ?? items.at(-1)?.startTime ?? "17:00" }
        : { ...item },
    );
  };

  const submit = (values: IProgramForm) => {
    if (!eventId) return;
    save.mutate(
      { ...values, eventId, id: editing === "new" ? undefined : editing?.id },
      {
        onSuccess: () => {
          message.success(editing === "new" ? "Item added." : "Item saved.");
          setEditing(null);
        },
        onError: showCmsError,
      },
    );
  };

  return {
    subtitle: event ? `${day} · ${items.length} ${items.length === 1 ? "item" : "items"}` : "",
    items,
    isLoading: program.isLoading,
    error: program.error,
    refetch: program.refetch,
    liveStatus,
    setLiveStatus,
    changeStatus: (id: string, status: IProgramItemStatus) =>
      setStatus.mutate({ id, status }, { onError: showCmsError }),
    pendingStatusId: setStatus.isPending ? setStatus.variables?.id : undefined,
    remove: (id: string) =>
      remove.mutate(id, { onSuccess: () => message.success("Item removed."), onError: showCmsError }),
    form,
    themeVars,
    editing,
    openForm,
    closeForm: () => setEditing(null),
    submit,
    isSaving: save.isPending,
  };
};
