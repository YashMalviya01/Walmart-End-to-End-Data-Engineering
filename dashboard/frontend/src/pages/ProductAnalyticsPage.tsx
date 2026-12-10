import { useMemo, useState } from "react"
import { BarChart3, Package, TrendingUp } from "lucide-react"
import { FilterToolbar, type FilterChip, type FilterField } from "../components/arc/filter-toolbar/filter-toolbar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/arc/tabs/tabs"
import { ChartPanel } from "../components/analytics/ChartPanel"
import { MetricGrid } from "../components/analytics/MetricGrid"
import { PageIntro } from "../components/analytics/PageIntro"
import { SortablePaginatedTable } from "../components/analytics/SortablePaginatedTable"
import { formatAmount, formatNumber } from "../lib/format"
import type { DashboardData, Product } from "../types/dashboard"
import type { DataColumn } from "../components/arc/sortable-data-table/sortable-data-table"

const rankingOptions: FilterField[] = [{
  id: "rank",
  label: "Product ranking",
  options: [
    { value: "5", label: "Top 5" },
    { value: "10", label: "Top 10" },
    { value: "20", label: "Top 20" },
  ],
}]

const productColumns: DataColumn<Product>[] = [
  { key: "productId", label: "ID", width: 76, render: (value) => `#${String(value)}` },
  { key: "productName", label: "Product" },
  { key: "revenue", label: "Revenue · currency unspecified", numeric: true, render: (value) => formatAmount(Number(value)) },
  { key: "unitsSold", label: "Units sold", numeric: true, render: (value) => formatNumber(Number(value)) },
  { key: "orders", label: "Orders", numeric: true, render: (value) => formatNumber(Number(value)) },
]

export function ProductAnalyticsPage({ data }: { data: DashboardData }) {
  const [search, setSearch] = useState("")
  const [rankFilter, setRankFilter] = useState<FilterChip | null>(null)
  const visibleLimit = rankFilter?.value ? Number(rankFilter.value) : 20
  const productRows = useMemo(
    () => data.products.topProducts
      .slice(0, visibleLimit)
      .filter((product) => product.productName.toLowerCase().includes(search.toLowerCase())),
    [data.products.topProducts, search, visibleLimit],
  )
  const brandRevenue = [...data.products.brandSales]
    .sort((left, right) => right.revenue - left.revenue)
    .map((brand) => ({ name: brand.brand, value: brand.revenue }))
  const categoryRevenue = [...data.products.categorySales]
    .sort((left, right) => right.revenue - left.revenue)
    .map((category) => ({ name: category.category, value: category.revenue }))

  return (
    <div className="page-stack">
      <PageIntro
        eyebrow="MERCHANDISING"
        title="Product analytics"
        description="Ranked product, category and brand aggregates from the supplied Gold summaries."
      />
      <MetricGrid
        metrics={[
          { label: "Catalog products", value: data.overview.totalProducts, context: "Total catalog count" },
          { label: "Units sold", value: data.overview.totalUnitsSold, context: "Aggregated units across order items" },
          { label: "Category groups", value: data.products.categorySales.length, context: "Available category aggregates" },
          { label: "Brands", value: data.products.brandSales.length, context: "Available brand aggregates" },
        ]}
      />

      <Tabs defaultValue="rankings" className="analytics-tabs">
        <TabsList aria-label="Product analytics views">
          <TabsTrigger value="rankings"><Package size={15} aria-hidden="true" />Product rankings</TabsTrigger>
          <TabsTrigger value="mix"><BarChart3 size={15} aria-hidden="true" />Category &amp; brand mix</TabsTrigger>
        </TabsList>
        <TabsContent value="rankings">
          <section className="panel table-panel">
            <div className="panel-heading">
              <div>
                <h2>Top products by revenue</h2>
                <p>The source contains the top 20 product rows, not a row for every catalog item.</p>
              </div>
              <span className="panel-count"><TrendingUp size={14} aria-hidden="true" />Ranked extract</span>
            </div>
            <div className="table-controls">
              <FilterToolbar
                filters={rankFilter ? [rankFilter] : []}
                onRemove={() => setRankFilter(null)}
                onClearAll={() => setRankFilter(null)}
                addFilter={{
                  fields: rankingOptions,
                  onAdd: (filter) => setRankFilter(filter),
                  label: "Rank range",
                }}
              />
              <label className="search-field">
                <span className="visually-hidden">Search top products</span>
                <input
                  type="search"
                  placeholder="Search products"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
            </div>
            <SortablePaginatedTable
              rows={productRows}
              columns={productColumns}
              rowKey="productId"
              caption="Top products by revenue"
              pageSize={10}
              defaultSort={{ key: "revenue", direction: "desc" }}
            />
          </section>
        </TabsContent>
        <TabsContent value="mix">
          <div className="dashboard-grid dashboard-grid--two">
            <ChartPanel
              title="Category revenue"
              description="Category totals; no product-to-category mapping is included in this extract."
              data={categoryRevenue}
              valueLabel="Revenue"
            />
            <ChartPanel
              title="Brand revenue"
              description="Aggregated brand totals from the Gold product summary."
              data={brandRevenue}
              valueLabel="Revenue"
            />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
