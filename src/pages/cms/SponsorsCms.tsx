import { Alert, Button, Form, Input, Modal, Popconfirm, Select, Skeleton, Switch, Table, Tooltip } from "antd";
import { LuArrowDown, LuArrowUp, LuExternalLink, LuEyeOff, LuPencil, LuPlus, LuTrash2 } from "react-icons/lu";
import PageHeader from "../../components/common/page/PageHeader";
import ImageField from "../../components/cms/ImageField";
import { useSponsorsCmsHook, type ISponsorForm } from "../../hook/cms/sponsors.cms.hook";
import type { IAdminSponsorResponse } from "../../models/data/cms/cms.response";
import { sponsorsPath } from "../../routes/common/main.route";
import * as styles from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import { getApiErrorMessage } from "../../utils/error.utils";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

const hostOf = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/** CMS · Sponsors: one card per tier, top tier first. */
const SponsorsCms = () => {
  const h = useSponsorsCmsHook();

  return (
    <>
      <PageHeader
        subtitle={h.subtitle}
        actions={
          <>
            <Button icon={<LuExternalLink />} href={sponsorsPath} target="_blank">
              Preview
            </Button>
            <Button type="primary" icon={<LuPlus />} onClick={() => h.openForm("new")} disabled={!h.tiers.length}>
              Add sponsor
            </Button>
          </>
        }
      />

      <div className={styles.stack}>
        {h.error && (
          <Alert
            type="error"
            showIcon
            message={getApiErrorMessage(h.error, "The sponsors didn’t load.")}
            action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
          />
        )}
        {h.isLoading && <Skeleton active />}

        {h.tiers.map((tier, index) => (
          <section key={tier.id} className={`${card} ${styles.tableCard}`} aria-label={`${tier.name} tier`}>
            <div className={styles.cardHead}>
              <h2 className={styles.cardTitle}>
                {tier.name} <span className={styles.cardNote}>· {tier.sponsors.length}</span>
              </h2>
              <span className={styles.rowActions} style={{ width: "auto" }}>
                <Tooltip title="Move up">
                  <Button type="text" size="small" icon={<LuArrowUp />} disabled={index === 0} onClick={() => h.moveTier(tier.id, "up")} aria-label={`Move ${tier.name} up`} />
                </Tooltip>
                <Tooltip title="Move down">
                  <Button type="text" size="small" icon={<LuArrowDown />} disabled={index === h.tiers.length - 1} onClick={() => h.moveTier(tier.id, "down")} aria-label={`Move ${tier.name} down`} />
                </Tooltip>
                <Button size="small" onClick={() => h.openTier(tier)}>Rename</Button>
                <Popconfirm title={`Remove the ${tier.name} tier?`} okText="Remove" okButtonProps={{ danger: true }} onConfirm={() => h.removeTier(tier.id)} disabled={tier.sponsors.length > 0}>
                  <Tooltip title={tier.sponsors.length ? "Move or remove its sponsors first" : undefined}>
                    <Button type="text" size="small" danger icon={<LuTrash2 />} disabled={tier.sponsors.length > 0} aria-label={`Remove the ${tier.name} tier`} />
                  </Tooltip>
                </Popconfirm>
                <Button size="small" icon={<LuPlus />} onClick={() => h.openForm("new", tier.id)}>Add</Button>
              </span>
            </div>
            <Table<IAdminSponsorResponse>
              rowKey="id"
              dataSource={tier.sponsors}
              pagination={false}
              scroll={{ x: 820 }}
              locale={{ emptyText: "No sponsors in this tier yet." }}
              columns={[
                {
                  title: "Logo",
                  key: "logo",
                  width: 84,
                  render: (_, s) => <span className={styles.thumb}>{s.logo ? <img src={s.logo.url} alt="" /> : initials(s.name)}</span>,
                },
                {
                  title: "Sponsor",
                  key: "name",
                  width: 240,
                  render: (_, s) => (
                    <span className={styles.strong}>
                      {s.name}
                      {!s.isVisible && (
                        <span className={styles.sub}>
                          <LuEyeOff aria-hidden /> Hidden from the public page
                        </span>
                      )}
                    </span>
                  ),
                },
                {
                  title: "Description",
                  dataIndex: "description",
                  render: (v?: string) => (v ? <span className={styles.clamp}>{v}</span> : <span className={styles.muted}>—</span>),
                },
                {
                  title: "Links",
                  key: "links",
                  width: 220,
                  render: (_, s) =>
                    s.websiteUrl || s.facebookUrl ? (
                      <span className={styles.links}>
                        {s.websiteUrl && <a href={s.websiteUrl} target="_blank" rel="noreferrer">{hostOf(s.websiteUrl)}</a>}
                        {s.facebookUrl && <a href={s.facebookUrl} target="_blank" rel="noreferrer">Facebook</a>}
                      </span>
                    ) : (
                      <span className={styles.muted}>—</span>
                    ),
                },
                {
                  title: <span className={styles.muted}>Edit</span>,
                  key: "actions",
                  width: 96,
                  align: "right",
                  render: (_, s) => (
                    <span className={styles.rowActions}>
                      <Button type="text" size="small" icon={<LuPencil />} onClick={() => h.openForm(s)} aria-label={`Edit ${s.name}`} />
                      <Popconfirm title={`Remove ${s.name}?`} okText="Remove" okButtonProps={{ danger: true }} onConfirm={() => h.remove(s.id)}>
                        <Button type="text" size="small" danger icon={<LuTrash2 />} aria-label={`Remove ${s.name}`} />
                      </Popconfirm>
                    </span>
                  ),
                },
              ]}
            />
          </section>
        ))}

        {!h.isLoading && (
          <div>
            <Button icon={<LuPlus />} onClick={() => h.openTier("new")}>
              Add tier
            </Button>
          </div>
        )}
      </div>

      <Modal
        open={h.editing != null}
        title={h.editing === "new" ? "Add sponsor" : "Edit sponsor"}
        okText={h.editing === "new" ? "Add sponsor" : "Save"}
        onOk={() => h.form.submit()}
        onCancel={h.closeForm}
        confirmLoading={h.isSaving}
        style={h.themeVars}
        width={560}
        destroyOnHidden
      >
        <Form<ISponsorForm> form={h.form} layout="vertical" onFinish={h.submit} requiredMark={false}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 160px", gap: 12 }}>
            <Form.Item name="name" label="Sponsor" rules={[{ required: true, whitespace: true, message: "Name the sponsor." }]}>
              <Input maxLength={120} />
            </Form.Item>
            <Form.Item name="tierId" label="Tier" rules={[{ required: true }]}>
              <Select options={h.tiers.map((t) => ({ value: t.id, label: t.name }))} />
            </Form.Item>
          </div>
          <Form.Item name="description" label="Description" extra="One line; the top tier shows it on its card.">
            <Input.TextArea rows={2} maxLength={200} showCount />
          </Form.Item>
          <Form.Item name="logo" label="Logo">
            <ImageField bucket="sponsors" noun="the logo" hint="PNG with a clear background works best" />
          </Form.Item>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Form.Item name="websiteUrl" label="Website" rules={[{ type: "url", message: "Enter a full link, starting with https://" }]}>
              <Input placeholder="https://" />
            </Form.Item>
            <Form.Item name="facebookUrl" label="Facebook" rules={[{ type: "url", message: "Enter a full link, starting with https://" }]}>
              <Input placeholder="https://facebook.com/…" />
            </Form.Item>
          </div>
          <Form.Item name="isVisible" label="Show on the public Sponsors page" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={h.tierEditing != null}
        title={h.tierEditing === "new" ? "Add tier" : "Rename tier"}
        okText={h.tierEditing === "new" ? "Add tier" : "Save"}
        onOk={h.submitTier}
        okButtonProps={{ disabled: !h.tierName.trim() }}
        onCancel={h.closeTier}
        confirmLoading={h.isSavingTier}
        style={h.themeVars}
        width={400}
        destroyOnHidden
      >
        <label className={styles.field}>
          <span className={styles.label}>Tier name</span>
          <Input value={h.tierName} onChange={(e) => h.setTierName(e.target.value)} onPressEnter={h.submitTier} maxLength={40} placeholder="Platinum" autoFocus />
          <span className={styles.hint}>New tiers go last; move them up to show bigger.</span>
        </label>
      </Modal>
    </>
  );
};

export default SponsorsCms;
