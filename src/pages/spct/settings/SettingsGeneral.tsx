import { DatePicker, Input, TimePicker } from "antd";
import dayjs from "dayjs";
import { SettingField, SettingSwitch } from "../../../components/spct/settings/SettingField";
import SettingsShell from "../../../components/spct/settings/SettingsShell";
import { useSettingsFormHook } from "../../../hook/spct/settings.form.hook";
import * as styles from "../../../styles/spct/settings.css";

/** Event settings · General: the event's name, date, venue and host, plus what only a migration changes. */
const SettingsGeneral = () => {
  const h = useSettingsFormHook("general");
  const v = h.values;

  return (
    <SettingsShell h={h} tab="general">
      {h.readOnly && (
        <>
          <dl className={styles.fixed}>
            <div className={styles.fixedItem}>
              <dt className={styles.fixedLabel}>Graduation years</dt>
              <dd className={styles.fixedValue}>{h.readOnly.batches}</dd>
            </div>
            <div className={styles.fixedItem}>
              <dt className={styles.fixedLabel}>Host batch</dt>
              <dd className={styles.fixedValue}>{h.readOnly.hostBatch}</dd>
            </div>
            <div className={styles.fixedItem}>
              <dt className={styles.fixedLabel}>Time zone</dt>
              <dd className={styles.fixedValue}>{h.readOnly.zone}</dd>
            </div>
          </dl>
          <p className={styles.panelInfo}>
            These shape every record already made, so they change only by a reviewed database migration, not here.
          </p>
        </>
      )}
      <div className={styles.fields}>
        <SettingField h={h} field="title">
          {(a) => <Input {...a} value={v?.title} maxLength={120} onChange={(e) => h.set("title", e.target.value)} />}
        </SettingField>
        <SettingField h={h} field="venue">
          {(a) => <Input {...a} value={v?.venue} maxLength={160} onChange={(e) => h.set("venue", e.target.value)} />}
        </SettingField>
        <SettingField h={h} field="startDate" extra="Philippine time.">
          {(a) => (
            <DatePicker
              {...a}
              style={{ width: "100%" }}
              format="D MMM YYYY"
              allowClear={false}
              value={v?.startDate ? dayjs(v.startDate) : null}
              onChange={(d) => h.set("startDate", d ? d.format("YYYY-MM-DD") : "")}
            />
          )}
        </SettingField>
        <SettingField h={h} field="startTime" extra={v?.time_unconfirmed ? "Kept, but not shown while the time isn't announced." : "Philippine time."}>
          {(a) => (
            <TimePicker
              {...a}
              style={{ width: "100%" }}
              format="h:mm A"
              use12Hours
              minuteStep={5}
              allowClear={false}
              needConfirm={false}
              value={v?.startTime ? dayjs(`2000-01-01T${v.startTime}`) : null}
              onChange={(d) => h.set("startTime", d ? d.format("HH:mm") : "")}
            />
          )}
        </SettingField>
        <div className={styles.wide}>
          <SettingSwitch h={h} field="time_unconfirmed" />
        </div>
        <SettingField h={h} field="hostLabel" extra="The name the host batch goes by, as the website shows it.">
          {(a) => <Input {...a} value={v?.hostLabel} maxLength={80} onChange={(e) => h.set("hostLabel", e.target.value)} />}
        </SettingField>
        <SettingField h={h} field="theme" extra="Optional.">
          {(a) => <Input {...a} value={v?.theme} maxLength={80} onChange={(e) => h.set("theme", e.target.value)} />}
        </SettingField>
        <SettingField h={h} field="slogan" className={styles.wide} extra="Optional.">
          {(a) => <Input {...a} value={v?.slogan} maxLength={200} onChange={(e) => h.set("slogan", e.target.value)} />}
        </SettingField>
      </div>
      <p className={styles.panelInfo} style={{ margin: "0 0 4px" }}>
        Admission: free for everyone. There is no admission price to set.
      </p>
    </SettingsShell>
  );
};

export default SettingsGeneral;
