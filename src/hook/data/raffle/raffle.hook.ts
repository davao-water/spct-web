import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  IPrizeMoveRequest,
  IPrizeSaveRequest,
  IRaffleDrawRequest,
  IRaffleRedrawRequest,
  IRaffleRulesRequest,
} from "../../../models/data/raffle/raffle.request";
import RaffleServices from "../../../services/data/raffle/raffle.services";

export const raffleQueryKey = ["raffle"];

/** The session screen and the prizes list share counts, so every change refreshes both. */
const useRaffleMutation = <TRequest, TResponse>(mutationFn: (request: TRequest) => Promise<TResponse>) => {
  const queryClient = useQueryClient();
  return useMutation<TResponse, unknown, TRequest>({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: raffleQueryKey }),
  });
};

export const useRaffleSession = (eventId?: string | null) =>
  useQuery({
    queryKey: [...raffleQueryKey, "session", eventId],
    queryFn: () => RaffleServices.getSession(eventId!),
    enabled: eventId != null,
  });

export const useRafflePrizes = (eventId?: string | null) =>
  useQuery({
    queryKey: [...raffleQueryKey, "prizes", eventId],
    queryFn: () => RaffleServices.prizes.getAll(eventId!),
    enabled: eventId != null,
  });

export const useSaveRaffleRules = () =>
  useRaffleMutation((request: IRaffleRulesRequest) => RaffleServices.saveRules(request));

export const useRaffleDraw = () => useRaffleMutation((request: IRaffleDrawRequest) => RaffleServices.draw(request));

export const useConfirmDraw = () => useRaffleMutation((drawId: string) => RaffleServices.confirm(drawId));

export const useRedraw = () => useRaffleMutation((request: IRaffleRedrawRequest) => RaffleServices.redraw(request));

export const useUndoDraw = () => useRaffleMutation((drawId: string) => RaffleServices.undo(drawId));

export const useSavePrize = () => useRaffleMutation((request: IPrizeSaveRequest) => RaffleServices.prizes.save(request));

export const useMovePrize = () => useRaffleMutation((request: IPrizeMoveRequest) => RaffleServices.prizes.move(request));

export const useDeletePrize = () => useRaffleMutation((id: string) => RaffleServices.prizes.remove(id));
