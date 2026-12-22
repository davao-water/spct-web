import { Form, Input, Radio, Select } from "antd";
import { LuTriangleAlert } from "react-icons/lu";
import { nameRule, requiredMark, SUFFIX_OPTIONS } from "../../../components/public/register/form.rules";
import { FormSection, WizardActions } from "../../../components/public/register/WizardParts";
import { useRegisterDetailsHook } from "../../../hook/public/register.details.hook";
import * as styles from "../../../styles/public/register.css";
import { EMAIL_PATTERN, isValidPhone } from "../../../utils/registration.utils";



/** Step 1 · Tell us about yourself. */
const RegisterDetails = () => {
  const h = useRegisterDetailsHook();

  return (
    <Form
      form={h.form}
      layout="vertical"
      requiredMark={requiredMark}
      size="large"
      initialValues={h.initialValues}
      onFinish={h.submit}
    >
      <p className={styles.requiredNote}>
        <span className={styles.requiredStar} style={{ marginLeft: 0 }} aria-hidden>
          *
        </span>{" "}
        Required fields
      </p>

      {h.hasServerErrors && (
        <div className={styles.errorBox} role="alert" style={{ marginTop: 16 }}>
          <LuTriangleAlert size={20} style={{ flex: "none" }} aria-hidden />
          {h.generalError ?? "We couldn’t submit your registration yet. Fix the highlighted fields."}
        </div>
      )}

      <div style={{ height: 18 }} />

      <FormSection title="Your name">
        <div className={styles.row2}>
          <Form.Item name="first" label="First name" rules={[nameRule("your first name", true)]}>
            <Input autoComplete="given-name" />
          </Form.Item>
          <Form.Item name="middle" label="Middle name" rules={[nameRule("your middle name", false)]}>
            <Input autoComplete="additional-name" />
          </Form.Item>
        </div>
        <div className={styles.row2}>
          <Form.Item name="last" label="Last name" rules={[nameRule("your last name", true)]}>
            <Input autoComplete="family-name" />
          </Form.Item>
          <Form.Item
            name="maiden"
            label="Maiden name"
            rules={[nameRule("your maiden name", false)]}
            extra={<span className={styles.hint}>If your name has changed since school.</span>}
          >
            <Input />
          </Form.Item>
        </div>
        <div className={styles.rowWideNarrow}>
          <Form.Item
            name="batch"
            label="Graduation year"
            rules={[{ required: true, message: "Choose your graduation year." }]}
          >
            <Select
              showSearch
              placeholder="Type or choose a year"
              options={h.years}
              optionFilterProp="label"
              filterOption={(input, option) => String(option?.label ?? "").includes(input.trim())}
              notFoundContent="No such year"
            />
          </Form.Item>
          <Form.Item name="suffix" label="Suffix" rules={[nameRule("a suffix", false)]}>
            <Select allowClear placeholder="None" options={SUFFIX_OPTIONS} />
          </Form.Item>
        </div>
      </FormSection>

      <FormSection title="How we reach you">
        <div className={styles.row2}>
          <Form.Item
            name="email"
            label="Email address"
            rules={[
              { required: true, whitespace: true, message: "Enter your email address." },
              { pattern: EMAIL_PATTERN, message: "Enter an email like you@example.com." },
            ]}
            extra={<span className={styles.hint}>Your passes and sign-in codes go here.</span>}
          >
            <Input type="email" inputMode="email" autoComplete="email" />
          </Form.Item>
          <Form.Item
            name="phone"
            label="Mobile number"
            rules={[
              { required: true, whitespace: true, message: "Enter your mobile number." },
              {
                validator: (_, value?: string) =>
                  !value?.trim() || isValidPhone(value)
                    ? Promise.resolve()
                    : Promise.reject(new Error("Enter a mobile number like 0917 123 4567.")),
              },
            ]}
          >
            <Input type="tel" inputMode="tel" autoComplete="tel" placeholder="0917 123 4567" />
          </Form.Item>
        </div>
        <Form.Item name="city" label="Current city">
          <Input autoComplete="address-level2" />
        </Form.Item>
      </FormSection>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend} id="attending-legend">
          Will you attend?
          <span className={styles.requiredStar} aria-hidden>
            *
          </span>
        </legend>
        {/* "Required" belongs on a radiogroup. Ant's Radio.Group is a bare div that takes no role, so the
            group is this wrapper, and required={false} stops Form.Item copying aria-required onto that
            div (the rule still validates). */}
        <div role="radiogroup" aria-labelledby="attending-legend" aria-required="true">
          <Form.Item name="attending" required={false} rules={[{ required: true, message: "Tell us if you’re coming." }]}>
            <Radio.Group className={styles.radioTiles}>
              <Radio value className={styles.radioTile}>
                Yes, include me in the attendee list.
              </Radio>
              <Radio value={false} className={styles.radioTile}>
                No, I’m registering classmates only.
              </Radio>
            </Radio.Group>
          </Form.Item>
        </div>
      </fieldset>

      <WizardActions onContinue={h.submit} />
    </Form>
  );
};

export default RegisterDetails;
