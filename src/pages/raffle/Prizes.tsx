import { Alert, AutoComplete, Button, Form, Input, InputNumber, Modal, Popconfirm, Select, Table, Tooltip } from "antd";
import { LuArrowDown, LuArrowUp, LuPencil, LuPlus, LuTrash2 } from "react-icons/lu";
import ImageField from "../../components/cms/ImageField";
import PageHeader from "../../components/common/page/PageHeader";
import { usePrizesHook, type IPrizeForm } from "../../hook/raffle/prizes.hook";
import { PRIZE_TIERS, tierLabel } from "../../hook/raffle/raffle.common.hook";
import type { IRafflePrizeResponse } from "../../models/data/raffle/raffle.response";
import * as styles from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import { getApiErrorMessage } from "../../utils/error.utils";
import { formatCount } from "../../utils/format.utils";

/** Raffle Control · Prizes, in the order they are drawn. */
const Prizes = () => {
  const h = usePrizesHook();

  return (
    <>
      <PageHeader
        subtitle={h.subtitle}
        actions={
          <Button type="primary" icon={<LuPlus />} onClick={() => h.openForm("new")}>
            Add prize
          </Button>
        }
      />

      <div className={styles.stack}>
        {h.error != null && (
          <Alert
            type="error"
            showIcon
            message={getApiErrorMessage(h.error, "The prizes didn’t load.")}
            action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
          />
        )}

        <section className={`${card} ${styles.tableCard}`} aria-label="Prizes">
          <Table<IRafflePrizeResponse>
            rowKey="id"
            dataSource={h.prizes}
            loading={h.isLoading}
            pagination={false}
            scroll={{ x: 820 }}
            locale={{ emptyText: "No prizes yet. Add the first one." }}
            columns={[
              {
                title: "",
                key: "move",
                width: 76,
                render: (_, p, index) => (
                  <span className={styles.rowActions} style={{ justifyContent: "flex-start" }}>
                    <Tooltip title="Draw earlier">
                      <Button type="text" size="small" icon={<LuArrowUp />} disabled={index === 0 || h.isMoving} onClick={() => h.move(p.id, "up")} aria-label={`Draw ${p.name} earlier`} />
                    </Tooltip>
                    <Tooltip title="Draw later">
                      <Button type="text" size="small" icon={<LuArrowDown />} disabled={index === h.prizes.length - 1 || h.isMoving} onClick={() => h.move(p.id, "down")} aria-label={`Draw ${p.name} later`} />
                    </Tooltip>
                  </span>
                ),
              },
              { title: "Order", dataIndex: "order", width: 70 },
              {
                title: "Prize",
                key: "name",
                render: (_, p) => (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                    <span className={styles.thumb}>{p.image ? <img src={p.image.url} alt="" /> : p.order}</span>
                    <span className={styles.strong}>{p.name}</span>
                  </span>
                ),
              },
              { title: "Tier", dataIndex: "tier", width: 90, render: (v: IRafflePrizeResponse["tier"]) => tierLabel(v) },
              { title: "Sponsor", dataIndex: "sponsor", render: (v?: string) => v ?? <span className={styles.muted}>—</span> },
              { title: "Quantity", dataIndex: "quantity", width: 90, align: "right", render: (v: number) => formatCount(v) },
              { title: "Drawn", dataIndex: "drawn", width: 80, align: "right", render: (v: number) => formatCount(v) },
              {
                title: <span className={styles.muted}>Edit</span>,
                key: "actions",
                width: 96,
                align: "right",
                render: (_, p) => (
                  <span className={styles.rowActions}>
                    <Button type="text" size="small" icon={<LuPencil />} onClick={() => h.openForm(p)} aria-label={`Edit ${p.name}`} />
                    <Popconfirm
                      title={`Remove ${p.name}?`}
                      okText="Remove"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => h.remove(p.id)}
                      disabled={p.drawn > 0}
                    >
                      <Tooltip title={p.drawn > 0 ? "Already drawn, so it stays" : undefined}>
                        <Button type="text" size="small" danger icon={<LuTrash2 />} disabled={p.drawn > 0} aria-label={`Remove ${p.name}`} />
                      </Tooltip>
                    </Popconfirm>
                  </span>
                ),
              },
            ]}
          />
          <p className={styles.hint} style={{ margin: 0, padding: "12px 16px" }}>
            Use the arrows to change the draw order. Prizes already drawn can’t be removed.
          </p>
        </section>
      </div>

      <Modal
        open={h.editing != null}
        title={h.editing === "new" ? "Add prize" : "Edit prize"}
        okText={h.editing === "new" ? "Add prize" : "Save"}
        onOk={() => h.form.submit()}
        onCancel={h.closeForm}
        confirmLoading={h.isSaving}
        style={h.themeVars}
        width={520}
        destroyOnHidden
      >
        <Form<IPrizeForm> form={h.form} layout="vertical" onFinish={h.submit} requiredMark={false}>
          <Form.Item name="name" label="Prize" rules={[{ required: true, whitespace: true, message: "Name the prize." }]}>
            <Input maxLength={120} placeholder="55-inch Smart TV" />
          </Form.Item>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Form.Item name="tier" label="Tier" rules={[{ required: true }]}>
              <Select options={PRIZE_TIERS} />
            </Form.Item>
            <Form.Item
              name="quantity"
              label="Quantity"
              extra={h.editingDrawn ? `${formatCount(h.editingDrawn)} already drawn` : undefined}
              rules={[{ required: true, type: "integer", min: Math.max(1, h.editingDrawn), message: `At least ${Math.max(1, h.editingDrawn)}.` }]}
            >
              <InputNumber min={Math.max(1, h.editingDrawn)} max={999} style={{ width: "100%" }} />
            </Form.Item>
          </div>
          <Form.Item name="sponsor" label="Sponsor" extra="Who donated it; leave empty if no one.">
            <AutoComplete
              options={h.sponsorOptions}
              filterOption={(input, option) => option?.value.toLowerCase().includes(input.toLowerCase()) ?? false}
              allowClear
              placeholder="Gold sponsor"
            />
          </Form.Item>
          <Form.Item name="image" label="Photo">
            <ImageField bucket="raffle" noun="a prize photo" hint="Shown on the projector when it is drawn" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default Prizes;
