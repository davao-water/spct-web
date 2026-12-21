import { DatePicker } from "antd";
import dayjs from "dayjs";
import type { IFieldA11y } from "./SettingField";

type IProps = IFieldA11y & {
  /** Manila wall time ("2027-03-01T09:00") or "" for none. */
  value: string;
  placeholder: string;
  onChange: (wall: string) => void;
};

/** A window's opening or closing time, typed as Philippine time; clearing it removes the limit. */
const WindowPicker = ({ value, placeholder, onChange, ...a }: IProps) => (
  <DatePicker
    {...a}
    style={{ width: "100%" }}
    showTime={{ format: "h:mm A", use12Hours: true, minuteStep: 5 }}
    format="D MMM YYYY, h:mm A"
    allowClear
    placeholder={placeholder}
    value={value ? dayjs(value) : null}
    onChange={(d) => onChange(d ? d.format("YYYY-MM-DDTHH:mm") : "")}
  />
);

export default WindowPicker;
