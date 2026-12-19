import { useMemo, useState } from "react";
import { message } from "antd";
import { useToken } from "../../App";
import type { ICatalogProduct } from "../../models/data/spct/spct.merch.response";
import { SpctMerchServices } from "../../services/data/spct/spct.merch.services";
import { useMerchDeskStore, type IMerchBuyer } from "../../store/data/spct/merch.desk.store";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useBuyers, useStaffProducts } from "../data/spct/spct.merch.hook";
import { useDebouncedValue } from "../common/debounced.value.hook";
import { useWriteKey } from "../common/write.key.hook";
import { formatCentavos } from "../../utils/format.utils";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { merchErrorMessage } from "../../utils/spct.merch.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

/** The server's limit per line. */
export const MAX_PER_LINE = 20;

export interface ICartLine {
  productId: string;
  skuIds: string[];
  quantity: number;
  /** "Complete bundle · Cotton T-shirt M". */
  label: string;
  unitPrice: number;
}

/** The cart total the operator sees, sent as the quote: a price changed meanwhile is refused, not charged. */
export const cartTotal = (lines: ICartLine[]) => lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);

const lineLabel = (product: ICatalogProduct, skuIds: string[]) => {
  const sizes = product.options
    .map((o, i) => (o.variants.length > 1 ? `${o.variants.find((v) => v.skuId === skuIds[i])?.label ?? ""}` : ""))
    .filter(Boolean);
  return sizes.length ? `${product.name} · ${sizes.join(" / ")}` : product.name;
};

/**
 * New order at the desk: find the person (by name, reference or their pass), build the
 * cart from listed products — a size for every part that has sizes — and reserve it.
 */
export const useNewOrderHook = () => {
  const { token } = useToken();
  const state = useMerchDeskStore((s) => s.newOrder);
  const close = useMerchDeskStore((s) => s.closeNewOrder);
  const openOrder = useMerchDeskStore((s) => s.openOrder);
  const products = useStaffProducts(state.open);

  const [chosen, setChosen] = useState<IMerchBuyer>();
  const buyer = chosen ?? state.buyer;
  const [searchInput, setSearchInput] = useState("");
  const q = useDebouncedValue(searchInput.trim());
  const buyers = useBuyers(buyer ? "" : q);

  const [productId, setProductId] = useState<string>();
  const [sizes, setSizes] = useState<Record<number, string>>({});
  const [quantity, setQuantity] = useState(1);
  const [lines, setLines] = useState<ICartLine[]>([]);
  const [error, setError] = useState<string>();

  const send = useWriteKey();
  const create = useStaffMutation((v: { attendeeId: string; items: Array<{ productId: string; quantity: number; skuIds: string[] }>; quotedTotal: number }) =>
    send(v, (key) => SpctMerchServices.createOrder(v, key)),
  );

  const listed = useMemo(() => (products.data?.products ?? []).filter((p) => p.listed !== false), [products.data]);
  const product = listed.find((p) => p.id === productId);

  // A part with one variant needs no choice; a part with sizes needs one.
  const skuIds = product?.options.map((o, i) => (o.variants.length === 1 ? o.variants[0].skuId : sizes[i])) ?? [];
  const complete = !!product && skuIds.every(Boolean);

  const reset = () => {
    setChosen(undefined);
    setSearchInput("");
    setProductId(undefined);
    setSizes({});
    setQuantity(1);
    setLines([]);
    setError(undefined);
  };

  return {
    themeVars: themeTokenVars(token),
    open: state.open,
    close: () => {
      reset();
      close();
    },
    buyer,
    changeBuyer: state.buyer ? undefined : () => setChosen(undefined),
    searchInput,
    setSearchInput,
    searching: q.length >= 2 && buyers.isFetching,
    buyerResults: q.length >= 2 ? (buyers.data ?? []) : [],
    buyerError: buyers.error ? spctErrorMessage(buyers.error, "The search didn't work. Try again.") : undefined,
    searched: q.length >= 2 && !!buyers.data,
    chooseBuyer: (b: IMerchBuyer) => {
      setChosen(b);
      setError(undefined);
    },

    productsLoading: products.isPending,
    productsError: products.error ? spctErrorMessage(products.error, "The products didn't load.") : undefined,
    salesOpen: products.data?.salesOpen ?? true,
    productOptions: listed.map((p) => ({
      value: p.id,
      label: `${p.name} · ${formatCentavos(p.price)}${p.available ? "" : " · sold out"}`,
      disabled: !p.available,
    })),
    productId,
    setProductId: (id?: string) => {
      setProductId(id);
      setSizes({});
      setError(undefined);
    },
    product,
    /** The size choices for each part that has several. Sold-out sizes stay visible but can't be picked. */
    parts:
      product?.options
        .map((o, index) => ({
          index,
          label: product.kind === "bundle" ? `${o.name} size` : "Size",
          value: sizes[index],
          options: o.variants.map((v) => {
            const free = v.free ?? (v.available ? undefined : 0);
            return {
              value: v.skuId,
              label: `${v.label}${free === undefined ? "" : free > 0 ? ` · ${free} free` : " · sold out"}`,
              disabled: !v.available || (free !== undefined && free < quantity * o.qty),
            };
          }),
          many: o.variants.length > 1,
        }))
        .filter((p) => p.many) ?? [],
    setSize: (index: number, skuId: string) => setSizes((s) => ({ ...s, [index]: skuId })),
    quantity,
    setQuantity: (n: number | null) => setQuantity(Math.max(1, Math.min(MAX_PER_LINE, Math.floor(n ?? 1)))),
    canAdd: complete,
    addLine: () => {
      if (!product || !complete) return;
      setError(undefined);
      setLines((current) => {
        // The same product and sizes again adds to that line: the server refuses a repeated line.
        const at = current.findIndex((l) => l.productId === product.id && l.skuIds.join() === skuIds.join());
        if (at >= 0) {
          return current.map((l, i) => (i === at ? { ...l, quantity: Math.min(MAX_PER_LINE, l.quantity + quantity) } : l));
        }
        return [...current, { productId: product.id, skuIds: skuIds as string[], quantity, label: lineLabel(product, skuIds as string[]), unitPrice: product.price }];
      });
      setProductId(undefined);
      setSizes({});
      setQuantity(1);
    },
    lines,
    removeLine: (index: number) => setLines((current) => current.filter((_, i) => i !== index)),
    total: cartTotal(lines),
    error,
    isSaving: create.isPending,
    canReserve: !!buyer && lines.length > 0,
    reserve: () => {
      if (!buyer || !lines.length) return;
      setError(undefined);
      create.mutate(
        { attendeeId: buyer.id, items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity, skuIds: l.skuIds })), quotedTotal: cartTotal(lines) },
        {
          onSuccess: (r) => {
            void message.success(`Order ${r.data.number} reserved for ${buyer.name}: ${formatCentavos(r.data.total ?? cartTotal(lines))}.`);
            reset();
            close();
            if (r.id) openOrder(r.id);
          },
          onError: (e) => {
            setError(merchErrorMessage(e, "Couldn't reserve the order."));
            // A price changed or stock ran out: show the current catalogue before the next try.
            void products.refetch();
          },
        },
      );
    },
  };
};
