import { Button, Form, Input, Select, Upload } from "antd";
import { LuCamera, LuMail, LuTriangleAlert } from "react-icons/lu";
import {
  FormSection,
  OptionalLabel,
  WizardActions,
} from "../../../components/public/register/WizardParts";
import { useRegisterAboutHook } from "../../../hook/public/register.about.hook";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/register.css";

const SUFFIXES = ["—", "Jr.", "Sr.", "II", "III", "IV"];

const COUNTRY_CODES = [
  { code: "+63", name: "Philippines" },
  { code: "+1", name: "US · Canada" },
  { code: "+971", name: "UAE" },
  { code: "+966", name: "Saudi Arabia" },
  { code: "+65", name: "Singapore" },
  { code: "+81", name: "Japan" },
  { code: "+61", name: "Australia" },
];

const COUNTRIES = [
  "Philippines",
  "United States",
  "Canada",
  "United Arab Emirates",
  "Saudi Arabia",
  "Singapore",
  "Japan",
  "Australia",
];

/** Step 1 · About you. */
const RegisterAbout = () => {
  const h = useRegisterAboutHook();

  return (
    <Form form={h.form} layout="vertical" requiredMark={false} size="large" initialValues={h.initialValues}>
      <FormSection title="Your name">
        <div className={styles.row2}>
          <Form.Item name="firstName" label="First name" rules={[{ required: true, whitespace: true, message: "Enter your first name." }]}>
            <Input autoComplete="given-name" />
          </Form.Item>
          <Form.Item name="middleName" label={<OptionalLabel>Middle name</OptionalLabel>}>
            <Input autoComplete="additional-name" />
          </Form.Item>
        </div>
        <div className={styles.rowWideNarrow}>
          <Form.Item name="lastName" label="Last name" rules={[{ required: true, whitespace: true, message: "Enter your last name." }]}>
            <Input autoComplete="family-name" />
          </Form.Item>
          <Form.Item name="suffix" label="Suffix">
            <Select options={SUFFIXES.map((s) => ({ value: s, label: s }))} />
          </Form.Item>
        </div>
      </FormSection>

      <FormSection title="Contact">
        <Form.Item
          name="email"
          label="Email"
          rules={[
            { required: true, message: "Enter your email." },
            { pattern: h.emailPattern, message: "Enter an email like you@example.com." },
          ]}
        >
          <Input type="email" inputMode="email" autoComplete="email" onBlur={h.checkEmail} />
        </Form.Item>

        {h.duplicateFor && (
          <div className={styles.warn} role="alert" style={{ marginBottom: 18 }}>
            <div className={styles.warnHead}>
              <LuTriangleAlert size={22} style={{ flex: "none" }} aria-hidden />
              A possible existing registration was found.
            </div>
            <div className={styles.warnActions}>
              <Button className={pub.goldButton} icon={<LuMail />} onClick={h.emailMyLink} loading={h.isSendingLink}>
                Email me my registration link
              </Button>
              <Button className={pub.outlineButton} onClick={h.differentPerson}>
                Different person, continue
              </Button>
            </div>
          </div>
        )}

        <Form.Item label="Mobile number" required extra={<span className={styles.hint}>Enter a number like 917 123 4567.</span>}>
          <div style={{ display: "grid", gridTemplateColumns: "120px minmax(0, 1fr)", gap: 8 }}>
            <Form.Item name="countryCode" noStyle>
              <Select
                aria-label="Country code"
                optionLabelProp="value"
                popupMatchSelectWidth={220}
                options={COUNTRY_CODES.map((c) => ({
                  value: c.code,
                  label: (
                    <span>
                      {c.code} <span className={pub.muted}>{c.name}</span>
                    </span>
                  ),
                }))}
              />
            </Form.Item>
            <Form.Item
              name="mobile"
              noStyle
              rules={[
                { required: true, message: "Enter your mobile number." },
                { pattern: /^[\d\s-]{7,15}$/, message: "Enter a number like 917 123 4567." },
              ]}
            >
              <Input inputMode="tel" autoComplete="tel-national" placeholder="917 123 4567" aria-label="Mobile number" />
            </Form.Item>
          </div>
        </Form.Item>
      </FormSection>

      <FormSection title="Where you live">
        <div className={styles.row2}>
          <Form.Item name="city" label="City" rules={[{ required: true, whitespace: true, message: "Enter your city." }]}>
            <Input autoComplete="address-level2" />
          </Form.Item>
          <Form.Item name="country" label="Country">
            <Select options={COUNTRIES.map((c) => ({ value: c, label: c }))} />
          </Form.Item>
        </div>
      </FormSection>

      <Upload
        accept="image/*"
        maxCount={1}
        showUploadList={false}
        beforeUpload={(file) => {
          h.setPhotoName(file.name);
          return false;
        }}
      >
        <button type="button" className={styles.tile}>
          <span
            style={{ width: 56, height: 56, borderRadius: 999, background: "#FFF", display: "grid", placeItems: "center", color: "#6B1E2A", flex: "none" }}
            aria-hidden
          >
            <LuCamera size={24} />
          </span>
          <span style={{ display: "flex", flexDirection: "column" }}>
            <span className={styles.tileTitle}>{h.photoName ? h.photoName : "Upload a photo"}</span>
            <span className={styles.tileSub}>{h.photoName ? "Tap to change" : "Optional"}</span>
          </span>
        </button>
      </Upload>

      <WizardActions onContinue={h.submit} />
    </Form>
  );
};

export default RegisterAbout;
