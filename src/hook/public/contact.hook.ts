import { useMemo } from "react";
import { parseInline } from "../../utils/markdown.utils";
import { toContact } from "../../utils/spct.content.utils";
import { usePublicContent } from "../data/spct/spct.content.public.hook";

/** The Contact page: the contact entries and the committee from Website content. */
export const useContactPage = () => {
  const { data, isLoading, error } = usePublicContent();
  const view = useMemo(() => {
    if (!data) return undefined;
    const { contacts, committee } = toContact(data);
    return {
      contacts: contacts.map((c) => ({ ...c, detail: parseInline(c.detail) })),
      committee,
      empty: contacts.length === 0 && committee.length === 0,
    };
  }, [data]);
  return { view, isLoading, failed: !!error };
};
