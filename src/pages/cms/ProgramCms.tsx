import { Alert, Button, Form, Input, Modal, Popconfirm, Select, Switch, Table } from "antd";
import { LuExternalLink, LuPencil, LuPlus, LuTrash2 } from "react-icons/lu";
import PageHeader from "../../components/common/page/PageHeader";
import StatusPill from "../../components/common/status/StatusPill";
import TimeField from "../../components/cms/TimeField";
import {
  clock12,
  PROGRAM_STATUSES,
  programStatus,
  useProgramCmsHook,
  type IProgramForm,
} from "../../hook/cms/program.cms.hook";
import type { IAdminProgramItemResponse } from "../../models/data/cms/cms.response";
import { programPath } from "../../routes/common/main.route";
import * as styles from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import { getApiErrorMessage } from "../../utils/error.utils";

/** CMS · Program: the event-day timeline the public Program page shows. */
const ProgramCms = () => {
  const h = useProgramCmsHook();

  return (
    <>
      <PageHeader
        subtitle={h.subtitle}
        actions={
          <>
            <Button icon={<LuExternalLink />} href={programPath} target="_blank">
              Preview
            </Button>
            <Button type="primary" icon={<LuPlus />} onClick={() => h.openForm("new")}>
              Add item
            </Button>
          </>
        }
      />

      <div className={styles.stack}>
        <div className={styles.banner}>
          <span className={styles.bannerText}>
            <span className={styles.bannerTitle}>Live status on event day</span>
            Staff can mark items Happening now, Completed or Cancelled; the public Program page updates live.
          </span>
          <Switch checked={h.liveStatus} onChange={h.setLiveStatus} aria-label="Live status on event day" />
        </div>

        {h.error && (
          <Alert
            type="error"
            showIcon
            message={getApiErrorMessage(h.error, "The program didn’t load.")}
            action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
          />
        )}

        <section className={`${card} ${styles.tableCard}`} aria-label="Program items">
          <Table<IAdminProgramItemResponse>
            rowKey="id"
            loading={h.isLoading}
            dataSource={h.items}
            pagination={false}
            scroll={{ x: 900 }}
            locale={{ emptyText: "No program items yet. Add the first one." }}
            columns={[
              {
                title: "Time",
                key: "time",
                width: 150,
                render: (_, item) => (
                  <span className={styles.strong} style={{ whiteSpace: "nowrap" }}>
                    {clock12(item.startTime)}
                    {item.endTime && <span className={styles.sub}>to {clock12(item.endTime)}</span>}
                  </span>
                ),
              },
              {
                title: "Item",
                key: "item",
                render: (_, item) => (
                  <>
                    <span className={styles.strong} style={item.status === "cancelled" ? { textDecoration: "line-through" } : undefined}>
                      {item.title}
                    </span>
                    {item.description && <span className={`${styles.sub} ${styles.clamp}`}>{item.description}</span>}
                  </>
                ),
              },
              { title: "Where", dataIndex: "location", width: 170, render: (v?: string) => v || <span className={styles.muted}>—</span> },
              { title: "Speaker", dataIndex: "speaker", width: 200, render: (v?: string) => v || <span className={styles.muted}>—</span> },
              {
                title: "Status",
                key: "status",
                width: 170,
                render: (_, item) =>
                  h.liveStatus ? (
                    <Select
                      size="small"
                      value={item.status}
                      loading={h.pendingStatusId === item.id}
                      onChange={(status) => h.changeStatus(item.id, status)}
                      options={PROGRAM_STATUSES.map((s) => ({ value: s.value, label: s.label }))}
                      style={{ width: 150 }}
                      aria-label={`Status of ${item.title}`}
                    />
                  ) : (
                    <StatusPill tone={programStatus(item.status).tone}>{programStatus(item.status).label}</StatusPill>
                  ),
              },
              {
                title: <span className={styles.muted}>Edit</span>,
                key: "actions",
                width: 96,
                align: "right",
                render: (_, item) => (
                  <span className={styles.rowActions}>
                    <Button type="text" size="small" icon={<LuPencil />} onClick={() => h.openForm(item)} aria-label={`Edit ${item.title}`} />
                    <Popconfirm title="Remove this item?" description="It disappears from the public program." okText="Remove" okButtonProps={{ danger: true }} onConfirm={() => h.remove(item.id)}>
                      <Button type="text" size="small" danger icon={<LuTrash2 />} aria-label={`Remove ${item.title}`} />
                    </Popconfirm>
                  </span>
                ),
              },
            ]}
          />
        </section>
      </div>

      <Modal
        open={h.editing != null}
        title={h.editing === "new" ? "Add program item" : "Edit program item"}
        okText={h.editing === "new" ? "Add item" : "Save"}
        onOk={() => h.form.submit()}
        onCancel={h.closeForm}
        confirmLoading={h.isSaving}
        style={h.themeVars}
        destroyOnHidden
      >
        <Form<IProgramForm> form={h.form} layout="vertical" onFinish={h.submit} requiredMark={false}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Form.Item name="startTime" label="Starts" rules={[{ required: true, message: "Pick a start time." }]}>
              <TimeField />
            </Form.Item>
            <Form.Item name="endTime" label="Ends (optional)">
              <TimeField />
            </Form.Item>
          </div>
          <Form.Item name="title" label="Item" rules={[{ required: true, whitespace: true, message: "Name the item." }]}>
            <Input maxLength={120} />
          </Form.Item>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Form.Item name="location" label="Where">
              <Input maxLength={80} placeholder="Main stage" />
            </Form.Item>
            <Form.Item name="speaker" label="Speaker">
              <Input maxLength={120} />
            </Form.Item>
          </div>
          <Form.Item name="description" label="Description" extra="Shown when the item is opened on the Program page.">
            <Input.TextArea rows={3} maxLength={400} showCount />
          </Form.Item>
          <Form.Item name="status" label="Status">
            <Select options={PROGRAM_STATUSES.map((s) => ({ value: s.value, label: s.label }))} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default ProgramCms;
