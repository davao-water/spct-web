import { useRef, useState } from "react";
import { message } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useNavigate, useParams } from "react-router";
import type { IAnnouncementSaveRequest } from "../../models/data/cms/cms.request";
import type { IAdminAnnouncementResponse, IStoredImage } from "../../models/data/cms/cms.response";
import { announcementPath, cmsAnnouncementPath, cmsAnnouncementsPath } from "../../routes/common/main.route";
import { parseMarkdown } from "../../utils/markdown.utils";
import { useCmsAnnouncement, useCmsAnnouncements, useSaveAnnouncement } from "../data/cms/cms.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { showCmsError, useCmsThemeVars } from "./cms.common.hook";

export type IEditorStatus = IAnnouncementSaveRequest["status"];

export interface IEditorDraft {
  title: string;
  summary: string;
  body: string;
  categoryId?: string;
  status: IEditorStatus;
  publishAt?: Dayjs;
  cover?: IStoredImage;
}

const EMPTY: IEditorDraft = { title: "", summary: "", body: "", status: "draft" };

const draftOf = (a: IAdminAnnouncementResponse): IEditorDraft => ({
  title: a.title,
  summary: a.summary,
  body: a.body,
  categoryId: a.categoryId,
  // Scheduled is published with a later date: the date picker shows which.
  status: a.status === "scheduled" ? "published" : a.status,
  publishAt: a.publishAt ? dayjs(a.publishAt) : undefined,
  cover: a.cover,
});

export type IFormat = "bold" | "heading" | "bullets" | "steps" | "link" | "note";

/** Wraps the selection, or prefixes its lines, with the Markdown the parser reads. */
const applyFormat = (text: string, start: number, end: number, format: IFormat) => {
  const selected = text.slice(start, end);
  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  const prefixLines = (prefix: (i: number) => string) => {
    const block = text.slice(lineStart, end) || "";
    const next = block
      .split("\n")
      .map((line, i) => prefix(i) + line)
      .join("\n");
    return { text: text.slice(0, lineStart) + next + text.slice(end), caret: lineStart + next.length };
  };
  switch (format) {
    case "bold": {
      const inner = selected || "bold text";
      return { text: `${text.slice(0, start)}**${inner}**${text.slice(end)}`, caret: start + inner.length + 4 };
    }
    case "link": {
      const inner = selected || "link text";
      const insert = `[${inner}](https://)`;
      return { text: text.slice(0, start) + insert + text.slice(end), caret: start + insert.length - 1 };
    }
    case "heading":
      return prefixLines(() => "## ");
    case "bullets":
      return prefixLines(() => "- ");
    case "steps":
      return prefixLines((i) => `${i + 1}. `);
    case "note":
      return prefixLines(() => "> ");
  }
};

/**
 * The announcement editor: a new one at …/announcements/new, else the one in
 * the address. Holds the draft until it is saved.
 */
export const useAnnouncementEditorHook = () => {
  const { announcementId } = useParams();
  const isNew = announcementId === "new";
  const navigate = useNavigate();
  const { eventId } = useCurrentEventHook();
  const existing = useCmsAnnouncement(isNew ? undefined : announcementId);
  const list = useCmsAnnouncements(eventId);
  const save = useSaveAnnouncement();
  const themeVars = useCmsThemeVars();
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);

  // The draft starts from the loaded announcement, once it arrives.
  const [loadedId, setLoadedId] = useState<string>();
  const [draft, setDraft] = useState<IEditorDraft>(EMPTY);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  if (existing.data && loadedId !== existing.data.id) {
    setLoadedId(existing.data.id);
    setDraft(draftOf(existing.data));
  }

  const update = (patch: Partial<IEditorDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setIsDirty(true);
  };

  const format = (kind: IFormat) => {
    const el = bodyRef.current;
    const start = el?.selectionStart ?? draft.body.length;
    const end = el?.selectionEnd ?? draft.body.length;
    const next = applyFormat(draft.body, start, end, kind);
    update({ body: next.text });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(next.caret, next.caret);
    });
  };

  const isScheduled = draft.status === "published" && draft.publishAt != null && draft.publishAt.isAfter(dayjs());

  const submit = (thenLeave: boolean) => {
    if (!eventId) return;
    if (!draft.title.trim()) {
      message.error("Give the announcement a title.");
      return;
    }
    save.mutate(
      {
        eventId,
        id: isNew ? undefined : announcementId,
        title: draft.title,
        summary: draft.summary,
        body: draft.body,
        categoryId: draft.categoryId,
        status: draft.status,
        publishAt: draft.publishAt?.toISOString(),
        coverPath: draft.cover?.path,
      },
      {
        onSuccess: (saved) => {
          setIsDirty(false);
          message.success(
            saved.status === "scheduled" ? "Saved. It goes out on its publish date." : saved.status === "published" ? "Published." : "Saved.",
          );
          if (thenLeave) navigate(cmsAnnouncementsPath);
          else if (isNew) navigate(cmsAnnouncementPath(saved.id), { replace: true });
        },
        onError: showCmsError,
      },
    );
  };

  const saved = existing.data;

  return {
    isNew,
    heading: isNew ? "New announcement" : (saved?.title ?? "Announcement"),
    isLoading: !isNew && existing.isLoading,
    error: isNew ? null : existing.error,
    categories: list.data?.categories ?? [],
    draft,
    update,
    format,
    bodyRef,
    isScheduled,
    isDirty,
    isSaving: save.isPending,
    save: () => submit(false),
    saveAndLeave: () => submit(true),
    authorName: saved?.authorName,
    // The live page, once this one is out.
    publicUrl: saved?.status === "published" ? announcementPath(saved.slug) : undefined,
    themeVars,
    isPreviewOpen,
    openPreview: () => setIsPreviewOpen(true),
    closePreview: () => setIsPreviewOpen(false),
    previewBlocks: isPreviewOpen ? parseMarkdown(draft.body) : [],
  };
};
