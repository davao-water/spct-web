import { Alert, Button, Form, Input, Modal, Popconfirm, Segmented, Table, Tooltip } from "antd";
import { LuPencil, LuPlus } from "react-icons/lu";
import PageHeader from "../../components/common/page/PageHeader";
import StatusPill from "../../components/common/status/StatusPill";
import { useRolesSettingsHook, type IRoleForm } from "../../hook/settings/roles.settings.hook";
import { ACCESS_LEVELS, PERMISSION_MODULES, plural } from "../../hook/settings/settings.common.hook";
import type { IAccessLevel, IRoleResponse } from "../../models/data/settings/settings.response";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as styles from "../../styles/settings/settings.css";
import { getApiErrorMessage } from "../../utils/error.utils";

/** Edit is the brand pill, View the neutral one, none a dash — as the design draws them. */
const AccessCell = ({ level }: { level: IAccessLevel }) => {
  if (level === "edit") return <StatusPill tone="brand">Edit</StatusPill>;
  if (level === "view") return <StatusPill tone="neutral">View</StatusPill>;
  return (
    <span className={styles.dash} aria-label="No access">
      —
    </span>
  );
};

/** Settings · Roles: what each role can view or edit; add, rename, change or delete roles. */
const RolesSettings = () => {
  const h = useRolesSettingsHook();
  const role = h.editing === "new" ? null : h.editing;

  return (
    <>
      <PageHeader
        subtitle="What each role can view or edit"
        actions={
          <Button type="primary" icon={<LuPlus />} onClick={() => h.open("new")}>
            Add role
          </Button>
        }
      />

      <div className={cms.stack}>
        {h.error && (
          <Alert
            type="error"
            showIcon
            message={getApiErrorMessage(h.error, "The roles didn’t load.")}
            action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
          />
        )}

        <section className={`${card} ${cms.tableCard}`} aria-label="Roles">
          <Table<IRoleResponse>
            rowKey="id"
            loading={h.isLoading}
            dataSource={h.roles}
            pagination={false}
            scroll={{ x: 1100 }}
            columns={[
              {
                title: "Role",
                key: "role",
                fixed: "left",
                width: 200,
                render: (_, r) => (
                  <>
                    <span className={cms.strong}>{r.name}</span>
                    <span className={cms.sub}>{plural(r.members, "member")}</span>
                  </>
                ),
              },
              ...PERMISSION_MODULES.map((module) => ({
                title: module.label,
                key: module.key,
                render: (_: unknown, r: IRoleResponse) => <AccessCell level={r.permissions[module.key]} />,
              })),
              {
                title: <span className={cms.muted}>Edit</span>,
                key: "actions",
                width: 64,
                align: "right" as const,
                render: (_: unknown, r: IRoleResponse) => (
                  <Button type="text" size="small" icon={<LuPencil />} onClick={() => h.open(r)} aria-label={`Edit ${r.name}`} />
                ),
              },
            ]}
          />
        </section>
      </div>

      <Modal
        open={h.editing != null}
        title={role ? `Edit ${role.name}` : "Add role"}
        onCancel={h.close}
        style={h.themeVars}
        width={520}
        destroyOnHidden
        footer={
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            {role && (
              <>
                <Tooltip title={role.members ? "Give its members another role first." : undefined}>
                  <span>
                    <Popconfirm
                      title={`Delete ${role.name}?`}
                      okText="Delete"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => h.remove(role)}
                      disabled={role.members > 0}
                    >
                      <Button danger disabled={role.members > 0} loading={h.isRemoving}>
                        Delete role
                      </Button>
                    </Popconfirm>
                  </span>
                </Tooltip>
                <span style={{ flex: 1 }} />
              </>
            )}
            <Button onClick={h.close}>Cancel</Button>
            <Button type="primary" onClick={() => h.form.submit()} loading={h.isSaving}>
              {role ? "Save" : "Add role"}
            </Button>
          </div>
        }
      >
        <Form<IRoleForm> form={h.form} layout="vertical" onFinish={h.submit} requiredMark={false}>
          <Form.Item name="name" label="Role name" rules={[{ required: true, whitespace: true, message: "Name the role." }]}>
            <Input maxLength={60} />
          </Form.Item>
          <Form.Item name="description" label="Description (optional)">
            <Input maxLength={120} />
          </Form.Item>
          <div className={cms.label} style={{ marginBottom: 4 }}>
            Access
          </div>
          {PERMISSION_MODULES.map((module) => (
            <div key={module.key} className={styles.matrixRow}>
              <span>{module.label}</span>
              <Form.Item name={["permissions", module.key]} noStyle>
                <Segmented size="small" options={ACCESS_LEVELS} aria-label={`${module.label} access`} />
              </Form.Item>
            </div>
          ))}
        </Form>
      </Modal>
    </>
  );
};

export default RolesSettings;
