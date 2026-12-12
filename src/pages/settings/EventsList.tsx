import { Alert, Button, Dropdown, Form, Input, Modal, Table } from "antd";
import dayjs from "dayjs";
import { LuArrowLeft, LuEllipsis, LuPlus } from "react-icons/lu";
import { Link } from "react-router";
import PageHeader from "../../components/common/page/PageHeader";
import StatusPill from "../../components/common/status/StatusPill";
import DateField from "../../components/settings/DateField";
import { useEventsSettingsHook, type IEventCreateForm } from "../../hook/settings/events.settings.hook";
import { EVENT_STATUSES } from "../../hook/settings/settings.common.hook";
import type { IAdminEventResponse } from "../../models/data/settings/settings.response";
import { settingsPath } from "../../routes/common/main.route";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import { getApiErrorMessage } from "../../utils/error.utils";
import { formatCount } from "../../utils/format.utils";

/** Settings · Events: each homecoming keeps its own registrations, content and reports. */
const EventsList = () => {
  const h = useEventsSettingsHook();

  return (
    <>
      <Link to={`${settingsPath}/event`} className={cms.back}>
        <LuArrowLeft aria-hidden /> System Settings
      </Link>
      <PageHeader
        title="Events"
        subtitle="Each homecoming keeps its own registrations, content and reports"
        actions={
          <Button type="primary" icon={<LuPlus />} onClick={h.openCreate}>
            New event
          </Button>
        }
      />

      <div className={cms.stack}>
        {h.error && (
          <Alert
            type="error"
            showIcon
            message={getApiErrorMessage(h.error, "The events didn’t load.")}
            action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
          />
        )}

        <section className={`${card} ${cms.tableCard}`} aria-label="Events">
          <Table<IAdminEventResponse>
            rowKey="id"
            loading={h.isLoading}
            dataSource={h.events}
            pagination={false}
            scroll={{ x: 900 }}
            columns={[
              {
                title: "Event",
                key: "event",
                render: (_, e) => (
                  <>
                    <span className={cms.strong}>
                      {e.name}
                      {e.theme && ` — ${e.theme}`}
                    </span>
                    {e.id === h.selectedEventId && <span className={cms.sub}>Open in the admin screens</span>}
                  </>
                ),
              },
              {
                title: "Date",
                dataIndex: "startsAt",
                width: 160,
                render: (at: string) => <span style={{ whiteSpace: "nowrap" }}>{dayjs(at).format("ddd, D MMM YYYY")}</span>,
              },
              { title: "Venue", dataIndex: "venue", width: 220, render: (v: string) => v || <span className={cms.muted}>—</span> },
              {
                title: "Status",
                dataIndex: "status",
                width: 120,
                render: (status: IAdminEventResponse["status"]) => (
                  <StatusPill tone={EVENT_STATUSES[status].tone}>{EVENT_STATUSES[status].label}</StatusPill>
                ),
              },
              {
                title: "Registrations",
                dataIndex: "registrations",
                width: 130,
                align: "right",
                render: (n: number) => <span style={{ fontVariantNumeric: "tabular-nums" }}>{formatCount(n)}</span>,
              },
              {
                title: <span className={cms.muted}>Open</span>,
                key: "actions",
                width: 120,
                align: "right",
                render: (_, e) => (
                  <span className={cms.rowActions}>
                    <Button size="small" onClick={() => h.open(e)}>
                      Open
                    </Button>
                    <Dropdown
                      trigger={["click"]}
                      overlayStyle={h.themeVars}
                      menu={{
                        items: [
                          { key: "current", label: "Make current", disabled: e.status === "live" },
                          { key: "archive", label: "Archive", danger: true, disabled: e.status === "closed" },
                        ],
                        onClick: ({ key }) => {
                          if (key === "current") h.makeCurrent(e);
                          else h.askArchive(e);
                        },
                      }}
                    >
                      <Button size="small" type="text" icon={<LuEllipsis />} aria-label={`More for ${e.name}`} />
                    </Dropdown>
                  </span>
                ),
              },
            ]}
          />
        </section>
      </div>

      <Modal
        open={h.archiving != null}
        title={`Archive ${h.archiving?.name ?? "event"}?`}
        okText="Archive"
        okButtonProps={{ danger: true }}
        onOk={h.confirmArchive}
        onCancel={h.closeArchive}
        confirmLoading={h.isArchiving}
        style={h.themeVars}
        width={440}
      >
        Its registrations, content and reports stay. It closes for registration, and the public site shows the current
        event.
      </Modal>

      <Modal
        open={h.isCreating}
        title="New event"
        okText="Create event"
        onOk={() => h.form.submit()}
        onCancel={h.closeCreate}
        confirmLoading={h.isSaving}
        style={h.themeVars}
        destroyOnHidden
      >
        <p className={cms.muted} style={{ marginTop: 0 }}>
          It starts as a draft with the current event’s fees and payment methods. Make it current when it’s ready.
        </p>
        <Form<IEventCreateForm> form={h.form} layout="vertical" onFinish={h.submit} requiredMark={false}>
          <Form.Item name="name" label="Event name" rules={[{ required: true, whitespace: true, message: "Give the event a name." }]}>
            <Input maxLength={120} placeholder="2029 Grand Alumni Homecoming" />
          </Form.Item>
          <Form.Item name="theme" label="Theme (optional)">
            <Input maxLength={40} />
          </Form.Item>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Form.Item name="date" label="Date" rules={[{ required: true, message: "Pick the event date." }]}>
              <DateField />
            </Form.Item>
            <Form.Item name="venue" label="Venue (optional)">
              <Input maxLength={120} />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </>
  );
};

export default EventsList;
