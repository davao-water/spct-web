import { useQuery } from "@tanstack/react-query";
import { SpctPublicServices } from "../../../services/data/spct/spct.public.services";

export const publicContentKey = ["spct", "content"] as const;

// Staff publish a few times a week; keep it while the visitor browses. Scheduled entries appear
// on the next fetch after their time, so pages that matter on the night pass a refetch interval.
const STALE_MS = 5 * 60_000;
const GC_MS = 30 * 60_000;

/** The published website content, every section in one answer (GET /public/content). */
export const usePublicContent = (refetchInterval: number | false = false) =>
  useQuery({
    queryKey: publicContentKey,
    queryFn: SpctPublicServices.content,
    staleTime: refetchInterval || STALE_MS,
    gcTime: GC_MS,
    refetchInterval,
  });
