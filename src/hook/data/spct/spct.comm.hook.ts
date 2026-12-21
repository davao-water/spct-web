import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ICampaignListRequest, IDeliveryListRequest } from "../../../models/data/spct/spct.comm.request";
import { SpctCommServices } from "../../../services/data/spct/spct.comm.services";
import { SpctStaffServices } from "../../../services/data/spct/spct.staff.services";

/** Staff keys sit under "spct-staff", so any staff write (and logout) refreshes or drops them. */
export const commKeys = {
  templates: ["spct-staff", "comm-templates"] as const,
  campaigns: (p: ICampaignListRequest) => ["spct-staff", "comm-campaigns", p] as const,
  campaign: (id: string) => ["spct-staff", "comm-campaign", id] as const,
  preview: (id: string) => ["spct-staff", "comm-preview", id] as const,
  deliveries: (p: IDeliveryListRequest) => ["spct-staff", "comm-deliveries", p] as const,
  people: (q: string) => ["spct-staff", "comm-people", q] as const,
};

export const useTemplates = (enabled = true) => useQuery({ queryKey: commKeys.templates, queryFn: SpctCommServices.templates, enabled });

/**
 * Copies are sent by a background worker, not by anything this browser does, so while any are still
 * going out the lists are read again every few seconds; once all are handled they stop.
 */
const WHILE_SENDING_MS = 5_000;

export const useCampaigns = (p: ICampaignListRequest, enabled = true) =>
  useQuery({
    queryKey: commKeys.campaigns(p),
    queryFn: () => SpctCommServices.campaigns(p),
    placeholderData: keepPreviousData,
    enabled,
    refetchInterval: (q) => ((q.state.data?.counts.sending ?? 0) + (q.state.data?.counts.scheduled ?? 0) > 0 ? WHILE_SENDING_MS : false),
  });

export const useCampaign = (id: string | undefined) =>
  useQuery({
    queryKey: commKeys.campaign(id ?? ""),
    queryFn: () => SpctCommServices.campaign(id!),
    enabled: !!id,
    staleTime: 0,
    refetchInterval: (q) => (q.state.data && ["scheduled", "sending"].includes(q.state.data.status) ? WHILE_SENDING_MS : false),
  });

/**
 * The review is always read fresh and never kept: approving must name what the operator saw just
 * now, not what a cache remembered.
 */
export const useCampaignPreview = (id: string | undefined, enabled = true) =>
  useQuery({
    queryKey: commKeys.preview(id ?? ""),
    queryFn: () => SpctCommServices.preview(id!),
    enabled: !!id && enabled,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

export const useDeliveries = (p: IDeliveryListRequest, enabled = true) =>
  useQuery({
    queryKey: commKeys.deliveries(p),
    queryFn: () => SpctCommServices.deliveries(p),
    placeholderData: keepPreviousData,
    enabled,
    refetchInterval: (q) => (q.state.data?.items.some((d) => d.status === "queued" || d.status === "sending") ? WHILE_SENDING_MS : false),
  });

/**
 * A communications write: afterwards the templates, messages and delivery log are read again. The
 * review is left alone on purpose: refetching it under an open dialog would swap the digest the
 * operator is looking at; the review hook reloads it itself when the server says it moved.
 */
export function useCommMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => {
      for (const area of ["comm-templates", "comm-campaigns", "comm-campaign", "comm-deliveries"]) {
        void client.invalidateQueries({ queryKey: ["spct-staff", area] });
      }
    },
  });
}

/** The attendee picker for a message to one person: active registrations only. */
export const useCommPeople = (q: string, enabled: boolean) =>
  useQuery({
    queryKey: commKeys.people(q),
    queryFn: () => SpctStaffServices.attendees({ page: 1, pageSize: 20, status: "active", sort: "name", ...(q ? { q } : {}) }),
    placeholderData: keepPreviousData,
    enabled,
  });
