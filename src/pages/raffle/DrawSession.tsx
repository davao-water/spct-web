import { Alert, Button, Input, Modal, Popconfirm, Skeleton, Switch, Table, Tooltip } from "antd";
import { LuShuffle } from "react-icons/lu";
import { Link } from "react-router";
import PageHeader from "../../components/common/page/PageHeader";
import StatusPill from "../../components/common/status/StatusPill";
import { useDrawSessionHook } from "../../hook/raffle/draw.session.hook";
import { DRAW_STATUS, shortReference, tierLabel } from "../../hook/raffle/raffle.common.hook";
import type { IRaffleDrawResponse } from "../../models/data/raffle/raffle.response";
import { rafflePrizesPath } from "../../routes/common/main.route";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as stat from "../../styles/dashboard/dashboard.css";
import * as styles from "../../styles/raffle/raffle.css";
import { getApiErrorMessage } from "../../utils/error.utils";
import { formatClock, formatCount } from "../../utils/format.utils";

const SESSION_STATUS = {
  not_started: { tone: "neutral", label: "Not started" },
  live: { tone: "brand", label: "Live" },
  paused: { tone: "warning", label: "Paused" },
  ended: { tone: "neutral", label: "Ended" },
} as const;

const DISPLAY = { connected: "Connected", disconnected: "Not connected", idle_screen: "Showing the idle screen" };

