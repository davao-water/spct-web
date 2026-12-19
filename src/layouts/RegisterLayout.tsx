import { Link, Navigate, Outlet, useMatches } from "react-router";
import { Skeleton } from "antd";
import { LuArrowLeft, LuCalendarClock, LuX } from "react-icons/lu";
import Hero from "../components/public/common/Hero";
import { PASSES_STEP, REGISTER_STEPS, stepPath, type IRegisterStep } from "../hook/public/register.steps";
import { useSite } from "../hook/data/public/public.hook";
import { useEventHome } from "../hook/data/spct/spct.hook";
import { homePath, myRegistrationPath } from "../routes/common/main.route";
import { useRegistrationDraftStore } from "../store/data/public/registration.draft.store";
import { draftMerch, draftPeople } from "../hook/public/register.hook";
import { formatCentavos } from "../utils/format.utils";
import { choicesTotal } from "../utils/merch.utils";
import * as merchStyles from "../styles/public/merch.css";
import * as pub from "../styles/public/public.css";
import * as styles from "../styles/public/register.css";

const TOTAL = REGISTER_STEPS.length;

/** Registration is shut (the event is still a draft, or the window has closed): say so calmly. */
const NotOpen = () => (
  <>
    <Hero overline="REGISTRATION" title="Registration isn’t open yet" />
    <div className={pub.container} style={{ display: "flex", justifyContent: "center" }}>
      <div
        className={pub.panel}
        role="status"
        style={{ width: "min(620px, 100%)", margin: "48px 0", padding: "30px 32px", display: "flex", flexDirection: "column", gap: 14, alignItems: "flex-start" }}
      >
        <LuCalendarClock size={36} color="#6B1E2A" aria-hidden />
        <h2 className={pub.display} style={{ margin: 0, fontSize: 24 }}>
          Registration isn’t open yet
        </h2>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.55 }}>
          Online registration isn’t taking names right now. Check back soon. Admission is free, and you’ll be able to
          register yourself and your classmates here.
        </p>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.55 }}>
          Already registered? <Link to={myRegistrationPath} style={{ fontWeight: 800 }}>Open My Registration</Link>.
        </p>
        <Link to={homePath} style={{ fontWeight: 800 }}>
          <LuArrowLeft aria-hidden style={{ verticalAlign: -2 }} /> Back to home
        </Link>
      </div>
    </div>
  </>
);

/**
 * The registration wizard's frame. Web: the hero carries the step and title,
 * the form sits in a card beside a sticky progress panel. Phones: a step strip
 * with a progress bar of one part per step, the title as a ribbon, the form full width.
 * Steps can't be skipped: opening a later one goes to the first unfinished,
 * and the passes step needs a submitted registration.
 */
const RegisterLayout = () => {
  const matches = useMatches();
  const step = matches
    .map((m) => (m.handle as { step?: IRegisterStep } | undefined)?.step)
    .find(Boolean);
  const completed = useRegistrationDraftStore((state) => state.completed);
  const done = useRegistrationDraftStore((state) => state.done);
  const draft = useRegistrationDraftStore((state) => state.draft);
  const event = useEventHome();
  const site = useSite();

  if (!step) return <Outlet />;
  const isPasses = step.n === PASSES_STEP;
  if (isPasses && !done) return <Navigate to={stepPath(Math.min(completed + 1, PASSES_STEP - 1))} replace />;
  if (!isPasses && step.n > completed + 1) return <Navigate to={stepPath(completed + 1)} replace />;
  // A registration already made still shows its passes after the window closes.
  if (!isPasses && event.data && !event.data.open.registration) return <NotOpen />;

  // On the passes step every earlier step is done.
  const reached = isPasses ? PASSES_STEP : step.n;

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
              className={`${styles.segment} ${s.n < reached ? styles.segmentDone : s.n === reached ? styles.segmentCurrent : ""}`}
            />
          ))}
        </div>
      </div>
      <div className={styles.phoneTitle}>
        <h1 className={pub.ribbon.section}>{step.phoneTitle ?? step.title}</h1>
        <p className={styles.phoneHelper}>{step.helper}</p>
      </div>

      <div className={pub.container}>
        <div className={styles.grid}>
          <div className={styles.card}>{event.isLoading && !isPasses ? <Skeleton active /> : <Outlet />}</div>

          <aside className={styles.side} aria-label="Your progress">
            <h2 className={styles.sideTitle}>YOUR PROGRESS</h2>
            <ol className={styles.steps} aria-label="Registration steps">
              {REGISTER_STEPS.map((s) => {
                const state = s.n < reached ? styles.stepDone : s.n === reached ? styles.stepCurrent : "";
                return (
                  <li
                    key={s.n}
                    className={`${styles.stepItem} ${state}`}
                    aria-current={s.n === step.n ? "step" : undefined}
                  >
                    <span className={styles.stepCircle}>{s.n < reached ? "✓" : s.n}</span>
                    {s.label}
                  </li>
                );
              })}
            </ol>
            <hr className={styles.sideRule} />
            {!isPasses && step.n > 1 && (
              <>
                <section className={merchStyles.groupSummary} aria-labelledby="group-summary">
                  <h2 id="group-summary" className={styles.sideTitle} style={{ margin: 0 }}>
                    YOUR GROUP
                  </h2>
                  <div className={merchStyles.groupRow}>
                    <span>Attendees</span>
                    <strong>{draftPeople(draft).length}</strong>
                  </div>
                  <div className={merchStyles.groupRow}>
                    <span>Admission</span>
                    <strong>Free</strong>
                  </div>
                  <div className={merchStyles.groupRow}>
                    <span>Merchandise</span>
                    <strong>{formatCentavos(choicesTotal(draftMerch(draft)))}</strong>
                  </div>
                  <span className={styles.hint}>Merchandise is optional and paid separately to the committee.</span>
                </section>
                <hr className={styles.sideRule} />
              </>
            )}
            <div className={styles.sideHelp}>
              <strong>Admission is free.</strong>
              <span>Every person attending gets their own QR pass.</span>
            </div>
            {site.data && (
              <div className={styles.sideHelp}>
                <strong>Questions?</strong>
                <a href={`mailto:${site.data.contactEmail}`} style={{ fontWeight: 700 }}>
                  {site.data.contactEmail}
                </a>
              </div>
            )}
            {!isPasses && (
              <Link to={homePath} className={styles.leaveLink}>
                <LuArrowLeft aria-hidden /> Leave registration
              </Link>
            )}
          </aside>
        </div>
      </div>
    </>
  );
};

export default RegisterLayout;
