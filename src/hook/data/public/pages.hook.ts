import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import type { IBatchRankingResponse } from "../../../models/data/public/batches.response";
import type { IFaqTopicResponse } from "../../../models/data/public/faqs.response";
import type { IProgramResponse } from "../../../models/data/public/program.response";
import type { ISponsorTierResponse } from "../../../models/data/public/sponsors.response";
import PublicServices from "../../../services/data/public/public.services";

export const programQueryKey = ["public", "program"];
export const batchRankingQueryKey = ["public", "batch-ranking"];
export const sponsorsQueryKey = ["public", "sponsors"];
export const faqsQueryKey = ["public", "faqs"];

// Sponsors and FAQs change rarely; keep them while the visitor browses.
const STALE_MS = 5 * 60_000;
const GC_MS = 30 * 60_000;

/** How often an open Program page checks again on event day. */
const LIVE_MS = 60_000;

/**
 * The timeline. Staff mark items done or happening now on event day, so on
 * that day an open page checks again every minute.
 */
export const useProgram = () =>
  useQuery<IProgramResponse>({
    queryKey: programQueryKey,
    queryFn: () => PublicServices.getProgram(),
    staleTime: LIVE_MS,
    gcTime: GC_MS,
    refetchInterval: (query) => {
      const startsAt = query.state.data?.startsAt;
      return startsAt && dayjs(startsAt).isSame(dayjs(), "day") ? LIVE_MS : false;
    },
  });

/** Registrations per batch: the podium and the leaderboard. */
export const useBatchRanking = () =>
  useQuery<IBatchRankingResponse>({
    queryKey: batchRankingQueryKey,
    queryFn: () => PublicServices.getBatchRanking(),
    staleTime: 60_000,
    gcTime: GC_MS,
  });

export const useSponsors = () =>
  useQuery<ISponsorTierResponse[]>({
    queryKey: sponsorsQueryKey,
    queryFn: () => PublicServices.getSponsors(),
    staleTime: STALE_MS,
    gcTime: GC_MS,
  });

export const useFaqs = () =>
  useQuery<IFaqTopicResponse[]>({
    queryKey: faqsQueryKey,
    queryFn: () => PublicServices.getFaqs(),
    staleTime: STALE_MS,
    gcTime: GC_MS,
  });
