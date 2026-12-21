import { Alert, Button } from "antd";
import { LuMailPlus } from "react-icons/lu";
import PageHeader from "../../common/page/PageHeader";
import { useCommTopHook } from "../../../hook/spct/comm.top.hook";
import * as stat from "../../../styles/dashboard/dashboard.css";
import * as merch from "../../../styles/spct/merch.css";

/** The head of every communications tab: title and tabs, and the message counts. */
const CommTop = ({ showCompose = true }: { showCompose?: boolean }) => {
  const h = useCommTopHook();

  return (
    <>
      <PageHeader
        subtitle="Personalized email to Petreans. Every message is reviewed before it goes out; a background service sends it."
        actions={
          showCompose && (
            <Button type="primary" icon={<LuMailPlus />} onClick={h.compose}>
              New email
            </Button>
          )
        }
      />

      {h.error && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.error} action={<Button size="small" onClick={h.retry}>Try again</Button>} />
      )}

      <div className={merch.metrics}>
        {h.metrics.map((m) => (
          <button key={m.key} type="button" className={merch.metricLink} onClick={m.go}>
            <span className={stat.statTitle}>{m.title}</span>
            <span className={stat.statValue}>{m.value}</span>
            <span className={stat.statFoot}>{m.foot}</span>
          </button>
        ))}
      </div>
    </>
  );
};

export default CommTop;
