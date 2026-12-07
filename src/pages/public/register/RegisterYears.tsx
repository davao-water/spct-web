import { Checkbox, Form, Input, Select } from "antd";
import {
  FormSection,
  OptionalLabel,
  WizardActions,
} from "../../../components/public/register/WizardParts";
import { useRegisterYearsHook } from "../../../hook/public/register.details.hook";
import * as styles from "../../../styles/public/register.css";

const DEPARTMENTS = ["Elementary", "High School", "Senior High School", "College"];

/** Step 2 · Your SPCT years. */
const RegisterYears = () => {
  const h = useRegisterYearsHook();

  return (
    <Form form={h.form} layout="vertical" requiredMark={false} size="large" initialValues={h.initialValues}>
      <FormSection title="Batch">
        <div className={styles.row2}>
          <Form.Item name="batch" label="Graduation batch" rules={[{ required: true, message: "Pick your batch." }]}>
            <Select
              showSearch
              placeholder="Select"
              optionFilterProp="label"
              options={h.batches.map((b) => ({ value: b, label: `Batch ${b}` }))}
            />
          </Form.Item>
          <Form.Item name="department" label="Department" rules={[{ required: true, message: "Pick your department." }]}>
            <Select options={DEPARTMENTS.map((d) => ({ value: d, label: d }))} />
          </Form.Item>
        </div>
      </FormSection>

      <FormSection title="Studies">
        <Form.Item name="program" label="Program or course" rules={[{ required: true, whitespace: true, message: "Enter your program or course." }]}>
          <Input placeholder="e.g. BS Accountancy" />
        </Form.Item>
        <div className={styles.row2}>
          <Form.Item name="studentNo" label={<OptionalLabel>Student no.</OptionalLabel>}>
            <Input />
          </Form.Item>
          <Form.Item name="section" label="Section" rules={[{ required: true, whitespace: true, message: "Enter your section." }]}>
            <Input />
          </Form.Item>
        </div>
      </FormSection>

      <FormSection title="Then and now">
        <Form.Item name="nickname" label={<OptionalLabel>Nickname in school</OptionalLabel>}>
          <Input />
        </Form.Item>
        <Form.Item name="showOnBatch" valuePropName="checked" style={{ marginBottom: 0 }}>
          <Checkbox className={styles.tile}>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span className={styles.tileTitle}>Show my name on my batch</span>
              <span className={styles.tileSub}>Name only, nothing else</span>
            </span>
          </Checkbox>
        </Form.Item>
      </FormSection>

      <WizardActions onBack={h.back} onContinue={h.submit} />
    </Form>
  );
};

export default RegisterYears;
