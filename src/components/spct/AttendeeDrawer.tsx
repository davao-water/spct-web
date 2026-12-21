import type { ReactNode } from "react";
import { Alert, Avatar, Button, Drawer, Modal, Skeleton } from "antd";
import { LuBan, LuPencil, LuQrCode, LuRotateCcw, LuUndo2 } from "react-icons/lu";
import StatusPill from "../common/status/StatusPill";
import ReasonModal from "../registrant/ReasonModal";
import CorrectNameDialog from "./corrections/CorrectNameDialog";
import CorrectionNotice from "./corrections/CorrectionNotice";
import CorrectionReasonDialog from "./corrections/CorrectionReasonDialog";
import { useAttendeeDrawerHook } from "../../hook/spct/attendee.drawer.hook";
import { useAttendeeCorrectionsHook } from "../../hook/spct/attendee.corrections.hook";
import * as checkin from "../../styles/checkin/checkin.css";
import * as corrections from "../../styles/spct/corrections.css";
import * as styles from "../../styles/spct/staff.css";
import { nameInitials } from "../../utils/format.utils";
import {
  ATTENDEE_STATUS,
  SOURCE_LABEL,
  formatDateTime,
  fullPersonName,
  methodLabel,
} from "../../utils/spct.format.utils";

type IProps = {
  attendeeId?: string;
  onClose: () => void;
};

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <>
    <dt className={checkin.factLabel}>{label}</dt>
    <dd className={checkin.factValue}>{children}</dd>
  </>
);

