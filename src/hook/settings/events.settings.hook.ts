import { useState } from "react";
import { Form, message } from "antd";
import { useNavigate } from "react-router";
import type { IEventCreateRequest } from "../../models/data/settings/settings.request";
import type { IAdminEventResponse } from "../../models/data/settings/settings.response";
import { settingsPath } from "../../routes/common/main.route";
import { useAdminEvents, useArchiveEvent, useCreateEvent, useSetCurrentEvent } from "../data/settings/settings.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { showSettingsError, useSettingsThemeVars } from "./settings.common.hook";

export type IEventCreateForm = IEventCreateRequest;

/** Settings · Events: every homecoming, which one is current, and new ones. */
export const useEventsSettingsHook = () => {
  const events = useAdminEvents();
  const create = useCreateEvent();
  const setCurrent = useSetCurrentEvent();
  const archive = useArchiveEvent();
  const { eventId, selectEvent } = useCurrentEventHook();
  const navigate = useNavigate();
  const themeVars = useSettingsThemeVars();
  const [form] = Form.useForm<IEventCreateForm>();
  const [isCreating, setIsCreating] = useState(false);
  const [archiving, setArchiving] = useState<IAdminEventResponse | null>(null);

  /** Opening an event scopes every admin screen to it, starting with its settings. */
  const open = (event: IAdminEventResponse) => {
    selectEvent(event.id);
    navigate(`${settingsPath}/event`);
  };

  const submit = (values: IEventCreateForm) =>
    create.mutate(values, {
      onSuccess: (event) => {
        message.success(`${event.name} was created as a draft.`);
        setIsCreating(false);
        open(event);
      },
      onError: showSettingsError,
    });

  return {
    events: events.data ?? [],
    selectedEventId: eventId,
    isLoading: events.isLoading,
    error: events.error,
    refetch: events.refetch,
    themeVars,
    form,
    isCreating,
    openCreate: () => {
      form.resetFields();
      setIsCreating(true);
    },
    closeCreate: () => setIsCreating(false),
    submit,
    isSaving: create.isPending,
    open,
    makeCurrent: (event: IAdminEventResponse) =>
      setCurrent.mutate(event.id, {
        onSuccess: () => message.success(`${event.name} is now the current event.`),
        onError: showSettingsError,
      }),
    archiving,
    askArchive: setArchiving,
    closeArchive: () => setArchiving(null),
    confirmArchive: () => {
      if (!archiving) return;
      archive.mutate(archiving.id, {
        onSuccess: () => {
          message.success(`${archiving.name} was archived.`);
          setArchiving(null);
        },
        onError: showSettingsError,
      });
    },
    isArchiving: archive.isPending,
  };
};
