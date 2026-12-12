import { useEffect, useState } from "react";
import { Form, message } from "antd";
import type { IEventSettingsResponse } from "../../models/data/settings/settings.response";
import { useEventSettings, useSaveEventSettings } from "../data/settings/settings.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { showSettingsError } from "./settings.common.hook";

export type IEventSettingsForm = Omit<IEventSettingsResponse, "eventId">;

/** Settings · Event: the details the public site, passes and emails show. */
export const useEventSettingsHook = () => {
  const { eventId } = useCurrentEventHook();
  const settings = useEventSettings(eventId);
  const save = useSaveEventSettings();
  const [form] = Form.useForm<IEventSettingsForm>();
  const [isDirty, setIsDirty] = useState(false);

  // Fill the form whenever the saved settings arrive or the event changes.
  useEffect(() => {
    if (!settings.data) return;
    form.resetFields();
    form.setFieldsValue(settings.data);
    setIsDirty(false);
  }, [settings.data, form]);

  const submit = (values: IEventSettingsForm) => {
    if (!eventId) return;
    const { logo, ...fields } = values;
    save.mutate(
      { ...fields, eventId, logoPath: logo?.path },
      {
        onSuccess: () => {
          message.success("Event settings saved.");
          setIsDirty(false);
        },
        onError: showSettingsError,
      },
    );
  };

  return {
    form,
    hasData: !!settings.data,
    isLoading: settings.isLoading,
    error: settings.error,
    refetch: settings.refetch,
    isDirty,
    markDirty: () => setIsDirty(true),
    discard: () => {
      form.resetFields();
      if (settings.data) form.setFieldsValue(settings.data);
      setIsDirty(false);
    },
    submit,
    isSaving: save.isPending,
  };
};
