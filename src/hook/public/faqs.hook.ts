import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import type { IFaqTopicResponse } from "../../models/data/public/faqs.response";
import { parseInline, type IInline } from "../../utils/markdown.utils";
import { useFaqs } from "../data/public/pages.hook";

export interface ITopicChipView {
  /** "" for all topics. */
  key: string;
  label: string;
  count: number;
  active: boolean;
}

export interface IFaqView {
  id: string;
  question: string;
  answer: IInline[];
}

export interface IFaqGroupView {
  name: string;
  items: IFaqView[];
}

/** "Check-In" → "check-in", "Event Day" → "event-day": the ?topic= value. */
export const topicKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const buildFaqsView = (topics: IFaqTopicResponse[], selected: string) => {
  const current = topics.some((t) => topicKey(t.name) === selected) ? selected : "";
  const total = topics.reduce((n, t) => n + t.items.length, 0);
  const chips: ITopicChipView[] = [
    { key: "", label: "All topics", count: total, active: current === "" },
    ...topics.map((t) => ({ key: topicKey(t.name), label: t.name, count: t.items.length, active: current === topicKey(t.name) })),
  ];
  const groups: IFaqGroupView[] = topics
    .filter((t) => current === "" || topicKey(t.name) === current)
    .map((t) => ({
      name: t.name,
      items: t.items.map((item) => ({ id: item.id, question: item.question, answer: parseInline(item.answer) })),
    }));
  return { chips, groups };
};

/** The FAQs page: a topic filter (kept in ?topic=) and one open answer at a time. */
export const useFaqsPage = () => {
  const { data, isLoading, error } = useFaqs();
  const [params, setParams] = useSearchParams();
  const selected = params.get("topic") ?? "";
  const view = useMemo(() => (data ? buildFaqsView(data, selected) : undefined), [data, selected]);

  // undefined: the first question shown is open; null: all are closed.
  const [picked, setPicked] = useState<string | null>();
  const openId = picked === undefined ? (view?.groups[0]?.items[0]?.id ?? null) : picked;
  const toggle = (id: string) => setPicked(openId === id ? null : id);

  const pickTopic = (key: string) => {
    setPicked(undefined);
    setParams(key ? { topic: key } : {}, { replace: true, preventScrollReset: true });
  };

  return { view, isLoading, failed: !!error, openId, toggle, pickTopic };
};
