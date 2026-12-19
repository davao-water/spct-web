import { useState } from "react";
import type { ICatalogProduct } from "../../models/data/spct/spct.merch.response";
import { useMerchBagStore, type IBagLine } from "../../store/data/public/merch.bag.store";
import { choiceProblem, MAX_QUANTITY } from "../../utils/merch.utils";

export interface IBagLineView extends IBagLine {
  amount: number;
  /** Why it can't be reserved as it is (gone, sold out); "" when it can. */
  problem: string;
}

/** The bag re-priced from the live catalog; lines that can't be reserved any more are flagged and left out of the total. */
export const bagView = (lines: IBagLine[], products: ICatalogProduct[] | undefined): IBagLineView[] =>
  lines.map((line) => {
    const price = products?.find((p) => p.id === line.productId)?.price ?? line.price;
    return { ...line, price, amount: price * line.quantity, problem: choiceProblem(line, products) };
  });

/** "My bag": the pill's count and total, and the dialog's lines, quantities, clear and undo. */
export const useMerchBagHook = (products: ICatalogProduct[] | undefined) => {
  const store = useMerchBagStore();
  const [open, setOpen] = useState(false);
  const lines = bagView(store.lines, products);
  const usable = lines.filter((l) => !l.problem);

  return {
    lines,
    count: store.lines.reduce((n, l) => n + l.quantity, 0),
    total: usable.reduce((t, l) => t + l.amount, 0),
    open,
    openBag: () => setOpen(true),
    closeBag: () => {
      setOpen(false);
      store.forget();
    },
    increase: (line: IBagLine) => store.setQuantity(line.id, line.quantity + 1),
    decrease: (line: IBagLine) => store.setQuantity(line.id, line.quantity - 1),
    canIncrease: (line: IBagLine) => line.quantity < MAX_QUANTITY,
    remove: store.remove,
    clear: store.clear,
    canUndo: !!store.previous,
    undo: store.undo,
  };
};

export type IMerchBag = ReturnType<typeof useMerchBagHook>;
