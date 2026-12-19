import { useRef } from "react";
import { Alert, Button, Checkbox, Form, Input, Select, Skeleton, type InputRef } from "antd";
import { LuChevronLeft, LuChevronRight, LuEye, LuEyeOff, LuMaximize, LuMonitorSmartphone, LuPause, LuPlay } from "react-icons/lu";
import PageHeader from "../../../components/common/page/PageHeader";
import LiveSlides from "../../../components/spct/display/LiveSlides";
import AudienceOverlay from "../../../components/spct/monitor/AudienceOverlay";
import VenueScreens from "../../../components/spct/monitor/VenueScreens";
import { useLiveMonitorHook, type IDisplayForm } from "../../../hook/spct/live.monitor.hook";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as stat from "../../../styles/dashboard/dashboard.css";
import * as merch from "../../../styles/spct/merch.css";
import * as m from "../../../styles/spct/monitor.css";
import * as styles from "../../../styles/spct/staff.css";
import { formatCount } from "../../../utils/format.utils";
import { SLIDE_SECONDS } from "../../../utils/spct.display.utils";
import { formatPhtClock } from "../../../utils/spct.merch.utils";

const SECONDS_OPTIONS = SLIDE_SECONDS.map((n) => ({ value: n, label: `${n} seconds` }));

