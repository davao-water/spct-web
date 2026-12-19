import { Alert, Button, Modal, Skeleton } from "antd";
import StatusPill from "../../common/status/StatusPill";
import { useRoundDialogHook } from "../../../hook/spct/raffle.award.hook";
import * as rf from "../../../styles/spct/raffle.css";
import { formatCount } from "../../../utils/format.utils";
import { formatPht } from "../../../utils/spct.merch.utils";
import { AWARD_PILL, ruleText } from "../../../utils/spct.raffle.utils";

/** One round from Draw history: the rules frozen with it, the redraw reason, and its winners now. */
const RoundDialog = () => {
  const h = useRoundDialogHook();
  const d = h.draw;

  return (
    <Modal
      open={h.open}
      title={d?.code ?? "Round"}
      onCancel={h.close}
      styles={{ content: h.themeVars }}
      width={540}
      footer={
        <>
          <Button onClick={h.close}>Close</Button>
          <Button type="primary" disabled={!d} onClick={h.presentCurrent}>
            Present current winners
          </Button>
        </>
      }
    >
      {h.error ? (
        <Alert type="error" showIcon message={h.error} action={<Button size="small" onClick={h.retry}>Try again</Button>} />
      ) : !d ? (
        <Skeleton active title={false} paragraph={{ rows: 5 }} />
      ) : (
        <>
          <h2 className={rf.dialogTitle}>{d.prize.name}</h2>
          <p className={rf.dialogSub}>
            {[d.prize.category, d.prize.sponsor && `Sponsored by ${d.prize.sponsor}`].filter(Boolean).join(" · ")}
          </p>
          <dl className={rf.facts}>
            <dt>Rules</dt>
            <dd>{ruleText(d.rules)}</dd>
            <dt>Eligible</dt>
            <dd>{formatCount(d.eligible)} at the time of the draw</dd>
            <dt>Drawn by</dt>
            <dd>
              {d.drawnBy} · {formatPht(d.drawnAt)} PHT
            </dd>
            {d.reason && (
              <>
                <dt>Redraw</dt>
                <dd>{d.reason}</dd>
              </>
            )}
          </dl>
          <p className={rf.note}>These rules were stored with the round. Later changes to eligibility don&rsquo;t alter it.</p>
          <ul className={rf.rows} aria-label="Winners">
            {d.winners.map((w) => (
              <li key={w.id} className={rf.row}>
                <span className={rf.rowMain}>
                  <span className={rf.rowName}>{w.name}</span>
                  <span className={rf.rowSub}>Batch {w.batch}</span>
                </span>
                <Button type="link" className={rf.linkish} onClick={() => h.openAward(w)} aria-label={`View award for ${w.name}`}>
                  <StatusPill tone={AWARD_PILL[w.status].tone}>{AWARD_PILL[w.status].label}</StatusPill>
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
};

export default RoundDialog;
