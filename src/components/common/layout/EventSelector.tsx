import { Button, Dropdown, type MenuProps } from "antd";
import { LuCalendarDays, LuChevronDown } from "react-icons/lu";
import type { IEventResponse, IEventStatus } from "../../../models/data/event/event.response";
import { useToken } from "../../../App";
import { themeTokenVars } from "../../../utils/theme.vars.utils";
import * as styles from "../../../styles/layout/protected.layout.css";

const DOT: Record<IEventStatus, string> = {
  live: styles.eventDotLive,
  upcoming: styles.eventDotUpcoming,
  closed: styles.eventDotClosed,
};

const STATUS_WORD: Record<IEventStatus, string> = {
  live: "live",
  upcoming: "upcoming",
  closed: "closed",
};

const Dot = ({ status }: { status: IEventStatus }) => (
  <span className={`${styles.eventDot} ${DOT[status]}`} aria-hidden />
);

type IProps = {
  events: IEventResponse[];
  event?: IEventResponse;
  onSelect: (eventId: number) => void;
  onManage: () => void;
  className?: string;
};

/** Which event every admin screen shows; switching here rescopes them all. */
const EventSelector = ({ events, event, onSelect, onManage, className }: IProps) => {
  const { token } = useToken();
  const items: MenuProps["items"] = [
    ...events.map((e) => ({
      key: String(e.id),
      icon: <Dot status={e.status} />,
      label: `${e.name} · ${STATUS_WORD[e.status]}`,
    })),
    { type: "divider" as const },
    { key: "manage", icon: <LuCalendarDays />, label: "Manage events" },
  ];

  return (
    <Dropdown
      trigger={["click"]}
      // The menu is portalled outside the layout; the status dots need the vars.
      overlayStyle={themeTokenVars(token)}
      menu={{
        items,
        selectable: true,
        selectedKeys: event ? [String(event.id)] : [],
        onClick: ({ key }) => (key === "manage" ? onManage() : onSelect(Number(key))),
      }}
    >
      <Button
        className={`${styles.eventButton} ${className ?? ""}`}
        aria-label={event ? `Event: ${event.name}. Switch event` : "Choose an event"}
        loading={!event && events.length === 0}
      >
        {event && <Dot status={event.status} />}
        <span>{event?.name ?? "Choose an event"}</span>
        <LuChevronDown aria-hidden />
      </Button>
    </Dropdown>
  );
};

export default EventSelector;
