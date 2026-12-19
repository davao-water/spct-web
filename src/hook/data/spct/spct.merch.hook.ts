import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ICollectionListRequest, IOrderListRequest, IStockListRequest } from "../../../models/data/spct/spct.merch.request";
import { SpctMerchServices } from "../../../services/data/spct/spct.merch.services";
import { spctKeys } from "./spct.hook";

/** Merchandise query keys. Staff ones sit under "spct-staff" so any staff write (and logout) refreshes or drops them. */
export const merchKeys = {
  catalog: ["spct", "catalog"] as const,
  products: ["spct-staff", "products"] as const,
  orders: (p: IOrderListRequest) => ["spct-staff", "orders", p] as const,
  order: (id: string) => ["spct-staff", "order", id] as const,
  buyers: (q: string) => ["spct-staff", "buyers", q] as const,
  collections: (p: ICollectionListRequest) => ["spct-staff", "collections", p] as const,
  summary: (day?: string, cashierId?: string) => ["spct-staff", "collections-summary", day ?? "today", cashierId ?? "all"] as const,
  stock: (p: IStockListRequest) => ["spct-staff", "stock", p] as const,
};

/** The public catalog: availability only, no counts. */
export const useCatalog = () => useQuery({ queryKey: merchKeys.catalog, queryFn: SpctMerchServices.catalog });

export const useStaffProducts = (enabled = true) => useQuery({ queryKey: merchKeys.products, queryFn: SpctMerchServices.products, enabled });
export const useOrders = (p: IOrderListRequest, enabled = true) =>
  useQuery({ queryKey: merchKeys.orders(p), queryFn: () => SpctMerchServices.orders(p), placeholderData: keepPreviousData, enabled });
export const useOrder = (id: string | undefined) =>
  useQuery({ queryKey: merchKeys.order(id ?? ""), queryFn: () => SpctMerchServices.order(id!), enabled: !!id, staleTime: 0 });
export const useBuyers = (q: string) =>
  useQuery({ queryKey: merchKeys.buyers(q), queryFn: () => SpctMerchServices.buyers(q), enabled: q.trim().length >= 2, placeholderData: keepPreviousData });
export const useCollections = (p: ICollectionListRequest, enabled = true) =>
  useQuery({ queryKey: merchKeys.collections(p), queryFn: () => SpctMerchServices.collections(p), placeholderData: keepPreviousData, enabled });
export const useCollectionsSummary = (day?: string, cashierId?: string, enabled = true) =>
  useQuery({ queryKey: merchKeys.summary(day, cashierId), queryFn: () => SpctMerchServices.collectionsSummary({ day, cashierId }), enabled });
export const useStock = (p: IStockListRequest, enabled = true) =>
  useQuery({ queryKey: merchKeys.stock(p), queryFn: () => SpctMerchServices.stock(p), placeholderData: keepPreviousData, enabled });

/** An organizer's order from the registration page or My Registration: refreshes their group and the catalog. */
export const usePlaceMyOrder = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ body, key }: { body: Parameters<typeof SpctMerchServices.placeMyOrder>[0]; key: string }) => SpctMerchServices.placeMyOrder(body, key),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: spctKeys.mine });
      void client.invalidateQueries({ queryKey: merchKeys.catalog });
    },
  });
};
