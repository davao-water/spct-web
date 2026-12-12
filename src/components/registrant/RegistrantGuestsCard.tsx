import { Button, Popconfirm, Table } from "antd";
import { LuPencil, LuPlus, LuTrash2 } from "react-icons/lu";
import type { IRegistrantDetailHook } from "../../hook/registrant/registrant.detail.hook";
import type { IGuestResponse } from "../../models/data/registrant/registrant.response";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import { formatPeso } from "../../utils/format.utils";
import { mealLabel, relationshipLabel } from "../../utils/registrant.labels.utils";
import { checkInStatus } from "../../utils/registrant.status.utils";
import StatusPill from "../common/status/StatusPill";

type IProps = { h: IRegistrantDetailHook };

/** The Guests tab: the registration's guests, added and removed one by one. */
const RegistrantGuestsCard = ({ h }: IProps) => {
  const r = h.registrant!;
  return (
    <section className={`${card} ${cms.tableCard}`} aria-label="Guests">
      <div className={cms.cardHead}>
        <div>
          <h2 className={cms.cardTitle}>Guests</h2>
          {h.type && (
            <span className={cms.cardNote}>
              {h.type.maxGuests === 0
                ? `${h.type.name} doesn’t include guests.`
                : `${h.type.name} allows up to ${h.type.maxGuests} · ${formatPeso(h.type.guestFee)} each`}
            </span>
          )}
        </div>
        <Button size="small" icon={<LuPlus />} onClick={() => h.guestForm.openNew(r.id)} disabled={!h.canAddGuest}>
          Add guest
        </Button>
      </div>
      <Table<IGuestResponse>
        rowKey="id"
        dataSource={r.guests}
        pagination={false}
        scroll={{ x: 640 }}
        locale={{ emptyText: "No guests." }}
        columns={[
          { title: "Guest", dataIndex: "fullName", render: (name: string) => <span className={cms.strong}>{name}</span> },
          { title: "Relationship", dataIndex: "relationship", render: relationshipLabel },
          { title: "Meal", dataIndex: "meal", render: mealLabel },
          {
            title: "Raffle",
            dataIndex: "raffleEligible",
            render: (eligible: boolean) => (
              <StatusPill tone={eligible ? "success" : "neutral"}>{eligible ? "Eligible" : "Not eligible"}</StatusPill>
            ),
          },
          {
            title: "Check-in",
            key: "checkIn",
            render: (_, g) => {
              const s = checkInStatus(g.checkedInAt);
              return <StatusPill tone={s.tone}>{s.label}</StatusPill>;
            },
          },
          {
            title: <span className={cms.muted}>Edit</span>,
            key: "actions",
            width: 90,
            align: "right",
            render: (_, g) => (
              <span className={cms.rowActions}>
                <Button type="text" size="small" icon={<LuPencil />} aria-label={`Edit ${g.fullName}`} onClick={() => h.guestForm.openEdit(g)} />
                <Popconfirm
                  title={`Remove ${g.fullName}?`}
                  description="The registration’s total goes down by one guest fee."
                  okText="Remove"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => h.guestForm.remove(g)}
                >
                  <Button type="text" size="small" danger icon={<LuTrash2 />} aria-label={`Remove ${g.fullName}`} />
                </Popconfirm>
              </span>
            ),
          },
        ]}
      />
    </section>
  );
};

export default RegistrantGuestsCard;
