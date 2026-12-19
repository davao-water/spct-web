import type { CSSProperties } from "react";
import { Alert, AutoComplete, Form, Input, Modal, Select, Switch } from "antd";
import { BUNDLE_CATEGORY, type IProductForm } from "../../../hook/spct/merch.products.hook";
import type { ICatalogProduct } from "../../../models/data/spct/spct.merch.response";
import * as merch from "../../../styles/spct/merch.css";
import * as styles from "../../../styles/spct/staff.css";
import { errorBesideFields, pesoInput } from "../../../utils/spct.merch.utils";

type IProps = {
  product?: ICatalogProduct | "new";
  categories: string[];
  saving: boolean;
  error?: string;
  fieldErrors: Record<string, string>;
  themeVars: CSSProperties;
  onCancel: () => void;
  onSave: (values: IProductForm) => void;
};

const fieldProps = (errors: Record<string, string>, name: string) =>
  errors[name] ? { validateStatus: "error" as const, help: errors[name] } : {};

/** Add a product, or edit one: name, category, price in pesos, description, listing and extra sizes. */
const ProductModal = ({ product, categories, saving, error, fieldErrors, themeVars, onCancel, onSave }: IProps) => {
  const [form] = Form.useForm<IProductForm>();
  const isNew = product === "new";
  const existing = product && product !== "new" ? product : undefined;
  const isBundle = existing?.kind === "bundle";
  const sizes = existing && !isBundle ? existing.options[0]?.variants.map((v) => v.label) ?? [] : [];

  return (
    <Modal
      open={!!product}
      title={isNew ? "Add product" : `Edit ${existing?.name ?? "product"}`}
      okText="Save product"
      onOk={() => form.submit()}
      confirmLoading={saving}
      onCancel={onCancel}
      styles={{ content: themeVars }}
      width={520}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={
          existing
            ? {
                name: existing.name,
                category: existing.category,
                price: pesoInput(existing.price),
                description: existing.description,
                listed: existing.listed !== false,
                sizes: [],
              }
            : { listed: false, sizes: [] }
        }
        onFinish={onSave}
      >
        {isNew && (
          <Form.Item
            name="code"
            label="Code"
            extra="Short and unique, e.g. SPCT-13. It can't be changed later."
            rules={[{ required: true, whitespace: true, message: "Give the product a code." }]}
            {...fieldProps(fieldErrors, "code")}
          >
            <Input maxLength={20} aria-label="Code" />
          </Form.Item>
        )}
        <Form.Item name="name" label="Name" rules={[{ required: true, whitespace: true, message: "Enter a product name." }]} {...fieldProps(fieldErrors, "name")}>
          <Input maxLength={100} aria-label="Name" />
        </Form.Item>
        <div className={styles.formRow}>
          <Form.Item
            name="category"
            label="Category"
            rules={[
              { required: true, whitespace: true, message: "Choose or type a category." },
              {
                validator: (_, v?: string) =>
                  !isBundle && v?.trim().toLowerCase() === BUNDLE_CATEGORY.toLowerCase()
                    ? Promise.reject(new Error("Bundles are set up from their parts; choose another category."))
                    : Promise.resolve(),
              },
            ]}
            {...fieldProps(fieldErrors, "category")}
          >
            <AutoComplete
              disabled={isBundle}
              options={categories.map((c) => ({ value: c }))}
              filterOption={(input, option) => (option?.value ?? "").toLowerCase().includes(input.toLowerCase())}
              aria-label="Category"
            />
          </Form.Item>
          <Form.Item
            name="price"
            label="Unit price (₱)"
            rules={[{ required: true, whitespace: true, message: "Enter a price." }]}
            {...fieldProps(fieldErrors, "price")}
          >
            <Input inputMode="decimal" prefix="₱" placeholder="1,500" aria-label="Unit price in pesos" />
          </Form.Item>
        </div>
        {existing && <p className={merch.note}>A new price applies to new orders only. Orders already placed keep the price they were placed at.</p>}
        <Form.Item name="description" label="Description" {...fieldProps(fieldErrors, "description")}>
          <Input.TextArea rows={2} maxLength={500} aria-label="Description" />
        </Form.Item>
        {!isBundle && (
          <Form.Item
            name="sizes"
            label={isNew ? "Sizes or options" : "Add sizes"}
            extra={
              isNew
                ? "Type each size and press Enter (XS, S, M…). Leave empty for a one-size item."
                : `Current: ${sizes.join(", ") || "Standard"}. Sizes can be added, not removed.`
            }
            {...fieldProps(fieldErrors, isNew ? "variants" : "addVariants")}
          >
            <Select mode="tags" open={false} tokenSeparators={[","]} aria-label="Sizes" placeholder={isNew ? "Standard" : "New sizes"} />
          </Form.Item>
        )}
        {isBundle && <p className={styles.meta}>A bundle takes its sizes from its parts.</p>}
        <Form.Item name="listed" label="Listed for sale" valuePropName="checked" extra="Hidden products can't be ordered, here or on the public site.">
          <Switch aria-label="Listed for sale" />
        </Form.Item>
      </Form>
      {errorBesideFields(error, fieldErrors, ["code", "name", "category", "price", "description", "variants", "addVariants"]) && (
        <Alert type="error" showIcon message={error} />
      )}
    </Modal>
  );
};

export default ProductModal;
