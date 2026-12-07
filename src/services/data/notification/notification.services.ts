import type { INotificationResponse } from "../../../models/data/notification/notification.response";
import { mockApi } from "../../mock/mock.db";

/**
 * Staff notifications. Mocked until the API exists; the real calls will be
 * `requests.get("notifications")` and `requests.post("notifications/read")`.
 */
const NotificationServices = {
  getAll: (): Promise<INotificationResponse[]> => mockApi.notifications.getAll(),

  markAllRead: (): Promise<void> => mockApi.notifications.markAllRead(),
};

export default NotificationServices;
