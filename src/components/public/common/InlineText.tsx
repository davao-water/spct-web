import { Fragment } from "react";
import { Link } from "react-router";
import type { IInline } from "../../../utils/markdown.utils";

/** Inline Markdown parts: bold, site links through the router, web and mail links. */
const InlineText = ({ parts }: { parts: IInline[] }) => (
  <>
    {parts.map((part, i) => {
      if (part.kind === "bold") return <strong key={i}>{part.text}</strong>;
      if (part.kind === "text") return <Fragment key={i}>{part.text}</Fragment>;
      if (part.href.startsWith("/"))
        return (
          <Link key={i} to={part.href}>
            {part.text}
          </Link>
        );
      const external = /^https?:/i.test(part.href);
      return (
        <a key={i} href={part.href} {...(external && { target: "_blank", rel: "noopener noreferrer" })}>
          {part.text}
        </a>
      );
    })}
  </>
);

export default InlineText;