/** Raffle Control · Draw session. */
const DrawSession = () => {
  const h = useDrawSessionHook();
  const d = h.data;
  const prize = h.prize;
  const shown = h.onDisplay;
  const ruleLine = d
    ? ["Checked in", d.rules.requirePaymentVerified && "Paid", d.rules.guestsEligible && "Guests eligible", "Previous winners excluded"]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <>
      <PageHeader
        subtitle={h.subtitle}
        actions={d && <StatusPill tone={SESSION_STATUS[d.status].tone}>{SESSION_STATUS[d.status].label}</StatusPill>}
      />

      {h.error != null && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={getApiErrorMessage(h.error, "The draw session didn’t load.")}
          action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
        />
      )}

      <div className={stat.stats}>
        <section className={`${card} ${stat.stat}`}>
          <h2 className={stat.statTitle}>Eligible pool</h2>
          <span className={stat.statValue}>{d ? formatCount(h.stats.pool) : "—"}</span>
        </section>
        <section className={`${card} ${stat.stat}`}>
          <h2 className={stat.statTitle}>Draws done</h2>
          <span className={stat.statValue}>
            {d ? formatCount(h.stats.drawn) : "—"} <span className={stat.statUnit}>of {formatCount(h.stats.units)}</span>
          </span>
        </section>
        <section className={`${card} ${stat.stat}`}>
          <h2 className={stat.statTitle}>Confirmed winners</h2>
          <span className={stat.statValue}>{d ? formatCount(h.stats.confirmed) : "—"}</span>
        </section>
        <section className={`${card} ${stat.stat}`}>
          <h2 className={stat.statTitle}>Redrawn</h2>
          <span className={stat.statValue}>{d ? formatCount(h.stats.redrawn) : "—"}</span>
          {h.stats.lastRedrawReason && <span className={stat.statFoot}>{h.stats.lastRedrawReason}</span>}
        </section>
      </div>

      <div className={cms.split}>
        <div className={cms.stack}>
          <section className={card} aria-label="Draw">
            {h.isLoading && <Skeleton active style={{ padding: 20 }} />}
            {d && (
              <div className={styles.stage}>
                <div className={styles.stageHead}>
                  <div>
                    <h2 className={styles.stagePrize}>{prize?.name ?? "No prizes yet"}</h2>
                    {prize && (
                      <p className={styles.stageMeta}>
                        {tierLabel(prize.tier)} prize
                        {prize.sponsor && ` · Sponsor: ${prize.sponsor}`} · {formatCount(prize.quantity - prize.drawn)} of{" "}
                        {formatCount(prize.quantity)} left
                      </p>
                    )}
                  </div>
                  <div className={styles.pool}>
                    <span className={styles.poolValue}>{formatCount(d.pool)}</span>
                    <span className={cms.muted}>eligible participants</span>
                  </div>
                </div>
                <span className={cms.hint}>{ruleLine}</span>

                {shown ? (
                  <div className={styles.winner} aria-live="polite">
                    <span className={styles.winnerLabel}>Draw {shown.drawNo} result · awaiting confirmation</span>
                    <h3 className={styles.winnerName}>
                      {shown.winnerName} <span className={cms.muted}>· Batch {shown.batch}</span>
                    </h3>
                    {shown.guestOf && <span className={cms.muted}>Guest of {shown.guestOf}</span>}
                    <dl className={styles.winnerFacts}>
                      <div>
                        <dt className={styles.factLabel}>Registration</dt>
                        <dd className={styles.factValue}>{shortReference(shown.referenceNo)}</dd>
                      </div>
                      <div>
                        <dt className={styles.factLabel}>Time</dt>
                        <dd className={styles.factValue}>{formatClock(shown.drawnAt)}</dd>
                      </div>
                      <div>
                        <dt className={styles.factLabel}>Pool</dt>
                        <dd className={styles.factValue}>{formatCount(shown.poolSize)}</dd>
                      </div>
                      <div>
                        <dt className={styles.factLabel}>Operator</dt>
                        <dd className={styles.factValue}>{shown.operator ?? "—"}</dd>
                      </div>
                    </dl>
                    <div className={styles.actions}>
                      <Button type="primary" onClick={() => h.confirm(shown.id)} loading={h.isConfirming}>
                        Confirm winner
                      </Button>
                      <Button onClick={() => h.openRedraw(shown.id)}>Redraw</Button>
                    </div>
                  </div>
                ) : (
                  <div className={styles.actions} style={{ alignItems: "center" }}>
                    <Button
                      type="primary"
                      size="large"
                      icon={<LuShuffle />}
                      onClick={h.runDraw}
                      loading={h.isDrawing}
                      disabled={!h.canDraw}
                    >
                      Start draw
                    </Button>
                    <span className={cms.muted}>{h.drawHint}</span>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className={`${card} ${cms.tableCard}`} aria-label="Draw history">
            <div className={cms.cardHead}>
              <h2 className={cms.cardTitle}>Draw history</h2>
            </div>
            <Table<IRaffleDrawResponse>
              rowKey="id"
              dataSource={h.draws}
              loading={h.isLoading}
              pagination={h.draws.length > 10 ? { pageSize: 10, showSizeChanger: false } : false}
              scroll={{ x: 900 }}
              locale={{ emptyText: "No draws yet." }}
              columns={[
                { title: "Draw", dataIndex: "drawNo", width: 64 },
                { title: "Prize", dataIndex: "prizeName", width: 150 },
                {
                  title: "Winner",
                  key: "winner",
                  render: (_, x) => (
                    <span className={cms.strong}>
                      {x.winnerName}
                      <span className={cms.sub}>
                        {[`Batch ${x.batch}`, shortReference(x.referenceNo), x.guestOf && `Guest of ${x.guestOf}`]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  ),
                },
                { title: "Time", dataIndex: "drawnAt", width: 90, render: (v: string) => formatClock(v) },
                { title: "Pool", dataIndex: "poolSize", width: 72, align: "right", render: (v: number) => formatCount(v) },
                {
                  title: "Status",
                  dataIndex: "status",
                  width: 124,
                  render: (v: IRaffleDrawResponse["status"]) => (
                    <StatusPill tone={DRAW_STATUS[v].tone}>{DRAW_STATUS[v].label}</StatusPill>
                  ),
                },
                {
                  title: "Redraw reason",
                  key: "reason",
                  width: 150,
                  render: (_, x) =>
                    x.redrawReason ?? (x.replacesDrawNo ? `Replaced draw ${x.replacesDrawNo}` : <span className={cms.muted}>—</span>),
                },
                {
                  title: <span className={cms.muted}>Undo</span>,
                  key: "undo",
                  width: 72,
                  align: "right",
                  render: (_, x) =>
                    x.status !== "redrawn" && (
                      <Popconfirm
                        title={`Undo draw ${x.drawNo}?`}
                        description={`${x.winnerName} goes back into the pool and the ${x.prizeName} back to the prize list.`}
                        okText="Undo draw"
                        okButtonProps={{ danger: true }}
                        onConfirm={() => h.undo(x.id)}
                      >
                        <Button size="small" type="link" danger>
                          Undo
                        </Button>
                      </Popconfirm>
                    ),
                },
              ]}
            />
          </section>
        </div>

        <div className={cms.stack}>
          <section className={card} aria-label="Prizes in draw order">
            <div className={cms.cardHead}>
              <h2 className={cms.cardTitle}>Prizes · draw order</h2>
              <Link to={rafflePrizesPath}>Manage prizes</Link>
            </div>
            {d && h.prizes.length === 0 && <p className={cms.empty}>No prizes yet.</p>}
            {h.prizes.map((p) => (
              <Tooltip key={p.id} title={shown ? "Confirm or redraw the winner on display first" : undefined} placement="left">
                <button
                  type="button"
                  className={`${styles.prizeItem} ${p.id === prize?.id ? styles.prizeItemActive : ""}`}
                  onClick={() => h.choosePrize(p.id)}
                  disabled={shown != null}
                  aria-pressed={p.id === prize?.id}
                >
                  <span className={styles.prizeName}>
                    {p.order} · {p.name}
                  </span>
                  {p.drawn >= p.quantity && <StatusPill tone="success">Done</StatusPill>}
                  <span className={styles.prizeCount}>
                    {formatCount(p.drawn)} of {formatCount(p.quantity)}
                  </span>
                </button>
              </Tooltip>
            ))}
          </section>

          <section className={card} aria-label="Eligibility rules">
            <div className={cms.cardHead}>
              <h2 className={cms.cardTitle}>Eligibility rules</h2>
            </div>
            {d && (
              <>
                <div className={cms.toggleRow}>
                  <span className={cms.toggleText}>
                    <span className={cms.strong}>Must be checked in</span>
                    <span className={cms.sub}>Always on: only people at the event can win</span>
                  </span>
                  <Switch checked disabled aria-label="Must be checked in" />
                </div>
                <div className={cms.toggleRow}>
                  <span className={cms.toggleText}>
                    <span className={cms.strong}>Payment verified</span>
                  </span>
                  <Switch
                    checked={d.rules.requirePaymentVerified}
                    loading={h.isSavingRules}
                    onChange={(on) => h.setRule("requirePaymentVerified", on)}
                    aria-label="Payment verified"
                  />
                </div>
                <div className={cms.toggleRow}>
                  <span className={cms.toggleText}>
                    <span className={cms.strong}>Guests are eligible</span>
                    <span className={cms.sub}>Guests of eligible alumni join the pool</span>
                  </span>
                  <Switch
                    checked={d.rules.guestsEligible}
                    loading={h.isSavingRules}
                    onChange={(on) => h.setRule("guestsEligible", on)}
                    aria-label="Guests are eligible"
                  />
                </div>
                <div className={cms.toggleRow}>
                  <span className={cms.toggleText}>
                    <span className={cms.strong}>Exclude previous winners</span>
                    <span className={cms.sub}>One prize per person</span>
                  </span>
                  <Switch checked disabled aria-label="Exclude previous winners" />
                </div>
              </>
            )}
          </section>

          <section className={card} aria-label="Session">
            <div className={cms.cardHead}>
              <h2 className={cms.cardTitle}>Session</h2>
            </div>
            {d && (
              <>
                <div className={styles.sessionRow}>
                  <span className={cms.muted}>Raffle operator</span>
                  <span className={cms.strong}>{d.operator ?? "Not assigned"}</span>
                </div>
                <div className={styles.sessionRow}>
                  <span className={cms.muted}>Projector display</span>
                  {d.display === "connected" ? (
                    <StatusPill tone="success">{DISPLAY[d.display]}</StatusPill>
                  ) : (
                    <StatusPill tone="neutral">{DISPLAY[d.display]}</StatusPill>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      <Modal
        open={h.redrawing != null}
        title="Redraw this prize"
        okText="Redraw"
        onOk={h.submitRedraw}
        okButtonProps={{ disabled: !h.redrawReason.trim() }}
        onCancel={h.closeRedraw}
        confirmLoading={h.isRedrawing}
        style={h.themeVars}
        width={420}
        destroyOnHidden
      >
        <label className={cms.field}>
          <span className={cms.label}>Reason</span>
          <Input
            value={h.redrawReason}
            onChange={(e) => h.setRedrawReason(e.target.value)}
            onPressEnter={h.submitRedraw}
            maxLength={120}
            autoFocus
          />
          <span className={cms.hint}>This pick is set aside and someone new is drawn for the same prize.</span>
        </label>
      </Modal>
    </>
  );
};

export default DrawSession;
