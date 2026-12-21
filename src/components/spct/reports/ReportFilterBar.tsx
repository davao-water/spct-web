import { Button, DatePicker, Input, Select } from "antd";
import dayjs from "dayjs";
import { LuSearch } from "react-icons/lu";
import { card } from "../../../styles/common/surface.css";
import * as styles from "../../../styles/spct/reports.css";

const DAY = "YYYY-MM-DD";

type IProps = {
  from?: string;
  through?: string;
  batch?: number;
  search?: string;
  status?: string;
  /** Current-state reports take no days; whole-event ones no batch. */
  current: boolean;
  full: boolean;
  batchOptions: { value: number; label: string }[];
  tags: string[];
  tagLabel: string;
  isFiltered: boolean;
  onRange: (from?: string, through?: string) => void;
  onBatch: (batch?: number) => void;
  onSearch: (value: string) => void;
  onStatus: (status?: string) => void;
  onReset: () => void;
};

/** Every filter in one row: Manila days, batch, search and the report's own status filter. */
const ReportFilterBar = (p: IProps) => (
  <div className={`${card} ${styles.filters}`} role="group" aria-label="Report filters">
    <label className={styles.field}>
      Days · Philippine time
      {p.current ? (
        <span className={styles.fieldNote}>Current figures</span>
      ) : (
        <DatePicker.RangePicker
          allowEmpty={[true, true]}
          format="D MMM YYYY"
          placeholder={["Start", "Now"]}
          value={[p.from ? dayjs(p.from) : null, p.through ? dayjs(p.through) : null]}
          onChange={(v) => p.onRange(v?.[0]?.format(DAY), v?.[1]?.format(DAY))}
          aria-label="Days"
        />
      )}
    </label>
    <label className={styles.field}>
      Batch
      {p.full ? (
        <span className={styles.fieldNote}>All batches</span>
      ) : (
        <Select<number>
          allowClear
          showSearch
          placeholder="All batches"
          optionFilterProp="label"
          options={p.batchOptions}
          value={p.batch}
          onChange={(v) => p.onBatch(v)}
          style={{ width: 160 }}
          aria-label="Batch"
        />
      )}
    </label>
    <label className={styles.field}>
      Search
      <Input
        allowClear
        prefix={<LuSearch aria-hidden />}
        placeholder="Any column"
        value={p.search ?? ""}
        onChange={(e) => p.onSearch(e.target.value)}
        style={{ width: 240 }}
        aria-label="Search the report"
      />
    </label>
    {p.tags.length > 0 && (
      <label className={styles.field}>
        {p.tagLabel}
        <Select<string>
          allowClear
          placeholder="All"
          options={p.tags.map((t) => ({ value: t, label: t }))}
          value={p.status}
          onChange={(v) => p.onStatus(v)}
          style={{ width: 190 }}
          aria-label={`Filter by ${p.tagLabel.toLowerCase()}`}
        />
      </label>
    )}
    {p.isFiltered && (
      <Button type="link" onClick={p.onReset}>
        Reset filters
      </Button>
    )}
  </div>
);

export default ReportFilterBar;
