import { beforeEach, describe, expect, it } from "vitest";
import { useMerchBagStore } from "./merch.bag.store";

const TEE_M = { productId: "p-tee", skuIds: ["sku-M"], quantity: 1, name: "Cotton T-shirt", price: 150000, sizes: "Size M" };
const TEE_L = { ...TEE_M, skuIds: ["sku-L"], sizes: "Size L" };
const CAP = { productId: "p-cap", skuIds: ["sku-cap"], quantity: 1, name: "Embroidered cap", price: 100000, sizes: "" };

const bag = () => useMerchBagStore.getState();

describe("My bag", () => {
  beforeEach(() => useMerchBagStore.setState({ lines: [], previous: undefined }));

  it("adds the same item and size as one line with a larger quantity, another size as its own line", () => {
    bag().add(TEE_M);
    bag().add({ ...TEE_M, quantity: 2 });
    bag().add(TEE_L);
    expect(bag().lines.map((l) => [l.sizes, l.quantity])).toEqual([
      ["Size M", 3],
      ["Size L", 1],
    ]);
  });

  it("caps a line at 20, the most one order line may hold", () => {
    bag().add({ ...TEE_M, quantity: 15 });
    bag().add({ ...TEE_M, quantity: 15 });
    expect(bag().lines[0].quantity).toBe(20);
    bag().setQuantity(bag().lines[0].id, 21);
    expect(bag().lines[0].quantity).toBe(20);
  });

  it("removes a line and puts it back with undo", () => {
    bag().add(TEE_M);
    bag().add(CAP);
    const cap = bag().lines[1];
    bag().remove(cap.id);
    expect(bag().lines.map((l) => l.name)).toEqual(["Cotton T-shirt"]);
    bag().undo();
    expect(bag().lines.map((l) => l.name)).toEqual(["Cotton T-shirt", "Embroidered cap"]);
    expect(bag().previous).toBeUndefined();
  });

  it("lowering a quantity to zero removes the line, and undo restores it", () => {
    bag().add(CAP);
    bag().setQuantity(bag().lines[0].id, 0);
    expect(bag().lines).toEqual([]);
    bag().undo();
    expect(bag().lines).toHaveLength(1);
  });

  it("clears the bag, undoes the clear, and forgets the undo once the dialog closes", () => {
    bag().add(TEE_M);
    bag().add(CAP);
    bag().clear();
    expect(bag().lines).toEqual([]);
    bag().undo();
    expect(bag().lines).toHaveLength(2);
    bag().clear();
    bag().forget();
    bag().undo();
    expect(bag().lines).toEqual([]);
  });

  it("drops reserved lines for good and keeps the undo offer out of storage", () => {
    bag().add(TEE_M);
    bag().add(CAP);
    bag().remove(bag().lines[0].id);
    bag().drop([bag().lines[0].id]);
    expect(bag().lines).toEqual([]);
    expect(bag().previous).toBeUndefined();
    bag().add(CAP);
    bag().remove(bag().lines[0].id);
    expect(JSON.parse(sessionStorage.getItem("sa-merch-bag")!).state).toEqual({ lines: [] });
  });
});
