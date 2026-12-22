import { Button, Modal, Skeleton } from "antd";
import { Link } from "react-router";
import { LuArrowLeft, LuCalendarClock, LuPlus, LuShoppingBag, LuTriangleAlert } from "react-icons/lu";
import Hero from "../../../components/public/common/Hero";
import BagDialog from "../../../components/public/merch/BagDialog";
import MerchPicker from "../../../components/public/merch/MerchPicker";
import ProductPhoto from "../../../components/public/merch/ProductPhoto";
import { useMerchandiseHook } from "../../../hook/public/merchandise.hook";
import { homePath } from "../../../routes/common/main.route";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/merch.css";
import * as passes from "../../../styles/public/passes.css";
import * as reg from "../../../styles/public/register.css";
import { formatCentavos } from "../../../utils/format.utils";

/** The merchandise shop: thank-you gifts for donations, chosen into a bag reserved later. */
const Merchandise = () => {
  const h = useMerchandiseHook();
  const d = h.detail;

  return (
    <>
      <Hero
        overline="SPCT · EST. 1948 / ALUMNI FUNDRAISER"
        heading={
          // The ribbon doesn't wrap: on phones it says just "Merchandise".
          <h1 className={pub.ribbon.hero}>
            <span className={pub.onlyWide}>Homecoming&nbsp;</span>merchandise
          </h1>
        }
        text="Choose a thank-you gift for your donation. All amounts are in Philippine pesos."
      />
      <div className={`${pub.container} ${styles.shop}`}>
        <div className={styles.rack}>
          <div className={styles.filters} role="group" aria-label="Filter merchandise">
            {h.filters.map((f) => (
              <button key={f.key} type="button" className={styles.filter} aria-pressed={f.active} onClick={() => h.setFilter(f.key)}>
                {f.key}
              </button>
            ))}
          </div>
          {(h.salesOpen || h.bag.count > 0) && (
            <button type="button" className={styles.bagButton} aria-haspopup="dialog" onClick={h.bag.openBag}>
              <LuShoppingBag aria-hidden />
              My bag ({h.bag.count}) · {formatCentavos(h.bag.total)}
            </button>
          )}
        </div>

        {!h.isLoading && !h.loadError && !h.salesOpen && (
          <div className={passes.note} role="status" style={{ marginTop: 18 }}>
            <LuCalendarClock size={20} style={{ flex: "none", marginTop: 2 }} aria-hidden />
            <span>
              <strong>Reservations open soon.</strong> Have a look at the gifts now; you’ll be able to reserve them here, when you
              register, or in My Registration once the committee opens reservations.
            </span>
          </div>
        )}

        <p className={styles.countLine} role="status">
          {h.countLine}
        </p>

        {h.isLoading ? (
          <Skeleton active style={{ marginTop: 24 }} />
        ) : h.loadError ? (
          <div className={reg.errorBox} role="alert" style={{ marginTop: 24 }}>
            <LuTriangleAlert size={20} style={{ flex: "none" }} aria-hidden />
            <span>
              {h.loadError}{" "}
              <button type="button" className={passes.linkButton} onClick={h.retry} style={{ minHeight: 0 }}>
                Try again
              </button>
            </span>
          </div>
        ) : (
          h.sections.map((section) => (
            <section key={section.key} className={styles.collection} aria-labelledby={`merch-${section.key}`}>
              <h2 id={`merch-${section.key}`} className={pub.sectionHead}>
                <span className={pub.sectionDiamond} aria-hidden />
                {section.key}
              </h2>
              <p className={styles.collectionIntro}>{section.intro}</p>
              <div className={styles.products}>
                {section.products.map((p) => (
                  <article key={p.id} className={styles.card} aria-label={p.name}>
                    <button type="button" className={styles.art} aria-haspopup="dialog" aria-label={`View ${p.name}`} onClick={() => h.openDetail(p.id)}>
                      <ProductPhoto code={p.code} />
                    </button>
                    <div className={styles.copy}>
                      <span className={styles.kicker}>{p.kicker}</span>
                      <h3 className={styles.cardTitle}>
                        <button type="button" className={styles.nameButton} aria-haspopup="dialog" onClick={() => h.openDetail(p.id)}>
                          {p.name}
                        </button>
                      </h3>
                      {p.description && <p className={styles.description}>{p.description}</p>}
                      <div className={styles.cardLine}>
                        <strong className={styles.price}>{formatCentavos(p.price)}</strong>
                        {!p.available ? (
                          <span className={styles.soldOut}>Sold out</span>
                        ) : (
                          p.canAdd && (
                            <Button
                              size="large"
                              className={pub.goldButton}
                              icon={<LuPlus aria-hidden />}
                              onClick={() => h.addFromCard(p)}
                              // Starts with the visible words, so a voice command "Add to bag" still finds it.
                              aria-label={`Add to bag: ${p.name}`}
                            >
                              Add to bag
                            </Button>
                          )
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))
        )}

        <p style={{ marginTop: 36 }}>
          <Link to={homePath} className={passes.textLink}>
            <LuArrowLeft aria-hidden /> Back to homecoming
          </Link>
        </p>
      </div>

      <Modal open={!!d} onCancel={h.closeDetail} title={d?.name ?? "Product details"} footer={null} destroyOnHidden width={560}>
        {d && (
          <>
            <div className={styles.dialogPhoto}>
              <ProductPhoto code={d.code} label={d.name} />
            </div>
            {d.description && <p className={styles.dialogText}>{d.description}</p>}
            {d.kind === "bundle" && (
              <ul className={styles.partsList} aria-label="In this bundle">
                {d.options.map((o) => (
                  <li key={o.productId}>{o.name}</li>
                ))}
              </ul>
            )}
            {h.salesOpen && d.available ? (
              <>
                <MerchPicker picker={h.picker} id="detail" chooseProduct={false} />
                <div className={styles.dialogActions} style={{ marginTop: 18 }}>
                  <Button size="large" className={pub.goldButton} icon={<LuPlus aria-hidden />} onClick={h.addFromDetail}>
                    Add to bag · {formatCentavos(h.picker.amount || d.price)}
                  </Button>
                </div>
              </>
            ) : (
              <p className={styles.dialogText}>
                <strong>{formatCentavos(d.price)}</strong> · {d.available ? "Reservations open soon." : "Sold out."}
              </p>
            )}
          </>
        )}
      </Modal>

      <BagDialog bag={h.bag} />
    </>
  );
};

export default Merchandise;
