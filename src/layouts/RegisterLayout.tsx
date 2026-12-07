import { Link, Navigate, Outlet, useMatches } from "react-router";
import { LuArrowLeft, LuX } from "react-icons/lu";
import Hero from "../components/public/common/Hero";
import { REGISTER_STEPS, stepPath, type IRegisterStep } from "../hook/public/register.steps";
import { useSite } from "../hook/data/public/public.hook";
import { homePath } from "../routes/common/main.route";
import { useRegistrationDraftStore } from "../store/data/public/registration.draft.store";
import * as pub from "../styles/public/public.css";
import * as styles from "../styles/public/register.css";

const TOTAL = REGISTER_STEPS.length;

/**
 * The registration wizard's frame. Web: the hero carries the step and title,
 * the form sits in a card beside a sticky progress panel. Phones: a step strip
 * with a 7-part progress bar, the title as a ribbon, the form full width.
 * Steps can't be skipped: opening a later one goes to the first unfinished.
 */
const RegisterLayout = () => {
  const matches = useMatches();
  const step = matches
    .map((m) => (m.handle as { step?: IRegisterStep } | undefined)?.step)
    .find(Boolean);
  const completed = useRegistrationDraftStore((state) => state.completed);
  const site = useSite();

  if (!step) return <Outlet />;
  if (step.n > completed + 1) return <Navigate to={stepPath(completed + 1)} replace />;

  return (
    <>
      <div className={pub.onlyWide}>
        <Hero overline={`REGISTRATION · STEP ${step.n} OF ${TOTAL}`} title={step.title} text={step.helper} />
      </div>

      <div className={styles.strip}>
        <div className={styles.stripRow}>
          <span className={styles.stripLabel}>
            STEP {step.n} OF {TOTAL}
          </span>
          <Link to={homePath} className={styles.leaveX} aria-label="Leave registration">
            <LuX size={16} />
          </Link>
        </div>
        <div
          className={styles.segments}
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={TOTAL}
          aria-valuenow={step.n}
          aria-label="Registration progress"
        >
          {REGISTER_STEPS.map((s) => (
            <span
              key={s.n}
              className={`${styles.segment} ${s.n < step.n ? styles.segmentDone : s.n === step.n ? styles.segmentCurrent : ""}`}
            />
          ))}
        </div>
      </div>
      <div className={styles.phoneTitle}>
        <h1 className={pub.ribbon.section}>{step.title}</h1>
        <p className={styles.phoneHelper}>{step.helper}</p>
      </div>

      <div className={pub.container}>
        <div className={styles.grid}>
          <div className={styles.card}>
            <Outlet />
          </div>

          <aside className={styles.side} aria-label="Your progress">
            <h2 className={styles.sideTitle}>YOUR PROGRESS</h2>
            <ol className={styles.steps} aria-label="Registration steps">
              {REGISTER_STEPS.map((s) => {
                const state = s.n < step.n ? styles.stepDone : s.n === step.n ? styles.stepCurrent : "";
                return (
                  <li
                    key={s.n}
                    className={`${styles.stepItem} ${state}`}
                    aria-current={s.n === step.n ? "step" : undefined}
                  >
                    <span className={styles.stepCircle}>{s.n < step.n ? "✓" : s.n}</span>
                    {s.label}
                  </li>
                );
              })}
            </ol>
            <hr className={styles.sideRule} />
            <div className={styles.sideHelp}>
              <strong>Questions?</strong>
              {site.data && (
                <a href={`mailto:${site.data.contactEmail}`} style={{ fontWeight: 700 }}>
                  {site.data.contactEmail}
                </a>
              )}
            </div>
            <Link to={homePath} className={styles.leaveLink}>
              <LuArrowLeft aria-hidden /> Leave registration
            </Link>
          </aside>
        </div>
      </div>
    </>
  );
};

export default RegisterLayout;
