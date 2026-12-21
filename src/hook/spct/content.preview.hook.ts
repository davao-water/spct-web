import { useEffect, useState } from "react";
import { useToken } from "../../App";
import { useContentPreview } from "../data/spct/spct.content.hook";
import type { IPreviewTarget } from "./content.page.hook";
import { sectionInfo } from "./content.form.hook";
import { deskErrorMessage } from "../../utils/spct.raffle.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

export type PreviewWidth = "desktop" | "mobile" | "social";

/**
 * What the public site would show with one revision in place, from the server (the same rules
 * as the live site: schedules, expiry, pinned announcements first, hidden products dropped).
 */
export const useContentPreviewHook = (target: IPreviewTarget | undefined) => {
  const { token } = useToken();
  const preview = useContentPreview(target?.id, target?.revision);
  const isSharing = target?.section === "sharing";
  const [width, setWidth] = useState<PreviewWidth>("desktop");

  useEffect(() => {
    setWidth(isSharing ? "social" : "desktop");
  }, [target?.id, isSharing]);

  const sections = preview.data?.sections;
  const section = target?.section ?? "homepage";
  const entries = sections?.[section] ?? [];

  return {
    themeVars: themeTokenVars(token),
    open: !!target,
    title: target ? `Preview · ${sectionInfo(section).label}` : "",
    revision: target?.revision,
    section,
    isSharing,
    isLoading: !!target && preview.isPending,
    error: preview.error ? deskErrorMessage(preview.error, "The preview didn't load.", "entry") : undefined,
    widths: isSharing
      ? [{ value: "social" as const, label: "Social card" }, { value: "desktop" as const, label: "Search result" }]
      : [{ value: "desktop" as const, label: "Desktop" }, { value: "mobile" as const, label: "Mobile" }],
    width,
    setWidth,
    entries,
    previewedId: preview.data?.previewOf.id,
    // The homepage's own entry decides which parts show; the preview lists the others under it.
    homepageHidden: sections?.homepage[0]?.hidden ?? [],
    sharing: sections?.sharing[0],
    /** Link cards and search results name the site by its address. */
    host: window.location.host,
  };
};
