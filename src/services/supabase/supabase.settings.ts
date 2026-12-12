/**
 * The System Settings screens against Supabase: the admin_settings_* /
 * admin_save_* / admin_* functions in supabase/11_admin_settings.sql, and
 * logo uploads to the public branding bucket. Same shapes as the mock
 * (mock.settings.ts).
 */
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
} from "../../models/data/settings/settings.request";
import type {
  IAdminEventResponse,
  IAuditLogResponse,
  IEventSettingsResponse,
  IPaymentMethodSetting,
  IRegistrationSettingsResponse,
  IRegistrationTypeSetting,
  IRoleResponse,
  IStaffUserResponse,
} from "../../models/data/settings/settings.response";
import { callRpc, publicFileUrl, staffClient, toApiError } from "../../utils/supabase.utils";

const rpc = <T>(fn: string, args?: Record<string, unknown>) => callRpc<T>(staffClient(), fn, args);

const LOGO_BUCKET = "branding";

/** The database stores "bucket/file"; the screen needs a URL to show. */
const withLogoUrl = (settings: IEventSettingsResponse): IEventSettingsResponse => ({
  ...settings,
  logo: settings.logo && { path: settings.logo.path, url: publicFileUrl(settings.logo.path) ?? settings.logo.path },
});

export const supabaseSettingsApi = {
  uploadLogo: async (file: File): Promise<string> => {
    const dot = file.name.lastIndexOf(".");
    const ext = dot > 0 ? file.name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "png";
    const name = `logo/${crypto.randomUUID()}.${ext || "png"}`;
    const { error } = await staffClient().storage.from(LOGO_BUCKET).upload(name, file, { contentType: file.type });
    if (error) throw toApiError(error);
    return `${LOGO_BUCKET}/${name}`;
  },

  event: {
    get: async (eventId: string) =>
      withLogoUrl(await rpc<IEventSettingsResponse>("admin_settings_event", { p_event_id: eventId })),
    save: async (request: IEventSettingsSaveRequest) =>
      withLogoUrl(await rpc<IEventSettingsResponse>("admin_save_event_settings", { p: request })),
  },

  registration: {
    get: (eventId: string) =>
      rpc<IRegistrationSettingsResponse>("admin_settings_registration", { p_event_id: eventId }),
    save: (request: IRegistrationSettingsSaveRequest) => rpc<null>("admin_save_registration_settings", { p: request }),
    saveType: (request: IRegistrationTypeSaveRequest) =>
      rpc<IRegistrationTypeSetting>("admin_save_registration_type", { p: request }),
    removeType: (id: string) => rpc<null>("admin_delete_registration_type", { p_id: id }),
    saveMethod: (request: IPaymentMethodSaveRequest) =>
      rpc<IPaymentMethodSetting>("admin_save_payment_method", { p: request }),
    removeMethod: (id: string) => rpc<null>("admin_delete_payment_method", { p_id: id }),
  },

  team: {
    getAll: () => rpc<IStaffUserResponse[]>("admin_team"),
    save: (request: IStaffSaveRequest) => rpc<IStaffUserResponse>("admin_save_staff", { p: request }),
    setStatus: ({ id, enabled }: IStaffStatusRequest) =>
      rpc<IStaffUserResponse>("admin_set_staff_status", { p_id: id, p_enabled: enabled }),
    remove: (id: string) => rpc<null>("admin_remove_staff", { p_id: id }),
  },

  roles: {
    getAll: () => rpc<IRoleResponse[]>("admin_roles"),
    save: (request: IRoleSaveRequest) => rpc<IRoleResponse>("admin_save_role", { p: request }),
    remove: (id: string) => rpc<null>("admin_delete_role", { p_id: id }),
  },

  audit: {
    getAll: (request: IAuditLogRequest) => rpc<IAuditLogResponse>("admin_audit_log", { p: request }),
  },

  events: {
    getAll: () => rpc<IAdminEventResponse[]>("admin_events"),
    create: (request: IEventCreateRequest) => rpc<IAdminEventResponse>("admin_create_event", { p: request }),
    setCurrent: (id: string) => rpc<null>("admin_set_current_event", { p_id: id }),
    archive: (id: string) => rpc<null>("admin_archive_event", { p_id: id }),
  },
};
