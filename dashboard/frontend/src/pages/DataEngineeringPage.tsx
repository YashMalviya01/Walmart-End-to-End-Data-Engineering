import { ArrowDown, ArrowRight, Cloud, Database, FileJson2, GitBranch, Layers3 } from "lucide-react"
import { AnimatedCounter } from "../components/arc/animated-counter/animated-counter"
import { MetricGrid } from "../components/analytics/MetricGrid"
import { PageIntro } from "../components/analytics/PageIntro"
import { SortablePaginatedTable } from "../components/analytics/SortablePaginatedTable"
import { formatNumber, formatTimestamp } from "../lib/format"
import type { DashboardData, GoldTable } from "../types/dashboard"
import type { DataColumn } from "../components/arc/sortable-data-table/sortable-data-table"

const tableColumns: DataColumn<GoldTable>[] = [
  { key: "name", label: "Gold table" },
  { key: "records", label: "Records", numeric: true, render: (value) => formatNumber(Number(value)) },
  {
    key: "currentRecords",
    label: "Current SCD2",
    numeric: true,
    render: (value) => value === undefined ? "Not applicable" : formatNumber(Number(value)),
  },
  {
    key: "historicalRecords",
    label: "Historical SCD2",
    numeric: true,
    render: (value) => value === undefined ? "Not applicable" : formatNumber(Number(value)),
  },
]

const architectureSteps = [
  { title: "Retail source", detail: "Simulated source records", icon: GitBranch },
  { title: "Airflow", detail: "DAG orchestration", icon: Layers3 },
  { title: "Databricks + dbt", detail: "Silver transforms · Gold models", icon: Database },
  { title: "AWS S3", detail: "Gold tables · Delta Lake", icon: Cloud },
  { title: "Dashboard data", detail: "Static aggregate JSON", icon: FileJson2 },
]

export function DataEngineeringPage({ data }: { data: DashboardData }) {
  const { pipeline } = data

  return (
    <div className="page-stack">
      <PageIntro
        eyebrow="PLATFORM OBSERVABILITY"
        title="Data engineering console"
        description="Architecture and quality facts reported by the supplied static pipeline summary."
      />
      <div className="data-notice">
        <span className="notice-mark" aria-hidden="true">i</span>
        <p>
          This is a static extraction summary, not a live pipeline monitor. No run state, freshness
          status or in-progress activity is inferred.
        </p>
      </div>

      <section className="panel architecture-panel">
        <div className="panel-heading">
          <div>
            <h2>Data flow architecture</h2>
            <p>Project path from orchestration through the exported dashboard aggregates.</p>
          </div>
          <span className="architecture-caption">REFERENCE ARCHITECTURE</span>
        </div>
        <div className="architecture-flow" aria-label="Retail data architecture">
          {architectureSteps.map(({ title, detail, icon: Icon }, index) => (
            <div className="architecture-step" key={title}>
              <div className="architecture-node">
                <span className="architecture-node__icon"><Icon size={18} aria-hidden="true" /></span>
                <div>
                  <strong>{title}</strong>
                  <span>{detail}</span>
                </div>
              </div>
              {index < architectureSteps.length - 1 && (
                <span className="architecture-connector" aria-hidden="true">
                  <ArrowRight size={17} />
                  <ArrowDown size={17} />
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      <MetricGrid
        metrics={[
          { label: "Gold tables", value: pipeline.goldTables, context: "Tables listed in the pipeline extract" },
          { label: "Gold records", value: pipeline.totalGoldRecords, context: "Total across listed Gold tables" },
          { label: "Fact records", value: pipeline.factRecords, context: "Rows in fact_orders" },
          { label: "Unique order items", value: pipeline.uniqueOrderItems, context: "Uniqueness check in the extract" },
          { label: "Duplicate order items", value: pipeline.duplicateOrderItems, context: "Reported duplicate count" },
        ]}
      />

      <div className="dashboard-grid dashboard-grid--two">
        <section className="panel extraction-panel">
          <div className="panel-heading">
            <div>
              <h2>Extraction snapshot</h2>
              <p>Timestamp reported by pipeline.json.</p>
            </div>
            <span className="mini-icon"><Database size={16} aria-hidden="true" /></span>
          </div>
          <div className="extraction-value">
            <AnimatedCounter value={pipeline.totalGoldRecords} label="Gold records" animateOnView />
          </div>
          <dl className="snapshot-details">
            <div><dt>Extracted</dt><dd>{formatTimestamp(pipeline.lastExtracted)}</dd></div>
            <div><dt>Storage</dt><dd>{pipeline.storage}</dd></div>
            <div><dt>File format</dt><dd>{pipeline.fileFormat}</dd></div>
            <div><dt>SCD Type 2 dimensions</dt><dd>{formatNumber(pipeline.scdType2Dimensions)}</dd></div>
          </dl>
        </section>

        <section className="panel uniqueness-panel">
          <div className="panel-heading">
            <div>
              <h2>Fact uniqueness</h2>
              <p>Order-item uniqueness as reported in the supplied extract.</p>
            </div>
            <span className="quality-mark" aria-hidden="true">✓</span>
          </div>
          <div className="quality-stat">
            <strong>{formatNumber(pipeline.uniqueOrderItems)}</strong>
            <span>unique order items</span>
          </div>
          <div className="quality-summary">
            <div><span>Fact rows</span><strong>{formatNumber(pipeline.factRecords)}</strong></div>
            <div><span>Duplicate rows</span><strong>{formatNumber(pipeline.duplicateOrderItems)}</strong></div>
          </div>
          <p className="quality-footnote">These values are a snapshot of the extract, not a live quality check.</p>
        </section>
      </div>

      <section className="panel table-panel">
        <div className="panel-heading">
          <div>
            <h2>Gold table statistics</h2>
            <p>Current and historical counts are provided for SCD Type 2 dimensions only.</p>
          </div>
        </div>
        <SortablePaginatedTable
          rows={pipeline.tables}
          columns={tableColumns}
          rowKey="name"
          caption="Gold table statistics"
          pageSize={10}
          defaultSort={{ key: "records", direction: "desc" }}
        />
      </section>
    </div>
  )
}
