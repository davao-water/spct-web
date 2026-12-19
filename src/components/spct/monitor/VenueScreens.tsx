import type { Ref } from "react";
import { Alert, Button, Form, Input, Popconfirm, Select, type InputRef } from "antd";
import { LuMonitorSmartphone } from "react-icons/lu";
import StatusPill from "../../common/status/StatusPill";
import { PAIR_HOURS, useVenueScreensHook, type IPairForm } from "../../../hook/spct/venue.screens.hook";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as m from "../../../styles/spct/monitor.css";

type IProps = {
  /** The screen-name field, so the page's "Pair a screen" button can focus it. */
  labelRef?: Ref<InputRef>;
};

/**
 * Venue screens: pair a screen with a one-time code, see each screen's last refresh, and
 * disconnect it. The code is shown once, here only.
 */
const VenueScreens = ({ labelRef }: IProps) => {
  const h = useVenueScreensHook();

  return (
    <section className={card} aria-labelledby="venue-screens">
      <div className={cms.cardHead}>
        <h2 id="venue-screens" className={cms.cardTitle}>
          Venue screens
        </h2>
        <span className={cms.cardNote}>Paired with a one-time code</span>
      </div>
      <div className={m.body}>
        {!h.wallOpen && (
          <Alert type="info" showIcon message="The venue display is switched off in event settings" description="Paired screens show “The display is paused”. Turn it on under Settings to pair new screens." />
        )}

        {h.staleWarnings.map((w) => (
          <Alert key={w.id} type="warning" showIcon message={w.text} />
        ))}

        {h.issued ? (
          <div className={m.issued} role="status" aria-live="polite">
            {h.issuedState === "waiting" && (
              <>
                <span className={cms.cardNote}>Pairing code for {h.issued.label}</span>
                <span className={m.code} aria-label={`Pairing code ${h.issued.code.split("").join(" ")}`}>
                  {h.issued.code}
                </span>
                <span className={m.countdown}>Expires in {h.codeCountdown} · works once</span>
                <p className={m.note}>
                  On the venue computer, open <span className={m.url}>{h.displayUrl}</span> and enter this code.
                </p>
              </>
            )}
            {h.issuedState === "paired" && <StatusPill tone="success">{h.issued.label} is connected</StatusPill>}
            {h.issuedState === "expired" && (
              <StatusPill tone="warning">The code for {h.issued.label} expired before a screen used it. Create a new one.</StatusPill>
            )}
            {h.issuedState === "revoked" && <StatusPill tone="neutral">The code for {h.issued.label} was cancelled.</StatusPill>}
            <Button size="small" onClick={h.dismissIssued}>
              {h.issuedState === "waiting" ? "Hide code" : "Done"}
            </Button>
          </div>
        ) : (
          <Form<IPairForm>
            form={h.form}
            layout="vertical"
            requiredMark={false}
            onFinish={h.create}
            initialValues={{ label: "", hours: 12 }}
            disabled={!h.canPair}
          >
            <div className={m.pairForm}>
              <Form.Item
                name="label"
                label="Screen name"
                rules={[{ required: true, whitespace: true, message: "Name the screen, for example Stage LED." }]}
                style={{ flex: "1 1 180px", marginBottom: 8 }}
              >
                <Input ref={labelRef} maxLength={60} placeholder="e.g. Stage LED" aria-label="Screen name" />
              </Form.Item>
              <Form.Item name="hours" label="Stays paired for" style={{ width: 140, marginBottom: 8 }}>
                <Select options={PAIR_HOURS} aria-label="Stays paired for" />
              </Form.Item>
            </div>
            <Button type="primary" htmlType="submit" icon={<LuMonitorSmartphone />} loading={h.isCreating}>
              Pair a screen
            </Button>
          </Form>
        )}
        {h.formError && <Alert type="error" showIcon message={h.formError} />}

        {h.rows.length === 0 ? (
          <p className={m.note}>No screens paired yet.</p>
        ) : (
          <ul className={m.screens} aria-label="Paired screens">
            {h.rows.map((p) => (
              <li key={p.id} className={m.screen}>
                <span className={m.screenText}>
                  <span className={m.screenName}>{p.label}</span>
                  <span className={m.screenMeta}>{p.meta}</span>
                </span>
                <StatusPill tone={p.pill.tone}>{p.pill.label}</StatusPill>
                {p.canRevoke && (
                  <Popconfirm
                    title={`Disconnect ${p.label}?`}
                    description="It goes back to the pairing page on its next refresh. A new code is needed to show the display again."
                    okText="Disconnect"
                    okButtonProps={{ danger: true }}
                    cancelText="Keep"
                    onConfirm={() => h.disconnect(p)}
                  >
                    <Button size="small" danger loading={h.isRevoking(p.id)}>
                      Disconnect
                    </Button>
                  </Popconfirm>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};

export default VenueScreens;
