import { Button, Skeleton } from "antd";
import StatusPill from "../../../components/common/status/StatusPill";
import EventDayTop from "../../../components/spct/eventday/EventDayTop";
import { useEventDayOverviewHook } from "../../../hook/spct/eventday.overview.hook";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as ed from "../../../styles/spct/eventday.css";
import { priorityTone, stationTone } from "../../../utils/spct.eventday.utils";
import { formatPht } from "../../../utils/spct.merch.utils";

/** Event day · Overview: station status, the event desk and open incidents. */
const EventDayOverview = () => {
  const h = useEventDayOverviewHook();

  return (
    <>
      <EventDayTop />

      <div className={ed.split}>
        <section className={card} aria-labelledby="ed-stations">
          <div className={cms.cardHead}>
            <h2 id="ed-stations" className={cms.cardTitle}>
              Station status
            </h2>
            {h.hasData && <StatusPill tone={h.ready === h.stations.length ? "success" : "neutral"}>{`${h.ready} of ${h.stations.length} ready`}</StatusPill>}
          </div>
          {h.isFirstLoad ? (
            <div className={cms.cardBody}>
              <Skeleton active title={false} paragraph={{ rows: 7 }} />
            </div>
          ) : (
            <ul className={ed.lines}>
              {h.stations.map((s) => (
                <li key={s.id} className={ed.line}>
                  <span className={ed.lineMain}>
                    <span className={ed.lineTitle}>{s.label}</span>
                    <span className={ed.lineSub}>
                      {s.lead ?? "Assign a lead"}
                      {s.updatedAt ? ` · ${formatPht(s.updatedAt)} PHT` : ""}
                    </span>
                  </span>
                  <span className={ed.lineEnd}>
                    <StatusPill tone={stationTone(s.status)}>{s.status}</StatusPill>
                    {h.canUpdate && (
                      <Button type="link" onClick={() => h.updateStation(s.id)} aria-label={`Update ${s.label}`}>
                        Update
                      </Button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className={ed.stack}>
          <section className={card} aria-labelledby="ed-desk">
            <div className={cms.cardHead}>
              <h2 id="ed-desk" className={cms.cardTitle}>
                Event desk
              </h2>
            </div>
            {h.isFirstLoad ? (
              <div className={cms.cardBody}>
                <Skeleton active title={false} paragraph={{ rows: 4 }} />
              </div>
            ) : (
              <ul className={ed.lines}>
                {h.desk.map((d) => (
                  <li key={d.key} className={ed.line}>
                    <span className={ed.lineMain}>{d.label}</span>
                    <span className={ed.lineEnd}>
                      {d.go ? (
                        <Button type="link" onClick={d.go} style={{ paddingInline: 0 }}>
                          {d.value} →
                        </Button>
                      ) : (
                        <b>{d.value}</b>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={card} aria-labelledby="ed-open">
            <div className={cms.cardHead}>
              <h2 id="ed-open" className={cms.cardTitle}>
                Open incidents
              </h2>
            </div>
            {h.isFirstLoad ? (
              <div className={cms.cardBody}>
                <Skeleton active title={false} paragraph={{ rows: 3 }} />
              </div>
            ) : h.incidents.length ? (
              <ul className={ed.lines}>
                {h.incidents.map((c) => (
                  <li key={c.id} className={ed.line}>
                    <span className={ed.lineMain}>
                      <span className={ed.lineTitle}>{c.title}</span>
                      <span className={ed.lineSub}>
                        {c.station ?? "Venue"} · {c.ownerLabel} · {c.status}
                      </span>
                    </span>
                    <span className={ed.lineEnd}>
                      <StatusPill tone={priorityTone(c.priority)}>{c.priority ?? "Normal"}</StatusPill>
                      <Button type="link" onClick={() => h.review(c.id)} aria-label={`Review ${c.title}`}>
                        Review
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={ed.empty}>No open incidents. Log an issue to assign a follow-up.</p>
            )}
            <div className={ed.cardFoot}>
              <Button type="link" onClick={h.goIncidents} style={{ paddingInline: 0 }}>
                {h.moreIncidents ? `${h.moreIncidents} more · ` : ""}Incident register →
              </Button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
};

export default EventDayOverview;
