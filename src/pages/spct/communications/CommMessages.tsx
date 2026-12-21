import { Alert, Button, Input, Select, Skeleton, Table, Tooltip } from "antd";
import { LuEye, LuSearch } from "react-icons/lu";
import StatusPill from "../../../components/common/status/StatusPill";
import CommTop from "../../../components/spct/communications/CommTop";
import MessageDialog from "../../../components/spct/communications/MessageDialog";
import { CAMPAIGN_PILL, KIND_LABEL, audienceText, countsText } from "../../../components/spct/communications/comm.utils";
import { useCommMessagesHook } from "../../../hook/spct/comm.messages.hook";
import type { CampaignStatus, ICampaignRow } from "../../../models/data/spct/spct.comm.response";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as registrant from "../../../styles/registrant/registrant.css";
import * as merch from "../../../styles/spct/merch.css";
import { formatPht } from "../../../utils/spct.merch.utils";

/** Messages: every message with its status and copies; each row opens it. */
const CommMessages = () => {
  const h = useCommMessagesHook();

  return (
    <>
      <CommTop />

      {h.error && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.error} action={<Button size="small" onClick={h.refetch}>Try again</Button>} />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-labelledby="comm-messages">
        <div className={cms.cardHead}>
          <h2 id="comm-messages" className={cms.cardTitle}>
            Messages
          </h2>
          <span className={cms.cardNote}>Times in Philippine time</span>
        </div>
        <div className={cms.toolbar}>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Subject"
            aria-label="Search messages"
            value={h.search}
            onChange={(e) => h.setSearch(e.target.value)}
            style={{ width: 260 }}
          />
          <Select<CampaignStatus | "all"> aria-label="Filter by status" value={h.status} onChange={h.setStatus} options={h.statusOptions} style={{ width: 200 }} />
          <span className={cms.spacer} />
          {h.isFiltered && (
            <Button type="link" onClick={h.clear}>
              Clear
            </Button>
          )}
        </div>

        {h.isFirstLoad ? (
          <div className={cms.cardBody}>
            <Skeleton active title={false} paragraph={{ rows: 6 }} />
          </div>
        ) : (
          <Table<ICampaignRow>
            rowKey="id"
            loading={h.isFetching}
            dataSource={h.rows}
            scroll={{ x: 900 }}
            rowClassName={() => registrant.clickableRow}
            onRow={(c) => ({ onClick: () => h.open(c) })}
            pagination={{
              current: h.page,
              pageSize: h.pageSize,
              total: h.total,
              showSizeChanger: true,
              pageSizeOptions: [10, 20, 50, 100],
              hideOnSinglePage: h.total <= 10,
              onChange: h.onPage,
            }}
            locale={{
              emptyText: h.isFiltered ? (
                <span>
                  No messages match.{" "}
                  <Button type="link" onClick={h.clear}>
                    Clear
                  </Button>
                </span>
              ) : (
                <span>
                  No messages yet.{" "}
                  <Button type="link" onClick={h.compose}>
                    New email
                  </Button>
                </span>
              ),
            }}
            columns={[
              {
                title: "Subject",
                key: "subject",
                render: (_, c) => (
                  <span className={merch.cellStack}>
                    <span className={merch.cellMain}>{c.subject}</span>
                    <span className={merch.cellSub}>{c.kind ? KIND_LABEL[c.kind] : "Custom message"}</span>
                  </span>
                ),
              },
              {
                title: "Audience",
                key: "audience",
                width: 200,
                render: (_, c) => (
                  <span className={merch.cellStack}>
                    <span>{audienceText(c.audience)}</span>
                    {c.attachPass && <span className={merch.cellSub}>With QR pass</span>}
                  </span>
                ),
              },
              {
                title: "Status",
                key: "status",
                width: 130,
                render: (_, c) => <StatusPill tone={CAMPAIGN_PILL[c.status].tone}>{CAMPAIGN_PILL[c.status].label}</StatusPill>,
              },
              {
                title: "Copies",
                key: "copies",
                width: 200,
                render: (_, c) => <span className={merch.cellSub}>{c.status === "draft" ? "Not reviewed yet" : countsText(c.counts)}</span>,
              },
              {
                title: "Sends · PHT",
                key: "when",
                width: 200,
                render: (_, c) => (
                  <span className={merch.cellStack}>
                    <span className={merch.nowrap}>{c.sendAt ? formatPht(c.sendAt) : c.status === "draft" ? "When approved" : "—"}</span>
                    <span className={merch.cellSub}>
                      {c.approvedBy ? `Approved by ${c.approvedBy}` : c.createdBy ? `Drafted by ${c.createdBy}` : ""}
                    </span>
                  </span>
                ),
              },
              {
                title: "",
                key: "open",
                width: 56,
                render: (_, c) => (
                  <Tooltip title="Open message">
                    <Button
                      type="text"
                      icon={<LuEye />}
                      aria-label={`Open ${c.subject}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        h.open(c);
                      }}
                    />
                  </Tooltip>
                ),
              },
            ]}
          />
        )}
      </section>

      <MessageDialog row={h.opened} onClose={h.close} />
    </>
  );
};

export default CommMessages;
