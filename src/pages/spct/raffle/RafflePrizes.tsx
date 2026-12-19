import { Alert, Button, Input, Skeleton, Table, Tooltip } from "antd";
import { LuCirclePause, LuCirclePlay, LuSearch, LuSquarePen, LuTarget } from "react-icons/lu";
import StatusPill from "../../../components/common/status/StatusPill";
import RaffleTop from "../../../components/spct/raffle/RaffleTop";
import { useRafflePrizesHook } from "../../../hook/spct/raffle.prizes.hook";
import type { IPrize } from "../../../models/data/spct/spct.eventday.response";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as merch from "../../../styles/spct/merch.css";
import { formatCount } from "../../../utils/format.utils";
import { PRIZE_PILL } from "../../../utils/spct.raffle.utils";

/** Raffle · Prizes: quantities and what is left, with select, edit, pause and resume. */
const RafflePrizes = () => {
  const h = useRafflePrizesHook();

  return (
    <>
      <RaffleTop />

      {h.error && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.error} action={<Button size="small" onClick={h.refetch}>Try again</Button>} />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-label="Prizes">
        <div className={cms.toolbar}>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Prize, category or sponsor"
            aria-label="Search prizes"
            value={h.search}
            onChange={(e) => h.setSearch(e.target.value)}
            style={{ width: 280 }}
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
            <Skeleton active title={false} paragraph={{ rows: 6 }} />
          </div>
        ) : (
          <Table<IPrize>
            rowKey="id"
            loading={h.isFetching}
            dataSource={h.rows}
            pagination={false}
            scroll={{ x: 860 }}
            locale={{
              emptyText: h.isFiltered ? (
                <span>
                  No prizes match.{" "}
                  <Button type="link" onClick={h.clear}>
                    Clear
                  </Button>
                </span>
              ) : (
                "No prizes yet. Use Add prize."
              ),
            }}
            columns={[
              {
                title: "Prize",
                key: "name",
                render: (_, p) => (
                  <span className={merch.cellStack}>
                    <span className={merch.cellMain}>{p.name}</span>
                    <span className={merch.cellSub}>{p.category ?? "—"}</span>
                  </span>
                ),
              },
              { title: "Sponsor", key: "sponsor", render: (_, p) => p.sponsor ?? "—" },
              { title: "Quantity", key: "qty", width: 100, align: "right", render: (_, p) => formatCount(p.qty) },
              { title: "Remaining", key: "remaining", width: 110, align: "right", render: (_, p) => formatCount(p.remaining) },
              {
                title: "Status",
                key: "status",
                width: 130,
                render: (_, p) => <StatusPill tone={PRIZE_PILL[p.status].tone}>{PRIZE_PILL[p.status].label}</StatusPill>,
              },
              ...(h.canEdit
                ? [
                    {
                      title: "Action",
                      key: "actions",
                      width: 140,
                      render: (_: unknown, p: IPrize) => (
                        <span className={cms.rowActions} style={{ justifyContent: "flex-start" }}>
                          {p.status === "available" && (
                            <Tooltip title="Select prize for drawing">
                              <Button type="text" icon={<LuTarget />} aria-label={`Select ${p.name} for drawing`} onClick={() => h.select(p)} />
                            </Tooltip>
                          )}
                          <Tooltip title="Edit prize">
                            <Button type="text" icon={<LuSquarePen />} aria-label={`Edit ${p.name}`} onClick={() => h.edit(p)} />
                          </Tooltip>
                          <Tooltip title={p.status === "paused" ? "Resume prize" : "Pause prize"}>
                            <Button
                              type="text"
                              loading={h.togglingId === p.id}
                              icon={p.status === "paused" ? <LuCirclePlay /> : <LuCirclePause />}
                              aria-label={`${p.status === "paused" ? "Resume" : "Pause"} ${p.name}`}
                              onClick={() => h.toggle(p)}
                            />
                          </Tooltip>
                        </span>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        )}
      </section>
    </>
  );
};

export default RafflePrizes;
