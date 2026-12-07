import { Form, Input, Select } from "antd";
import {
  ChoiceCards,
  FormSection,
  OptionalLabel,
  PillChoice,
  WizardActions,
} from "../../../components/public/register/WizardParts";
import { useRegisterComingHook } from "../../../hook/public/register.details.hook";
import type { IRegistrationTypeResponse } from "../../../models/data/public/site.response";
import * as styles from "../../../styles/public/register.css";
import { formatPeso } from "../../../utils/format.utils";

const SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL"];
const MEALS = ["Regular", "Vegetarian", "No pork"];

/** Step 3 · How are you coming? */
const RegisterComing = () => {
  const h = useRegisterComingHook();

  return (
    <Form form={h.form} layout="vertical" requiredMark={false} size="large" initialValues={h.initialValues}>
      <FormSection title="Registration type">
        <Form.Item name="type" noStyle>
          <ChoiceCards<IRegistrationTypeResponse["id"]>
            label="Registration type"
            value={h.typeId}
            onChange={(type) => h.form.setFieldValue("type", type)}
            options={h.types.map((t) => ({
              value: t.id,
              name: t.name,
              sub: t.sub,
              aside: t.fee ? formatPeso(t.fee) : "Free",
              disabled: !t.available,
            }))}
          />
        </Form.Item>
      </FormSection>

      <FormSection title="Your kit">
        <Form.Item name="shirtSize" label="Shirt size">
          <PillChoice label="Shirt size" options={SIZES} />
        </Form.Item>
        <Form.Item name="meal" label="Meal preference">
          <Select options={MEALS.map((m) => ({ value: m, label: m }))} />
        </Form.Item>
      </FormSection>

      <FormSection title="Anything we should know">
        <div className={styles.row2}>
          <Form.Item name="accessibility" label={<OptionalLabel>Accessibility needs</OptionalLabel>}>
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="instructions" label={<OptionalLabel>Special instructions</OptionalLabel>}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </div>
      </FormSection>

      <WizardActions onBack={h.back} onContinue={h.submit} />
    </Form>
  );
};

export default RegisterComing;
