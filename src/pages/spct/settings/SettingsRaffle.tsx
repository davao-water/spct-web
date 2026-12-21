import { SettingSwitch } from "../../../components/spct/settings/SettingField";
import SettingsShell from "../../../components/spct/settings/SettingsShell";
import { useSettingsFormHook } from "../../../hook/spct/settings.form.hook";
import * as styles from "../../../styles/spct/settings.css";

/** Event settings · Raffle: who may win. Draws are opened on the control panel. */
const SettingsRaffle = () => {
  const h = useSettingsFormHook("raffle");

  return (
    <SettingsShell h={h} tab="raffle">
      <div className={styles.fields}>
        <SettingSwitch h={h} field="require_checkin" />
        <SettingSwitch h={h} field="repeat_winners" />
      </div>
    </SettingsShell>
  );
};

export default SettingsRaffle;
