import { useState } from "react";
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
import { Button, DatePicker, Form, Input, InputNumber, Upload, type FormInstance, type UploadFile } from "antd";
import { LuCheck, LuCopy, LuImage, LuTriangleAlert, LuUpload, LuX } from "react-icons/lu";
import { PaymentMethodEnum } from "../../../enums/payment.method.enum";
import type { IPayToResponse } from "../../../models/data/public/site.response";
import type { IPriceLine } from "../../../utils/registration.pricing.utils";
import { PUBLIC_COLORS as C } from "../../../store/common/theme.store";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/register.css";
import { formatPeso } from "../../../utils/format.utils";
import { needsProof } from "../../../utils/payment.utils";
import { ChoiceCards, FormSection } from "../register/WizardParts";

/** The payment fields as the form holds them. */
export interface IPaymentFormValues {
  method: PaymentMethodEnum;
  reference?: string;
  paidOn?: Dayjs;
  amount?: number;
  receipt?: UploadFile[];
}

const MAX_RECEIPT_MB = 10;

type IProps = {
  form: FormInstance<IPaymentFormValues>;
  payTo: IPayToResponse[];
  lines: IPriceLine[];
  total: number;
};


/**
 * Amount due, where to send it, and what they sent: reference, date, amount
 * and a photo of the receipt. Paying less than the total is allowed but
 * flagged — staff decide.
 */
