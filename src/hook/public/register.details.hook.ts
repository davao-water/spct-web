import { validated } from "../../utils/form.utils";
import { Form } from "antd";
import type { IRegistrationDraft } from "../../store/data/public/registration.draft.store";
import { guestCountLabel } from "../../utils/registration.pricing.utils";
import { useRegisterStepHook } from "./register.hook";

export type IYearsValues = Pick<
  IRegistrationDraft,
  "batch" | "department" | "program" | "studentNo" | "section" | "nickname" | "showOnBatch"
>;

/** Step 2: batch, department and studies. */
export const useRegisterYearsHook = () => {
  const wizard = useRegisterStepHook(2);
  const [form] = Form.useForm<IYearsValues>();

  return {
    form,
    initialValues: wizard.draft,
    batches: wizard.site?.batches ?? [],
    back: wizard.back,
    submit: async () => {
      const values = await validated(form);
      if (values) wizard.next(values);
    },
  };
};

export type IComingValues = Pick<
  IRegistrationDraft,
  "type" | "shirtSize" | "meal" | "accessibility" | "instructions"
>;

/** Step 3: registration type, shirt and meal. */
export const useRegisterComingHook = () => {
  const wizard = useRegisterStepHook(3);
  const [form] = Form.useForm<IComingValues>();
  const typeId = Form.useWatch("type", form) ?? wizard.draft.type;

  const submit = async () => {
    const values = await validated(form);
    if (!values) return;
    const type = wizard.site?.types.find((t) => t.id === values.type);
    // A smaller type drops the guests it can't hold.
    const guests = wizard.draft.guests.slice(0, type?.maxGuests ?? 0);
    wizard.next({ ...values, guests });
  };

  return {
    form,
    initialValues: wizard.draft,
    types: wizard.site?.types ?? [],
    typeId,
    back: wizard.back,
    submit,
  };
};

export type IGuestsValues = Pick<IRegistrationDraft, "guests">;

/** Step 4: the guests, up to the type's limit, with a running total. */
export const useRegisterGuestsHook = () => {
  const wizard = useRegisterStepHook(4);
  const [form] = Form.useForm<IGuestsValues>();
  const guests = Form.useWatch("guests", form) ?? wizard.draft.guests;
  const max = wizard.type?.maxGuests ?? 0;
  const guestFee = wizard.type?.guestFee ?? 0;

  return {
    form,
    initialValues: wizard.draft,
    type: wizard.type,
    max,
    count: guests.length,
    canAdd: guests.length < max,
    summary: guestCountLabel(guests.length),
    guestsTotal: guests.length * guestFee,
    newGuest: () => ({ key: Date.now(), name: "", meal: "Regular" }),
    back: wizard.back,
    submit: async () => {
      const values = await validated(form);
      if (!values) return;
      wizard.next({ guests: values.guests ?? [] });
    },
  };
};
