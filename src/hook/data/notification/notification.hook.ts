import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import NotificationServices from "../../../services/data/notification/notification.services";
import type { INotificationResponse } from "../../../models/data/notification/notification.response";

export const notificationsQueryKey = ["notifications"];

export const useNotifications = () =>
  useQuery<INotificationResponse[]>({
    queryKey: notificationsQueryKey,
    queryFn: () => NotificationServices.getAll(),
    refetchInterval: 60_000,
  });

export const useMarkNotificationsRead = () => {
  const queryClient = useQueryClient();

  return useMutation<void, unknown, void>({
    mutationFn: () => NotificationServices.markAllRead(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationsQueryKey }),
  });
};
