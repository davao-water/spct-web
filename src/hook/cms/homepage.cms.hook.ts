import { useState } from "react";
import { message } from "antd";
import type {
  IHighlightIcon,
  IHomepageHighlight,
  IHomepageResponse,
  IHomepageSection,
  IHomepageState,
} from "../../models/data/cms/cms.response";
import { formatShortDate } from "../../utils/format.utils";
import { useCmsHomepage, usePublishHomepage } from "../data/cms/cms.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { showCmsError } from "./cms.common.hook";

export const MAX_HIGHLIGHTS = 8;

export const HIGHLIGHT_ICONS: { value: IHighlightIcon; label: string }[] = [
  { value: "people", label: "People" },
  { value: "plate", label: "Plate" },
  { value: "microphone", label: "Microphone" },
  { value: "medal", label: "Medal" },
  { value: "gift", label: "Gift" },
  { value: "pennant", label: "Pennant" },
  { value: "music", label: "Music" },
  { value: "camera", label: "Camera" },
  { value: "star", label: "Star" },
];

export const HOMEPAGE_STATES: { value: IHomepageState; label: string; note: string }[] = [
  { value: "pre_event", label: "Pre-event", note: "Countdown, register now" },
  { value: "event_day", label: "Event day", note: "Show my QR pass, live program" },
  { value: "post_event", label: "Post-event", note: "Thank you, final count" },
];

type IDraft = Omit<IHomepageResponse, "publishedAt" | "publishedByName">;

/** CMS · Homepage: the hero words, the night's highlights, which sections show, and the state. */
export const useHomepageCmsHook = () => {
  const { eventId } = useCurrentEventHook();
  const homepage = useCmsHomepage(eventId);
  const publish = usePublishHomepage();

  const [loaded, setLoaded] = useState<IHomepageResponse>();
  const [draft, setDraft] = useState<IDraft>();
  const [isDirty, setIsDirty] = useState(false);
  if (homepage.data && homepage.data !== loaded) {
    setLoaded(homepage.data);
    setDraft(homepage.data);
    setIsDirty(false);
  }

  const update = (patch: Partial<IDraft>) => {
    setDraft((d) => (d ? { ...d, ...patch } : d));
    setIsDirty(true);
  };

  const highlights = draft?.highlights ?? [];
  const setHighlight = (index: number, patch: Partial<IHomepageHighlight>) =>
    update({ highlights: highlights.map((x, i) => (i === index ? { ...x, ...patch } : x)) });

  const published = homepage.data;
  const subtitle = published?.publishedAt
    ? `${isDirty ? "Unpublished changes · " : ""}last published ${formatShortDate(published.publishedAt)}${published.publishedByName ? ` by ${published.publishedByName}` : ""}`
    : isDirty
      ? "Unpublished changes"
      : "Not published yet";

  const submit = () => {
    if (!eventId || !draft) return;
    if (!draft.themeTitle.trim()) {
      message.error("Give the homepage a theme title.");
      return;
    }
    publish.mutate(
      {
        eventId,
        themeTitle: draft.themeTitle,
        lineAboveTitle: draft.lineAboveTitle,
        slogan: draft.slogan,
        highlightsIntro: draft.highlightsIntro,
        highlights: highlights.filter((x) => x.label.trim()),
        sections: draft.sections.map(({ key, isVisible }) => ({ key, isVisible })),
        state: draft.state,
      },
      { onSuccess: () => message.success("Homepage published."), onError: showCmsError },
    );
  };

  return {
    subtitle: homepage.data ? subtitle : "",
    draft,
    isLoading: homepage.isLoading,
    error: homepage.error,
    refetch: homepage.refetch,
    isDirty,
    update,
    highlights,
    canAddHighlight: highlights.length < MAX_HIGHLIGHTS,
    setHighlight,
    addHighlight: () => update({ highlights: [...highlights, { label: "", icon: "star" }] }),
    removeHighlight: (index: number) => update({ highlights: highlights.filter((_, i) => i !== index) }),
    toggleSection: (key: IHomepageSection["key"], isVisible: boolean) =>
      update({ sections: (draft?.sections ?? []).map((s) => (s.key === key ? { ...s, isVisible } : s)) }),
    discard: () => {
      if (homepage.data) setDraft(homepage.data);
      setIsDirty(false);
    },
    publish: submit,
    isPublishing: publish.isPending,
  };
};
