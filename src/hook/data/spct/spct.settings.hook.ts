import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ISettingsPatchRequest } from "../../../models/data/spct/spct.settings.request";
import type { ISettingsResult } from "../../../models/data/spct/spct.settings.response";
import { SpctSettingsServices } from "../../../services/data/spct/spct.settings.services";
import { spctKeys } from "./spct.hook";

export const settingsKeys = {
  settings: ["spct-staff", "settings"] as const,
};

export const useEventSettings = (enabled = true) =>
  useQuery({ queryKey: settingsKeys.settings, queryFn: SpctSettingsServices.get, enabled });

export interface ISettingsSave {
  body: ISettingsPatchRequest;
  version: number;
}

/**
 * Saves a reviewed change. The server's answer (with its new version) replaces the cached settings
 * at once, so a second change names the right version; then every staff read and the event home
 * (title, venue, switches) are fetched again, because a setting can change what each shows.
 */
export const useSaveSettings = (send: <T>(body: unknown, write: (key: string) => Promise<T>) => Promise<T>) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (v: ISettingsSave) => send(v, (key) => SpctSettingsServices.update(v.body, v.version, key)),
    onSuccess: (result: ISettingsResult) => {
      client.setQueryData(settingsKeys.settings, result);
      void client.invalidateQueries({ queryKey: spctKeys.staff, predicate: (q) => q.queryKey[1] !== "settings" });
      void client.invalidateQueries({ queryKey: spctKeys.event });
    },
  });
};
