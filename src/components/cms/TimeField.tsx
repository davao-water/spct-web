import { TimePicker } from "antd";
import dayjs from "dayjs";

interface IProps {
  /** "17:00", as the API stores it. */
  value?: string;
  onChange?: (value?: string) => void;
  placeholder?: string;
}

/** A 12-hour time picker that reads and writes "HH:mm". */
const TimeField = ({ value, onChange, placeholder }: IProps) => (
  <TimePicker
    use12Hours
    format="h:mm A"
    minuteStep={5}
    needConfirm={false}
    placeholder={placeholder}
    style={{ width: "100%" }}
    value={value ? dayjs(`2000-01-01T${value}`) : null}
    onChange={(time) => onChange?.(time ? time.format("HH:mm") : undefined)}
  />
);

export default TimeField;
