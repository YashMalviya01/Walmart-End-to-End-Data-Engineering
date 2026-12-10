import { ChartPanel } from "../components/analytics/ChartPanel"
import { MetricGrid } from "../components/analytics/MetricGrid"
import { PageIntro } from "../components/analytics/PageIntro"
import { SortablePaginatedTable } from "../components/analytics/SortablePaginatedTable"
import { formatAmount, formatNumber } from "../lib/format"
import type { DashboardData, StorePerformance } from "../types/dashboard"
import type { DataColumn } from "../components/arc/sortable-data-table/sortable-data-table"

const storeColumns: DataColumn<StorePerformance>[] = [
  { key: "storeId", label: "Store ID", width: 90, render: (value) => `#${String(value)}` },
  { key: "storeName", label: "Store" },
  { key: "storeCity", label: "City" },
  { key: "revenue", label: "Revenue · currency unspecified", numeric: true, render: (value) => formatAmount(Number(value)) },
  { key: "orders", label: "Orders", numeric: true, render: (value) => formatNumber(Number(value)) },
  { key: "customers", label: "Customers", numeric: true, render: (value) => formatNumber(Number(value)) },
  { key: "unitsSold", label: "Units sold", numeric: true, render: (value) => formatNumber(Number(value)) },
]

export function StoreAnalyticsPage({ data }: { data: DashboardData }) {
  const storeRevenue = data.stores.storePerformance.slice(0, 10).map((store) => ({
    name: store.storeName.replace("Walmart ", ""),
    value: store.revenue,
  }))
  const provinceRevenue = [...data.stores.provinceSales]
    .sort((left, right) => right.revenue - left.revenue)
    .slice(0, 10)
    .map((province) => ({ name: province.storeProvince, value: province.revenue }))

  return (
    <div className="page-stack">
      <PageIntro
        eyebrow="STORE NETWORK"
        title="Store analytics"
        description="Compare store-level sales aggregates and province performance in the supplied snapshot."
      />
      <MetricGrid
        metrics={[
          { label: "Stores", value: data.overview.totalStores, context: "Store performance rows" },
          { label: "Revenue", value: data.overview.totalRevenue, decimals: 2, context: "Currency not specified in the source" },
          { label: "Orders", value: data.overview.totalOrders, context: "Aggregate order count" },
          { label: "Customers", value: data.overview.totalCustomers, context: "Distinct customer total" },
          { label: "Units sold", value: data.overview.totalUnitsSold, context: "Across all aggregated order items" },
        ]}
      />
      <div className="dashboard-grid dashboard-grid--two">
        <ChartPanel
          title="Top stores by revenue"
          description="Top 10 of 25 stores, ordered by the source aggregate."
          data={storeRevenue}
          valueLabel="Revenue"
          labelWidth={130}
        />
        <ChartPanel
          title="Province performance"
          description="Top 10 province-level revenue totals."
          data={provinceRevenue}
          valueLabel="Revenue"
          labelWidth={130}
        />
      </div>
      <section className="panel table-panel">
        <div className="panel-heading">
          <div>
            <h2>Store performance detail</h2>
            <p>All store rows include revenue, orders, customers and units sold.</p>
          </div>
        </div>
        <SortablePaginatedTable
          rows={data.stores.storePerformance}
          columns={storeColumns}
          rowKey="storeId"
          caption="Store performance"
          pageSize={10}
          defaultSort={{ key: "revenue", direction: "desc" }}
        />
      </section>
    </div>
  )
}
