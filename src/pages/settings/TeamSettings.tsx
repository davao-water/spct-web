import { Alert, Button, Form, Input, Modal, Popconfirm, Select, Table, Tooltip } from "antd";
import { LuUserPlus } from "react-icons/lu";
import PageHeader from "../../components/common/page/PageHeader";
import StatusPill from "../../components/common/status/StatusPill";
import { STAFF_STATUSES } from "../../hook/settings/settings.common.hook";
import { lastActiveLabel, useTeamSettingsHook, type IStaffForm } from "../../hook/settings/team.settings.hook";
import type { IStaffUserResponse } from "../../models/data/settings/settings.response";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as styles from "../../styles/settings/settings.css";
import { getApiErrorMessage } from "../../utils/error.utils";
import { nameInitials } from "../../utils/format.utils";

/** Settings · Team: invite staff by email, change their role, turn access off or remove them. */
const TeamSettings = () => {
  const h = useTeamSettingsHook();
  const member = h.editing === "new" ? null : h.editing;

  return (
    <>
      <PageHeader
        subtitle={h.subtitle}
        actions={
          <Button type="primary" icon={<LuUserPlus />} onClick={() => h.open("new")}>
            Invite user
          </Button>
        }
      />

      <div className={cms.stack}>
        {h.error && (
          <Alert
            type="error"
            showIcon
            message={getApiErrorMessage(h.error, "The team didn’t load.")}
            action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
          />
        )}

        <section className={`${card} ${cms.tableCard}`} aria-label="Team">
          <Table<IStaffUserResponse>
            rowKey="id"
            loading={h.isLoading}
            dataSource={h.members}
            pagination={false}
            scroll={{ x: 760 }}
            columns={[
              {
                title: "User",
                key: "user",
                render: (_, m) => (
                  <span className={styles.person}>
                    <span className={styles.avatar} aria-hidden>{nameInitials(m.fullName)}</span>
                    <span>
                      <span className={cms.strong}>
                        {m.fullName}
                        {m.isYou && <span className={cms.muted}> (you)</span>}
                      </span>
                      <span className={cms.sub}>{m.email}</span>
                    </span>
                  </span>
                ),
              },
              { title: "Role", dataIndex: "roleName" },
              {
                title: "Status",
                dataIndex: "status",
                render: (status: IStaffUserResponse["status"]) => (
                  <StatusPill tone={STAFF_STATUSES[status].tone}>{STAFF_STATUSES[status].label}</StatusPill>
                ),
              },
              { title: "Last active", dataIndex: "lastActiveAt", render: (at?: string) => lastActiveLabel(at) },
              {
                title: <span className={cms.muted}>Manage</span>,
                key: "actions",
                width: 110,
                align: "right",
                render: (_, m) => (
                  <Button size="small" onClick={() => h.open(m)}>
                    Manage
                  </Button>
                ),
              },
            ]}
          />
        </section>
      </div>

      <Modal
        open={h.editing != null}
        title={member ? `Manage ${member.fullName}` : "Invite user"}
        onCancel={h.close}
        style={h.themeVars}
        destroyOnHidden
        footer={
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
            {member && (
              <>
                <Tooltip title={member.isYou ? "You can’t remove yourself." : undefined}>
                  <span>
                    <Popconfirm
                      title={`Remove ${member.fullName}?`}
                      description="They can no longer sign in. Their past actions stay in the audit log."
                      okText="Remove"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => h.remove(member)}
                      disabled={member.isYou}
                    >
                      <Button danger disabled={member.isYou} loading={h.isRemoving}>
                        Remove
                      </Button>
                    </Popconfirm>
                  </span>
                </Tooltip>
                <Tooltip title={member.isYou ? "You can’t turn off your own access." : undefined}>
                  <Button onClick={() => h.toggleAccess(member)} disabled={member.isYou} loading={h.isTogglingAccess}>
                    {member.status === "disabled" ? "Turn access on" : "Turn access off"}
                  </Button>
                </Tooltip>
                <span style={{ flex: 1 }} />
              </>
            )}
            <Button onClick={h.close}>Cancel</Button>
            <Button type="primary" onClick={() => h.form.submit()} loading={h.isSaving}>
              {member ? "Save" : "Invite"}
            </Button>
          </div>
        }
      >
        {member && (
          <p style={{ marginTop: 0 }}>
            <StatusPill tone={STAFF_STATUSES[member.status].tone}>{STAFF_STATUSES[member.status].label}</StatusPill>
            <span className={cms.muted} style={{ marginLeft: 8 }}>
              {member.email} · last active {lastActiveLabel(member.lastActiveAt).toLowerCase()}
            </span>
          </p>
        )}
        <Form<IStaffForm> form={h.form} layout="vertical" onFinish={h.submit} requiredMark={false}>
          <Form.Item name="fullName" label="Name" rules={[{ required: true, whitespace: true, message: "Add their name." }]}>
            <Input maxLength={80} placeholder="M. Reyes" />
          </Form.Item>
          {!member && (
            <Form.Item
              name="email"
              label="Email"
              extra="They sign in with a link sent to this address. Access starts at their first sign-in."
              rules={[{ required: true, type: "email", message: "Enter a valid email address." }]}
            >
              <Input maxLength={120} type="email" autoComplete="off" />
            </Form.Item>
          )}
          <Form.Item
            name="roleId"
            label="Role"
            extra={member?.isYou ? "Ask another administrator to change your own role." : undefined}
            rules={[{ required: true, message: "Pick a role." }]}
          >
            <Select options={h.roleOptions} disabled={member?.isYou} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default TeamSettings;
