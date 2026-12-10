import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { formatCompact, formatNumber } from "../../lib/format"

export interface ChartDatum {
  name: string
  value: number
}

interface ChartPanelProps {
  title: string
  description?: string
  data: ChartDatum[]
  valueLabel: string
  height?: number
  labelWidth?: number
  compactAxis?: boolean
}

export function ChartPanel({
  title,
  description,
  data,
  valueLabel,
  height = 300,
  labelWidth = 128,
  compactAxis = true,
}: ChartPanelProps) {
  return (
    <section className="panel chart-panel">
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        <span className="chart-key"><i aria-hidden="true" />{valueLabel}</span>
      </div>
      {data.length === 0 ? (
        <div className="empty-chart" role="status">No aggregate data available.</div>
      ) : (
        <div className="chart-canvas" role="img" aria-label={`${title} bar chart`}>
          <ResponsiveContainer width="100%" height={height}>
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 8, right: 20, bottom: 4, left: 0 }}
              barCategoryGap="28%"
            >
              <CartesianGrid horizontal={false} stroke="var(--border-subtle)" />
              <XAxis
                type="number"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                tickFormatter={(value: number) => compactAxis ? formatCompact(value) : formatNumber(value)}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={labelWidth}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
              />
              <Tooltip
                cursor={{ fill: "var(--accent-subtle)" }}
                contentStyle={{
                  background: "var(--surface-raised)",
                  border: "1px solid var(--border)",
                  borderRadius: 12,
                  boxShadow: "var(--shadow-raised)",
                  color: "var(--foreground)",
                }}
                formatter={(value) => formatNumber(Number(value ?? 0))}
              />
              <Bar dataKey="value" name={valueLabel} fill="var(--series-1)" radius={[0, 7, 7, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}
