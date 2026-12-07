import { Button, Form, Skeleton } from "antd";
import { Navigate } from "react-router";
import { LuArrowLeft, LuArrowRight } from "react-icons/lu";
import Hero from "../../../components/public/common/Hero";
import PaymentForm from "../../../components/public/payment/PaymentForm";
import { useMyRegistrationPayHook } from "../../../hook/public/my.registration.hook";
import { myRegistrationPath, myRegistrationRecordPath } from "../../../routes/common/main.route";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/register.css";

/** My Registration · pay, or pay again after a rejected proof. */
const MyRegistrationPay = () => {
  const h = useMyRegistrationPayHook();
  if (!h.signedIn) return <Navigate to={myRegistrationPath} replace />;
  if (h.alreadyVerified) return <Navigate to={myRegistrationRecordPath} replace />;

  return (
    <>
      <Hero overline="MY REGISTRATION" title="Payment" text="Pay, then add your reference number and proof." />
      <div className={pub.container} style={{ display: "flex", justifyContent: "center" }}>
        <div className={styles.card} style={{ width: "min(860px, 100%)", marginTop: 48 }}>
          {!h.registration || !h.initialValues ? (
            <Skeleton active />
          ) : (
            <Form form={h.form} layout="vertical" requiredMark={false} size="large" initialValues={h.initialValues}>
              <PaymentForm form={h.form} payTo={h.payTo} lines={h.lines} total={h.total} />
              <div className={styles.actions}>
                <button type="button" className={styles.backLink} style={{ display: "inline-flex" }} onClick={h.back}>
                  <LuArrowLeft aria-hidden /> My registration
                </button>
                <span className={styles.actionsSpacer} />
                <Button
                  size="large"
                  className={`${pub.goldButton} ${styles.continueButton}`}
                  icon={<LuArrowRight aria-hidden />}
                  onClick={h.submit}
                  loading={h.isSubmitting}
                >
                  Send payment
                </Button>
              </div>
            </Form>
          )}
        </div>
      </div>
    </>
  );
};

export default MyRegistrationPay;
