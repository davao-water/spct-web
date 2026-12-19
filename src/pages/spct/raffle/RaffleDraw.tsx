import { Alert, Button, Modal, Select, Skeleton } from "antd";
import { LuPresentation, LuSparkles } from "react-icons/lu";
import StatusPill from "../../../components/common/status/StatusPill";
import RafflePresentation from "../../../components/spct/raffle/RafflePresentation";
import RaffleTop from "../../../components/spct/raffle/RaffleTop";
import { useRaffleDrawHook } from "../../../hook/spct/raffle.draw.hook";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as rf from "../../../styles/spct/raffle.css";
import { formatCount } from "../../../utils/format.utils";
import { AWARD_PILL } from "../../../utils/spct.raffle.utils";

/** Raffle · Draw: the prize poster, the set-up card and the latest result. */
const RaffleDraw = () => {
  const h = useRaffleDrawHook();
  const p = h.prize;

  return (
    <>
      <RaffleTop />

      {h.loadError && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.loadError} action={<Button size="small" onClick={h.retry}>Try again</Button>} />
      )}

      <div className={rf.layout}>
        <section className={rf.poster} aria-label="Prize poster">
          <div className={rf.overline}>{h.overline}</div>
          <div className={rf.star} aria-hidden>
            ✦
          </div>
          {p ? (
            <>
              <small className={rf.posterCategory}>{p.category ?? "Prize"}</small>
              <h2 className={rf.posterTitle}>{p.name}</h2>
              {p.sponsor && (
                <p className={rf.posterSponsor}>
                  Sponsored by <b>{p.sponsor}</b>
                </p>
              )}
            </>
          ) : (
            <h2 className={rf.posterTitle}>{h.isLoading ? "…" : "No prizes yet"}</h2>
          )}
          <Button className={rf.stageButton} icon={<LuPresentation aria-hidden />} onClick={h.openStage} disabled={!p}>
            Open presentation
          </Button>
        </section>

        <section className={`${card} ${rf.setup}`} aria-labelledby="rf-setup">
          <h2 id="rf-setup" className={rf.setupTitle}>
            Set up the draw
          </h2>
          {h.isLoading ? (
            <Skeleton active title={false} paragraph={{ rows: 5 }} />
          ) : (
            <>
              <label className={rf.field}>
                Prize
                <Select
                  aria-label="Prize"
                  value={p?.id}
                  options={h.prizeOptions}
                  onChange={h.choosePrize}
                  placeholder="No prizes yet"
                  notFoundContent="No prizes yet. Use Add prize."
                />
              </label>
              {p && (
                <div className={rf.leftRow}>
                  <b>
                    {formatCount(p.remaining)} of {formatCount(p.qty)} left
                  </b>
                  <Button type="link" className={rf.linkish} onClick={h.editPrize}>
                    Edit prize
                  </Button>
                </div>
              )}
              <label className={rf.field}>
                Winners this round
                <Select aria-label="Winners this round" value={h.count} options={h.countOptions} onChange={h.setCount} disabled={!!h.problem} />
              </label>
              {h.problem ? (
                <p className={rf.setupProblem} role="status">
                  {h.problem}
                </p>
              ) : (
                <p className={rf.setupNote}>
                  {h.note} {formatCount(h.eligible)} eligible · {h.rule}.
                </p>
              )}
              {h.problem ? (
                h.drawOpen && (
                  <Button block onClick={h.reviewPrizes}>
                    Review prizes
                  </Button>
                )
              ) : (
                h.canDraw && (
                  <Button type="primary" block size="large" icon={<LuSparkles aria-hidden />} onClick={h.openConfirm}>
                    {h.drawLabel}
                  </Button>
                )
              )}
            </>
          )}
        </section>
      </div>

      <section className={card} aria-labelledby="rf-latest">
        <div className={cms.cardHead}>
          <h2 id="rf-latest" className={cms.cardTitle}>
            Latest result {h.latest && <span className={cms.cardNote}>· {h.latest.code}</span>}
          </h2>
          <Button type="link" onClick={h.goHistory}>
            Draw history →
          </Button>
        </div>
        <div className={cms.cardBody}>
          {h.latest ? (
            <>
              <ul className={rf.rows}>
                {h.latest.winners.map((w) => (
                  <li key={w.id} className={rf.row}>
                    <span className={rf.rowMain}>
                      <span className={rf.rowName}>
                        {w.name} · {w.batch}
                      </span>
                      <span className={rf.rowSub}>{w.prize.name}</span>
                    </span>
                    <Button type="link" className={rf.linkish} onClick={() => h.openAward(w)} aria-label={`View award for ${w.name}`}>
                      <StatusPill tone={AWARD_PILL[w.status].tone}>{AWARD_PILL[w.status].label}</StatusPill> →
                    </Button>
                  </li>
                ))}
              </ul>
              <div className={rf.cardActions}>
                <Button icon={<LuPresentation aria-hidden />} onClick={h.presentLatest}>
                  Present winners
                </Button>
              </div>
            </>
          ) : (
            <p className={cms.muted} style={{ margin: 0 }}>
              Confirmed winners will appear here.
            </p>
          )}
        </div>
      </section>

      <Modal
        open={h.confirming}
        title="Confirm draw"
        onCancel={h.closeConfirm}
        styles={{ content: h.themeVars }}
        width={480}
        maskClosable={!h.isDrawing}
        footer={
          <>
            <Button onClick={h.closeConfirm} disabled={h.isDrawing}>
              Cancel
            </Button>
            <Button type="primary" loading={h.isDrawing} onClick={h.start} disabled={!!h.problem}>
              Confirm &amp; reveal
            </Button>
          </>
        }
      >
        <h2 className={rf.dialogTitle}>{p?.name}</h2>
        <p style={{ margin: "0 0 4px" }}>{h.confirmText}</p>
        <p className={rf.dialogSub}>{h.rule}</p>
        {h.problem && <Alert type="warning" showIcon style={{ marginBottom: 8 }} message={h.problem} />}
        {h.error && <Alert type="error" showIcon message={h.error} role="alert" />}
      </Modal>

      <RafflePresentation
        open={h.staging}
        revealKey="preview"
        overline={h.overline}
        kicker={p?.category ?? "Raffle"}
        title={p?.name ?? ""}
        sponsor={p?.sponsor ?? null}
        preview={h.canDraw ? h.stagePreview : { ...h.stagePreview, problem: "Only the raffle desk can draw." }}
        onExit={h.closeStage}
      />
    </>
  );
};

export default RaffleDraw;
