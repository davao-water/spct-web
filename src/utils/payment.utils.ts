import type { Dayjs } from "dayjs";
import type { UploadFile } from "antd";
import { PaymentMethodEnum } from "../enums/payment.method.enum";
import type { IPaymentReportRequest } from "../models/data/public/registration.request";

/** Cash is paid at the alumni office, where staff record it — nothing to upload. */
export const needsProof = (method?: PaymentMethodEnum) => method !== PaymentMethodEnum.Cash;

/** The payment form's values as the API takes them; nothing for cash. */
export const toPaymentReport = (values: {
  method: PaymentMethodEnum;
  reference?: string;
  paidOn?: Dayjs;
  amount?: number;
  receipt?: UploadFile[];
}): IPaymentReportRequest | undefined =>
  needsProof(values.method)
    ? {
        method: values.method,
        reference: (values.reference ?? "").trim(),
        paidOn: values.paidOn?.toISOString() ?? new Date().toISOString(),
        amount: values.amount ?? 0,
        receiptFileName: values.receipt?.[0]?.name ?? "",
      }
    : undefined;
