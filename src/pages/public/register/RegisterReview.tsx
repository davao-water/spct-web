import { Alert, Checkbox } from "antd";
import { Link } from "react-router";
import { WizardActions } from "../../../components/public/register/WizardParts";
import { useRegisterReviewHook, type IConsent } from "../../../hook/public/register.review.hook";
import { privacyPath, termsPath } from "../../../routes/common/main.route";
import { PUBLIC_COLORS as C } from "../../../store/common/theme.store";
import * as styles from "../../../styles/public/register.css";
import { formatPeso } from "../../../utils/format.utils";

const CONSENTS: { key: IConsent; text: React.ReactNode }[] = [
  { key: "privacy", text: <>I&apos;ve read the <Link to={privacyPath} style={{ fontWeight: 800 }}>Privacy Notice</Link></> },
  { key: "terms", text: <>I agree to the <Link to={termsPath} style={{ fontWeight: 800 }}>Event Terms</Link></> },
  { key: "data", text: <>I consent to the <Link to={privacyPath} style={{ fontWeight: 800 }}>use of my data</Link> for this event</> },
];

/** Step 6 · Looks right? */
const RegisterReview = () => {
  const h = useRegisterReviewHook();

  return (
    <>
      <dl style={{ margin: 0 }}>
        {h.rows.map((row) => (
          <div
            key={row.key}
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "14px 0", borderBottom: `1px solid ${C.lineSoft}` }}
          >
            <div style={{ minWidth: 0 }}>
              <dt style={{ fontSize: 13, fontWeight: 900, letterSpacing: "0.14em", color: C.maroon }}>{row.eyebrow}</dt>
              <dd style={{ margin: "2px 0 0" }}>
                <strong style={{ fontSize: 16 }}>{row.value}</strong>
                {row.sub && <div style={{ fontSize: 14, color: C.muted }}>{row.sub}</div>}
              </dd>
            </div>
            <button
              type="button"
              onClick={() => h.edit(row.step)}
              style={{ border: 0, background: "transparent", color: C.maroon, fontWeight: 800, fontSize: 15, minHeight: 44, cursor: "pointer" }}
              aria-label={`Edit ${row.eyebrow.toLowerCase()}`}
            >
              Edit
            </button>
          </div>
        ))}
      </dl>

      <div className={styles.totalBar}>
        <span style={{ fontWeight: 800, fontSize: 16 }}>Total</span>
        <span className={styles.totalValue}>{formatPeso(h.total)}</span>
      </div>

      <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 10 }}>
        <legend style={{ fontSize: 14, fontWeight: 800, marginBottom: 10 }}>To submit, please agree</legend>
        {CONSENTS.map((consent) => (
          <Checkbox
            key={consent.key}
            className={styles.tile}
            checked={h.consents[consent.key]}
            onChange={() => h.toggle(consent.key)}
          >
            <span style={{ fontSize: 15 }}>{consent.text}</span>
          </Checkbox>
        ))}
        {h.remaining > 0 && (
          <div role="status" style={{ fontSize: 14, fontWeight: 700, color: "#8A5A00" }}>
            Agree to {h.remaining} more to submit
          </div>
        )}
      </fieldset>

      {h.error && <Alert type="error" showIcon message={h.error} />}

      <WizardActions
        onBack={h.back}
        onContinue={h.submit}
        continueLabel="Submit registration"
        loading={h.isSubmitting}
        blocked={h.remaining > 0 || !h.ready}
      />
    </>
  );
};

export default RegisterReview;
