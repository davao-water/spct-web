import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import type {
  IAuditLogRequest,
  IEventCreateRequest,
  IEventSettingsSaveRequest,
  IPaymentMethodSaveRequest,
  IRegistrationSettingsSaveRequest,
  IRegistrationTypeSaveRequest,
  IRoleSaveRequest,
  IStaffSaveRequest,
  IStaffStatusRequest,
} from "../../../models/data/settings/settings.request";
import SettingsServices from "../../../services/data/settings/settings.services";
import { cmsQueryKey } from "../cms/cms.hook";
import { eventsQueryKey } from "../event/event.hook";
import { siteQueryKey } from "../public/public.hook";

export const settingsQueryKey = ["settings"];
const key = (area: string) => [...settingsQueryKey, area];

/**
 * A settings change: refreshes every settings screen (each write adds an
 * audit row, and team and roles show each other's names and counts) plus
 * whatever else shows the same data — the header's events, the public site.
 */
const useSettingsMutation = <TRequest, TResponse>(
  mutationFn: (request: TRequest) => Promise<TResponse>,
  stale: QueryKey[] = [],
) => {
  const queryClient = useQueryClient();
  return useMutation<TResponse, unknown, TRequest>({
    mutationFn,
    onSuccess: () =>
      [settingsQueryKey, ...stale].forEach((queryKey) => queryClient.invalidateQueries({ queryKey })),
  });
};

const useEventQuery = <T>(area: string, eventId: string | null | undefined, fetch: (eventId: string) => Promise<T>) =>
  useQuery<T>({
    queryKey: [...key(area), eventId],
    queryFn: () => fetch(eventId!),
    enabled: eventId != null,
  });

export const useUploadLogo = () => useMutation<string, unknown, File>({ mutationFn: SettingsServices.uploadLogo });

// ─── Event ───────────────────────────────────────────────────────────────────

export const useEventSettings = (eventId?: string | null) =>
  useEventQuery("event", eventId, SettingsServices.event.get);

// Theme and slogan are also the CMS homepage's hero.
export const useSaveEventSettings = () =>
  useSettingsMutation((request: IEventSettingsSaveRequest) => SettingsServices.event.save(request), [
    eventsQueryKey,
    siteQueryKey,
    [...cmsQueryKey, "homepage"],
  ]);

// ─── Registration ────────────────────────────────────────────────────────────

const registrationStale = [siteQueryKey, eventsQueryKey];

export const useRegistrationSettings = (eventId?: string | null) =>
  useEventQuery("registration", eventId, SettingsServices.registration.get);

export const useSaveRegistrationSettings = () =>
  useSettingsMutation(
    (request: IRegistrationSettingsSaveRequest) => SettingsServices.registration.save(request),
    registrationStale,
  );

export const useSaveRegistrationType = () =>
  useSettingsMutation(
    (request: IRegistrationTypeSaveRequest) => SettingsServices.registration.saveType(request),
    registrationStale,
  );

export const useDeleteRegistrationType = () =>
  useSettingsMutation((id: string) => SettingsServices.registration.removeType(id), registrationStale);

export const useSavePaymentMethod = () =>
  useSettingsMutation(
    (request: IPaymentMethodSaveRequest) => SettingsServices.registration.saveMethod(request),
    registrationStale,
  );

export const useDeletePaymentMethod = () =>
  useSettingsMutation((id: string) => SettingsServices.registration.removeMethod(id), registrationStale);

// ─── Team and roles ──────────────────────────────────────────────────────────

export const useTeam = () => useQuery({ queryKey: key("team"), queryFn: SettingsServices.team.getAll });

export const useSaveStaff = () =>
  useSettingsMutation((request: IStaffSaveRequest) => SettingsServices.team.save(request));

export const useSetStaffStatus = () =>
  useSettingsMutation((request: IStaffStatusRequest) => SettingsServices.team.setStatus(request));

export const useRemoveStaff = () => useSettingsMutation((id: string) => SettingsServices.team.remove(id));

export const useRoles = () => useQuery({ queryKey: key("roles"), queryFn: SettingsServices.roles.getAll });

export const useSaveRole = () => useSettingsMutation((request: IRoleSaveRequest) => SettingsServices.roles.save(request));

export const useDeleteRole = () => useSettingsMutation((id: string) => SettingsServices.roles.remove(id));

// ─── Audit log ───────────────────────────────────────────────────────────────

/** Keeps the last page on screen while the next loads, so paging doesn't flash empty. */
export const useAuditLog = (request: IAuditLogRequest | null) =>
  useQuery({
    queryKey: [...key("audit"), request],
    queryFn: () => SettingsServices.audit.getAll(request!),
    enabled: request != null,
    placeholderData: keepPreviousData,
  });

// ─── Events ──────────────────────────────────────────────────────────────────

const eventListStale = [eventsQueryKey, siteQueryKey];

export const useAdminEvents = () => useQuery({ queryKey: key("events"), queryFn: SettingsServices.events.getAll });

export const useCreateEvent = () =>
  useSettingsMutation((request: IEventCreateRequest) => SettingsServices.events.create(request), eventListStale);

export const useSetCurrentEvent = () =>
  useSettingsMutation((id: string) => SettingsServices.events.setCurrent(id), eventListStale);

export const useArchiveEvent = () =>
  useSettingsMutation((id: string) => SettingsServices.events.archive(id), eventListStale);
