import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { IContentListRequest } from "../../../models/data/spct/spct.content.request";
import { SpctContentServices } from "../../../services/data/spct/spct.content.services";

/** Staff keys sit under "spct-staff", so any staff write (and logout) refreshes or drops them. */
export const contentKeys = {
  all: ["spct-staff", "content"] as const,
  list: (p: IContentListRequest) => ["spct-staff", "content", "list", p] as const,
  item: (id: string) => ["spct-staff", "content", "item", id] as const,
  preview: (id: string, revision: number) => ["spct-staff", "content", "preview", id, revision] as const,
};

export const useContentList = (p: IContentListRequest, enabled = true) =>
  useQuery({ queryKey: contentKeys.list(p), queryFn: () => SpctContentServices.list(p), placeholderData: keepPreviousData, enabled });

/** Always fresh: the editor and every write start from the entry's current version. */
export const useContentItem = (id: string | undefined) =>
  useQuery({ queryKey: contentKeys.item(id ?? ""), queryFn: () => SpctContentServices.item(id!), enabled: !!id, staleTime: 0 });

/** Scheduled and expiring entries depend on the clock, so a preview is never reused. */
export const useContentPreview = (id: string | undefined, revision: number | undefined) =>
  useQuery({
    queryKey: contentKeys.preview(id ?? "", revision ?? 0),
    queryFn: () => SpctContentServices.preview(id!, revision!),
    enabled: !!id && !!revision,
    staleTime: 0,
  });
