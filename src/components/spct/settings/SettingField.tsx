import type { ReactNode } from "react";
import { Form, Switch } from "antd";
import type { ISettingsFormHook } from "../../../hook/spct/settings.form.hook";
import * as styles from "../../../styles/spct/settings.css";
import { FIELD_LABEL, SWITCH_CAPTION, type SettingsField } from "./settings.utils";

/** What a control needs to be labelled, described and marked invalid. */
export interface IFieldA11y {
  id: string;
  status?: "error";
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

type IFieldProps = {
  h: ISettingsFormHook;
  field: SettingsField;
  /** Shown under the control while there is no error. */
  extra?: ReactNode;
  className?: string;
  children: (a11y: IFieldA11y) => ReactNode;
};

/**
 * One labelled setting. The label points at the control, a server or check error shows under it
 * (announced by Ant Design's alert role) and the control is marked invalid and described by it.
 */
export const SettingField = ({ h, field, extra, className, children }: IFieldProps) => {
  const error = h.errors[field];
  const id = h.fieldId(field);
  return (
    <Form.Item
      className={className}
      htmlFor={id}
      label={
        <>
          {FIELD_LABEL[field]}
          {h.isChanged(field) && <span className={styles.changedMark}>&nbsp;· edited</span>}
        </>
      }
      validateStatus={error ? "error" : undefined}
      help={error ? <span id={h.errorId(field)}>{error}</span> : undefined}
      extra={extra}
    >
      {children({ id, status: error ? "error" : undefined, "aria-invalid": error ? true : undefined, "aria-describedby": error ? h.errorId(field) : undefined })}
    </Form.Item>
  );
};

type ISwitchProps = { h: ISettingsFormHook; field: SettingsField; disabled?: boolean };

/** v29's switch row: the title and caption label the switch, and the whole row toggles it. */
export const SettingSwitch = ({ h, field, disabled }: ISwitchProps) => {
  const id = h.fieldId(field);
  const checked = !!h.values?.[field];
  return (
    <label className={styles.switchRow} htmlFor={id}>
      <span className={styles.switchText}>
        <span className={styles.switchTitle} id={`${id}-label`}>
          {FIELD_LABEL[field]}
          {h.isChanged(field) && <span className={styles.changedMark}>&nbsp;· edited</span>}
        </span>
        {SWITCH_CAPTION[field] && (
          <span className={styles.switchCaption} id={`${id}-caption`}>
            {SWITCH_CAPTION[field]}
          </span>
        )}
      </span>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        checkedChildren="On"
        unCheckedChildren="Off"
        aria-labelledby={`${id}-label`}
        aria-describedby={SWITCH_CAPTION[field] ? `${id}-caption` : undefined}
        onChange={(v) => h.set(field, v)}
      />
    </label>
  );
};
