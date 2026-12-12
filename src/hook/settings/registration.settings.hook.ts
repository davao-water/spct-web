import { useEffect, useRef, useState } from "react";
import { Form, message } from "antd";
import { PaymentMethodEnum } from "../../enums/payment.method.enum";
import type {
  IPaymentMethodSaveRequest,
  IRegistrationSettingsSaveRequest,
  IRegistrationTypeSaveRequest,
} from "../../models/data/settings/settings.request";
import type {
  IPaymentMethodSetting,
  IRegistrationTypeSetting,
} from "../../models/data/settings/settings.response";
import {
  useDeletePaymentMethod,
  useDeleteRegistrationType,
  useRegistrationSettings,
  useSavePaymentMethod,
  useSaveRegistrationSettings,
  useSaveRegistrationType,
} from "../data/settings/settings.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { showSettingsError, useSettingsThemeVars } from "./settings.common.hook";

export type IRegistrationWindowForm = Omit<IRegistrationSettingsSaveRequest, "eventId">;
export type IRegistrationTypeForm = Omit<IRegistrationTypeSaveRequest, "eventId" | "id">;
export type IPaymentMethodForm = Omit<IPaymentMethodSaveRequest, "eventId" | "id">;

/** The four ways to pay the app knows, as the design names them. */
export const PAYMENT_METHODS: { value: PaymentMethodEnum; label: string }[] = [
  { value: PaymentMethodEnum.GCash, label: "GCash" },
  { value: PaymentMethodEnum.Maya, label: "Maya" },
  { value: PaymentMethodEnum.Bank, label: "Bank deposit" },
  { value: PaymentMethodEnum.Cash, label: "Cash" },
];

/** Settings · Registration: the window and rules, the fees, and where to pay. */
export const useRegistrationSettingsHook = () => {
  const { eventId } = useCurrentEventHook();
  const settings = useRegistrationSettings(eventId);
  const save = useSaveRegistrationSettings();
  const saveType = useSaveRegistrationType();
  const removeType = useDeleteRegistrationType();
  const saveMethod = useSavePaymentMethod();
  const removeMethod = useDeletePaymentMethod();
  const themeVars = useSettingsThemeVars();
  const [form] = Form.useForm<IRegistrationWindowForm>();
  const [typeForm] = Form.useForm<IRegistrationTypeForm>();
  const [methodForm] = Form.useForm<IPaymentMethodForm>();
  const [editingType, setEditingType] = useState<IRegistrationTypeSetting | "new" | null>(null);
  const [editingMethod, setEditingMethod] = useState<IPaymentMethodSetting | "new" | null>(null);
  const maxGuests = Form.useWatch("maxGuests", typeForm) ?? 0;

  const data = settings.data;

  const filledFor = useRef<string>(undefined);

  // Fill the window and rules once per event: adding a fee or payment method
  // refetches these settings, and shouldn't wipe window edits not yet saved.
  useEffect(() => {
    if (!data || filledFor.current === data.eventId) return;
    filledFor.current = data.eventId;
    form.resetFields();
    form.setFieldsValue({
      opensOn: data.opensOn,
      closesOn: data.closesOn,
      paymentDeadline: data.paymentDeadline,
      capacity: data.capacity,
      status: data.status,
      flagDuplicates: data.flagDuplicates,
      allowPayLater: data.allowPayLater,
      requireProof: data.requireProof,
    });
  }, [data, form]);

  const submit = (values: IRegistrationWindowForm) => {
    if (!eventId) return;
    save.mutate(
      { ...values, eventId },
      {
        onSuccess: () => {
          message.success("Registration settings saved.");
        },
        onError: showSettingsError,
      },
    );
  };

  const openType = (type: IRegistrationTypeSetting | "new") => {
    setEditingType(type);
    typeForm.resetFields();
    typeForm.setFieldsValue(
      type === "new" ? { fee: 1500, maxGuests: 0, guestFee: 0, isAvailable: true } : { ...type },
    );
  };

  const submitType = (values: IRegistrationTypeForm) => {
    if (!eventId) return;
    saveType.mutate(
      { ...values, eventId, id: editingType === "new" ? undefined : editingType?.id },
      {
        onSuccess: () => {
          message.success(editingType === "new" ? "Registration type added." : "Registration type saved.");
          setEditingType(null);
        },
        onError: showSettingsError,
      },
    );
  };

  const usedMethods = new Set(data?.methods.map((m) => m.method));
  // One entry per way to pay; a new one can only be a method not set up yet.
  const methodChoices = PAYMENT_METHODS.filter(
    (m) => !usedMethods.has(m.value) || (editingMethod !== "new" && editingMethod?.method === m.value),
  );

  const openMethod = (method: IPaymentMethodSetting | "new") => {
    setEditingMethod(method);
    methodForm.resetFields();
    const first = PAYMENT_METHODS.find((m) => !usedMethods.has(m.value));
    methodForm.setFieldsValue(
      method === "new"
        ? { method: first?.value, name: first?.label, accountName: "", accountNo: "", isActive: true }
        : { ...method },
    );
  };

  const submitMethod = (values: IPaymentMethodForm) => {
    if (!eventId) return;
    saveMethod.mutate(
      { ...values, eventId, id: editingMethod === "new" ? undefined : editingMethod?.id },
      {
        onSuccess: () => {
          message.success(editingMethod === "new" ? "Payment method added." : "Payment method saved.");
          setEditingMethod(null);
        },
        onError: showSettingsError,
      },
    );
  };

  return {
    form,
    hasData: !!data,
    types: data?.types ?? [],
    methods: data?.methods ?? [],
    isLoading: settings.isLoading,
    error: settings.error,
    refetch: settings.refetch,
    themeVars,
    submit,
    isSaving: save.isPending,

    typeForm,
    editingType,
    openType,
    closeType: () => setEditingType(null),
    submitType,
    isSavingType: saveType.isPending,
    typeAllowsGuests: maxGuests > 0,
    removeType: (id: string) =>
      removeType.mutate(id, { onSuccess: () => message.success("Registration type removed."), onError: showSettingsError }),

    methodForm,
    editingMethod,
    methodChoices,
    canAddMethod: usedMethods.size < PAYMENT_METHODS.length,
    openMethod,
    closeMethod: () => setEditingMethod(null),
    // Picking the method names it, unless staff already typed their own name.
    pickMethod: (method: PaymentMethodEnum) => {
      const name = methodForm.getFieldValue("name") as string | undefined;
      if (!name || PAYMENT_METHODS.some((m) => m.label === name))
        methodForm.setFieldValue("name", PAYMENT_METHODS.find((m) => m.value === method)?.label);
    },
    submitMethod,
    isSavingMethod: saveMethod.isPending,
    removeMethod: (id: string) =>
      removeMethod.mutate(id, { onSuccess: () => message.success("Payment method removed."), onError: showSettingsError }),
  };
};
