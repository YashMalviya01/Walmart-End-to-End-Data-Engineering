import { DonutChart } from "../components/arc/donut-chart/donut-chart"
import { ChartPanel } from "../components/analytics/ChartPanel"
import { MetricGrid } from "../components/analytics/MetricGrid"
import { PageIntro } from "../components/analytics/PageIntro"
import { formatAmount, formatNumber } from "../lib/format"
import type { DashboardData } from "../types/dashboard"

export function OverviewPage({ data }: { data: DashboardData }) {
  const { overview, products, stores, sales } = data
  const categoryRevenue = [...products.categorySales]
    .sort((left, right) => right.revenue - left.revenue)
    .map((item) => ({ name: item.category, value: item.revenue }))
  const topProducts = products.topProducts.slice(0, 8).map((item) => ({
    name: item.productName,
    value: item.revenue,
  }))
  const storeRevenue = stores.storePerformance.slice(0, 8).map((item) => ({
    name: item.storeName.replace("Walmart ", ""),
    value: item.revenue,
  }))

  return (
    <div className="page-stack">
      <PageIntro
        eyebrow="RETAIL PERFORMANCE"
        title="Executive overview"
        description="A consolidated view of the supplied sales, product, customer and store aggregates."
      />

      <div className="data-notice">
        <span className="notice-mark" aria-hidden="true">i</span>
        <p>
          Simulated retail dataset. Revenue values are shown without a currency symbol because the
          source does not specify currency. The available sales aggregates contain no order dates,
          so no time-series or sales date filter is shown.
        </p>
      </div>

      <MetricGrid
        metrics={[
          { label: "Total revenue", value: overview.totalRevenue, decimals: 2, context: "Currency not specified in the source" },
          { label: "Orders", value: overview.totalOrders, context: "Aggregate order count" },
          { label: "Customers", value: overview.totalCustomers, context: "Distinct customer total" },
          { label: "Units sold", value: overview.totalUnitsSold, context: "Across all aggregated order items" },
          { label: "Products", value: overview.totalProducts, context: "Products in the catalog aggregate" },
          { label: "Stores", value: overview.totalStores, context: "Stores in the performance aggregate" },
          { label: "Employees", value: overview.totalEmployees, context: "Workforce aggregate" },
          { label: "Average order value", value: overview.averageOrderValue, decimals: 2, context: "Currency not specified in the source" },
          { label: "Order items", value: overview.totalOrderItems, context: "Rows in the Gold fact aggregate" },
        ]}
      />

      <div className="dashboard-grid dashboard-grid--two">
        <ChartPanel
          title="Revenue by category"
          description="Category-level revenue totals from the product aggregates."
          data={categoryRevenue}
          valueLabel="Revenue"
          labelWidth={105}
        />
        <section className="panel donut-panel">
          <div className="panel-heading">
            <div>
              <h2>Orders by payment method</h2>
              <p>Share of order count, not revenue.</p>
            </div>
          </div>
          <DonutChart
            label="Orders by payment method"
            unit="orders"
            data={sales.paymentMethods.map((item) => ({
              key: item.paymentMethod,
              label: item.paymentMethod,
              value: item.orders,
            }))}
            formatValue={formatNumber}
            totalLabel="Total orders"
          />
        </section>
        <ChartPanel
          title="Top products"
          description="Eight highest-ranked products in the supplied top-product extract."
          data={topProducts}
          valueLabel="Revenue"
          labelWidth={145}
        />
        <ChartPanel
          title="Leading stores"
          description="Top eight stores by aggregated revenue."
          data={storeRevenue}
          valueLabel="Revenue"
          labelWidth={145}
        />
      </div>

      <section className="panel snapshot-panel">
        <div className="snapshot-panel__copy">
          <span className="snapshot-icon"><span aria-hidden="true">↗</span></span>
          <div>
            <h2>Snapshot context</h2>
            <p>
              This view is built from static JSON aggregates. Values are not live and do not imply
              performance changes over time.
            </p>
          </div>
        </div>
        <div className="snapshot-panel__facts">
          <div><span>Category count</span><strong>{formatNumber(products.categorySales.length)}</strong></div>
          <div><span>Payment methods</span><strong>{formatNumber(sales.paymentMethods.length)}</strong></div>
          <div><span>Top store revenue</span><strong>{formatAmount(stores.storePerformance[0]?.revenue ?? 0)}</strong></div>
        </div>
      </section>
    </div>
  )
}
