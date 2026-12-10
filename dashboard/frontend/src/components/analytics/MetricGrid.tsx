import { AnimatedCounter } from "../arc/animated-counter/animated-counter"
import { MetricCard } from "../arc/metric-card/metric-card"

export interface MetricDefinition {
  label: string
  value: number
  context: string
  suffix?: string
  decimals?: number
}

function PreciseMetric({ metric }: { metric: MetricDefinition }) {
  return (
    <article className="precise-metric">
      <p className="precise-metric__label">{metric.label}</p>
      <AnimatedCounter value={metric.value} decimals={metric.decimals} suffix={metric.suffix} animateOnView />
      <p className="precise-metric__context">{metric.context}</p>
    </article>
  )
}

export function MetricGrid({ metrics }: { metrics: MetricDefinition[] }) {
  return (
    <section className="metric-grid" aria-label="Key metrics">
      {metrics.map((metric) => (
        metric.decimals !== undefined ? (
          <PreciseMetric key={metric.label} metric={metric} />
        ) : (
          <MetricCard
            key={metric.label}
            label={metric.label}
            value={metric.value}
            suffix={metric.suffix}
            context={metric.context}
          />
        )
      ))}
    </section>
  )
}
