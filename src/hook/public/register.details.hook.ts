import { useEffect, useMemo } from "react";
import { Form } from "antd";
import type { IRegistrationDraft } from "../../store/data/public/registration.draft.store";
import { validated } from "../../utils/form.utils";
import { useRegisterStepHook } from "./register.hook";

export type IDetailsValues = Pick<
  IRegistrationDraft,
  "first" | "middle" | "last" | "maiden" | "suffix" | "batch" | "city" | "email" | "phone" | "attending"
>;

/** The server's path for each field on this step. */
const SERVER_FIELD: Record<string, keyof IDetailsValues> = {
  "contact.name.first": "first",
  "contact.name.middle": "middle",
  "contact.name.last": "last",
  "contact.name.maiden": "maiden",
  "contact.name.suffix": "suffix",
  "contact.name.city": "city",
  "contact.batch": "batch",
  "contact.email": "email",
  "contact.phone": "phone",
};

const trimmed = (v?: string) => (v ?? "").trim();

/** Step 1: the contact, their graduation year, and whether they are coming themselves. */
export const useRegisterDetailsHook = () => {
  const wizard = useRegisterStepHook(1);
  const [form] = Form.useForm<IDetailsValues>();
  const { serverErrors } = wizard;

  // Newest first, so recent graduates don't scroll; typing a year filters the list.
  const years = useMemo(() => {
    const min = wizard.event?.batches.min ?? 1948;
    const max = wizard.event?.batches.max ?? new Date().getFullYear();
    return Array.from({ length: max - min + 1 }, (_, i) => max - i).map((y) => ({ value: y, label: String(y) }));
  }, [wizard.event?.batches.min, wizard.event?.batches.max]);

  // Show what the server refused beside the field it belongs to.
  useEffect(() => {
    const fields = Object.entries(serverErrors)
      .filter(([path]) => SERVER_FIELD[path])
      .map(([path, message]) => ({ name: SERVER_FIELD[path], errors: [message] }));
    if (fields.length) form.setFields(fields);
  }, [form, serverErrors]);

  const submit = async () => {
    const values = await validated(form);
    if (!values) return;
    wizard.next({
      ...values,
      first: trimmed(values.first),
      middle: trimmed(values.middle),
      last: trimmed(values.last),
      maiden: trimmed(values.maiden),
      city: trimmed(values.city),
      email: trimmed(values.email),
      phone: trimmed(values.phone),
    });
  };

  // A server complaint not tied to one field here ("contact"), shown above the form.
  const generalError = Object.entries(serverErrors).find(([path]) => !SERVER_FIELD[path])?.[1];

  return {
    form,
    initialValues: wizard.draft,
    years,
    hasServerErrors: Object.keys(serverErrors).length > 0,
    generalError,
    submit,
  };
};
