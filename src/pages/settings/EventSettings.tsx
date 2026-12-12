import { Alert, Button, Form, Input, Skeleton, Switch } from "antd";
import TimeField from "../../components/cms/TimeField";
import PageHeader from "../../components/common/page/PageHeader";
import DateField from "../../components/settings/DateField";
import LogoField from "../../components/settings/LogoField";
import { useEventSettingsHook, type IEventSettingsForm } from "../../hook/settings/event.settings.hook";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as styles from "../../styles/settings/settings.css";
import { getApiErrorMessage } from "../../utils/error.utils";

/** Settings · Event: name, date, venue, contact and branding for the current event. */
const EventSettings = () => {
  const h = useEventSettingsHook();

  return (
    <>
      <PageHeader
        subtitle="Used across the public site, passes and emails"
        actions={
          <>
            {h.isDirty && <Button onClick={h.discard}>Discard</Button>}
            <Button type="primary" onClick={() => h.form.submit()} loading={h.isSaving} disabled={!h.hasData}>
              Save changes
            </Button>
          </>
        }
      />

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={getApiErrorMessage(h.error, "The event settings didn’t load.")}
          action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
        />
      )}
      {h.isLoading && <Skeleton active paragraph={{ rows: 10 }} />}

      <Form<IEventSettingsForm>
        form={h.form}
        layout="vertical"
        requiredMark={false}
        onFinish={h.submit}
        onValuesChange={h.markDirty}
        hidden={!h.hasData}
      >
        <div className={cms.stack}>
          <section className={card} aria-label="Event">
            <div className={cms.cardHead}>
              <h2 className={cms.cardTitle}>Event</h2>
            </div>
            <div className={styles.fieldGrid}>
              <Form.Item name="name" label="Event name" rules={[{ required: true, whitespace: true, message: "Give the event a name." }]}>
                <Input maxLength={120} />
              </Form.Item>
              <Form.Item name="theme" label="Theme" extra="Also the homepage’s theme title.">
                <Input maxLength={40} />
              </Form.Item>
              <Form.Item name="slogan" label="Slogan" className={styles.span2}>
                <Input maxLength={120} />
              </Form.Item>
              <Form.Item name="date" label="Date" rules={[{ required: true, message: "Pick the event date." }]}>
                <DateField />
              </Form.Item>
              <Form.Item name="startTime" label="Starts" extra="Leave empty until the time is announced.">
                <TimeField placeholder="Not announced" />
              </Form.Item>
              <Form.Item name="title" label="Public title (optional)" extra="Shown on the public site; the event name is used when empty.">
                <Input maxLength={120} />
              </Form.Item>
              <Form.Item name="gatesOpen" label="Check-in gates open" valuePropName="checked">
                <Switch />
              </Form.Item>
            </div>
          </section>

          <section className={card} aria-label="Venue">
            <div className={cms.cardHead}>
              <h2 className={cms.cardTitle}>Venue</h2>
            </div>
            <div className={styles.fieldGrid}>
              <Form.Item name="venue" label="Venue">
                <Input maxLength={120} />
              </Form.Item>
              <Form.Item name="address" label="Address">
                <Input maxLength={200} />
              </Form.Item>
              <Form.Item name="mapUrl" label="Map link" rules={[{ type: "url", message: "Paste the full link, starting with https://" }]}>
                <Input placeholder="Paste a Google Maps link" maxLength={500} />
              </Form.Item>
            </div>
          </section>

          <section className={card} aria-label="Contact">
            <div className={cms.cardHead}>
              <h2 className={cms.cardTitle}>Contact</h2>
            </div>
            <div className={styles.fieldGrid}>
              <Form.Item name="contactEmail" label="Contact email" rules={[{ type: "email", message: "Enter a valid email address." }]}>
                <Input maxLength={120} />
              </Form.Item>
              <Form.Item name="officeHours" label="Office hours">
                <Input maxLength={80} />
              </Form.Item>
              <Form.Item name="officePhone" label="Office phone (optional)">
                <Input placeholder="Add the alumni office number" maxLength={40} />
              </Form.Item>
            </div>
          </section>

          <section className={card} aria-label="Branding">
            <div className={cms.cardHead}>
              <h2 className={cms.cardTitle}>Branding</h2>
            </div>
            <div className={styles.fieldGrid}>
              <Form.Item name="logo" label="Seal / logo">
                <LogoField />
              </Form.Item>
              <Form.Item name="copyrightLine" label="Copyright line">
                <Input maxLength={120} />
              </Form.Item>
            </div>
          </section>
        </div>
      </Form>
    </>
  );
};

export default EventSettings;
