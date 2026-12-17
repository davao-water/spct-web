import { useState } from "react";
import { Form } from "antd";
import { useToken } from "../../App";
import type { IPersonName } from "../../models/data/spct/spct.common.model";
import type { IRegistrationRequest } from "../../models/data/spct/spct.public.request";
import type { IRegistrationResponse } from "../../models/data/spct/spct.public.response";
import { SpctStaffServices } from "../../services/data/spct/spct.staff.services";
import { useEventHome, useStaffMutation } from "../data/spct/spct.hook";
import { useWriteKey } from "../common/write.key.hook";
import { validated } from "../../utils/form.utils";
import { spctErrorMessage, spctFieldErrors } from "../../utils/spct.error.utils";
import { batchOptions } from "../../utils/spct.format.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

export type IRegistrationFormValues = {
  contact: { name: IPersonName; batch?: number; email?: string; phone?: string };
  attending: boolean;
  classmates?: IPersonName[];
};

const trimName = (n: IPersonName): IPersonName => {
  const out: IPersonName = { first: n.first.trim(), last: n.last.trim() };
  for (const k of ["middle", "maiden", "suffix", "city"] as const) {
    const v = n[k]?.trim();
    if (v) out[k] = v;
  }
  return out;
};

/** "contact.name.first" → ["contact", "name", "first"]; "classmates.2.first" → ["classmates", 2, "first"]. */
const fieldPath = (key: string) => key.split(".").map((part) => (/^\d+$/.test(part) ? Number(part) : part));

/** A registration entered by staff (at the desk, or for someone without email): email and phone optional. */
export const useRegistrationFormHook = (onClose: () => void) => {
  const { token } = useToken();
  const [form] = Form.useForm<IRegistrationFormValues>();
  const event = useEventHome();
  const send = useWriteKey();
  const [done, setDone] = useState<IRegistrationResponse>();
  const [error, setError] = useState<string>();

  const register = useStaffMutation((body: IRegistrationRequest) =>
    send(body, (key) => SpctStaffServices.register(body, key)),
  );

  const submit = async () => {
    const values = await validated(form);
    if (!values) return;
    const consentVersion = event.data?.consentVersion;
    if (!consentVersion) {
      setError("The event details haven't loaded yet. Try again in a moment.");
      return;
    }
    const classmates = (values.classmates ?? []).filter((c) => c?.first?.trim() || c?.last?.trim()).map(trimName);
    const body: IRegistrationRequest = {
      contact: {
        name: trimName(values.contact.name),
        batch: values.contact.batch!,
        ...(values.contact.email?.trim() ? { email: values.contact.email.trim() } : {}),
        ...(values.contact.phone?.trim() ? { phone: values.contact.phone.trim() } : {}),
      },
      attending: values.attending,
      ...(classmates.length ? { classmates } : {}),
      consentVersion,
      authorized: true,
      updates: false,
    };
    setError(undefined);
    try {
      const result = await register.mutateAsync(body);
      setDone(result.data);
    } catch (e) {
      const fields = spctFieldErrors(e);
      const named = Object.entries(fields);
      if (named.length) form.setFields(named.map(([key, msg]) => ({ name: fieldPath(key), errors: [msg] })));
      setError(spctErrorMessage(e, "Couldn't save the registration. Try again."));
    }
  };

  const close = () => {
    form.resetFields();
    setDone(undefined);
    setError(undefined);
    onClose();
  };

  return {
    themeVars: themeTokenVars(token),
    form,
    batchOptions,
    classmateLimit: event.data?.classmateLimit,
    initialValues: { attending: true, classmates: [] } as Partial<IRegistrationFormValues>,
    submit,
    isSaving: register.isPending,
    error,
    done,
    close,
    addAnother: () => {
      form.resetFields();
      setDone(undefined);
    },
  };
};
