import { Alert, Button } from "antd";
import { LuPlus } from "react-icons/lu";
import PageHeader from "../../common/page/PageHeader";
import AwardDialogs from "./AwardDialogs";
import PrizeModal from "./PrizeModal";
import RafflePresentation from "./RafflePresentation";
import RoundDialog from "./RoundDialog";
import { usePresentationHostHook } from "../../../hook/spct/raffle.presentation.hook";
import { useRaffleTopHook } from "../../../hook/spct/raffle.top.hook";
import * as stat from "../../../styles/dashboard/dashboard.css";
import * as merch from "../../../styles/spct/merch.css";

/** The presentation opened from any tab (a result just drawn, or a stored round replayed). */
const PresentationHost = () => {
  const h = usePresentationHostHook();
  return (
    <RafflePresentation
      open={h.open}
      revealKey={h.revealKey}
      overline={h.overline}
      kicker={h.kicker}
      title={h.title}
      sponsor={h.sponsor}
      winners={h.winners}
      superseded={h.superseded}
      animate={h.animate}
      loading={h.loading}
      error={h.error}
      onExit={h.exit}
    />
  );
};

/**
 * The head of every raffle tab: title and tabs, the four cards, the notices that stop a draw,
 * and the dialogs any tab can open (prize editor, award, round, presentation).
 */
const RaffleTop = () => {
  const h = useRaffleTopHook();

  return (
    <>
      <PageHeader
        subtitle="Winners are drawn on the server from the stored eligible list"
        actions={
          h.canEdit && (
            <Button type="primary" icon={<LuPlus />} onClick={h.addPrize}>
              Add prize
            </Button>
          )
        }
      />

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={h.error}
          action={<Button size="small" onClick={h.retry}>Try again</Button>}
        />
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

      {h.drawOpen === false && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Draws are closed in event settings"
          description="Nobody can be drawn or redrawn until an administrator opens draws. Prizes, winners and pickups stay available."
        />
      )}

      {h.pendingDuplicates > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={`${h.pendingDuplicates} possible duplicate ${h.pendingDuplicates === 1 ? "registration is" : "registrations are"} unresolved`}
          description={
            <>
              Both people in each pair are held out of draws until the pair is resolved.{" "}
              {h.canReviewDuplicates && (
                <Button type="link" style={{ padding: 0, height: "auto" }} onClick={h.reviewDuplicates}>
                  Review in Registrations › Duplicates
                </Button>
              )}
            </>
          }
        />
      )}

      <PrizeModal />
      <AwardDialogs />
      <RoundDialog />
      <PresentationHost />
    </>
  );
};

export default RaffleTop;
