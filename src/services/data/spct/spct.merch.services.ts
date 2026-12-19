import type { ISpctPage, ISpctResult } from "../../../models/data/spct/spct.common.model";
import type {
  ICashCountRequest, ICollectionListRequest, IOrderListRequest, IOrderRequest, IPaymentRequest, IProductCreateRequest, IProductUpdateRequest,
  IReleaseRequest, IStockAdjustRequest, IStockListRequest,
} from "../../../models/data/spct/spct.merch.request";
import type {
  IBuyer, ICashCountResult, ICatalogResponse, ICollectionRow, ICollectionsSummary, IOrderDetail, IOrderRow, IOrderWriteResult, IPassLookup,
  IStockAdjustResult, IStockRow,
} from "../../../models/data/spct/spct.merch.response";
import { spctApi, withKey, withKeyAndVersion } from "../../../utils/spct.http.utils";

/**
 * Merchandise, collections and pickup. Payments are recorded offline only: nothing here charges anyone.
 * Writes on an existing order send its version (If-Match); a 412 means someone else acted first: reload.
 */
export const SpctMerchServices = {
  catalog: () => spctApi.get<ISpctResult<ICatalogResponse>>("/public/products").then((r) => r.data.data),
  /** Organizer: one order for one person in their group. */
  placeMyOrder: (body: IOrderRequest, key: string) =>
    spctApi.post<ISpctResult<IOrderWriteResult>>("/mine/orders", body, withKey(key)).then((r) => r.data),

  products: () => spctApi.get<ISpctResult<ICatalogResponse>>("/products").then((r) => r.data.data),
  createProduct: (body: IProductCreateRequest, key: string) => spctApi.post<ISpctResult<unknown>>("/products", body, withKey(key)).then((r) => r.data),
  updateProduct: (id: string, body: IProductUpdateRequest, version: number, key: string) =>
    spctApi.patch<ISpctResult<unknown>>(`/products/${id}`, body, withKeyAndVersion(key, version)).then((r) => r.data),

  orders: (params: IOrderListRequest) => spctApi.get<ISpctPage<IOrderRow>>("/orders", { params }).then((r) => r.data),
  order: (id: string) => spctApi.get<ISpctResult<IOrderDetail>>(`/orders/${id}`).then((r) => r.data.data),
  buyers: (q: string) => spctApi.get<ISpctPage<IBuyer>>("/orders/buyers", { params: { q } }).then((r) => r.data.items),
  lookupPass: (token: string, key: string) => spctApi.post<ISpctResult<IPassLookup>>("/orders/lookup", { token }, withKey(key)).then((r) => r.data.data),
  createOrder: (body: IOrderRequest, key: string) => spctApi.post<ISpctResult<IOrderWriteResult>>("/orders", body, withKey(key)).then((r) => r.data),
  cancelOrder: (id: string, reason: string, version: number, key: string) =>
    spctApi.post<ISpctResult<IOrderWriteResult>>(`/orders/${id}/cancel`, { reason }, withKeyAndVersion(key, version)).then((r) => r.data),
  recordPayment: (id: string, body: IPaymentRequest, version: number, key: string) =>
    spctApi.post<ISpctResult<IOrderWriteResult>>(`/orders/${id}/payments`, body, withKeyAndVersion(key, version)).then((r) => r.data),
  /** `version` is the order's version. */
  reversePayment: (paymentId: string, reason: string, version: number, key: string) =>
    spctApi.post<ISpctResult<IOrderWriteResult>>(`/payments/${paymentId}/reverse`, { reason }, withKeyAndVersion(key, version)).then((r) => r.data),
  markReady: (id: string, version: number, key: string) =>
    spctApi.post<ISpctResult<IOrderWriteResult>>(`/orders/${id}/ready`, {}, withKeyAndVersion(key, version)).then((r) => r.data),
  release: (id: string, body: IReleaseRequest, version: number, key: string) =>
    spctApi.post<ISpctResult<IOrderWriteResult>>(`/orders/${id}/releases`, body, withKeyAndVersion(key, version)).then((r) => r.data),
  /** `version` is the order's version. */
  undoRelease: (releaseId: string, reason: string, version: number, key: string) =>
    spctApi.post<ISpctResult<IOrderWriteResult>>(`/releases/${releaseId}/undo`, { reason }, withKeyAndVersion(key, version)).then((r) => r.data),

  collections: (params: ICollectionListRequest) => spctApi.get<ISpctPage<ICollectionRow>>("/collections", { params }).then((r) => r.data),
  collectionsSummary: (params: { day?: string; cashierId?: string }) =>
    spctApi.get<ISpctResult<ICollectionsSummary>>("/collections/summary", { params }).then((r) => r.data.data),
  recordCashCount: (body: ICashCountRequest, key: string) =>
    spctApi.post<ISpctResult<ICashCountResult>>("/cash-counts", body, withKey(key)).then((r) => r.data),

  stock: (params: IStockListRequest) => spctApi.get<ISpctPage<IStockRow>>("/stock", { params }).then((r) => r.data),
  adjustStock: (skuId: string, body: IStockAdjustRequest, version: number, key: string) =>
    spctApi.post<ISpctResult<IStockAdjustResult>>(`/stock/${skuId}/adjust`, body, withKeyAndVersion(key, version)).then((r) => r.data),
};
