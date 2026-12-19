import { Alert, Button, Input, Skeleton, Table, Tooltip } from "antd";
import { LuEye, LuSearch } from "react-icons/lu";
import StatusPill from "../../../components/common/status/StatusPill";
import RaffleTop from "../../../components/spct/raffle/RaffleTop";
import { useRaffleHistoryHook } from "../../../hook/spct/raffle.history.hook";
import type { IDraw } from "../../../models/data/spct/spct.eventday.response";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as registrant from "../../../styles/registrant/registrant.css";
import * as merch from "../../../styles/spct/merch.css";
import { formatCount } from "../../../utils/format.utils";
import { formatPht } from "../../../utils/spct.merch.utils";

/** Raffle · Draw history: every stored round, with its rules and winners in a dialog. */
const RaffleHistory = () => {
  const h = useRaffleHistoryHook();

  return (
    <>
      <RaffleTop />

      {h.error && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.error} action={<Button size="small" onClick={h.refetch}>Try again</Button>} />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-label="Draw history">
        <div className={cms.toolbar}>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Round, prize, sponsor or winner"
            aria-label="Search draw history"
            value={h.search}
            onChange={(e) => h.setSearch(e.target.value)}
            style={{ width: 300 }}
          />
          <span className={cms.spacer} />
          {h.isFiltered && (
            <Button type="link" onClick={h.clear}>
              Clear
            </Button>
          )}
        </div>

        {h.isFirstLoad ? (
          <div className={cms.cardBody}>
            <Skeleton active title={false} paragraph={{ rows: 8 }} />
          </div>
        ) : (
          <Table<IDraw>
            rowKey="id"
            loading={h.isFetching}
            dataSource={h.rows}
            scroll={{ x: 900 }}
            rowClassName={() => registrant.clickableRow}
            onRow={(d) => ({ onClick: () => h.open(d.id) })}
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
                  No rounds match.{" "}
                  <Button type="link" onClick={h.clear}>
                    Clear
                  </Button>
                </span>
              ) : (
                "No draws yet."
              ),
            }}
            columns={[
              {
                title: "Round",
                key: "code",
                width: 130,
                render: (_, d) => (
                  <span className={merch.cellStack}>
                    <span className={merch.cellMain}>{d.code}</span>
                    {d.replaces && (
                      <span>
                        <StatusPill tone="neutral">Redraw</StatusPill>
                      </span>
                    )}
                  </span>
                ),
              },
              {
                title: "Prize",
                key: "prize",
                render: (_, d) => (
                  <span className={merch.cellStack}>
                    <span>{d.prize.name}</span>
                    {d.prize.sponsor && <span className={merch.cellSub}>{d.prize.sponsor}</span>}
                  </span>
                ),
              },
              { title: "Eligible", key: "eligible", width: 90, align: "right", render: (_, d) => formatCount(d.eligible) },
              { title: "Winners", key: "winners", width: 90, align: "right", render: (_, d) => formatCount(d.winners.length) },
              { title: "Drawn · PHT", key: "drawn", width: 190, render: (_, d) => <span className={merch.nowrap}>{formatPht(d.drawnAt)}</span> },
              { title: "Drawn by", dataIndex: "drawnBy", key: "by", width: 170 },
              {
                title: "",
                key: "view",
                width: 56,
                render: (_, d) => (
                  <Tooltip title="View round details">
                    <Button
                      type="text"
                      icon={<LuEye />}
                      aria-label={`View round ${d.code}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        h.open(d.id);
                      }}
                    />
                  </Tooltip>
                ),
              },
            ]}
          />
        )}
      </section>
    </>
  );
};

export default RaffleHistory;
