import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ICorrectNameRequest, ICorrectionReasonRequest } from "../../../models/data/spct/spct.corrections.request";
import { SpctCorrectionServices } from "../../../services/data/spct/spct.corrections.services";
import { useWriteKey } from "../../common/write.key.hook";
import { spctKeys } from "./spct.hook";

interface IVersioned<T> {
  id: string;
  version: number;
  body: T;
}

/**
 * A correction changes the person, the list, the duplicate count, the dashboard and the public
 * batch counts. Refreshed after a refusal too: a 412 means the record moved on.
 */
function useCorrectionMutation<TBody, TResult>(write: (v: IVersioned<TBody>, key: string) => Promise<TResult>) {
  const client = useQueryClient();
  // One key per intent: a retry of the same correction after an unknown outcome reuses it.
  const send = useWriteKey();
  return useMutation({
    mutationFn: (v: IVersioned<TBody>) => send(v, (key) => write(v, key)),
    onSettled: (_data, _error, v) => {
      void client.invalidateQueries({ queryKey: spctKeys.attendee(v.id) });
      void client.invalidateQueries({ queryKey: ["spct-staff", "attendees"] });
      void client.invalidateQueries({ queryKey: spctKeys.duplicates });
      void client.invalidateQueries({ queryKey: spctKeys.dashboard });
      void client.invalidateQueries({ queryKey: spctKeys.batches });
    },
  });
}

export const useCorrectName = () =>
  useCorrectionMutation((v: IVersioned<ICorrectNameRequest>, key) => SpctCorrectionServices.correctName(v.id, v.body, v.version, key));

export const useCancelAttendee = () =>
  useCorrectionMutation((v: IVersioned<ICorrectionReasonRequest>, key) => SpctCorrectionServices.cancel(v.id, v.body, v.version, key));

export const useRestoreAttendee = () =>
  useCorrectionMutation((v: IVersioned<ICorrectionReasonRequest>, key) => SpctCorrectionServices.restore(v.id, v.body, v.version, key));