const PaymentForm = ({ form, payTo, lines, total }: IProps) => {
  const method = Form.useWatch("method", form) ?? PaymentMethodEnum.GCash;
  const amount = Form.useWatch("amount", form);
  const receipt = Form.useWatch("receipt", form) as UploadFile[] | undefined;
  const target = payTo.find((p) => p.method === method);
  const [copied, setCopied] = useState(false);
  const short = typeof amount === "number" && amount < total ? total - amount : 0;

  const copy = async () => {
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target.copyValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <FormSection title="Amount due">
        <div className={pub.creamPanel} style={{ padding: "12px 18px" }}>
          {lines.map((line) => (
            <div key={line.label} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", fontSize: 15, fontVariantNumeric: "tabular-nums" }}>
              <span>{line.label}</span>
              <span>{formatPeso(line.amount)}</span>
            </div>
          ))}
          <div style={{ height: 1, background: C.line, margin: "6px 0" }} />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0" }}>
            <strong>Total</strong>
            <span className={pub.display} style={{ fontWeight: 900, fontSize: 28, color: C.maroon }}>
              {formatPeso(total)}
            </span>
          </div>
        </div>
      </FormSection>

      <FormSection title="Pay with">
        <Form.Item name="method" noStyle>
          <ChoiceCards<PaymentMethodEnum>
            label="Pay with"
            columns={4}
            showDot={false}
            value={method}
            onChange={(next) => {
              form.setFieldValue("method", next);
              setCopied(false);
            }}
            options={payTo.map((p) => ({ value: p.method, name: p.name, sub: p.hint }))}
          />
        </Form.Item>

        {target && (
          <div className={pub.panel} style={{ display: "flex", alignItems: "center", gap: 16, padding: 16, marginTop: 14, borderRadius: 18 }}>
            {target.imageUrl ? (
              <img src={target.imageUrl} alt={`${target.name} ${target.imageLabel.toLowerCase()}`} style={{ width: 110, height: 110, borderRadius: 12, objectFit: "contain" }} />
            ) : (
              <span
                style={{ width: 96, height: 96, flex: "none", borderRadius: 12, background: C.mist, boxShadow: `inset 0 0 0 2px ${C.line}`, display: "grid", placeItems: "center", textAlign: "center", fontSize: 11, fontWeight: 900, letterSpacing: "0.1em", color: "#9C8F82" }}
                aria-label={`${target.imageLabel} (not yet available)`}
              >
                {target.imageLabel}
              </span>
            )}
            <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.12em", color: C.muted }}>SEND TO</span>
              <strong>{target.accountName}</strong>
              <span className={pub.display} style={{ fontWeight: 800, fontSize: 18, color: C.maroon }}>
                {target.accountNo}
              </span>
            </span>
            {needsProof(method) && (
              <Button className={pub.outlineButton} icon={copied ? <LuCheck /> : <LuCopy />} onClick={copy}>
                {copied ? "Copied" : "Copy"}
              </Button>
            )}
          </div>
        )}
      </FormSection>

      {needsProof(method) ? (
        <FormSection title="Your payment">
          <div className={styles.row2}>
            <Form.Item name="reference" label="Reference number" rules={[{ required: true, whitespace: true, message: "Enter the reference number on your receipt." }]}>
              <Input inputMode="numeric" placeholder="5012 384 920117" />
            </Form.Item>
            <Form.Item name="paidOn" label="Date paid" rules={[{ required: true, message: "Pick the date you paid." }]}>
              <DatePicker
                style={{ width: "100%" }}
                format="D MMM YYYY"
                disabledDate={(day) => day.isAfter(dayjs(), "day")}
              />
            </Form.Item>
            <Form.Item
              name="amount"
              label="Amount"
              rules={[{ required: true, message: "Enter the amount you sent." }]}
              extra={
                short > 0 && (
                  <span style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 13, fontWeight: 700, color: "#8A5A00" }}>
                    <LuTriangleAlert aria-hidden /> {formatPeso(short)} less than your total. Staff will check.
                  </span>
                )
              }
            >
              <InputNumber<number>
                style={{ width: "100%", ...(short > 0 ? { boxShadow: "inset 0 0 0 1px #E2A33C", borderColor: "#E2A33C" } : {}) }}
                min={1}
                inputMode="decimal"
                prefix="₱"
                formatter={(value) => (value ? Number(value).toLocaleString("en-PH") : "")}
                parser={(value) => Number((value ?? "").replace(/[^\d.]/g, ""))}
              />
            </Form.Item>
            <Form.Item
              name="receipt"
              label="Proof of payment"
              valuePropName="fileList"
              getValueFromEvent={(event: { fileList: UploadFile[] }) => event.fileList.slice(-1)}
              rules={[{ required: true, message: "Add a photo or PDF of your receipt." }]}
            >
              <Upload
                accept="image/jpeg,image/png,application/pdf"
                maxCount={1}
                showUploadList={false}
                beforeUpload={(file) => {
                  if (file.size > MAX_RECEIPT_MB * 1024 * 1024) {
                    form.setFields([{ name: "receipt", errors: [`Use a file under ${MAX_RECEIPT_MB} MB.`] }]);
                    return Upload.LIST_IGNORE;
                  }
                  return false;
                }}
              >
                {receipt?.length ? null : (
                  <button type="button" className={styles.tile} style={{ justifyContent: "center", height: 52, boxShadow: "none", border: `1.5px dashed ${C.line}`, fontWeight: 800, color: C.maroon }}>
                    <LuUpload aria-hidden /> Upload receipt (JPG, PNG or PDF)
                  </button>
                )}
              </Upload>
            </Form.Item>
          </div>
          {!!receipt?.length && (
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", borderRadius: 14, background: "#E8F0E5", boxShadow: "inset 0 0 0 1.5px #B7CDB0", marginTop: -6 }}>
              <span style={{ width: 40, height: 40, borderRadius: 10, background: "#FFF", display: "grid", placeItems: "center", color: C.green, flex: "none" }} aria-hidden>
                <LuImage size={20} />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <strong style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{receipt[0].name}</strong>
                <span style={{ fontSize: 13, fontWeight: 700, color: C.green }}>✓ Uploaded</span>
              </span>
              <Button type="text" icon={<LuX />} aria-label="Remove receipt" onClick={() => form.setFieldValue("receipt", [])} />
            </div>
          )}
        </FormSection>
      ) : (
        <div className={pub.creamPanel} style={{ padding: 16, fontSize: 15 }}>
          Pay at the alumni office, Mon–Fri, 8 AM – 5 PM. Staff will record your payment, and your
          pass will work once it&apos;s verified.
        </div>
      )}
    </>
  );
};

export default PaymentForm;
