import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { useToken } from "../../App";
import type { IPassLookup } from "../../models/data/spct/spct.merch.response";
import { merchCollectionsPath, merchInventoryPath, merchOrdersPath, merchReleasingPath } from "../../routes/common/main.route";
import { SpctMerchServices } from "../../services/data/spct/spct.merch.services";
import { useMerchDeskStore } from "../../store/data/spct/merch.desk.store";
import { useCollectionsSummary, useOrders, useStaffProducts } from "../data/spct/spct.merch.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { formatCentavos, formatCount } from "../../utils/format.utils";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

const count = (p: { status: "unpaid" | "paid" | "ready" | "partial" }) => ({ page: 1, pageSize: 10 as const, ...p });

/**
 * The top of every merchandise tab: the four metric cards, the pass strip and the
 * New order button. Counts come from the same lists the tabs show, so they agree.
 */
export const useMerchTopHook = () => {
  const { token } = useToken();
  const navigate = useNavigate();
  const { profile, can } = useStaffAccess();
  const startOrder = useMerchDeskStore((s) => s.startOrder);
  const openOrder = useMerchDeskStore((s) => s.openOrder);
  const canOrders = can("orders");
  const canMoney = can("own", "all");

  const unpaid = useOrders(count({ status: "unpaid" }), canOrders);
  const paid = useOrders(count({ status: "paid" }), canOrders);
  const ready = useOrders(count({ status: "ready" }), canOrders);
  const partial = useOrders(count({ status: "partial" }), canOrders);
  const products = useStaffProducts(can("orders", "stock"));
  const today = useCollectionsSummary(undefined, undefined, canMoney);

  // A bundle lists the same physical sizes as the single items, so count each stock line once.
  const lowStock = (() => {
    const data = products.data;
    if (!data) return undefined;
    const threshold = data.lowStock ?? 5;
    const low = new Set<string>();
    for (const p of data.products)
      for (const o of p.options) for (const v of o.variants) if ((v.free ?? (v.available ? threshold + 1 : 0)) <= threshold) low.add(v.skuId);
    return { count: low.size, threshold };
  })();

  const total = (q: { data?: { total: number } }) => q.data?.total;
  const active = total(unpaid) !== undefined && total(paid) !== undefined ? total(unpaid)! + total(paid)! : undefined;
  const pickup = total(ready) !== undefined && total(partial) !== undefined ? total(ready)! + total(partial)! : undefined;

  // ─── Pass strip ────────────────────────────────────────────────────────────
  const [pass, setPass] = useState("");
  const [found, setFound] = useState<IPassLookup>();
  const [passError, setPassError] = useState<string>();
  const sendLookup = useWriteKey();
  const lookup = useMutation({
    mutationFn: (token: string) => sendLookup({ token }, (key) => SpctMerchServices.lookupPass(token, key)),
  });

  const findPass = () => {
    const token = pass.trim();
    if (!token) return;
    setPassError(undefined);
    lookup.mutate(token, {
      onSuccess: (result) => {
        setFound(result);
        setPass("");
      },
      onError: (error) => setPassError(spctErrorMessage(error, "Couldn't look up that pass. Try again.")),
    });
  };

  return {
    themeVars: themeTokenVars(token),
    actor: profile?.name,
    canCreate: can("create"),
    newOrder: () => startOrder(),
    metrics: [
      {
        key: "orders",
        show: canOrders,
        title: "Active orders",
        value: active === undefined ? "—" : formatCount(active),
        foot: total(unpaid) === undefined ? "" : `${formatCount(total(unpaid)!)} unpaid`,
        go: () => navigate(merchOrdersPath),
      },
      {
        key: "collected",
        show: canMoney,
        title: can("all") ? "Collected" : "My collections",
        value: today.data ? formatCentavos(today.data.totals.net) : "—",
        foot: today.data ? `${formatCount(today.data.totals.count)} paid orders today · PHT` : "Today · PHT",
        go: () => navigate(merchCollectionsPath),
      },
      {
        key: "ready",
        show: canOrders,
        title: "Ready for pickup",
        value: pickup === undefined ? "—" : formatCount(pickup),
        foot: "Including partial pickups",
        go: () => navigate(`${merchReleasingPath}?filter=ready`),
      },
      {
        key: "low",
        show: can("orders", "stock"),
        title: "Low stock",
        value: lowStock ? formatCount(lowStock.count) : "—",
        foot: lowStock ? `${lowStock.threshold} or fewer available` : "",
        go: () => navigate(`${merchInventoryPath}?filter=low`),
      },
    ].filter((m) => m.show),
    pass,
    setPass: (v: string) => {
      setPass(v);
      setPassError(undefined);
    },
    findPass,
    isLooking: lookup.isPending,
    passError,
    found,
    closeFound: () => setFound(undefined),
    openFoundOrder: (orderId: string) => {
      setFound(undefined);
      openOrder(orderId);
    },
    orderForFound: () => {
      if (!found) return;
      const { id, name, batch } = found.attendee;
      setFound(undefined);
      startOrder({ id, name, batch });
    },
  };
};
