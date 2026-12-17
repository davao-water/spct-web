import { Button } from "antd";
import { Link } from "react-router";
import { LuArrowRight, LuCircleCheck, LuClock, LuPrinter } from "react-icons/lu";
import CodeForm from "../../../components/public/pass/CodeForm";
import PassCard from "../../../components/public/pass/PassCard";
import PrintSheet from "../../../components/public/pass/PrintSheet";
import RehearsalMail from "../../../components/public/pass/RehearsalMail";
import { useRegisterPassesHook } from "../../../hook/public/register.passes.hook";
import { myRegistrationPath } from "../../../routes/common/main.route";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/passes.css";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Step 4 · Your passes. */
const RegisterPasses = () => {
  const h = useRegisterPassesHook();
  const d = h.done;
  if (!d) return null;

  return (
    <div className={styles.stack}>
      <section className={styles.summary} aria-label="Your registration">
        <span className={styles.summaryLabel}>
          <LuCircleCheck aria-hidden style={{ verticalAlign: -2, marginRight: 6 }} />
          YOU’RE REGISTERED · REFERENCE
        </span>
        <span className={styles.reference}>{d.reference}</span>
        <dl className={styles.facts}>
          <div className={styles.fact}>
            <dt>Batch</dt>
            <dd>{d.batch}</dd>
          </div>
          <div className={styles.fact}>
            <dt>Attending</dt>
            <dd>{d.attendees}</dd>
          </div>
          <div className={styles.fact}>
            <dt>Passes ready</dt>
            <dd>{d.passes}</dd>
          </div>
          <div className={styles.fact}>
            <dt>Admission</dt>
            <dd>Free</dd>
          </div>
        </dl>
      </section>

      {d.review > 0 && (
        <div className={styles.note} role="status">
          <LuClock size={20} style={{ flex: "none", marginTop: 2 }} aria-hidden />
          <span>
            {plural(d.review, "pass is", "passes are")} waiting for a quick check by the committee. Once cleared,{" "}
            {d.review === 1 ? "it shows" : "they show"} here and in My Registration. Nothing else to do.
          </span>
        </div>
      )}

      {!h.verified ? (
        <>
          <CodeForm
            intro={
              <>
                We emailed a 6-digit code to <strong>{d.email}</strong>. Enter it to see your passes. It works once, for 10 minutes.
              </>
            }
            code={h.code}
            onCode={h.setCode}
            onSubmit={h.verify}
            loading={h.isVerifying}
            error={h.codeError}
            onResend={h.resend}
            resending={h.isResending}
            resent={h.resent}
            resendIn={h.resendIn}
          />
          {h.rehearsal.show && <RehearsalMail mail={h.rehearsal.mail} code={h.rehearsal.code} />}
        </>
      ) : (
        <>
          <div className={styles.toolbar}>
            {h.passes.length > 0 && (
              <Button size="large" className={pub.goldButton} icon={<LuPrinter aria-hidden />} onClick={h.print}>
                Print all / Save as PDF
              </Button>
            )}
            <Link to={myRegistrationPath} className={styles.textLink}>
              My registration <LuArrowRight aria-hidden />
            </Link>
          </div>

          {h.passes.length > 0 ? (
            <div className={styles.grid} aria-label="Passes">
              {h.passes.map((p) => (
                <PassCard key={p.id} pass={p} {...h.card} />
              ))}
            </div>
          ) : (
            <p style={{ margin: 0 }}>No passes are ready yet.</p>
          )}

          {h.waiting.length > 0 && (
            <p className={pub.muted} style={{ margin: 0, fontSize: 15 }}>
              Waiting for a quick check: {h.waiting.map((a) => a.name).join(", ")}.
            </p>
          )}

          <PrintSheet title={`${h.card.eventTitle} · ${d.reference}`}>
            {h.passes.map((p) => (
              <PassCard key={p.id} pass={p} {...h.card} printed />
            ))}
          </PrintSheet>
        </>
      )}

      <button type="button" className={styles.linkButton} onClick={h.startOver}>
        Register another group
      </button>
    </div>
  );
};

export default RegisterPasses;
