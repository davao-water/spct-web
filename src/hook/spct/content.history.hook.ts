import { useToken } from "../../App";
import type { ContentSection } from "../../models/data/spct/spct.content.request";
import { useContentItem } from "../data/spct/spct.content.hook";
import { REVISION_PILL } from "./content.form.hook";
import { formatPht } from "../../utils/spct.merch.utils";
import { deskErrorMessage } from "../../utils/spct.raffle.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

/** An entry's revisions, newest first, with who saved each and when it was (or will be) on the website. */
export const useContentHistoryHook = (target: { id: string; section: ContentSection; title: string } | undefined) => {
  const { token } = useToken();
  const item = useContentItem(target?.id);
  const detail = item.data?.data;

  return {
    themeVars: themeTokenVars(token),
    open: !!target,
    title: target?.title ?? "",
    isLoading: !!target && item.isPending,
    error: item.error ? deskErrorMessage(item.error, "The history didn't load.", "entry") : undefined,
    archivedAt: detail?.archivedAt ? formatPht(detail.archivedAt) : undefined,
    version: item.data?.version,
    rows: (detail?.revisions ?? []).map((r) => ({
      revision: r.revision,
      title: r.payload.title,
      payload: r.payload,
      state: r.state,
      pill: REVISION_PILL[r.state],
      by: r.by,
      savedAt: r.savedAt ? formatPht(r.savedAt) : undefined,
      window:
        r.publishAt &&
        `${r.state === "scheduled" ? "Goes live" : "Published"} ${formatPht(r.publishAt)}${r.endAt ? ` · ends ${formatPht(r.endAt)}` : ""}`,
    })),
  };
};
