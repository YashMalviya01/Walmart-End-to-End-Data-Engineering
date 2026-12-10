import { ChartPanel } from "../components/analytics/ChartPanel"
import { MetricGrid } from "../components/analytics/MetricGrid"
import { PageIntro } from "../components/analytics/PageIntro"
import { SortablePaginatedTable } from "../components/analytics/SortablePaginatedTable"
import { formatNumber } from "../lib/format"
import type { CustomerProvince, DashboardData } from "../types/dashboard"
import type { DataColumn } from "../components/arc/sortable-data-table/sortable-data-table"

const customerColumns: DataColumn<CustomerProvince>[] = [
  { key: "customerProvince", label: "Province" },
  { key: "customers", label: "Customers", numeric: true, render: (value) => formatNumber(Number(value)) },
]

export function CustomerAnalyticsPage({ data }: { data: DashboardData }) {
  const customerRegions = [...data.customers.geographicalDistribution]
    .sort((left, right) => right.customers - left.customers)
    .slice(0, 12)
    .map((province) => ({ name: province.customerProvince, value: province.customers }))

  return (
    <div className="page-stack">
      <PageIntro
        eyebrow="CUSTOMER BASE"
        title="Customer analytics"
        description="Repeat behavior, average spend and customer distribution from the provided customer aggregate."
      />
      <MetricGrid
        metrics={[
          { label: "Customers", value: data.customers.totalCustomers, context: "Customer dimension total" },
          { label: "Repeat customers", value: data.customers.repeatCustomers, context: "More than one order in the aggregate" },
          { label: "Single-order customers", value: data.customers.singleOrderCustomers, context: "One order in the aggregate" },
          { label: "Repeat customer rate", value: data.customers.repeatCustomerRate, decimals: 2, suffix: "%", context: "Provided customer summary rate" },
          { label: "Average customer spending", value: data.customers.averageCustomerSpending, decimals: 2, context: "Currency not specified in the source" },
        ]}
      />
      <ChartPanel
        title="Customer distribution by province"
        description="Top 12 provinces by customer count; all province rows appear in the table."
        data={customerRegions}
        valueLabel="Customers"
        labelWidth={150}
        compactAxis={false}
      />
      <section className="panel table-panel">
        <div className="panel-heading">
          <div>
            <h2>Geographical distribution</h2>
            <p>{formatNumber(data.customers.geographicalDistribution.length)} province-level aggregate rows.</p>
          </div>
        </div>
        <SortablePaginatedTable
          rows={data.customers.geographicalDistribution}
          columns={customerColumns}
          rowKey="customerProvince"
          caption="Customers by province"
          pageSize={12}
          defaultSort={{ key: "customers", direction: "desc" }}
        />
      </section>
    </div>
  )
}
