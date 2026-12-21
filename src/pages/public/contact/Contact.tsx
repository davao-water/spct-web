import { Skeleton } from "antd";
import { LuGlobe, LuMail, LuPhone } from "react-icons/lu";
import Hero from "../../../components/public/common/Hero";
import InlineText from "../../../components/public/common/InlineText";
import Panel from "../../../components/public/common/Panel";
import { useContactPage } from "../../../hook/public/contact.hook";
import { classNames } from "../../../hook/public/home.hook";
import type { IContactLink } from "../../../utils/spct.content.utils";
import * as styles from "../../../styles/public/contact.css";
import * as info from "../../../styles/public/info.css";
import { container } from "../../../styles/public/public.css";

const LINK_ICONS = { email: LuMail, phone: LuPhone, web: LuGlobe } as const;

const ContactLink = ({ link }: { link: IContactLink }) => {
  const Icon = LINK_ICONS[link.kind];
  const external = link.kind === "web";
  return (
    <a href={link.href} className={styles.link} {...(external && { target: "_blank", rel: "noopener noreferrer" })}>
      <Icon className={styles.linkIcon} aria-hidden />
      {link.label}
    </a>
  );
};

/** Who to reach and how, and the homecoming committee, from Website content. */
const Contact = () => {
  const { view, isLoading, failed } = useContactPage();
  const both = !!view && view.contacts.length > 0 && view.committee.length > 0;

  return (
    <>
      <Hero overline="Get in touch" title="Contact" text="Questions about the homecoming? Reach the committee." />

      <div className={classNames(container, styles.layout, !both && styles.single)}>
        {!view || view.empty ? (
          <Panel overline="Get in touch" title="Contact" cream>
            {isLoading ? (
              <Skeleton active paragraph={{ rows: 5 }} />
            ) : (
              <p className={info.emptyText}>
                {failed ? "We couldn’t load the contact details. Please refresh the page." : "Contact details will be posted soon."}
              </p>
            )}
          </Panel>
        ) : (
          <>
            {view.contacts.length > 0 && (
              <Panel overline="Get in touch" title="Reach us" cream>
                <ul className={styles.list}>
                  {view.contacts.map((c) => (
                    <li key={c.id} className={styles.card}>
                      <span className={styles.name}>{c.name}</span>
                      {c.detail.length > 0 && (
                        <p className={styles.detail}>
                          <InlineText parts={c.detail} />
                        </p>
                      )}
                      {c.links.length > 0 && (
                        <span className={styles.links}>
                          {c.links.map((link) => (
                            <ContactLink key={link.href} link={link} />
                          ))}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </Panel>
            )}

            {view.committee.length > 0 && (
              <Panel overline="The people behind it" title="Committee">
                <ul className={styles.list}>
                  {view.committee.map((g) => (
                    <li key={g.name} className={styles.group}>
                      <h2 className={styles.groupName}>{g.name}</h2>
                      {g.members.map((m) => (
                        <span key={m.id}>
                          <span className={styles.member}>{m.name}</span>
                          {m.note && <span className={styles.memberNote}> · {m.note}</span>}
                        </span>
                      ))}
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </>
        )}
      </div>
    </>
  );
};

export default Contact;
