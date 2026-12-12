import { Alert, Button, Dropdown, Input, Modal, Skeleton, Tabs } from "antd";
import { LuArrowLeft, LuBanknote, LuCheck, LuEllipsis, LuHandCoins, LuPencil, LuStickyNote, LuTrash2, LuUndo2, LuX } from "react-icons/lu";
import { Link } from "react-router";
import StatusPill from "../../components/common/status/StatusPill";
import VerifyPaymentDrawer from "../../components/payment/VerifyPaymentDrawer";
import ActivityList from "../../components/registrant/ActivityList";
import DefRows from "../../components/registrant/DefRows";
import GuestFormModal from "../../components/registrant/GuestFormModal";
import PaymentSubmissions from "../../components/registrant/PaymentSubmissions";
import ReasonModal from "../../components/registrant/ReasonModal";
import RecordPaymentModal from "../../components/registrant/RecordPaymentModal";
import RegistrantFormModal from "../../components/registrant/RegistrantFormModal";
import RegistrantGuestsCard from "../../components/registrant/RegistrantGuestsCard";
import { useRegistrantDetailHook, type IRegistrantTab } from "../../hook/registrant/registrant.detail.hook";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as styles from "../../styles/registrant/registrant.css";
import { formatClock, formatPeso, formatShortDate, nameInitials } from "../../utils/format.utils";
import { departmentLabel, mealLabel, relationshipLabel } from "../../utils/registrant.labels.utils";
import { checkInStatus, PAYMENT_STATUS, REGISTRATION_STATUS } from "../../utils/registrant.status.utils";

const when = (iso: string) => `${formatShortDate(iso)}, ${formatClock(iso)}`;