/** A registration's details beside the list, with reissue, undo and corrections for those allowed. */
const AttendeeDrawer = ({ attendeeId, onClose }: IProps) => {
  const h = useAttendeeDrawerHook(attendeeId);
  const c = useAttendeeCorrectionsHook(attendeeId);
  const d = h.details;
  const name = d?.displayName ?? h.summary?.name ?? "";

  return (
    <Drawer
      open={!!attendeeId}
      onClose={onClose}
      width={480}
      title="Registration"
      destroyOnHidden
      styles={{ content: h.themeVars }}
      footer={
        (h.canReissue || h.canUndo || c.canCorrect || c.canCancel || c.canRestore) && (
          <div className={styles.drawerActions}>
            {c.canCorrect && (
              <Button className={corrections.action} icon={<LuPencil />} onClick={(e) => c.openName(e.currentTarget)}>
                Correct name
              </Button>
            )}
            {h.canReissue && (
              <Button className={corrections.action} icon={<LuQrCode />} onClick={h.openReissue}>
                Reissue pass
              </Button>
            )}
            {c.canRestore && (
              <Button className={corrections.action} icon={<LuRotateCcw />} onClick={(e) => c.openRestore(e.currentTarget)}>
                Restore registration
              </Button>
            )}
            {h.canUndo && (
              <Button className={corrections.action} danger icon={<LuUndo2 />} onClick={h.openUndo}>
                Undo check-in
              </Button>
            )}
            {c.canCancel && (
              <Button className={corrections.action} danger icon={<LuBan />} onClick={(e) => c.openCancel(e.currentTarget)}>
                Cancel registration
              </Button>
            )}
          </div>
        )
      }
    >
      {c.notice && <CorrectionNotice notice={c.notice} noticeRef={c.noticeRef} onClose={c.dismissNotice} />}
      {h.isLoading && <Skeleton active avatar paragraph={{ rows: 6 }} />}
      {h.error && <Alert type="error" showIcon message={h.error} />}

      {name && (
        <div className={styles.drawerWho}>
          <Avatar size={44}>{nameInitials(name)}</Avatar>
          <div>
            <h2 className={styles.drawerName}>{name}</h2>
            <span className={styles.meta}>Batch {d?.batch ?? h.summary?.batch}</span>
          </div>
        </div>
      )}

      {h.summary && (
        <p className={styles.meta}>Batch coordinators see names and batches only.</p>
      )}

      {d && (
        <>
          <dl className={checkin.facts}>
            <Fact label="Status">
              <StatusPill tone={ATTENDEE_STATUS[d.status].tone}>{ATTENDEE_STATUS[d.status].label}</StatusPill>
              {d.organizer && <StatusPill tone="brand">Contact person</StatusPill>}
            </Fact>
            <Fact label="Full name">{fullPersonName(d.name)}</Fact>
            {d.name.city && <Fact label="City">{d.name.city}</Fact>}
            <Fact label="Registered">{formatDateTime(d.registeredAt)}</Fact>
            <Fact label="Pass">{d.pass ? `Issued ${formatDateTime(d.pass.issuedAt)}` : "No pass"}</Fact>
            {d.pendingDuplicates > 0 && (
              <Fact label="Duplicates">
                <StatusPill tone="warning">{d.pendingDuplicates} pending check</StatusPill>
              </Fact>
            )}
            {d.contact && (d.contact.email || d.contact.phone) && (
              <Fact label="Contact">
                {[d.contact.email, d.contact.phone].filter(Boolean).join(" · ")}
              </Fact>
            )}
          </dl>

          {d.group && (
            <>
              <h3 className={styles.drawerSection}>Registration group</h3>
              <dl className={checkin.facts}>
                <Fact label="Reference">
                  <strong>{d.group.reference}</strong>
                </Fact>
                <Fact label="Source">{SOURCE_LABEL[d.group.source]}</Fact>
                <Fact label="Contact person">{d.group.contactName}</Fact>
                {(d.group.email || d.group.phone) && (
                  <Fact label="Reach them at">{[d.group.email, d.group.phone].filter(Boolean).join(" · ")}</Fact>
                )}
              </dl>
            </>
          )}

          <h3 className={styles.drawerSection}>Attendance</h3>
          {d.attendance.length === 0 ? (
            <span className={styles.meta}>Not checked in.</span>
          ) : (
            <ul className={styles.history}>
              {d.attendance.map((a) => (
                <li key={a.id} className={styles.historyRow}>
                  <span className={a.voidedAt ? styles.voided : undefined}>
                    {formatDateTime(a.arrivedAt)} · {a.station}
                  </span>
                  <span className={styles.meta}>
                    {methodLabel(a.method)} · by {a.by}
                  </span>
                  {a.voidedAt ? (
                    <span>
                      <StatusPill tone="neutral">Undone</StatusPill>{" "}
                      <span className={styles.meta}>
                        {formatDateTime(a.voidedAt)}
                        {a.reason ? ` — “${a.reason}”` : ""}
                      </span>
                    </span>
                  ) : (
                    <span>
                      <StatusPill tone="solidSuccess">Checked in</StatusPill>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <Modal
        open={h.confirmReissue}
        title="Reissue this pass?"
        okText="Reissue pass"
        onOk={h.reissue}
        confirmLoading={h.isReissuing}
        onCancel={h.closeReissue}
        styles={{ content: h.themeVars }}
        width={440}
      >
        A new QR pass is issued for {name}. The old QR stops working at once — anyone holding it will be turned away
        at the gate. Headcount doesn't change.
      </Modal>

      <CorrectNameDialog
        open={c.dialog === "name"}
        name={c.name}
        initial={c.initialName}
        form={c.nameForm}
        error={c.error}
        stale={c.stale}
        reloading={c.reloading}
        saving={c.isSaving}
        themeVars={h.themeVars}
        onReload={() => void c.reload()}
        onSave={c.saveName}
        onCancel={c.close}
        afterClose={c.afterClose}
      />

      <CorrectionReasonDialog
        kind={c.reasonKind}
        open={c.dialog === "cancel" || c.dialog === "restore"}
        name={c.name}
        checkedIn={c.checkedIn}
        form={c.reasonForm}
        error={c.error}
        arrived={c.arrived}
        stale={c.stale}
        reloading={c.reloading}
        saving={c.isSaving}
        themeVars={h.themeVars}
        onReload={() => void c.reload()}
        onSubmit={c.reasonKind === "cancel" ? c.saveCancel : c.saveRestore}
        onCancel={c.close}
        afterClose={c.afterClose}
      />

      <ReasonModal
        open={h.undoOpen}
        title="Undo check-in"
        description={`${name}'s arrival stays on record, marked undone with your reason. They can be checked in again.`}
        label="Reason"
        okText="Undo check-in"
        danger
        required
        loading={h.isUndoing}
        themeVars={h.themeVars}
        onCancel={h.closeUndo}
        onSubmit={h.undo}
      />
    </Drawer>
  );
};

export default AttendeeDrawer;
