import type { IMerchPicker } from "../../../hook/public/merch.picker.hook";
import * as styles from "../../../styles/public/merch.css";
import QuantityStepper from "./QuantityStepper";

type ISelectProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string; disabled?: boolean }>;
  placeholder?: string;
  error?: string;
  wide?: boolean;
};

/** A labelled native select: large, 16 px (no zoom on phones), its error announced. */
export const MerchSelect = ({ id, label, value, onChange, options, placeholder, error, wide }: ISelectProps) => (
  <div className={wide ? `${styles.field} ${styles.wide}` : styles.field}>
    <label htmlFor={id} className={styles.fieldLabel}>
      {label}
    </label>
    <select
      id={id}
      className={styles.select}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-invalid={!!error || undefined}
      aria-describedby={error ? `${id}-error` : undefined}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
    {error && (
      <span id={`${id}-error`} className={styles.fieldError} role="alert">
        {error}
      </span>
    )}
  </div>
);

type IProps = {
  picker: IMerchPicker;
  /** Prefix for the controls' ids, unique on the page. */
  id: string;
  /** False when the product is already known (the product dialog). */
  chooseProduct?: boolean;
};

/** For (when there are people to choose from), Item, a size for each sized part, and Quantity. */
const MerchPicker = ({ picker, id, chooseProduct = true }: IProps) => (
  <div className={styles.pickerGrid}>
    {picker.people && (
      <MerchSelect
        id={`${id}-owner`}
        label="For"
        value={picker.owner}
        onChange={picker.setOwner}
        options={picker.people}
        error={picker.errors.owner}
        wide
      />
    )}
    {chooseProduct && (
      <MerchSelect
        id={`${id}-item`}
        label="Item"
        value={picker.productId}
        onChange={picker.setProduct}
        options={picker.products}
        placeholder="Choose an item"
        error={picker.errors.product}
        wide
      />
    )}
    {picker.parts.map((part) => (
      <MerchSelect
        key={part.id}
        id={`${id}-part-${part.id}`}
        label={part.label}
        value={part.value}
        onChange={(value) => picker.setPart(part.id, value)}
        options={part.options}
        placeholder="Choose a size"
        error={picker.errors.parts[part.id] || undefined}
      />
    ))}
    <div className={styles.field}>
      <span className={styles.fieldLabel}>
        Quantity
      </span>
      <QuantityStepper
        label={picker.product?.name ?? "items"}
        value={picker.quantity}
        onDecrease={() => picker.setQuantity(picker.quantity - 1)}
        onIncrease={() => picker.setQuantity(picker.quantity + 1)}
        canDecrease={picker.canDecrease}
        canIncrease={picker.canIncrease}
      />
    </div>
  </div>
);

export default MerchPicker;
