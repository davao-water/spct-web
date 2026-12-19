import type { ReactNode } from "react";
import { Checkbox } from "antd";
import { LuTriangleAlert } from "react-icons/lu";
import { WizardActions } from "../../../components/public/register/WizardParts";
import { useRegisterReviewHook } from "../../../hook/public/register.review.hook";
import * as styles from "../../../styles/public/register.css";
import * as merch from "../../../styles/public/merch.css";
import { formatCentavos } from "../../../utils/format.utils";
import { personFullName } from "../../../utils/registration.utils";
import { MERCH_STEP } from "../../../hook/public/register.steps";

const Block = ({ label, onEdit, children }: { label: string; onEdit: () => void; children: ReactNode }) => (
  <section className={styles.reviewBlock} aria-label={label}>
    <div className={styles.reviewHead}>
      <h2 className={styles.reviewLabel}>{label}</h2>
      <button type="button" className={styles.iconButton} onClick={onEdit} aria-label={`Edit ${label.toLowerCase()}`}>
        Edit
      </button>
    </div>
    {children}
  </section>
);

/** Step 4 · Check your registration. */
const RegisterReview = () => {
  const h = useRegisterReviewHook();
  const d = h.draft;

  return (
    <>
      <Block label="Contact" onEdit={() => h.edit(1)}>
        <p className={styles.reviewValue}>
          <strong>{personFullName(d)}</strong> · Batch {d.batch}
          {d.maiden && <> · Maiden name {d.maiden}</>}
        </p>
        <p className={styles.reviewValue}>
          {d.email} · {d.phone}
          {d.city && <> · {d.city}</>}
        </p>
      </Block>

      <Block label={`Attendees (${h.attendees.length})`} onEdit={() => h.edit(2)}>
        <ul className={styles.people} aria-label="Attendees">
          {h.attendees.map((a, i) => (
            <li key={a.key} className={styles.person}>
              <span className={styles.personBadge} aria-hidden>
                {i + 1}
              </span>
              <span className={styles.personText}>
                <span className={styles.personName}>{a.name}</span>
                <span className={styles.personSub}>{a.you ? "You · Batch " : "Batch "}{d.batch}</span>
              </span>
            </li>
          ))}
        </ul>
        {!d.attending && <p className={styles.hint} style={{ margin: 0 }}>You’re the contact only, so you won’t get a pass.</p>}
      </Block>

      <Block label="Merchandise" onEdit={() => h.edit(MERCH_STEP)}>
        {h.merch.length === 0 ? (
          <p className={styles.reviewValue}>No merchandise selected.</p>
        ) : (
          <>
            <ul className={merch.orderLines} aria-label="Merchandise">
              {h.merch.map((m) => (
                <li key={m.key} className={merch.orderLine}>
                  <span>
                    <strong>{m.name}</strong>
                    <span className={merch.lineSub}>
                      {" "}
                      · {m.ownerName}
                      {m.sizes && <> · {m.sizes}</>} · Qty {m.quantity}
                    </span>
                  </span>
                  <strong className={merch.lineAmount}>{formatCentavos(m.amount)}</strong>
                </li>
              ))}
            </ul>
            <p className={styles.hint} style={{ margin: 0 }}>
              Reserved for each person once you enter the emailed code. Merchandise total {formatCentavos(h.merchTotal)}, paid to the
              committee in person or as arranged with them.
            </p>
          </>
        )}
      </Block>

      <div className={styles.freeBar}>
        <span>Admission</span>
        <span className={styles.totalValue}>Free</span>
      </div>

      <div className={styles.checks}>
        <Checkbox
          className={styles.tile}
          checked={h.authorized}
          onChange={(e) => h.setAuthorized(e.target.checked)}
          aria-required
          aria-invalid={!!h.authorizedError || undefined}
          aria-describedby={h.authorizedError ? "authorized-error" : undefined}
        >
          <span style={{ fontSize: 15 }}>
            I confirm these details are accurate and everyone listed has agreed to be registered.
            <span className={styles.requiredStar} aria-hidden>
              *
            </span>
          </span>
        </Checkbox>
        {h.authorizedError && (
          <div id="authorized-error" className={styles.personErrorText} role="alert">
            {h.authorizedError}
          </div>
        )}
        <Checkbox className={styles.tile} checked={h.updates} onChange={(e) => h.setUpdates(e.target.checked)}>
          <span style={{ fontSize: 15 }}>Send me future alumni news (optional).</span>
        </Checkbox>
      </div>

      {h.error && (
        <div className={styles.errorBox} role="alert">
          <LuTriangleAlert size={20} style={{ flex: "none" }} aria-hidden />
          {h.error}
        </div>
      )}

      <WizardActions
        onBack={h.back}
        onContinue={h.submit}
        continueLabel="Submit registration"
        loading={h.isSubmitting}
        blocked={!h.authorized || !h.ready}
      />
    </>
  );
};

export default RegisterReview;
