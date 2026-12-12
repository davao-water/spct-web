import { Button, DatePicker } from "antd";
import { LuDownload } from "react-icons/lu";
import PageHeader from "../common/page/PageHeader";
import type { IRange } from "../../hook/report/reports.hook";

interface IProps {
  subtitle: string;
  range?: IRange;
  onRange?: (range: IRange) => void;
  onExport: () => void;
  canExport: boolean;
}

/** A report's title row: the optional date range and Export CSV. */
const ReportHeader = ({ subtitle, range, onRange, onExport, canExport }: IProps) => (
  <PageHeader
    subtitle={subtitle}
    actions={
      <>
        {onRange && (
          <DatePicker.RangePicker
            value={range}
            onChange={(value) => onRange(value && value[0] && value[1] ? [value[0], value[1]] : null)}
            format="D MMM YYYY"
            allowClear
            placeholder={["From", "To"]}
            aria-label="Date range"
          />
        )}
        <Button icon={<LuDownload />} onClick={onExport} disabled={!canExport}>
          Export CSV
        </Button>
      </>
    }
  />
);

export default ReportHeader;
