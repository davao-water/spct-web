import { Tooltip } from "antd";
import { useToken } from "../../App";
import { sparkline } from "../../styles/dashboard/dashboard.css";

type IProps = {
  /** Oldest first, evenly spaced. */
  values: number[];
  /** Minutes between two values, for the hover readout. */
  stepMinutes: number;
  width?: number;
  height?: number;
  /** Describes the trend for screen readers. */
  label: string;
};

/**
 * A single-series trend line for a stat card: 2px line, a faint area under it,
 * and a marker on the latest value. Each point has a hover readout; the card's
 * title names the series, so there is no legend.
 */
const Sparkline = ({ values, stepMinutes, width = 132, height = 36, label }: IProps) => {
  const { token } = useToken();
  if (values.length < 2) return null;

  const pad = 3;
  const max = Math.max(...values, 1);
  const x = (i: number) => (i / (values.length - 1)) * width;
  const y = (v: number) => height - pad - (v / max) * (height - pad * 2);
  const points = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const last = values.length - 1;
  const ink = token.colorSuccess;
  const slot = width / (values.length - 1);

  return (
    <svg
      className={sparkline}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
    >
      <polygon
        points={`0,${height} ${points.join(" ")} ${width},${height}`}
        fill={ink}
        fillOpacity={0.08}
      />
      <polyline
        points={points.join(" ")}
        fill="none"
        stroke={ink}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={x(last)} cy={y(values[last])} r={6} fill={ink} fillOpacity={0.18} />
      <circle
        cx={x(last)}
        cy={y(values[last])}
        r={4}
        fill={ink}
        stroke={token.colorBgContainer}
        strokeWidth={2}
      />
      {/* Hit areas wider than the line, one per point. */}
      {values.map((v, i) => {
        const minutesAgo = (last - i) * stepMinutes;
        return (
          <Tooltip
            key={i}
            title={`${v}/min · ${minutesAgo === 0 ? "now" : `${minutesAgo} min ago`}`}
            mouseEnterDelay={0}
          >
            <rect
              x={Math.max(0, x(i) - slot / 2)}
              y={0}
              width={slot}
              height={height}
              fill="transparent"
            />
          </Tooltip>
        );
      })}
    </svg>
  );
};

export default Sparkline;