/** Registrants · one registrant: header and actions, the record in tabs, activity and notes beside. */
const RegistrantDetail = () => {
  const h = useRegistrantDetailHook();
  const r = h.registrant;

  const back = (
    <Link to={h.backPath} className={cms.back}>
      <LuArrowLeft aria-hidden /> Registrants
    </Link>
  );

  if (h.error) {
    return (
      <>
        {back}
        <Alert type="error" showIcon message={h.error} action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>} />
      </>
    );
  }
  if (h.isLoading || !r) {
    return (
      <>
        {back}
        <Skeleton active avatar paragraph={{ rows: 8 }} />
      </>
    );
  }

  const registration = REGISTRATION_STATUS[r.registrationStatus];
  const payment = PAYMENT_STATUS[r.paymentStatus];
  const checkIn = checkInStatus(r.checkIn?.at);

  const activityCard = (
    <section className={`${card}`} aria-label="Activity">
      <div className={cms.cardHead}>
        <h2 className={cms.cardTitle}>Activity</h2>
      </div>
      <div className={cms.cardBody}>
        <ActivityList items={r.activity} />
        <label className={styles.noteBox}>
          <span className={cms.label}>Add note</span>
          <Input.TextArea
            id={h.noteBoxId}
            rows={2}
            maxLength={500}
            placeholder="Visible to admins only"
            value={h.note}
            onChange={(e) => h.setNote(e.target.value)}
          />
        </label>
        <Button style={{ marginTop: 8 }} onClick={h.saveNote} loading={h.isSavingNote} disabled={!h.note.trim()}>
          Add note
        </Button>
      </div>
    </section>
  );

  const content: Record<IRegistrantTab, React.ReactNode> = {
    profile: (
      <section className={`${card} ${cms.cardBody}`} aria-label="Profile">
        <DefRows
          rows={[
            ["Full name", r.fullName],
            ["Nickname", r.nickname],
            ["Email", r.email && <a href={`mailto:${r.email}`}>{r.email}</a>],
            ["Mobile", r.mobile],
            ["City", r.city],
            ["Country", r.country],
            ["Batch", `Batch ${r.batch}`],
            ["Department", r.department && departmentLabel(r.department)],
            ["Program or course", r.program],
            ["Student no.", r.studentNo],
            ["Name on batch page", r.showOnBatch ? "Shown" : "Hidden"],
          ]}
        />
      </section>
    ),
    registration: (
      <section className={`${card} ${cms.cardBody}`} aria-label="Registration">
        <DefRows
          rows={[
            ["Registration no.", r.referenceNo],
            ["Type", r.typeName],
            ["Guests", String(r.guests.length)],
            ["Total", formatPeso(r.totalAmount)],
            ["Status", <StatusPill tone={registration.tone}>{registration.label}</StatusPill>],
            ["Registered", when(r.createdAt)],
            ["Meal", r.meal && mealLabel(r.meal)],
            ["Shirt size", r.shirtSize],
            ["Accessibility needs", r.accessibility],
            ["Special instructions", r.instructions],
          ]}
        />
      </section>
    ),
    payment: <PaymentSubmissions h={h} />,
    guests: <RegistrantGuestsCard h={h} />,
    attendance: (
      <section className={`${card} ${cms.cardBody}`} aria-label="Attendance">
        <DefRows
          rows={[
            [r.fullName, <StatusPill tone={checkIn.tone}>{r.checkIn ? `Checked in · ${when(r.checkIn.at)} · ${r.checkIn.gate}` : checkIn.label}</StatusPill>],
            ...r.guests.map((g): [string, React.ReactNode] => {
              const s = checkInStatus(g.checkedInAt);
              return [
                `${g.fullName} (${relationshipLabel(g.relationship)})`,
                <StatusPill tone={s.tone}>{g.checkedInAt ? `Checked in · ${when(g.checkedInAt)}` : s.label}</StatusPill>,
              ];
            }),
          ]}
        />
      </section>
    ),
    activity: activityCard,
  };

  return (
    <>
      {back}
      <div className={`${card} ${styles.header}`}>
        <span className={styles.headerAvatar} aria-hidden>
          {nameInitials(r.fullName)}
        </span>
        <div className={styles.headerText}>
          <h1 className={styles.headerName}>{r.fullName}</h1>
          <div className={styles.headerMeta}>
            Batch {r.batch} · {r.referenceNo} · Registered {formatShortDate(r.createdAt)}
          </div>
          <div className={styles.pills}>
            <StatusPill tone={registration.tone}>Registration: {registration.label}</StatusPill>
            <StatusPill tone={payment.tone}>Payment: {payment.label}</StatusPill>
            <StatusPill tone={checkIn.tone}>{checkIn.label}</StatusPill>
          </div>
        </div>
        <div className={styles.headerActions}>
          <Button icon={<LuPencil />} onClick={h.edit}>
            Edit
          </Button>
          {r.registrationStatus === "pending" && (
            <Button icon={<LuCheck />} onClick={h.confirm} loading={h.isChangingStatus}>
              Confirm
            </Button>
          )}
          {h.isCancelled && (
            <Button icon={<LuUndo2 />} onClick={h.reinstate} loading={h.isChangingStatus}>
              Reinstate
            </Button>
          )}
          {r.proofId && (
            <Button type="primary" onClick={h.openReview}>
              Verify payment
            </Button>
          )}
          {!h.isSettled && !h.isCancelled && (
            <Button icon={<LuBanknote />} onClick={h.openRecordPayment}>
              Record payment
            </Button>
          )}
          <Button icon={<LuStickyNote />} onClick={h.focusNote}>
            Add note
          </Button>
          {!h.isCancelled && (
            <Button danger icon={<LuX />} onClick={h.askCancel}>
              Cancel
            </Button>
          )}
          <Dropdown
            trigger={["click"]}
            placement="bottomRight"
            menu={{
              items: [
                {
                  key: "waive",
                  icon: <LuHandCoins />,
                  label: "Waive fee",
                  disabled: h.isSettled || h.isCancelled,
                  onClick: h.askWaive,
                },
                { key: "delete", icon: <LuTrash2 />, danger: true, label: "Delete registrant", onClick: h.askDelete },
              ],
            }}
          >
            <Button icon={<LuEllipsis />} aria-label="More actions" />
          </Dropdown>
        </div>
      </div>

      <Tabs
        activeKey={h.tab}
        onChange={(key) => h.setTab(key as IRegistrantTab)}
        items={[
          { key: "profile", label: "Profile" },
          { key: "registration", label: "Registration" },
          { key: "payment", label: "Payment" },
          { key: "guests", label: `Guests (${r.guests.length})` },
          { key: "attendance", label: "Attendance" },
          { key: "activity", label: "Activity" },
        ]}
      />

      {h.tab === "activity" ? (
        activityCard
      ) : (
        <div className={styles.detailGrid}>
          {content[h.tab]}
          {activityCard}
        </div>
      )}

      <RegistrantFormModal h={h.form} />
      <GuestFormModal h={h.guestForm} />
      <RecordPaymentModal h={h.recordPayment} />
      <ReasonModal
        open={h.asking != null}
        title={h.asking?.title ?? ""}
        description={h.asking?.description}
        label={h.asking?.label ?? "Reason"}
        okText={h.asking?.okText ?? "OK"}
        danger={h.asking?.danger}
        required={h.asking?.required}
        loading={h.isAnswering}
        themeVars={h.themeVars}
        onCancel={h.closeAsk}
        onSubmit={h.submitReason}
      />
      <Modal
        open={h.confirmingDelete}
        title="Delete this registrant?"
        okText="Delete"
        okButtonProps={{ danger: true }}
        confirmLoading={h.isRemoving}
        onOk={h.remove}
        onCancel={h.closeDelete}
        style={h.themeVars}
        width={420}
      >
        Their guests, payments and notes go too. To keep the record, cancel the registration instead.
      </Modal>
      <VerifyPaymentDrawer key={h.drawer.session} open={h.drawer.open} startProofId={r.proofId} onClose={h.closeReview} />
    </>
  );
};

export default RegistrantDetail;
