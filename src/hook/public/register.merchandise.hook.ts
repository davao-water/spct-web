import { useToast } from "../../store/common/toast.store";
import { useMerchBagStore } from "../../store/data/public/merch.bag.store";
import type { IDraftMerchLine } from "../../store/data/public/registration.draft.store";
import { formatCentavos } from "../../utils/format.utils";
import { choicesTotal, MAX_QUANTITY, sameItem } from "../../utils/merch.utils";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { useCatalog } from "../data/spct/spct.merch.hook";
import { bagView } from "./merch.bag.hook";
import { useMerchPickerHook } from "./merch.picker.hook";
import { draftMerch, draftPeople, useRegisterStepHook } from "./register.hook";
import { MERCH_STEP } from "./register.steps";

const newKey = () => crypto.randomUUID();

/** Adds lines to a person's list, folding the same item and sizes into one line (the API refuses duplicates). */
const addLines = (current: IDraftMerchLine[], added: Array<Omit<IDraftMerchLine, "key">>) => {
  const next = [...current];
  for (const line of added) {
    const i = next.findIndex((m) => m.owner === line.owner && sameItem(m, line));
    if (i >= 0) next[i] = { ...next[i], quantity: Math.min(MAX_QUANTITY, next[i].quantity + line.quantity), fromBag: next[i].fromBag ?? line.fromBag };
    else next.push({ ...line, key: newKey() });
  }
  return next;
};

/**
 * Step 3 (optional): merchandise for the people attending. Nothing is reserved yet: the lines are
 * reserved per person once the emailed code is entered. The shop bag can be copied in for the first
 * person; lines that can't be reserved any more (gone, sold out) stay in the bag.
 */
export const useRegisterMerchandiseHook = () => {
  const toast = useToast();
  const wizard = useRegisterStepHook(MERCH_STEP);
  const { draft, update } = wizard;
  const catalog = useCatalog();
  const products = catalog.data?.products;
  const salesOpen = !!catalog.data?.salesOpen;

  const people = draftPeople(draft);
  const merch = draftMerch(draft);
  const picker = useMerchPickerHook(products, { people: people.map((p) => ({ value: p.key, label: p.you ? `${p.name} (you)` : p.name })) });

  const bagLines = bagView(useMerchBagStore((state) => state.lines), products);
  const copied = new Set(merch.map((m) => m.fromBag).filter(Boolean));
  const notCopied = bagLines.filter((l) => !copied.has(l.id));
  const bagCount = notCopied.reduce((n, l) => n + l.quantity, 0);

  const add = () => {
    const line = picker.take();
    if (!line) return;
    const next = addLines(merch, [line]);
    update({ merch: next });
    toast(`${line.name} added. Merchandise total ${formatCentavos(choicesTotal(next))}.`);
  };

  const copyBag = () => {
    const first = people[0];
    if (!first) return;
    const usable = notCopied.filter((l) => !l.problem);
    const next = addLines(
      merch,
      usable.map((l) => ({ owner: first.key, productId: l.productId, skuIds: l.skuIds, quantity: l.quantity, name: l.name, price: l.price, sizes: l.sizes, fromBag: l.id })),
    );
    update({ merch: next });
    const left = notCopied.length - usable.length;
    toast(left ? `Copied for ${first.name}. ${left} sold-out ${left === 1 ? "item stays" : "items stay"} in the bag.` : `Bag copied for ${first.name}.`);
  };

  return {
    isLoading: catalog.isLoading,
    loadError: catalog.error ? spctErrorMessage(catalog.error, "We couldn’t load the merchandise. You can skip this step.") : "",
    salesOpen,
    picker,
    add,
    lines: merch.map((m) => ({
      ...m,
      ownerName: people.find((p) => p.key === m.owner)?.name ?? "",
      amount: m.price * m.quantity,
    })),
    total: choicesTotal(merch),
    remove: (key: string) => update({ merch: draft.merch.filter((m) => m.key !== key) }),
    bagCount: salesOpen && people.length ? bagCount : 0,
    firstName: people[0]?.name ?? "",
    copyBag,
    back: wizard.back,
    next: () => wizard.next({ merch }),
  };
};
