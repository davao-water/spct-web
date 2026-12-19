import { Button, Skeleton } from "antd";
import StatusPill from "../../../components/common/status/StatusPill";
import EventDayTop from "../../../components/spct/eventday/EventDayTop";
import { useEventDayReadinessHook } from "../../../hook/spct/eventday.readiness.hook";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as ed from "../../../styles/spct/eventday.css";
import { formatPht } from "../../../utils/spct.merch.utils";

/** Event day · Readiness: the opening checklist, confirmed team by team. */
const EventDayReadiness = () => {
  const h = useEventDayReadinessHook();

  return (
    <>
      <EventDayTop />

      <section className={card} aria-labelledby="ed-checks">
        <div className={cms.cardHead}>
          <h2 id="ed-checks" className={cms.cardTitle}>
            Opening checklist
          </h2>
          {!h.isFirstLoad && (
            <StatusPill tone={h.done === h.checks.length ? "success" : "neutral"}>{`${h.done} of ${h.checks.length} complete`}</StatusPill>
          )}
        </div>
        <p className={ed.intro}>Confirm each item with its team. Your name and time are recorded.</p>
        {h.isFirstLoad ? (
          <div className={cms.cardBody}>
            <Skeleton active title={false} paragraph={{ rows: 8 }} />
          </div>
        ) : (
          <ul className={ed.lines} style={{ paddingBottom: 8 }}>
            {h.checks.map((c) => (
              <li key={c.key} className={ed.line}>
                <span className={ed.lineMain}>
                  <span className={ed.lineTitle}>{c.team}</span>
                  <span className={ed.lineText}>{c.text}</span>
                  {c.done && c.by && c.at && (
                    <span className={ed.lineSub}>
                      {c.by} · {formatPht(c.at)} PHT
                    </span>
                  )}
                  {!c.done && c.at && (
                    <span className={ed.lineSub}>
                      Reopened by {c.by} · {formatPht(c.at)} PHT
                    </span>
                  )}
                </span>
                <span className={ed.lineEnd}>
                  <StatusPill tone={c.done ? "success" : "neutral"}>{c.done ? "Done" : "Open"}</StatusPill>
                  {h.canConfirm && (
                    <Button
                      type={c.done ? "link" : "default"}
                      loading={h.busyKey === c.key}
                      onClick={() => h.toggle(c)}
                      aria-label={`${c.done ? "Reopen" : "Confirm"} ${c.team} check`}
                    >
                      {c.done ? "Reopen" : "Confirm"}
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
};

export default EventDayReadiness;
