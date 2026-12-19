import { Alert, Button } from "antd";
import { LuTriangleAlert } from "react-icons/lu";
import PageHeader from "../../common/page/PageHeader";
import IncidentModal from "./IncidentModal";
import StationModal from "./StationModal";
import { useEventDayTopHook } from "../../../hook/spct/eventday.top.hook";
import * as stat from "../../../styles/dashboard/dashboard.css";
import * as ed from "../../../styles/spct/eventday.css";
import * as merch from "../../../styles/spct/merch.css";
import { card } from "../../../styles/common/surface.css";

/**
 * The head of every event-day tab: title and tabs, the operations banner, four cards, and the
 * incident and station dialogs any tab can open.
 */
const EventDayTop = () => {
  const h = useEventDayTopHook();

  return (
    <>
      <PageHeader
        subtitle={h.venue ? `Coordinate the event team at ${h.venue}.` : "Coordinate the event team."}
        actions={
          h.canLog && (
            <Button type="primary" icon={<LuTriangleAlert />} onClick={h.logIncident}>
              Log incident
            </Button>
          )
        }
      />

      {h.error && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.error} action={<Button size="small" onClick={h.retry}>Try again</Button>} />
      )}

      <section className={ed.banner} aria-label="Operations status">
        <div>
          <span className={ed.bannerKicker}>Event day{h.date ? ` · ${h.date} · PHT` : ""}</span>
          <h2 className={ed.bannerTitle}>Normal operations</h2>
          <span className={ed.bannerText}>Station updates are manual: readiness is what staff report.</span>
        </div>
      </section>

      <div className={merch.metrics}>
        {h.metrics.map((m) =>
          m.go ? (
            <button key={m.key} type="button" className={merch.metricLink} onClick={m.go}>
              <span className={stat.statTitle}>{m.title}</span>
              <span className={stat.statValue}>{m.value}</span>
              <span className={stat.statFoot}>{m.foot}</span>
            </button>
          ) : (
            <div key={m.key} className={`${card} ${stat.stat}`}>
              <span className={stat.statTitle}>{m.title}</span>
              <span className={stat.statValue}>{m.value}</span>
              <span className={stat.statFoot}>{m.foot}</span>
            </div>
          ),
        )}
      </div>

      <IncidentModal />
      <StationModal />
    </>
  );
};

export default EventDayTop;
