import { Button, Skeleton } from "antd";
import { LuCalendarClock, LuPlus, LuShoppingBag, LuTrash2, LuTriangleAlert } from "react-icons/lu";
import MerchPicker from "../../../components/public/merch/MerchPicker";
import { FormSection, WizardActions } from "../../../components/public/register/WizardParts";
import { useRegisterMerchandiseHook } from "../../../hook/public/register.merchandise.hook";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/merch.css";
import * as passes from "../../../styles/public/passes.css";
import * as reg from "../../../styles/public/register.css";
import { formatCentavos } from "../../../utils/format.utils";

/** Step 3 · Homecoming merchandise (optional). */
const RegisterMerchandise = () => {
  const h = useRegisterMerchandiseHook();

  return (
    <>
      <p className={reg.batchLine}>
        Skip this step to attend for free. The committee records payments in person or through arrangements made directly with you.
      </p>

      {h.bagCount > 0 && (
        <div className={styles.callout}>
          <span>
            <LuShoppingBag aria-hidden style={{ verticalAlign: -2, marginRight: 8 }} />
            Your shop bag has {h.bagCount} {h.bagCount === 1 ? "item" : "items"}.
          </span>
          <Button className={pub.outlineButton} size="large" onClick={h.copyBag}>
            Copy bag to first attendee
          </Button>
        </div>
      )}

      {h.lines.length > 0 && (
        <FormSection title={`Merchandise (${h.lines.length})`}>
          <ul className={reg.people} aria-label="Merchandise added">
            {h.lines.map((line) => (
              <li key={line.key} className={reg.person}>
                <span className={reg.personText}>
                  <span className={reg.personName}>{line.name}</span>
                  <span className={reg.personSub}>
                    {line.ownerName}
                    {line.sizes && <> · {line.sizes}</>} · Qty {line.quantity}
                  </span>
                </span>
                <span className={styles.lineAmount}>{formatCentavos(line.amount)}</span>
                <button type="button" className={reg.iconButton} onClick={() => h.remove(line.key)} aria-label={`Remove ${line.name} for ${line.ownerName}`}>
                  <LuTrash2 aria-hidden /> Remove
                </button>
              </li>
            ))}
          </ul>
          <div className={styles.totalRow} style={{ marginTop: 8 }}>
            <span>Merchandise total</span>
            <strong className={styles.totalAmount}>{formatCentavos(h.total)}</strong>
          </div>
        </FormSection>
      )}

      {h.isLoading ? (
        <Skeleton active />
      ) : h.loadError ? (
        <div className={reg.errorBox} role="alert">
          <LuTriangleAlert size={20} style={{ flex: "none" }} aria-hidden />
          {h.loadError}
        </div>
      ) : !h.salesOpen ? (
        <div className={passes.note} role="status">
          <LuCalendarClock size={20} style={{ flex: "none", marginTop: 2 }} aria-hidden />
          <span>Reservations open soon. You can add merchandise later in My Registration.</span>
        </div>
      ) : (
        <section className={reg.editor} aria-labelledby="add-merch-title">
          <h2 id="add-merch-title" className={reg.editorTitle}>
            Add merchandise
          </h2>
          <MerchPicker picker={h.picker} id="merch" />
          <div className={reg.editorActions} style={{ marginTop: 14 }}>
            <Button size="large" className={pub.outlineButton} icon={<LuPlus aria-hidden />} onClick={h.add}>
              Add{h.picker.amount ? ` · ${formatCentavos(h.picker.amount)}` : ""}
            </Button>
          </div>
        </section>
      )}

      <WizardActions onBack={h.back} onContinue={h.next} continueLabel={h.lines.length ? "Continue" : "Skip merchandise"} />
    </>
  );
};

export default RegisterMerchandise;
