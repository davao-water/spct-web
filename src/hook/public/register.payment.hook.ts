import { validated } from "../../utils/form.utils";
import dayjs from "dayjs";
import { Form, type UploadFile } from "antd";
import { needsProof } from "../../utils/payment.utils";
import type { IPaymentFormValues } from "../../components/public/payment/PaymentForm";
import { useRegisterStepHook } from "./register.hook";

/** Step 5: how they paid, or that they'll pay later. */
export const useRegisterPaymentHook = () => {
  const wizard = useRegisterStepHook(5);
  const [form] = Form.useForm<IPaymentFormValues>();
  const { draft } = wizard;

  // The receipt file itself doesn't survive a reload — only its name does —
  // which is enough to show it as chosen.
  const receipt: UploadFile[] = draft.receiptFileName
    ? [{ uid: "saved", name: draft.receiptFileName, status: "done" }]
    : [];

  const initialValues: IPaymentFormValues = {
    method: draft.method,
    reference: draft.reference,
    paidOn: draft.paidOn ? dayjs(draft.paidOn) : undefined,
    amount: draft.amount ?? wizard.price.total,
    receipt,
  };

  const submit = async () => {
    const values = await validated(form);
    if (!values) return;
    const proof = needsProof(values.method);
    wizard.next({
      payLater: false,
      method: values.method,
      reference: proof ? (values.reference ?? "").trim() : "",
      paidOn: proof ? values.paidOn?.toISOString() : undefined,
      amount: proof ? values.amount : undefined,
      receiptFileName: proof ? (values.receipt?.[0]?.name ?? "") : "",
    });
  };

  return {
    form,
    initialValues,
    payTo: wizard.site?.payTo ?? [],
    price: wizard.price,
    back: wizard.back,
    submit,
    payLater: () => wizard.next({ payLater: true }),
  };
};
