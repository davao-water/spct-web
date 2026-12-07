import { Button, Form, Input, Select } from "antd";
import { LuPlus, LuUsers } from "react-icons/lu";
import { OptionalLabel, WizardActions } from "../../../components/public/register/WizardParts";
import { useRegisterGuestsHook } from "../../../hook/public/register.details.hook";
import { PUBLIC_COLORS as C } from "../../../store/common/theme.store";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/register.css";
import { formatPeso } from "../../../utils/format.utils";

const RELATIONSHIPS = ["Spouse/Partner", "Child", "Parent", "Sibling", "Friend", "Other"];
const MEALS = ["Regular", "Vegetarian", "No pork"];

/** Step 4 · Bringing anyone? */
const RegisterGuests = () => {
  const h = useRegisterGuestsHook();

  return (
    <Form form={h.form} layout="vertical" requiredMark={false} size="large" initialValues={h.initialValues}>
      <div className={styles.chips}>
        {h.type && (
          <span className={styles.chip}>
            {h.type.name} · Up to {h.max} · {formatPeso(h.type.guestFee)} each
          </span>
        )}
        <span className={`${styles.chip} ${styles.chipGreen}`}>✓ Raffle eligible</span>
      </div>

      <Form.List name="guests">
        {(fields, { add, remove }) => (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {fields.map((field, index) => (
              <section key={field.key} className={pub.panel} style={{ padding: 20 }} aria-label={`Guest ${index + 1}`}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
                  <span
                    style={{ width: 40, height: 40, borderRadius: 999, background: C.maroon, color: "#FFF", display: "grid", placeItems: "center", flex: "none" }}
                    aria-hidden
                  >
                    <LuUsers size={18} />
                  </span>
                  <h3 className={pub.display} style={{ margin: 0, fontSize: 20, flex: 1 }}>
                    Guest {index + 1}
                  </h3>
                  <Button type="text" danger onClick={() => remove(field.name)} style={{ fontWeight: 800 }}>
                    Remove
                  </Button>
                </div>
                <Form.Item name={[field.name, "key"]} hidden>
                  <Input />
                </Form.Item>
                <div className={styles.row2}>
                  <Form.Item
                    name={[field.name, "name"]}
                    label="Name"
                    rules={[{ required: true, whitespace: true, message: "Enter your guest's name." }]}
                  >
                    <Input placeholder="Full name" />
                  </Form.Item>
                  <Form.Item
                    name={[field.name, "relationship"]}
                    label="Relationship"
                    rules={[{ required: true, message: "Pick how they're related to you." }]}
                  >
                    <Select placeholder="Select" options={RELATIONSHIPS.map((r) => ({ value: r, label: r }))} />
                  </Form.Item>
                  <Form.Item name={[field.name, "meal"]} label="Meal">
                    <Select options={MEALS.map((m) => ({ value: m, label: m }))} />
                  </Form.Item>
                  <Form.Item
                    name={[field.name, "mobile"]}
                    label={<OptionalLabel>Mobile</OptionalLabel>}
                    rules={[{ pattern: /^[\d\s+-]{7,16}$/, message: "Enter a number like 917 123 4567." }]}
                  >
                    <Input inputMode="tel" placeholder="917 123 4567" />
                  </Form.Item>
                </div>
              </section>
            ))}

            {h.canAdd ? (
              <button type="button" className={styles.tile} style={{ justifyContent: "center", height: 56, fontWeight: 900, color: C.maroon }} onClick={() => add(h.newGuest())}>
                <LuPlus aria-hidden /> Add guest
              </button>
            ) : (
              <p className={pub.muted} style={{ textAlign: "center", fontWeight: 700, margin: 0 }}>
                Maximum of {h.max} guests reached
              </p>
            )}
          </div>
        )}
      </Form.List>

      <div className={styles.totalBar} role="status">
        <span>{h.summary}</span>
        <span className={styles.totalValue}>{formatPeso(h.guestsTotal)}</span>
      </div>

      <WizardActions onBack={h.back} onContinue={h.submit} />
    </Form>
  );
};

export default RegisterGuests;
