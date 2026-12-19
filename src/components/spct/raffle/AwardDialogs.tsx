import { Alert, Button, Form, Input, Modal } from "antd";
import StatusPill from "../../common/status/StatusPill";
import { useAwardDialogsHook } from "../../../hook/spct/raffle.award.hook";
import type { IAward } from "../../../models/data/spct/spct.eventday.response";
import * as rf from "../../../styles/spct/raffle.css";
import { formatCount } from "../../../utils/format.utils";
import { formatPht } from "../../../utils/spct.merch.utils";
import { AWARD_PILL, roundCode } from "../../../utils/spct.raffle.utils";

const Who = ({ a }: { a: IAward }) => (
  <>
    <h2 className={rf.dialogTitle}>{a.prize.name}</h2>
    {a.prize.sponsor && <p className={rf.dialogSub}>Sponsored by {a.prize.sponsor}</p>}
    <p style={{ margin: "0 0 4px" }}>
      <b>{a.name}</b> · Batch {a.batch}
    </p>
  </>
);

/** An award's details, the claim confirmation and the redraw, for any raffle tab. */
const AwardDialogs = () => {
  const h = useAwardDialogsHook();
  const a = h.award;
  if (!a) return null;
  const pill = AWARD_PILL[a.status];

  const other = (label: string, x: IAward | undefined, id: string) => (
    <>
      <dt>{label}</dt>
      <dd>
        {x ? (
          <Button type="link" className={rf.linkish} onClick={() => h.openOther(x)}>
            {x.name} · Batch {x.batch} · {roundCode(x.round)}
          </Button>
        ) : h.isLoadingLinks ? (
          "Loading…"
        ) : (
          `Award ${id.slice(0, 8)}`
        )}
      </dd>
    </>
  );

  return (
    <>
      <Modal
        open={h.dialog === "details"}
        title={`Award · ${roundCode(a.round)}`}
        onCancel={h.close}
        styles={{ content: h.themeVars }}
        width={520}
        footer={
          h.canAct ? (
            <>
              <Button onClick={() => h.show("redraw")} disabled={!h.drawOpen}>
                Redraw
              </Button>
              <Button type="primary" onClick={() => h.show("claim")}>
                Mark claimed
              </Button>
            </>
          ) : (
            <Button onClick={h.close}>Close</Button>
          )
        }
      >
        <Who a={a} />
        <StatusPill tone={pill.tone}>{pill.label}</StatusPill>
        <dl className={rf.facts}>
          <dt>Round</dt>
          <dd>
            <Button type="link" className={rf.linkish} onClick={h.openRound}>
              {roundCode(a.round)}
            </Button>
          </dd>
          <dt>Drawn</dt>
          <dd>{formatPht(a.drawnAt)} PHT</dd>
          {a.claimedAt && (
            <>
              <dt>Released by</dt>
              <dd>
                {a.claimedBy ?? "—"} · {formatPht(a.claimedAt)} PHT
              </dd>
            </>
          )}
          {a.redrawnAt && (
            <>
              <dt>Redrawn by</dt>
              <dd>
                {a.redrawnBy ?? "—"} · {formatPht(a.redrawnAt)} PHT
              </dd>
              <dt>Reason</dt>
              <dd>{a.reason ?? "—"}</dd>
            </>
          )}
          {a.replacedBy && other("Replaced by", h.replacement, a.replacedBy)}
          {a.replaces && other("Replacement for", h.replaced, a.replaces)}
        </dl>
        {h.canAct && !h.drawOpen && <p className={rf.note}>Draws are closed in event settings, so this result can't be redrawn now.</p>}
        {h.linksError && <Alert type="warning" showIcon message={h.linksError} />}
      </Modal>

      <Modal
        open={h.dialog === "claim"}
        title="Confirm prize pickup"
        onCancel={h.close}
        styles={{ content: h.themeVars }}
        width={480}
        footer={
          <>
            <Button onClick={h.close} disabled={h.isClaiming}>
              Cancel
            </Button>
            <Button type="primary" loading={h.isClaiming} onClick={h.confirmClaim}>
              Confirm release
            </Button>
          </>
        }
      >
        <Who a={a} />
        <p className={rf.dialogSub}>
          {roundCode(a.round)} · drawn {formatPht(a.drawnAt)} PHT
        </p>
        <p className={rf.note}>
          Verify the winner&rsquo;s pass before releasing the prize. Recorded by {h.actor}.
        </p>
        {h.error && <Alert type="error" showIcon message={h.error} />}
      </Modal>

      <Modal
        open={h.dialog === "redraw"}
        title="Replace absent winner"
        onCancel={h.close}
        styles={{ content: h.themeVars }}
        width={520}
        footer={
          <>
            <Button onClick={h.close} disabled={h.isRedrawing}>
              Cancel
            </Button>
            <Button type="primary" loading={h.isRedrawing} onClick={h.confirmRedraw} disabled={!h.drawOpen}>
              Confirm redraw
            </Button>
          </>
        }
      >
        <h2 className={rf.dialogTitle}>{a.name}</h2>
        <p className={rf.dialogSub}>
          {a.prize.name} · {h.eligible === undefined ? "…" : formatCount(h.eligible)} eligible{" "}
          {h.eligible === 1 ? "replacement" : "replacements"} · {h.rule}
        </p>
        <p className={rf.note}>The original selection stays in history. Repeat eligibility follows event settings.</p>
        {!h.drawOpen && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="Draws are closed in event settings." />}
        <Form layout="vertical" requiredMark={false} onFinish={h.confirmRedraw}>
          <Form.Item
            label="Reason"
            validateStatus={h.reasonError ? "error" : undefined}
            help={h.reasonError}
            style={{ marginBottom: 12 }}
          >
            <Input
              aria-label="Reason"
              maxLength={150}
              showCount
              placeholder="e.g. Absent after final call"
              value={h.reason}
              onChange={(e) => h.setReason(e.target.value)}
              autoFocus
            />
          </Form.Item>
        </Form>
        {h.error && <Alert type="error" showIcon message={h.error} />}
      </Modal>
    </>
  );
};

export default AwardDialogs;
