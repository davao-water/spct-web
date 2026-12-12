import { useState } from "react";
import { Form, message } from "antd";
import type { ISponsorSaveRequest } from "../../models/data/cms/cms.request";
import type { IAdminSponsorResponse, IAdminSponsorTierResponse, IStoredImage } from "../../models/data/cms/cms.response";
import {
  useCmsSponsors,
  useDeleteSponsor,
  useDeleteSponsorTier,
  useMoveSponsorTier,
  useSaveSponsor,
  useSaveSponsorTier,
} from "../data/cms/cms.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { showCmsError, useCmsThemeVars } from "./cms.common.hook";

export type ISponsorForm = Omit<ISponsorSaveRequest, "eventId" | "id" | "logoPath"> & { logo?: IStoredImage };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** CMS · Sponsors: the tiers, their sponsors, and the forms for both. */
export const useSponsorsCmsHook = () => {
  const { eventId } = useCurrentEventHook();
  const sponsors = useCmsSponsors(eventId);
  const save = useSaveSponsor();
  const remove = useDeleteSponsor();
  const saveTier = useSaveSponsorTier();
  const moveTier = useMoveSponsorTier();
  const removeTier = useDeleteSponsorTier();
  const themeVars = useCmsThemeVars();
  const [form] = Form.useForm<ISponsorForm>();
  const [editing, setEditing] = useState<IAdminSponsorResponse | "new" | null>(null);
  const [tierEditing, setTierEditing] = useState<IAdminSponsorTierResponse | "new" | null>(null);
  const [tierName, setTierName] = useState("");

  const tiers = sponsors.data ?? [];
  const count = tiers.reduce((n, tier) => n + tier.sponsors.length, 0);

  const openForm = (sponsor: IAdminSponsorResponse | "new", tierId?: string) => {
    setEditing(sponsor);
    form.resetFields();
    form.setFieldsValue(
      sponsor === "new" ? { tierId: tierId ?? tiers[0]?.id, isVisible: true } : { ...sponsor },
    );
  };

  const submit = ({ logo, ...values }: ISponsorForm) => {
    if (!eventId) return;
    save.mutate(
      { ...values, logoPath: logo?.path, eventId, id: editing === "new" ? undefined : editing?.id },
      {
        onSuccess: () => {
          message.success(editing === "new" ? "Sponsor added." : "Sponsor saved.");
          setEditing(null);
        },
        onError: showCmsError,
      },
    );
  };

  const openTier = (tier: IAdminSponsorTierResponse | "new") => {
    setTierEditing(tier);
    setTierName(tier === "new" ? "" : tier.name);
  };

  const submitTier = () => {
    if (!eventId || !tierName.trim()) return;
    saveTier.mutate(
      { eventId, id: tierEditing === "new" ? undefined : tierEditing?.id, name: tierName },
      { onSuccess: () => setTierEditing(null), onError: showCmsError },
    );
  };

  return {
    subtitle: sponsors.data ? `${plural(count, "sponsor")} in ${plural(tiers.length, "tier")}` : "",
    tiers,
    isLoading: sponsors.isLoading,
    error: sponsors.error,
    refetch: sponsors.refetch,
    themeVars,
    form,
    editing,
    openForm,
    closeForm: () => setEditing(null),
    submit,
    isSaving: save.isPending,
    remove: (id: string) =>
      remove.mutate(id, { onSuccess: () => message.success("Sponsor removed."), onError: showCmsError }),
    tierEditing,
    tierName,
    setTierName,
    openTier,
    closeTier: () => setTierEditing(null),
    submitTier,
    isSavingTier: saveTier.isPending,
    moveTier: (id: string, direction: "up" | "down") => moveTier.mutate({ id, direction }, { onError: showCmsError }),
    removeTier: (id: string) =>
      removeTier.mutate(id, { onSuccess: () => message.success("Tier removed."), onError: showCmsError }),
  };
};
