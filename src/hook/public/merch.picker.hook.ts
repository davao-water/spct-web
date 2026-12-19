import { useMemo, useState } from "react";
import type { ICatalogProduct } from "../../models/data/spct/spct.merch.response";
import { formatCentavos } from "../../utils/format.utils";
import { choiceParts, MAX_QUANTITY, sizesText, skuIdsFor, type IMerchChoice } from "../../utils/merch.utils";

export interface IPickerPerson {
  value: string;
  label: string;
}

interface IPickerErrors {
  owner?: string;
  product?: string;
  parts: Record<string, string>;
}

/**
 * One merchandise line being chosen: who it's for (when there is a choice of people), the item,
 * a size for each part that has sizes, and how many. `take()` checks it and hands back the line.
 * Sold-out sizes can't be picked; a part with one variant ("Standard") needs no answer.
 */
export const useMerchPickerHook = (
  products: ICatalogProduct[] | undefined,
  options: { people?: IPickerPerson[]; productId?: string } = {},
) => {
  const { people } = options;
  const [owner, setOwnerState] = useState("");
  const [pickedProduct, setPickedProduct] = useState("");
  const [chosen, setChosen] = useState<Record<string, string | undefined>>({});
  const [quantity, setQuantityState] = useState(1);
  const [errors, setErrors] = useState<IPickerErrors>({ parts: {} });

  const productId = options.productId ?? pickedProduct;
  const product = products?.find((p) => p.id === productId);
  // The first person until someone else is picked, and again if the picked one leaves the list.
  const ownerValue = people?.some((p) => p.value === owner) ? owner : (people?.[0]?.value ?? "");

  const parts = useMemo(
    () =>
      product
        ? choiceParts(product).map((o) => ({
            id: o.productId,
            label: product.kind === "item" ? "Size" : `${o.name} size`,
            name: o.name,
            value: chosen[o.productId] ?? "",
            options: o.variants.map((v) => ({
              value: v.skuId,
              label: v.available ? (v.low ? `${v.label} · few left` : v.label) : `${v.label} · Sold out`,
              disabled: !v.available,
            })),
          }))
        : [],
    [product, chosen],
  );

  const reset = () => {
    if (!options.productId) setPickedProduct("");
    setChosen({});
    setQuantityState(1);
    setErrors({ parts: {} });
  };

  /** The line as chosen, or undefined with the reasons shown beside the fields. */
  const take = (): (IMerchChoice & { owner: string }) | undefined => {
    const next: IPickerErrors = { parts: {} };
    if (people && !ownerValue) next.owner = "Choose who it’s for.";
    if (!product) next.product = "Choose an item.";
    else if (!product.available) next.product = `${product.name} is sold out.`;
    for (const part of parts) if (!part.value) next.parts[part.id] = part.label === "Size" ? "Choose a size." : `Choose a size for the ${part.name.toLowerCase()}.`;
    setErrors(next);
    if (next.owner || next.product || Object.keys(next.parts).length || !product) return undefined;
    const skuIds = skuIdsFor(product, chosen) as string[];
    const line = {
      owner: ownerValue,
      productId: product.id,
      skuIds,
      quantity,
      name: product.name,
      price: product.price,
      sizes: sizesText(product, skuIds),
    };
    reset();
    return line;
  };

  const setQuantity = (value: number) => setQuantityState(Math.max(1, Math.min(MAX_QUANTITY, Math.round(value) || 1)));

  return {
    people,
    owner: ownerValue,
    setOwner: (value: string) => {
      setOwnerState(value);
      setErrors((e) => ({ ...e, owner: undefined }));
    },
    products: (products ?? []).map((p) => ({
      value: p.id,
      label: p.available ? `${p.name} · ${formatCentavos(p.price)}` : `${p.name} · Sold out`,
      disabled: !p.available,
    })),
    productId,
    product,
    setProduct: (value: string) => {
      setPickedProduct(value);
      setChosen({});
      setErrors({ parts: {} });
    },
    parts,
    setPart: (partId: string, skuId: string) => {
      setChosen((c) => ({ ...c, [partId]: skuId || undefined }));
      setErrors((e) => ({ ...e, parts: { ...e.parts, [partId]: "" } }));
    },
    quantity,
    setQuantity,
    canDecrease: quantity > 1,
    canIncrease: quantity < MAX_QUANTITY,
    amount: product ? product.price * quantity : 0,
    errors,
    take,
    reset,
  };
};

export type IMerchPicker = ReturnType<typeof useMerchPickerHook>;
