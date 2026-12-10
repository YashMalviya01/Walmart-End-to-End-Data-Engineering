import { ChartPanel } from "../components/analytics/ChartPanel"
import { MetricGrid } from "../components/analytics/MetricGrid"
import { PageIntro } from "../components/analytics/PageIntro"
import { SortablePaginatedTable } from "../components/analytics/SortablePaginatedTable"
import { formatNumber } from "../lib/format"
import type { DashboardData, JobDistribution, StoreWorkforce } from "../types/dashboard"
import type { DataColumn } from "../components/arc/sortable-data-table/sortable-data-table"

const jobColumns: DataColumn<JobDistribution>[] = [
  { key: "jobTitle", label: "Job title" },
  { key: "employees", label: "Employees", numeric: true, render: (value) => formatNumber(Number(value)) },
]

const workforceColumns: DataColumn<StoreWorkforce>[] = [
  { key: "storeId", label: "Store ID", width: 90, render: (value) => `#${String(value)}` },
  { key: "storeName", label: "Store" },
  { key: "employees", label: "Employees", numeric: true, render: (value) => formatNumber(Number(value)) },
]

export function WorkforceAnalyticsPage({ data }: { data: DashboardData }) {
  const topJobs = [...data.employees.jobDistribution]
    .sort((left, right) => right.employees - left.employees || left.jobTitle.localeCompare(right.jobTitle))
    .slice(0, 12)
    .map((job) => ({ name: job.jobTitle, value: job.employees }))
  const storeHeadcount = [...data.employees.storeWorkforce]
    .sort((left, right) => right.employees - left.employees)
    .slice(0, 12)
    .map((store) => ({ name: store.storeName.replace("Walmart ", ""), value: store.employees }))

  return (
    <div className="page-stack">
      <PageIntro
        eyebrow="WORKFORCE"
        title="Workforce analytics"
        description="Employee counts, job-title distribution and store-level workforce from the supplied aggregates."
      />
      <div className="data-notice data-notice--muted">
        <span className="notice-mark" aria-hidden="true">i</span>
        <p>
          Employee data is aggregated by job title and store. Job titles are shown exactly as supplied
          by the simulated dataset.
        </p>
      </div>
      <MetricGrid
        metrics={[
          { label: "Employees", value: data.employees.totalEmployees, context: "Workforce aggregate" },
          { label: "Average salary", value: data.employees.averageSalary, decimals: 2, context: "Currency not specified in the source" },
          { label: "Job titles", value: data.employees.jobDistribution.length, context: "Distinct job-title groups" },
          { label: "Stores with workforce rows", value: data.employees.storeWorkforce.length, context: "Store-level headcount groups" },
        ]}
      />
      <div className="dashboard-grid dashboard-grid--two">
        <ChartPanel
          title="Job distribution"
          description="Top 12 job-title groups by employee count."
          data={topJobs}
          valueLabel="Employees"
          height={360}
          labelWidth={220}
          compactAxis={false}
        />
        <ChartPanel
          title="Workforce by store"
          description="Top 12 stores by employee count."
          data={storeHeadcount}
          valueLabel="Employees"
          height={360}
          labelWidth={140}
          compactAxis={false}
        />
      </div>
      <section className="panel table-panel">
        <div className="panel-heading">
          <div>
            <h2>Job-title detail</h2>
            <p>Aggregated counts; no employee-level personal data is loaded into the dashboard.</p>
          </div>
        </div>
        <SortablePaginatedTable
          rows={data.employees.jobDistribution}
          columns={jobColumns}
          rowKey="jobTitle"
          caption="Employee counts by job title"
          pageSize={12}
          defaultSort={{ key: "employees", direction: "desc" }}
        />
      </section>
      <section className="panel table-panel">
        <div className="panel-heading">
          <div>
            <h2>Store workforce</h2>
            <p>Headcount per store from the workforce aggregate.</p>
          </div>
        </div>
        <SortablePaginatedTable
          rows={data.employees.storeWorkforce}
          columns={workforceColumns}
          rowKey="storeId"
          caption="Employee counts by store"
          pageSize={10}
          defaultSort={{ key: "employees", direction: "desc" }}
        />
      </section>
    </div>
  )
}
