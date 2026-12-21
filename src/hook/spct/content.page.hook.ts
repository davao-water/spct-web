import { useMemo, useState } from "react";
import { message } from "antd";
import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import type { ContentSection, ContentState, IContentListRequest } from "../../models/data/spct/spct.content.request";
import type { IContentEntry } from "../../models/data/spct/spct.content.response";
import { SpctContentServices } from "../../services/data/spct/spct.content.services";
import { contentKeys, useContentList } from "../data/spct/spct.content.hook";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { isSection, sectionInfo, SECTIONS, STATE_PILL } from "./content.form.hook";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { deskErrorMessage, isStaleError } from "../../utils/spct.raffle.utils";

export type CountedState = Exclude<ContentState, "none">;
const COUNTED: CountedState[] = ["published", "scheduled", "draft", "expired", "archived"];
const COUNT_FOOT: Record<CountedState, string> = {
  published: "On the website now",
  scheduled: "Going live later · PHT",
  draft: "Not on the website yet",
  expired: "Past their end time",
  archived: "Off the website",
};

/** Opens the editor: a new entry, the newest revision of one, or an old revision restored as a draft. */
export interface IEditorTarget {
  section: ContentSection;
  id?: string;
  restoreRevision?: number;
  /** Where a new entry goes: the end of its section. */
  position: number;
}

/** A draft revision ready to go live, with the entry's version for If-Match. */
export interface IPublishTarget {
  id: string;
  version: number;
  revision: number;
  section: ContentSection;
  title: string;
}

export interface IPreviewTarget {
  id: string;
  revision: number;
  section: ContentSection;
  title: string;
}

/** Website content: one section's entries in website order, or every entry in one state. */
export const useWebsiteContentHook = () => {
  const client = useQueryClient();
  const { can } = useStaffAccess();
  const [params, setParams] = useSearchParams();
  const rawSection = params.get("section");
  const section: ContentSection = isSection(rawSection) ? rawSection : "homepage";
  const rawStatus = params.get("status") as CountedState | null;
  const status = rawStatus && COUNTED.includes(rawStatus) ? rawStatus : undefined;
  const info = sectionInfo(section);

  // Every entry of a section fits one page, so the order shown is the whole order.
  const request: IContentListRequest = status ? { status, pageSize: 100 } : { section, pageSize: 100 };
  const list = useContentList(request);
  const rows = useMemo(() => list.data?.items ?? [], [list.data]);

  const [editor, setEditor] = useState<IEditorTarget>();
  const [publish, setPublish] = useState<IPublishTarget>();
  const [archive, setArchive] = useState<IContentEntry>();
  const [history, setHistory] = useState<{ id: string; section: ContentSection; title: string }>();
  const [preview, setPreview] = useState<IPreviewTarget>();

  const send = useWriteKey();
  const move = useStaffMutation(async (v: { entry: IContentEntry; position: number }) => {
    // A move is a PATCH with the newest revision's fields unchanged: read them (and the current version) first.
    const item = await client.fetchQuery({ queryKey: contentKeys.item(v.entry.id), queryFn: () => SpctContentServices.item(v.entry.id), staleTime: 0 });
    const body = { section: v.entry.section, payload: item.data.revisions[0].payload, position: v.position };
    return send(body, (key) => SpctContentServices.revise(v.entry.id, body, item.version ?? v.entry.version, key));
  });

  const canEdit = can("content");
  const singletonEntry = info.singleton ? rows[0] : undefined;
  // Moving an archived entry would bring it back as a draft, so only the others move.
  const movable = canEdit && !status && !info.singleton && rows.length > 1;

  return {
    isFirstLoad: list.isPending,
    isFetching: list.isFetching,
    error: list.error ? spctErrorMessage(list.error, "The website content didn't load.") : undefined,
    refetch: () => void list.refetch(),
    canEdit,
    section,
    info,
    status,
    statusLabel: status ? STATE_PILL[status].label : undefined,
    sections: SECTIONS.map((s) => ({ key: s.key, label: s.label })),
    metrics: COUNTED.map((state) => ({
      key: state,
      title: STATE_PILL[state].label,
      value: list.data?.counts[state] ?? 0,
      foot: COUNT_FOOT[state],
      active: status === state,
    })),
    rows,
    singletonEntry,
    setSection: (s: ContentSection) => setParams({ section: s }),
    // The section stays in the address, so clearing the filter goes back to it.
    toggleStatus: (s: CountedState) => setParams(status === s ? { section } : { section, status: s }),
    clearStatus: () => setParams({ section }),

    canMove: (entry: IContentEntry, dir: -1 | 1) => {
      if (!movable || entry.state === "archived") return false;
      const i = rows.findIndex((r) => r.id === entry.id);
      return i + dir >= 0 && i + dir < rows.length;
    },
    movingId: move.isPending ? move.variables?.entry.id : undefined,
    move: (entry: IContentEntry, dir: -1 | 1) => {
      const i = rows.findIndex((r) => r.id === entry.id);
      const neighbour = rows[i + dir];
      if (!neighbour) return;
      move.mutate(
        { entry, position: neighbour.position },
        {
          onError: (e) => {
            if (isStaleError(e)) void list.refetch();
            void message.error(deskErrorMessage(e, "Couldn't move the entry. Try again.", "entry"));
          },
        },
      );
    },

    editor,
    addEntry: () => setEditor({ section, position: rows.length + 1 }),
    editEntry: (entry: IContentEntry) => setEditor({ section: entry.section, id: entry.id, position: entry.position }),
    restore: (id: string, s: ContentSection, revision: number) => {
      setHistory(undefined);
      setEditor({ section: s, id, restoreRevision: revision, position: 1 });
    },
    closeEditor: () => setEditor(undefined),

    publish,
    publishDraft: (entry: IContentEntry) =>
      entry.draftRevision &&
      setPublish({ id: entry.id, version: entry.version, revision: entry.draftRevision, section: entry.section, title: entry.title }),
    openPublish: (t: IPublishTarget) => setPublish(t),
    closePublish: () => setPublish(undefined),

    archive,
    canArchive: (entry: IContentEntry) => canEdit && !sectionInfo(entry.section).singleton && entry.state !== "archived",
    archiveEntry: (entry: IContentEntry) => setArchive(entry),
    closeArchive: () => setArchive(undefined),

    history,
    showHistory: (entry: IContentEntry) => setHistory({ id: entry.id, section: entry.section, title: entry.title }),
    closeHistory: () => setHistory(undefined),

    preview,
    previewEntry: (entry: IContentEntry) =>
      setPreview({ id: entry.id, revision: entry.revision, section: entry.section, title: entry.title }),
    openPreview: (t: IPreviewTarget) => setPreview(t),
    closePreview: () => setPreview(undefined),
  };
};
