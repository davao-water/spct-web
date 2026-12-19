import { Alert, Button, Input, Select, Skeleton, Table, Tooltip } from "antd";
import { LuPlus, LuSearch, LuSquarePen } from "react-icons/lu";
import StatusPill from "../../../components/common/status/StatusPill";
import MerchTop from "../../../components/spct/merch/MerchTop";
import ProductModal from "../../../components/spct/merch/ProductModal";
import { useMerchProductsHook } from "../../../hook/spct/merch.products.hook";
import type { ICatalogProduct } from "../../../models/data/spct/spct.merch.response";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as merch from "../../../styles/spct/merch.css";
import { formatCentavos } from "../../../utils/format.utils";

/** Merchandise · Products: what is for sale (and what is hidden), bundles with their parts. */
const MerchProducts = () => {
  const h = useMerchProductsHook();

  return (
    <>
      <MerchTop />

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={h.error}
          action={<Button size="small" onClick={h.refetch}>Try again</Button>}
        />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-label="Products">
        <div className={cms.toolbar}>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Product, code or size"
            aria-label="Search products"
            value={h.search}
            onChange={(e) => h.setSearch(e.target.value)}
            style={{ width: 260 }}
          />
          <Select
            allowClear
            placeholder="Filter: All"
            aria-label="Filter products"
            value={h.filter}
            onChange={h.setFilter}
            options={h.filterOptions}
            style={{ width: 180 }}
          />
          <span className={cms.spacer} />
          {h.isFiltered && (
            <Button type="link" onClick={h.clearFilters}>
              Clear filters
            </Button>
          )}
          {h.canEdit && (
            <Button icon={<LuPlus />} onClick={h.openNew}>
              Add product
            </Button>
          )}
        </div>

        {h.isFirstLoad ? (
          <div className={cms.cardBody}>
            <Skeleton active title={false} paragraph={{ rows: 8 }} />
          </div>
        ) : (
          <Table<ICatalogProduct>
            rowKey="id"
            loading={h.isFetching}
            dataSource={h.rows}
            pagination={false}
            scroll={{ x: 960 }}
            locale={{
              emptyText: h.isFiltered ? (
                <span>
                  No products match.{" "}
                  <Button type="link" onClick={h.clearFilters}>
                    Clear filters
                  </Button>
                </span>
              ) : (
                "No products yet."
              ),
            }}
            columns={[
              {
                title: "Product",
                key: "name",
                render: (_, p) => (
                  <span className={merch.cellStack}>
                    <span className={merch.cellMain}>{p.name}</span>
                    <span className={merch.cellSub}>{p.code}</span>
                  </span>
                ),
              },
              { title: "Category", dataIndex: "category", key: "category", width: 130 },
              {
                title: "Price",
                key: "price",
                width: 110,
                render: (_, p) => <span className={merch.money}>{formatCentavos(p.price)}</span>,
              },
              {
                title: "Availability",
                key: "listed",
                width: 190,
                render: (_, p) => (
                  <span className={merch.pills}>
                    {p.listed === false ? <StatusPill tone="neutral">Hidden</StatusPill> : <StatusPill tone="success">Listed</StatusPill>}
                    {!p.available && <StatusPill tone="error">Sold out</StatusPill>}
                  </span>
                ),
              },
              {
                title: "Parts · sizes",
                key: "parts",
                render: (_, p) =>
                  p.kind === "bundle" ? (
                    <span className={merch.cellStack}>
                      {p.options.map((o) => (
                        <span key={o.productId} className={merch.cellSub}>
                          {o.qty > 1 ? `${o.qty} × ` : ""}
                          {o.name}
                          {o.variants.length > 1 ? ` · ${o.variants.length} sizes` : ""}
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className={merch.cellSub}>{p.options[0]?.variants.map((v) => v.label).join(", ")}</span>
                  ),
              },
              ...(h.canEdit
                ? [
                    {
                      title: "",
                      key: "edit",
                      width: 56,
                      render: (_: unknown, p: ICatalogProduct) => (
                        <Tooltip title={`Edit ${p.name}`}>
                          <Button type="text" icon={<LuSquarePen />} aria-label={`Edit ${p.name}`} onClick={() => h.openEdit(p)} />
                        </Tooltip>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        )}
      </section>

      <ProductModal
        product={h.editing}
        categories={h.categories}
        saving={h.isSaving}
        error={h.formError}
        fieldErrors={h.fieldErrors}
        themeVars={h.themeVars}
        onCancel={h.close}
        onSave={h.save}
      />
    </>
  );
};

export default MerchProducts;
