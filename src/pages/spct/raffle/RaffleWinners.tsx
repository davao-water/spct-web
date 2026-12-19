import { Alert, Button, Input, Select, Skeleton, Table, Tooltip } from "antd";
import { LuEye, LuPackageCheck, LuRefreshCw, LuSearch } from "react-icons/lu";
import StatusPill from "../../../components/common/status/StatusPill";
import RaffleTop from "../../../components/spct/raffle/RaffleTop";
import { AWARD_FILTERS, useRaffleWinnersHook } from "../../../hook/spct/raffle.winners.hook";
import type { IAward } from "../../../models/data/spct/spct.eventday.response";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as merch from "../../../styles/spct/merch.css";
import { formatPht } from "../../../utils/spct.merch.utils";
import { AWARD_PILL, roundCode } from "../../../utils/spct.raffle.utils";

/** Raffle · Winners & claiming: every award; release a prize against the winner's pass, or redraw. */
const RaffleWinners = () => {
  const h = useRaffleWinnersHook();

  return (
    <>
      <RaffleTop />

      {h.error && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.error} action={<Button size="small" onClick={h.refetch}>Try again</Button>} />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-label="Winners">
        <div className={cms.toolbar}>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Winner, prize or sponsor"
            aria-label="Search winners"
            value={h.search}
            onChange={(e) => h.setSearch(e.target.value)}
            style={{ width: 280 }}
          />
          <Select
            allowClear
            placeholder="Status: All awards"
            aria-label="Filter by status"
            value={h.status}
            onChange={h.setStatus}
            options={AWARD_FILTERS}
            style={{ width: 190 }}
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
          <Table<IAward>
            rowKey="id"
            loading={h.isFetching}
            dataSource={h.rows}
            scroll={{ x: 900 }}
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
                  No awards match.{" "}
                  <Button type="link" onClick={h.clear}>
                    Clear
                  </Button>
                </span>
              ) : (
                "No winners yet. Draw a prize on the Draw tab."
              ),
            }}
            columns={[
              {
                title: "Winner",
                key: "name",
                render: (_, a) => (
                  <span className={merch.cellStack}>
                    <span className={merch.cellMain}>{a.name}</span>
                    <span className={merch.cellSub}>{roundCode(a.round)}</span>
                  </span>
                ),
              },
              { title: "Batch", dataIndex: "batch", key: "batch", width: 90 },
              {
                title: "Prize",
                key: "prize",
                render: (_, a) => (
                  <span className={merch.cellStack}>
                    <span>{a.prize.name}</span>
                    {a.prize.sponsor && <span className={merch.cellSub}>{a.prize.sponsor}</span>}
                  </span>
                ),
              },
              { title: "Drawn · PHT", key: "drawn", width: 190, render: (_, a) => <span className={merch.nowrap}>{formatPht(a.drawnAt)}</span> },
              {
                title: "Status",
                key: "status",
                width: 130,
                render: (_, a) => <StatusPill tone={AWARD_PILL[a.status].tone}>{AWARD_PILL[a.status].label}</StatusPill>,
              },
              {
                title: "Action",
                key: "actions",
                width: 140,
                render: (_, a) => (
                  <span className={cms.rowActions} style={{ justifyContent: "flex-start" }}>
                    <Tooltip title="View award">
                      <Button type="text" icon={<LuEye />} aria-label={`View award for ${a.name}`} onClick={() => h.open(a)} />
                    </Tooltip>
                    {h.canAct && a.status === "unclaimed" && (
                      <>
                        <Tooltip title="Record prize pickup">
                          <Button type="text" icon={<LuPackageCheck />} aria-label={`Record prize pickup for ${a.name}`} onClick={() => h.open(a, "claim")} />
                        </Tooltip>
                        <Tooltip title="Redraw for absent winner">
                          <Button type="text" icon={<LuRefreshCw />} aria-label={`Redraw for ${a.name}`} onClick={() => h.open(a, "redraw")} />
                        </Tooltip>
                      </>
                    )}
                  </span>
                ),
              },
            ]}
          />
        )}
      </section>
    </>
  );
};

export default RaffleWinners;
