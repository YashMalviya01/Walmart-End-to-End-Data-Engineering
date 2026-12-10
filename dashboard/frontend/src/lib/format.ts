const wholeNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 })
const decimalNumber = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const compactNumber = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 })

export const formatNumber = (value: number) => wholeNumber.format(value)
export const formatAmount = (value: number) => decimalNumber.format(value)
export const formatCompact = (value: number) => compactNumber.format(value)

export function formatTimestamp(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date)
}

export function compareValues(left: unknown, right: unknown): number {
  if (typeof left === "number" && typeof right === "number") return left - right
  return String(left ?? "").localeCompare(String(right ?? ""), "en", { numeric: true, sensitivity: "base" })
}
