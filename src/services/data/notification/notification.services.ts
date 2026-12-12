import type { INotificationResponse } from "../../../models/data/notification/notification.response";
import { isSupabaseConfigured } from "../../../utils/supabase.utils";
import { mockApi } from "../../mock/mock.db";
import { supabaseAdminApi } from "../../supabase/supabase.admin";

/**
 * Staff notifications: admin_notifications and admin_mark_notifications_read
 * (read state is per staff member), or the mock without Supabase.
 */
const NotificationServices = {
  getAll: (): Promise<INotificationResponse[]> =>
    isSupabaseConfigured ? supabaseAdminApi.notifications.getAll() : mockApi.notifications.getAll(),

  markAllRead: (): Promise<void> =>
    isSupabaseConfigured ? supabaseAdminApi.notifications.markAllRead() : mockApi.notifications.markAllRead(),
};

export default NotificationServices;
