import type { ISettingsPatchRequest } from "../../../models/data/spct/spct.settings.request";
import type { ISettingsResult } from "../../../models/data/spct/spct.settings.response";
import { spctApi, withKeyAndVersion } from "../../../utils/spct.http.utils";

/**
 * Event settings (super administrators). A change names the version it was made from: someone
 * else's save in between answers 412 rather than being overwritten.
 */
export const SpctSettingsServices = {
  get: () => spctApi.get<ISettingsResult>("/settings").then((r) => r.data),
  update: (body: ISettingsPatchRequest, version: number, key: string) =>
    spctApi.patch<ISettingsResult>("/settings", body, withKeyAndVersion(key, version)).then((r) => r.data),
};
