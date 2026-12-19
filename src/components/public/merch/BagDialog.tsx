import { Button, Modal } from "antd";
import { Link } from "react-router";
import { LuTrash2, LuUndo2 } from "react-icons/lu";
import type { IMerchBag } from "../../../hook/public/merch.bag.hook";
import { myRegistrationPath, registerPath } from "../../../routes/common/main.route";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/merch.css";
import * as reg from "../../../styles/public/register.css";
import { formatCentavos } from "../../../utils/format.utils";
import QuantityStepper from "./QuantityStepper";

/** "My bag": the chosen gifts, their quantities and the donation total. Nothing here reserves or pays. */
const BagDialog = ({ bag }: { bag: IMerchBag }) => (
  <Modal open={bag.open} onCancel={bag.closeBag} title="My bag" footer={null} destroyOnHidden width={560}>
    {bag.lines.length === 0 ? (
      <p className={styles.dialogText}>Your bag is empty. Choose a bundle or an individual item.</p>
    ) : (
      <ul className={styles.bagLines} aria-label="Items in your bag">
        {bag.lines.map((line) => (
          <li key={line.id} className={line.problem ? `${styles.bagLine} ${styles.bagLineProblem}` : styles.bagLine}>
            <span className={styles.lineText}>
              <span className={styles.lineName}>{line.name}</span>
              {line.sizes && <span className={styles.lineSub}>{line.sizes}</span>}
              {line.problem ? (
                <span className={styles.lineProblem}>{line.problem}</span>
              ) : (
                <span className={styles.lineSub}>
                  {formatCentavos(line.price)} each · {formatCentavos(line.amount)}
                </span>
              )}
            </span>
            {line.problem ? (
              <button type="button" className={reg.iconButton} onClick={() => bag.remove(line.id)} aria-label={`Remove ${line.name}`}>
                <LuTrash2 aria-hidden /> Remove
              </button>
            ) : (
              <QuantityStepper
                label={line.name}
                value={line.quantity}
                onDecrease={() => bag.decrease(line)}
                onIncrease={() => bag.increase(line)}
                canIncrease={bag.canIncrease(line)}
              />
            )}
          </li>
        ))}
      </ul>
    )}
    <div className={styles.totalRow}>
      <span>Donation total</span>
      <strong className={styles.totalAmount} aria-live="polite">
        {formatCentavos(bag.total)}
      </strong>
    </div>
    <p className={styles.honest}>
      Reserve these when you <Link to={registerPath}>register</Link> or in <Link to={myRegistrationPath}>My Registration</Link>. The
      committee records payment in person.
    </p>
    <div className={styles.dialogActions}>
      <Button size="large" className={pub.goldButton} onClick={bag.closeBag}>
        Continue browsing
      </Button>
      {bag.canUndo && (
        <Button size="large" className={pub.outlineButton} icon={<LuUndo2 aria-hidden />} onClick={bag.undo}>
          Undo removal
        </Button>
      )}
      {bag.lines.length > 0 && (
        <Button size="large" type="text" icon={<LuTrash2 aria-hidden />} onClick={bag.clear} style={{ fontWeight: 800 }}>
          Clear bag
        </Button>
      )}
    </div>
  </Modal>
);

export default BagDialog;
