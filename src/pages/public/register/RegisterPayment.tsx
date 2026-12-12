import { Form } from "antd";
import PaymentForm from "../../../components/public/payment/PaymentForm";
import { WizardActions } from "../../../components/public/register/WizardParts";
import { useRegisterPaymentHook } from "../../../hook/public/register.payment.hook";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/register.css";

/** Step 5 · Payment. */
const RegisterPayment = () => {
  const h = useRegisterPaymentHook();
  const later = (
    <button type="button" className={styles.laterLink} onClick={h.payLater}>
      I&apos;ll pay later
    </button>
  );

  return (
    <Form form={h.form} layout="vertical" requiredMark={false} size="large" initialValues={h.initialValues}>
      <PaymentForm form={h.form} payTo={h.payTo} lines={h.price.lines} total={h.price.total} />
      <WizardActions onBack={h.back} onContinue={h.submit} loading={h.isUploading} extra={later} />
      <div className={pub.onlyPhone} style={{ textAlign: "center" }}>
        {later}
      </div>
    </Form>
  );
};

export default RegisterPayment;
