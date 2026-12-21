import { Input, InputNumber } from "antd";
import { SettingField } from "../../../components/spct/settings/SettingField";
import SettingsShell from "../../../components/spct/settings/SettingsShell";
import WindowPicker from "../../../components/spct/settings/WindowPicker";
import { useSettingsFormHook } from "../../../hook/spct/settings.form.hook";
import * as styles from "../../../styles/spct/settings.css";

/** Event settings · Registration: the online window, how many classmates one person may add, the consent wording. */
const SettingsRegistration = () => {
  const h = useSettingsFormHook("registration");
  const v = h.values;

  return (
    <SettingsShell h={h} tab="registration">
      <div className={styles.fields}>
        <SettingField h={h} field="online_from" extra="Philippine time. Empty: open as soon as the switch is on.">
          {(a) => <WindowPicker {...a} value={v?.online_from ?? ""} placeholder="No start" onChange={(w) => h.set("online_from", w)} />}
        </SettingField>
        <SettingField h={h} field="online_until" extra="Philippine time. Empty: open until switched off.">
          {(a) => <WindowPicker {...a} value={v?.online_until ?? ""} placeholder="No end" onChange={(w) => h.set("online_until", w)} />}
        </SettingField>
        <SettingField h={h} field="classmate_limit" extra="From 1 to 100. Checked whenever someone registers or adds a classmate.">
          {(a) => (
            <InputNumber
              {...a}
              style={{ width: "100%" }}
              min={1}
              max={100}
              precision={0}
              inputMode="numeric"
              value={v?.classmate_limit}
              onChange={(n) => h.set("classmate_limit", n ?? null)}
            />
          )}
        </SettingField>
        <SettingField h={h} field="consent_version" extra="Optional. Change it when the authorization wording changes, so each record shows which one was agreed to.">
          {(a) => <Input {...a} value={v?.consent_version} maxLength={40} onChange={(e) => h.set("consent_version", e.target.value)} />}
        </SettingField>
      </div>
    </SettingsShell>
  );
};

export default SettingsRegistration;
