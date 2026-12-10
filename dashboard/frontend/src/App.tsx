import { useEffect, useState } from "react"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import { AppShell } from "./components/layout/AppShell"
import { CustomerAnalyticsPage } from "./pages/CustomerAnalyticsPage"
import { DataEngineeringPage } from "./pages/DataEngineeringPage"
import { OverviewPage } from "./pages/OverviewPage"
import { ProductAnalyticsPage } from "./pages/ProductAnalyticsPage"
import { StoreAnalyticsPage } from "./pages/StoreAnalyticsPage"
import { WorkforceAnalyticsPage } from "./pages/WorkforceAnalyticsPage"
import { loadDashboardData } from "./lib/dashboard-data"
import type { DashboardData } from "./types/dashboard"
import "./App.css"

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: DashboardData }

function LoadingScreen() {
  return (
    <main className="state-screen" aria-live="polite">
      <div className="state-mark"><span /></div>
      <h1>Loading retail aggregates</h1>
      <p>Reading the supplied dashboard snapshots.</p>
    </main>
  )
}

function ErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <main className="state-screen">
      <div className="state-mark state-mark--error">!</div>
      <h1>Dashboard data unavailable</h1>
      <p>{message}</p>
      <button type="button" className="primary-button" onClick={onRetry}>Retry loading data</button>
    </main>
  )
}

function DashboardRouter({ data }: { data: DashboardData }) {
  return (
    <BrowserRouter>
      <AppShell extractedAt={data.pipeline.lastExtracted}>
        <Routes>
          <Route path="/" element={<OverviewPage data={data} />} />
          <Route path="/products" element={<ProductAnalyticsPage data={data} />} />
          <Route path="/stores" element={<StoreAnalyticsPage data={data} />} />
          <Route path="/customers" element={<CustomerAnalyticsPage data={data} />} />
          <Route path="/workforce" element={<WorkforceAnalyticsPage data={data} />} />
          <Route path="/data-engineering" element={<DataEngineeringPage data={data} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  )
}

function App() {
  const [attempt, setAttempt] = useState(0)
  const [loadState, setLoadState] = useState<LoadState>({ status: "loading" })

  useEffect(() => {
    let active = true
    loadDashboardData()
      .then((data) => {
        if (active) setLoadState({ status: "ready", data })
      })
      .catch((error: unknown) => {
        if (!active) return
        const message = error instanceof Error ? error.message : "The JSON files could not be read."
        setLoadState({ status: "error", message })
      })
    return () => {
      active = false
    }
  }, [attempt])

  if (loadState.status === "loading") return <LoadingScreen />
  if (loadState.status === "error") {
    return <ErrorScreen message={loadState.message} onRetry={() => setAttempt((value) => value + 1)} />
  }
  return <DashboardRouter data={loadState.data} />
}

export default App
