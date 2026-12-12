import { DatePicker } from "antd";
import dayjs from "dayjs";

interface IProps {
  /** "2027-12-11", as the API stores it. */
  value?: string;
  onChange?: (value?: string) => void;
  placeholder?: string;
}

/** A date picker that reads and writes "YYYY-MM-DD", shown as "Sat, 11 Dec 2027". */
const DateField = ({ value, onChange, placeholder }: IProps) => (
  <DatePicker
    format="ddd, D MMM YYYY"
    placeholder={placeholder}
    style={{ width: "100%" }}
    value={value ? dayjs(value) : null}
    onChange={(date) => onChange?.(date ? date.format("YYYY-MM-DD") : undefined)}
  />
);

export default DateField;
