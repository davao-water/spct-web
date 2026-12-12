import { useEffect, useState } from "react";
import { message } from "antd";
import type { Dayjs } from "dayjs";
import { PaymentMethodEnum } from "../../enums/payment.method.enum";
import { useRecordPayment, useRegistrantRows } from "../data/registrant/registrant.admin.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { showSaveError, useAdminThemeVars } from "./registrant.common.hook";

export type IRecordPaymentForm = {
  registrantId: string;
  method: PaymentMethodEnum;
  amount: number;
  reference?: string;
  paidOn?: Dayjs;
  note?: string;
};

/** How long typing pauses before the registrant picker searches. */
const SEARCH_DELAY_MS = 300;

/**
 * Recording a payment taken at the office. Opened from a registrant's record
 * (who is known) or from Payments (staff pick who paid).
 */
export const useRecordPaymentHook = () => {
  const { eventId } = useCurrentEventHook();
  const record = useRecordPayment();
  const themeVars = useAdminThemeVars();
  const [opening, setOpening] = useState<{ registrantId?: string; label?: string; amount?: number; session: number } | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const picking = opening != null && !opening.registrantId;
  const matches = useRegistrantRows(
    picking && eventId ? { eventId, search: search || undefined, page: 1, pageSize: 10 } : null,
  );

  const submit = (values: IRecordPaymentForm) => {
    record.mutate(
      {
        registrantId: values.registrantId,
        method: values.method,
        amount: values.amount,
        reference: values.reference,
        paidOn: values.paidOn?.format("YYYY-MM-DD"),
        note: values.note,
      },
      {
        onSuccess: (saved) => {
          message.success(`Payment recorded. ${saved.fullName}’s registration is confirmed.`);
          setOpening(null);
        },
        onError: showSaveError,
      },
    );
  };

  return {
    themeVars,
    isOpen: opening != null,
    formKey: opening ? `pay-${opening.session}` : "closed",
    /** The registrant is fixed when opened from their record. */
    fixedRegistrant: opening?.registrantId ? opening.label : undefined,
    initialValues: {
      registrantId: opening?.registrantId,
      method: PaymentMethodEnum.Cash,
      amount: opening?.amount && opening.amount > 0 ? opening.amount : undefined,
    },
    open: (registrant?: { id: string; label: string; balance: number }) =>
      setOpening((current) => ({
        registrantId: registrant?.id,
        label: registrant?.label,
        amount: registrant?.balance,
        session: (current?.session ?? 0) + 1,
      })),
    close: () => setOpening(null),
    submit,
    isSaving: record.isPending,
    setSearchInput,
    isSearching: matches.isFetching,
    registrantOptions: (matches.data?.items ?? [])
      .filter((r) => r.registrationStatus !== "cancelled")
      .map((r) => ({ value: r.id, label: `${r.fullName} · ${r.referenceNo} · Batch ${r.batch}` })),
  };
};

export type IRecordPaymentHook = ReturnType<typeof useRecordPaymentHook>;
