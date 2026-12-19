import { useState } from "react";
import type { ICatalogProduct } from "../../models/data/spct/spct.merch.response";
import { useToast } from "../../store/common/toast.store";
import { useMerchBagStore } from "../../store/data/public/merch.bag.store";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { choiceParts, MERCH_CATEGORIES, pieces } from "../../utils/merch.utils";
import { useCatalog } from "../data/spct/spct.merch.hook";
import { useMerchBagHook } from "./merch.bag.hook";
import { useMerchPickerHook } from "./merch.picker.hook";

export type MerchFilter = "All" | (typeof MERCH_CATEGORIES)[number]["key"];

export const MERCH_FILTERS: MerchFilter[] = ["All", ...MERCH_CATEGORIES.map((c) => c.key)];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "12 options · 3 bundles and 9 individual items", or "3 results · Bundles". */
const countLine = (products: ICatalogProduct[], filter: MerchFilter) => {
  if (filter !== "All") return `${plural(products.filter((p) => p.category === filter).length, "result", "results")} · ${filter}`;
  const bundles = products.filter((p) => p.kind === "bundle").length;
  return `${plural(products.length, "option", "options")} · ${plural(bundles, "bundle", "bundles")} and ${plural(products.length - bundles, "individual item", "individual items")}`;
};

/**
 * The merchandise shop: a donation-backed fundraiser, so the bag is a wish list. Nothing here
 * reserves or charges: the bag is reserved while registering or in My Registration, and the
 * committee records payment in person.
 */
export const useMerchandiseHook = () => {
  const toast = useToast();
  const catalog = useCatalog();
  const products = catalog.data?.products;
  const salesOpen = !!catalog.data?.salesOpen;
  const add = useMerchBagStore((state) => state.add);
  const bag = useMerchBagHook(products);

  const [filter, setFilter] = useState<MerchFilter>("All");
  const [detailId, setDetailId] = useState<string>();
  const detail = products?.find((p) => p.id === detailId);
  const picker = useMerchPickerHook(products, { productId: detailId });

  const sections = MERCH_CATEGORIES.filter((c) => filter === "All" || c.key === filter)
    .map((c) => ({
      ...c,
      products: (products ?? [])
        .filter((p) => p.category === c.key)
        .map((p) => ({
          ...p,
          kicker: p.kind === "bundle" ? pieces(p.options.length) : "SPCT · Est. 1948",
          canAdd: salesOpen && p.available,
        })),
    }))
    .filter((c) => c.products.length > 0);

  const openDetail = (id: string) => {
    picker.reset();
    setDetailId(id);
  };

  /** A product with nothing to choose goes straight in; one with sizes asks for them first. */
  const addFromCard = (product: ICatalogProduct) => {
    if (!salesOpen || !product.available) return;
    if (choiceParts(product).length) {
      openDetail(product.id);
      return;
    }
    add({ productId: product.id, skuIds: product.options.map((o) => o.variants[0].skuId), quantity: 1, name: product.name, price: product.price, sizes: "" });
    toast(`${product.name} added to bag`);
  };

  const addFromDetail = () => {
    const choice = picker.take();
    if (!choice) return;
    add({ productId: choice.productId, skuIds: choice.skuIds, quantity: choice.quantity, name: choice.name, price: choice.price, sizes: choice.sizes });
    setDetailId(undefined);
    toast(`${choice.name} added to bag`);
  };

  return {
    isLoading: catalog.isLoading,
    loadError: catalog.error ? spctErrorMessage(catalog.error, "We couldn’t load the merchandise. Try again.") : "",
    retry: () => void catalog.refetch(),
    salesOpen,
    filters: MERCH_FILTERS.map((key) => ({ key, active: key === filter })),
    setFilter,
    countLine: products ? countLine(products, filter) : "",
    sections,
    addFromCard,
    detail,
    openDetail,
    closeDetail: () => setDetailId(undefined),
    picker,
    addFromDetail,
    bag,
  };
};