/** Live event monitor (v29 `livePanel`): what the venue screens show, and the controls for it. */
const LiveMonitor = () => {
  const h = useLiveMonitorHook();
  const labelRef = useRef<InputRef>(null);

  const pairAScreen = () => {
    labelRef.current?.focus({ cursor: "end" });
    labelRef.current?.input?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  if (h.forbidden) {
    return (
      <>
        <PageHeader subtitle="Manage the audience display" />
        <Alert type="error" showIcon message="You don't have access to the live monitor." description="Ask an event administrator for the monitor permission." />
      </>
    );
  }

  const controlTools = (
    <>
      <Button icon={<LuChevronLeft />} onClick={h.previous} disabled={!h.canControl || h.isUpdating}>
        Previous
      </Button>
      <Button type="primary" icon={h.cycle ? <LuPause /> : <LuPlay />} onClick={h.toggleCycle} disabled={!h.canControl || h.isUpdating}>
        {h.cycle ? "Pause rotation" : "Start rotation"}
      </Button>
      <Button onClick={h.next} disabled={!h.canControl || h.isUpdating}>
        Next <LuChevronRight aria-hidden style={{ verticalAlign: "-2px" }} />
      </Button>
    </>
  );

  const slides = h.audience && (
    <LiveSlides slide={h.audience} title={h.title} host={h.host} venue={h.venue} now={h.now} label="Audience preview" fill={h.overlay} />
  );

  return (
    <>
      <PageHeader
        subtitle={`Manage the audience display${h.venue ? ` · ${h.venue}` : ""}`}
        actions={
          <>
            <Button icon={<LuMaximize />} onClick={h.openOverlay} disabled={!h.audience}>
              Audience view
            </Button>
            <Button type="primary" icon={<LuMonitorSmartphone />} onClick={pairAScreen} disabled={!h.wallOpen}>
              Pair a screen
            </Button>
          </>
        }
      />

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={h.error}
          action={<Button size="small" onClick={h.refetch}>Try again</Button>}
        />
      )}

      <div className={merch.metrics}>
        {h.isFirstLoad
          ? [0, 1, 2, 3].map((i) => (
              <section key={i} className={`${card} ${stat.stat}`}>
                <Skeleton active title={false} paragraph={{ rows: 2 }} />
              </section>
            ))
          : h.cards.map((c) => (
              <section key={c.title} className={`${card} ${stat.stat}`}>
                <h2 className={stat.statTitle}>{c.title}</h2>
                <span className={stat.statValue}>{typeof c.value === "number" ? formatCount(c.value) : c.value}</span>
                <span className={stat.statFoot}>{c.foot}</span>
              </section>
            ))}
      </div>

      <div className={m.layout}>
        <div className={m.column}>
          <section className={card} aria-labelledby="audience-preview">
            <div className={cms.cardHead}>
              <h2 id="audience-preview" className={cms.cardTitle}>
                Audience preview
              </h2>
              <span className={cms.cardNote}>Exactly what the venue screens show</span>
            </div>
            <div className={m.body}>
              {h.isFirstLoad ? (
                <Skeleton.Node active style={{ width: "100%", height: 240 }}>
                  <span />
                </Skeleton.Node>
              ) : (
                !h.overlay && slides
              )}
              {h.state && (
                <>
                  <div className={m.previewMeta}>
                    <span className={m.sceneLabel} aria-live="polite">
                      {h.sceneLabel}
                    </span>
                    <span className={m.timing}>{h.timing}</span>
                  </div>
                  <div className={m.controls}>
                    {controlTools}
                    <Button
                      icon={h.hold ? <LuEye /> : <LuEyeOff />}
                      onClick={h.toggleHold}
                      disabled={!h.canControl || h.isUpdating}
                      danger={!h.hold}
                    >
                      {h.hold ? "Resume display" : "Holding screen"}
                    </Button>
                  </div>
                  <div className={m.sceneSet} role="group" aria-label="Show a slide">
                    {h.scenes.map((s) => (
                      <Button
                        key={s.scene}
                        size="small"
                        type={s.pressed ? "primary" : "default"}
                        aria-pressed={s.pressed}
                        onClick={() => h.pick(s.scene)}
                        disabled={!h.canControl || h.isUpdating}
                      >
                        {s.label}
                      </Button>
                    ))}
                  </div>
                  {h.controlError && (
                    <Alert type="warning" showIcon closable onClose={h.clearControlError} message={h.controlError} />
                  )}
                  <p className={m.note}>
                    Picking a slide pauses rotation. Use the holding screen to hide all updates between segments. Venue screens
                    pick up each change within 10 seconds.
                  </p>
                </>
              )}
            </div>
          </section>

          <VenueScreens labelRef={labelRef} />

          <section className={card} aria-labelledby="latest-checkins">
            <div className={cms.cardHead}>
              <h2 id="latest-checkins" className={cms.cardTitle}>
                Latest check-ins
              </h2>
              <span className={cms.cardNote}>Committee only · Philippine time</span>
            </div>
            <div className={m.body}>
              {h.isFirstLoad ? (
                <Skeleton active title={false} paragraph={{ rows: 3 }} />
              ) : h.arrivals.length === 0 ? (
                <p className={m.note}>No arrivals yet.</p>
              ) : (
                <ul className={m.arrivals}>
                  {h.arrivals.map((a, i) => (
                    <li key={`${a.arrivedAt}-${i}`} className={m.arrival}>
                      <span className={m.arrivalName}>{a.name ?? "Petrean"}</span>
                      <strong>Batch {a.batch}</strong>
                      <span className={m.arrivalTime}>{formatPhtClock(a.arrivedAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>

        <div className={m.column}>
          <section className={card} aria-labelledby="display-controls">
            <div className={cms.cardHead}>
              <h2 id="display-controls" className={cms.cardTitle}>
                Display controls
              </h2>
            </div>
            <div className={m.body}>
              {h.isFirstLoad ? (
                <Skeleton active title={false} paragraph={{ rows: 6 }} />
              ) : (
                <Form<IDisplayForm>
                  form={h.form}
                  layout="vertical"
                  requiredMark={false}
                  initialValues={h.initialValues}
                  onFinish={h.saveSettings}
                  disabled={!h.canControl}
                >
                  <Form.Item name="seconds" label="Seconds per slide">
                    <Select options={SECONDS_OPTIONS} aria-label="Seconds per slide" style={{ width: 160 }} />
                  </Form.Item>
                  <Form.Item
                    name="program"
                    label="Now on stage"
                    rules={[{ required: true, whitespace: true, message: "Enter what's on stage now." }]}
                  >
                    <Input maxLength={64} showCount placeholder="e.g. Petrean welcome & check-in" />
                  </Form.Item>
                  <Form.Item name="upNext" label="Up next">
                    <Input maxLength={64} showCount placeholder="e.g. Opening program" />
                  </Form.Item>
                  <Form.Item
                    name="notice"
                    label="Audience announcement"
                    rules={[{ required: true, whitespace: true, message: "Enter an announcement for the audience." }]}
                  >
                    <Input.TextArea rows={3} maxLength={145} showCount placeholder="e.g. Welcome, Petreans! Please have your QR pass ready at the entrance." />
                  </Form.Item>
                  <Form.Item name="shareNames" valuePropName="checked" style={{ marginBottom: 12 }}>
                    <Checkbox>Show winners' names on the raffle slide</Checkbox>
                  </Form.Item>
                  {h.formError && <Alert type="error" showIcon message={h.formError} style={{ marginBottom: 12 }} />}
                  <Button type="primary" htmlType="submit" loading={h.isUpdating}>
                    Update display
                  </Button>
                  <p className={m.note} style={{ marginTop: 12 }}>
                    Without names, the raffle slide shows “Congratulations!” and the batch.
                  </p>
                </Form>
              )}
            </div>
          </section>

          <section className={card} aria-labelledby="by-batch">
            <div className={cms.cardHead}>
              <h2 id="by-batch" className={cms.cardTitle}>
                Attendance by batch
              </h2>
              <span className={cms.cardNote}>Ranked by number checked in</span>
            </div>
            {h.batches.length === 0 ? (
              <div className={m.body}>
                <p className={m.note}>No batches present yet.</p>
              </div>
            ) : (
              <ul className={styles.sourceList}>
                {h.batches.map((b) => (
                  <li key={b.year} className={styles.sourceRow}>
                    <span>Batch {b.year}</span>
                    <span className={styles.sourceTrack} aria-hidden>
                      <span className={styles.sourceFill} style={{ width: b.width }} />
                    </span>
                    <span className={styles.sourceCount}>{formatCount(b.n)}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className={m.body} style={{ paddingTop: 0 }}>
              <details className={m.help}>
                <summary className={m.helpSummary}>LED display setup</summary>
                <p>
                  Under Venue screens, name the screen and select Pair a screen. On the computer connected to the LED, open the
                  address shown with the code, type the code within ten minutes and select Full screen. The screen shows only
                  the audience slides: no staff sign-in, contact details or orders ever reach it.
                </p>
                <p>
                  It refreshes every 10 seconds. If the network drops it keeps the last slides with a “Connection lost” note
                  and reconnects by itself; here it shows as not refreshing. Disconnect a screen when you're done, or it
                  disconnects itself when its paired time ends.
                </p>
              </details>
            </div>
          </section>
        </div>
      </div>

      {h.overlay && slides && (
        <AudienceOverlay
          onClose={h.closeOverlay}
          alert={h.controlError}
          tools={h.canControl && controlTools}
          onKey={(k) => (h.isUpdating || !h.canControl ? undefined : k === "prev" ? h.previous() : k === "next" ? h.next() : h.toggleCycle())}
        >
          {slides}
        </AudienceOverlay>
      )}
    </>
  );
};

export default LiveMonitor;
