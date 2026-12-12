import { useMemo, useState } from "react";
import dayjs from "dayjs";
import type { IProgramEntryResponse, IProgramResponse, IProgramStatus } from "../../models/data/public/program.response";
import { useProgram } from "../data/public/pages.hook";
import { eveningReminders } from "./homecoming.hook";

export interface IProgramItemView extends IProgramEntryResponse {
  statusLabel: string;
  /** A mark before the label (✓, ●, ✕); the label alone is read out. */
  statusMark: string;
}

export interface IProgramView {
  /** The hero's line: "Sun, 16 May 2027", then " · " and the venue on wide screens. */
  date: string;
  venue: string;
  /** Over the timeline: "Sunday, 16 May". */
  day: string;
  items: IProgramItemView[];
  reminders: string[];
}

const STATUS: Record<IProgramStatus, { label: string; mark: string }> = {
  done: { label: "Completed", mark: "✓" },
  now: { label: "Happening now", mark: "●" },
  upcoming: { label: "Upcoming", mark: "" },
  cancelled: { label: "Cancelled", mark: "✕" },
};

export const buildProgramView = (program: IProgramResponse): IProgramView => {
  const date = dayjs(program.startsAt);
  return {
    date: date.format("ddd, D MMM YYYY"),
    venue: program.venue,
    day: date.format("dddd, D MMMM"),
    items: program.items.map((item) => ({
      ...item,
      statusLabel: STATUS[item.status].label,
      statusMark: STATUS[item.status].mark,
    })),
    reminders: eveningReminders(program.items.filter((item) => item.status !== "cancelled")),
  };
};

/** The Program page: the timeline, one item open at a time (what's happening now, at first). */
export const useProgramPage = () => {
  const { data, isLoading } = useProgram();
  const view = useMemo(() => (data ? buildProgramView(data) : undefined), [data]);

  // undefined until the visitor opens or closes one; null when all are closed.
  const [picked, setPicked] = useState<string | null>();
  const openId = picked === undefined ? (view?.items.find((item) => item.status === "now")?.id ?? null) : picked;
  const toggle = (id: string) => setPicked(openId === id ? null : id);

  return { view, isLoading, openId, toggle };
};
