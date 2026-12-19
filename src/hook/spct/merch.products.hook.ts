import { useMemo, useState } from "react";
import { message } from "antd";
import { useToken } from "../../App";
import type { IProductCreateRequest, IProductUpdateRequest } from "../../models/data/spct/spct.merch.request";
import type { ICatalogProduct } from "../../models/data/spct/spct.merch.response";
import { SpctMerchServices } from "../../services/data/spct/spct.merch.services";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useStaffProducts } from "../data/spct/spct.merch.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { spctErrorMessage, spctFieldErrors } from "../../utils/spct.error.utils";
import { merchErrorMessage, parsePesos } from "../../utils/spct.merch.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

export interface IProductForm {
  code?: string;
  name: string;
  category: string;
  /** Pesos as typed: "1,500.50". */
  price: string;
  description?: string;
  listed: boolean;
  sizes?: string[];
}

type IFilter = "listed" | "hidden" | `category:${string}`;

/** Bundles are defined by their parts in the database, so a new product is never one. */
export const BUNDLE_CATEGORY = "Bundles";

/** The fields that changed, as the PATCH body; an emptied description is cleared. */
export const productChanges = (p: ICatalogProduct, v: IProductForm, price: number): IProductUpdateRequest => {
  const body: IProductUpdateRequest = {};
  if (v.name.trim() !== p.name) body.name = v.name.trim();
  if (p.kind !== "bundle" && v.category.trim() !== p.category) body.category = v.category.trim();
  if (price !== p.price) body.price = price;
  const description = v.description?.trim() || null;
  if (description !== (p.description ?? null)) body.description = description;
  if (v.listed !== (p.listed ?? false)) body.listed = v.listed;
  const sizes = (v.sizes ?? []).map((s) => s.trim()).filter(Boolean);
  if (sizes.length) body.addVariants = sizes;
  return body;
};

/** Merchandise · Products: everything on sale or hidden, with add and edit for stock managers. */
export const useMerchProductsHook = () => {
  const { token } = useToken();
  const { can } = useStaffAccess();
  const products = useStaffProducts(can("orders", "stock"));
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<IFilter>();
  const [editing, setEditing] = useState<ICatalogProduct | "new">();
  const [formError, setFormError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const sendCreate = useWriteKey();
  const sendUpdate = useWriteKey();

  const create = useStaffMutation((body: IProductCreateRequest) => sendCreate(body, (key) => SpctMerchServices.createProduct(body, key)));
  const update = useStaffMutation((v: { id: string; version: number; body: IProductUpdateRequest }) =>
    sendUpdate(v, (key) => SpctMerchServices.updateProduct(v.id, v.body, v.version, key)),
  );

  const all = useMemo(() => products.data?.products ?? [], [products.data]);
  const categories = useMemo(() => [...new Set(all.map((p) => p.category))].sort(), [all]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter((p) => {
      if (q && ![p.name, p.code, p.category, ...p.options.flatMap((o) => o.variants.map((v) => v.label))].join(" ").toLowerCase().includes(q))
        return false;
      if (filter === "listed") return p.listed !== false;
      if (filter === "hidden") return p.listed === false;
      if (filter?.startsWith("category:")) return p.category === filter.slice(9);
      return true;
    });
  }, [all, search, filter]);

  const failed = (fallback: string) => (error: unknown) => {
    const fields = spctFieldErrors(error);
    setFieldErrors(fields);
    setFormError(merchErrorMessage(error, fallback));
    if ((error as { status?: number }).status === 412) void products.refetch();
  };

  const close = () => {
    setEditing(undefined);
    setFormError(undefined);
    setFieldErrors({});
  };

  return {
    themeVars: themeTokenVars(token),
    isFirstLoad: products.isPending,
    isFetching: products.isFetching,
    error: products.error ? spctErrorMessage(products.error, "The products didn't load.") : undefined,
    refetch: () => void products.refetch(),
    rows,
    total: all.length,
    search,
    setSearch,
    filter,
    setFilter,
    filterOptions: [
      { value: "listed", label: "Listed" },
      { value: "hidden", label: "Hidden" },
      ...categories.map((c) => ({ value: `category:${c}`, label: c })),
    ],
    isFiltered: !!(search.trim() || filter),
    clearFilters: () => {
      setSearch("");
      setFilter(undefined);
    },
    canEdit: can("stock"),
    editing,
    openNew: () => setEditing("new"),
    openEdit: (p: ICatalogProduct) => setEditing(p),
    close,
    categories: categories.filter((c) => c !== BUNDLE_CATEGORY),
    formError,
    fieldErrors,
    isSaving: create.isPending || update.isPending,
    save: (v: IProductForm) => {
      setFormError(undefined);
      setFieldErrors({});
      const price = parsePesos(v.price);
      if (price === undefined || price <= 0) {
        setFieldErrors({ price: "Enter a price in pesos, like 1,500 or 350.50." });
        return;
      }
      if (editing === "new") {
        const sizes = (v.sizes ?? []).map((s) => s.trim()).filter(Boolean);
        const body: IProductCreateRequest = {
          code: (v.code ?? "").trim(),
          name: v.name.trim(),
          category: v.category.trim(),
          price,
          listed: v.listed,
          ...(v.description?.trim() ? { description: v.description.trim() } : {}),
          ...(sizes.length ? { variants: sizes } : {}),
        };
        create.mutate(body, {
          onSuccess: () => {
            close();
            void message.success(`${body.name} added${body.listed ? " and listed" : ". It stays hidden until you list it"}.`);
          },
          onError: failed("Couldn't add the product."),
        });
        return;
      }
      if (!editing) return;
      const body = productChanges(editing, v, price);
      if (!Object.keys(body).length) {
        close();
        return;
      }
      update.mutate(
        { id: editing.id, version: editing.version ?? -1, body },
        {
          onSuccess: () => {
            close();
            void message.success(`${v.name.trim()} saved.`);
          },
          onError: failed("Couldn't save the product."),
        },
      );
    },
  };
};
