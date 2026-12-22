import { Checkbox, InputNumber } from "antd";
import { SettingField } from "../../../components/spct/settings/SettingField";
import SettingsShell from "../../../components/spct/settings/SettingsShell";
import WindowPicker from "../../../components/spct/settings/WindowPicker";
import { FIELD_LABEL, PAYMENT_OPTIONS } from "../../../components/spct/settings/settings.utils";
import { useSettingsFormHook } from "../../../hook/spct/settings.form.hook";
import type { PaymentMethod } from "../../../models/data/spct/spct.merch.request";
import * as styles from "../../../styles/spct/settings.css";

/** Event settings · Merchandise: the order window, the offline payment methods and the low-stock mark. */
const SettingsMerch = () => {
  const h = useSettingsFormHook("merchandise");
  const v = h.values;

  return (
    <SettingsShell h={h} tab="merchandise">
      <div className={styles.fields}>
        <SettingField h={h} field="sales_from" extra="Philippine time. Empty: open as soon as the switch is on.">
          {(a) => <WindowPicker {...a} value={v?.sales_from ?? ""} placeholder="No start" onChange={(w) => h.set("sales_from", w)} />}
        </SettingField>
        <SettingField h={h} field="sales_until" extra="Philippine time. Empty: open until switched off.">
          {(a) => <WindowPicker {...a} value={v?.sales_until ?? ""} placeholder="No end" onChange={(w) => h.set("sales_until", w)} />}
        </SettingField>
        <SettingField h={h} field="payment_methods" extra="At least one. GCash and bank transfers need a reference when recorded.">
          {(a) => (
            // A checkbox group has no single control for the label to point at: the group carries the name instead.
            <div role="group" id={a.id} aria-label={FIELD_LABEL.payment_methods} aria-describedby={a["aria-describedby"]}>
              <Checkbox.Group
                options={PAYMENT_OPTIONS}
                value={v?.payment_methods}
                onChange={(list) => h.set("payment_methods", list as PaymentMethod[])}
              />
            </div>
          )}
        </SettingField>
        <SettingField h={h} field="low_stock" extra="An item shows as low when this many or fewer units are free. 0 to 1000.">
          {(a) => (
            <InputNumber
              {...a}
              style={{ width: "100%" }}
              min={0}
              max={1000}
              precision={0}
              inputMode="numeric"
              value={v?.low_stock}
              onChange={(n) => h.set("low_stock", n ?? null)}
            />
          )}
        </SettingField>
      </div>
    </SettingsShell>
  );
};

export default SettingsMerch;
