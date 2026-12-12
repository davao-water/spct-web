import { validated } from "../../utils/form.utils";
import dayjs from "dayjs";
import { Form, type UploadFile } from "antd";
import { needsProof } from "../../utils/payment.utils";
import { getApiErrorMessage } from "../../utils/error.utils";
import { useUploadReceipt } from "../data/public/public.hook";
import type { IPaymentFormValues } from "../../components/public/payment/PaymentForm";
import { useRegisterStepHook } from "./register.hook";

/** Step 5: how they paid, or that they'll pay later. */
export const useRegisterPaymentHook = () => {
  const wizard = useRegisterStepHook(5);
  const [form] = Form.useForm<IPaymentFormValues>();
  const upload = useUploadReceipt();
  const { draft } = wizard;

  // The receipt file itself doesn't survive a reload — only its name and
  // where it was uploaded do — which is enough to show it as chosen.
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
    const chosen = values.receipt?.[0];

    // A newly chosen file is uploaded now, while it's still in memory; the one
    // saved from before was uploaded when it was chosen.
    let receiptPath = proof && chosen?.uid === "saved" ? draft.receiptPath : "";
    if (proof && chosen?.originFileObj) {
      try {
        receiptPath = (await upload.mutateAsync(chosen.originFileObj)).path;
      } catch (error) {
        form.setFields([{ name: "receipt", errors: [getApiErrorMessage(error, "Couldn't upload the receipt. Try again.")] }]);
        return;
      }
    }

    wizard.next({
      payLater: false,
      method: values.method,
      reference: proof ? (values.reference ?? "").trim() : "",
      paidOn: proof ? values.paidOn?.toISOString() : undefined,
      amount: proof ? values.amount : undefined,
      receiptFileName: proof ? (chosen?.name ?? "") : "",
      receiptPath,
    });
  };

  return {
    form,
    initialValues,
    payTo: wizard.site?.payTo ?? [],
    price: wizard.price,
    back: wizard.back,
    submit,
    isUploading: upload.isPending,
    payLater: () => wizard.next({ payLater: true }),
  };
};
