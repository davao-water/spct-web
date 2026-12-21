import { Radio } from "antd";
import StatusPill from "../../../components/common/status/StatusPill";
import { SettingField, SettingSwitch } from "../../../components/spct/settings/SettingField";
import SettingsAvailability from "../../../components/spct/settings/SettingsAvailability";
import SettingsShell from "../../../components/spct/settings/SettingsShell";
import { STATE_PILL, SWITCHES } from "../../../components/spct/settings/settings.utils";
import { useSettingsFormHook } from "../../../hook/spct/settings.form.hook";
import * as styles from "../../../styles/spct/settings.css";

/** Event settings · Control panel: the six operation switches, the event state and what is open now. */
const SettingsControl = () => {
  const h = useSettingsFormHook("control");

  return (
    <SettingsShell h={h} tab="control" after={<SettingsAvailability items={h.availability} activityLogPath={h.activityLogPath} />}>
      <div className={styles.fields}>
        {SWITCHES.map((k) => (
          <SettingSwitch key={k} h={h} field={k} />
        ))}
        <SettingField
          h={h}
          field="state"
          className={styles.wide}
          extra={h.banner && <>Now: <StatusPill tone={h.banner.state.tone}>{h.banner.state.label}</StatusPill></>}
        >
          {(a) => (
            <Radio.Group
              id={a.id}
              aria-invalid={a["aria-invalid"]}
              aria-describedby={a["aria-describedby"]}
              value={h.values?.state}
              onChange={(e) => h.set("state", e.target.value)}
              className={styles.stateChoice}
            >
              {h.stateOptions.map((o) => (
                <Radio key={o.value} value={o.value}>
                  <StatusPill tone={STATE_PILL[o.value].tone}>{o.label}</StatusPill>
                  <span className={styles.stateHelp}>{o.help}</span>
                </Radio>
              ))}
            </Radio.Group>
          )}
        </SettingField>
      </div>
    </SettingsShell>
  );
};

export default SettingsControl;
