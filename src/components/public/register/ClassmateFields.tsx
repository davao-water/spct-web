import { Form, Input, Select } from "antd";
import * as styles from "../../../styles/public/register.css";
import { nameRule, SUFFIX_OPTIONS } from "./form.rules";

/**
 * A classmate's name, part by part: first, middle, last, suffix and maiden name stay distinct.
 * Used inside a Form (the wizard's editor, My Registration's add dialog). Classmates take the
 * contact's batch and need no contact details. Give the Form a name, so the field ids are unique.
 */
const ClassmateFields = () => (
  <>
    <div className={styles.row2}>
      <Form.Item name="first" label="First name" rules={[nameRule("a first name", true)]}>
        <Input autoComplete="off" />
      </Form.Item>
      <Form.Item name="middle" label="Middle name" rules={[nameRule("a middle name", false)]}>
        <Input autoComplete="off" />
      </Form.Item>
    </div>
    <div className={styles.rowWideNarrow}>
      <Form.Item name="last" label="Last name" rules={[nameRule("a last name", true)]}>
        <Input autoComplete="off" />
      </Form.Item>
      <Form.Item name="suffix" label="Suffix" rules={[nameRule("a suffix", false)]}>
        <Select allowClear placeholder="None" options={SUFFIX_OPTIONS} />
      </Form.Item>
    </div>
    <Form.Item
      name="maiden"
      label="Maiden name"
      rules={[nameRule("a maiden name", false)]}
      extra={<span className={styles.hint}>If their name has changed since school.</span>}
    >
      <Input autoComplete="off" />
    </Form.Item>
  </>
);

export default ClassmateFields;
