import { Form, Input } from "antd";
import * as styles from "../../styles/spct/staff.css";

type IProps = {
  /** Where the name sits in the form, e.g. ["contact", "name"]. */
  path: (string | number)[];
  /** Ask for a maiden name too (alumni who married since graduating). */
  maiden?: boolean;
};

const MAX = { max: 80, message: "Keep it under 80 characters." };

/** First, middle, last and suffix as separate fields: names are never split or guessed. */
const PersonNameFields = ({ path, maiden }: IProps) => (
  <div className={styles.formRow}>
    <Form.Item
      name={[...path, "first"]}
      label="First name"
      rules={[{ required: true, whitespace: true, message: "Enter the first name." }, MAX]}
    >
      <Input autoComplete="off" />
    </Form.Item>
    <Form.Item name={[...path, "middle"]} label="Middle name (optional)" rules={[MAX]}>
      <Input autoComplete="off" />
    </Form.Item>
    <Form.Item
      name={[...path, "last"]}
      label="Last name"
      rules={[{ required: true, whitespace: true, message: "Enter the last name." }, MAX]}
    >
      <Input autoComplete="off" />
    </Form.Item>
    <Form.Item name={[...path, "suffix"]} label="Suffix (optional)" rules={[{ max: 20, message: "Too long." }]}>
      <Input autoComplete="off" placeholder="Jr., III" />
    </Form.Item>
    {maiden && (
      <Form.Item name={[...path, "maiden"]} label="Maiden name (optional)" rules={[MAX]}>
        <Input autoComplete="off" />
      </Form.Item>
    )}
  </div>
);

export default PersonNameFields;
