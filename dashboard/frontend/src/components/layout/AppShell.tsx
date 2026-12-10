import { useEffect, useRef, useState } from "react"
import type { ReactNode } from "react"
import {
  Activity,
  ChevronLeft,
  Command,
  Database,
  LayoutDashboard,
  Menu,
  Moon,
  Package,
  Sun,
  Users,
  UsersRound,
  Warehouse,
} from "lucide-react"
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom"
import { ArcProvider, type ArcLinkProps } from "../arc/lib/arc-provider"
import { Breadcrumb } from "../arc/breadcrumb/breadcrumb"
import {
  CommandPalette,
  type CommandItem,
} from "../arc/command-palette/command-palette"
import { Drawer, DrawerContent } from "../arc/drawer/drawer"
import { formatTimestamp } from "../../lib/format"

const pageItems = [
  { path: "/", label: "Executive overview", shortLabel: "Overview", icon: LayoutDashboard },
  { path: "/products", label: "Product analytics", shortLabel: "Products", icon: Package },
  { path: "/stores", label: "Store analytics", shortLabel: "Stores", icon: Warehouse },
  { path: "/customers", label: "Customer analytics", shortLabel: "Customers", icon: UsersRound },
  { path: "/workforce", label: "Workforce analytics", shortLabel: "Workforce", icon: Users },
  { path: "/data-engineering", label: "Data engineering console", shortLabel: "Data console", icon: Database },
]

type Theme = "light" | "dark"

function initialTheme(): Theme {
  const saved = window.localStorage.getItem("walmart-retail-theme")
  if (saved === "dark" || saved === "light") return saved
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

function RouterArcLink({ href, ...props }: ArcLinkProps) {
  return <Link to={href} {...props} />
}

interface AppShellProps {
  extractedAt: string
  children: ReactNode
}

export function AppShell({ extractedAt, children }: AppShellProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [theme, setTheme] = useState<Theme>(initialTheme)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const currentPage = pageItems.find((item) => item.path === pathname) ?? pageItems[0]

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.dataset.accent = "blue"
    window.localStorage.setItem("walmart-retail-theme", theme)
  }, [theme])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (paletteOpen && !dialog.open) dialog.showModal()
    if (!paletteOpen && dialog.open) dialog.close()
  }, [paletteOpen])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setPaletteOpen(true)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const commands: CommandItem[] = pageItems.map((item) => ({
    id: item.path,
    label: item.label,
    description: `Open ${item.shortLabel.toLowerCase()}`,
    group: "Dashboard",
    keywords: [item.shortLabel, "analytics", "page"],
    icon: <item.icon size={16} aria-hidden="true" />,
  }))

  function renderNavigation(isMobile = false) {
    return (
      <nav className="sidebar-nav" aria-label="Dashboard sections">
        <p className="sidebar-label">WORKSPACE</p>
        {pageItems.map(({ path, shortLabel, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === "/"}
            title={collapsed && !isMobile ? label : undefined}
            aria-label={collapsed && !isMobile ? label : undefined}
            className={({ isActive }) => `sidebar-link${isActive ? " is-active" : ""}`}
            onClick={() => {
              if (isMobile) setMobileOpen(false)
            }}
          >
            <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>{shortLabel}</span>
          </NavLink>
        ))}
      </nav>
    )
  }

  return (
    <ArcProvider link={RouterArcLink}>
      <div className={`app-frame${collapsed ? " sidebar-collapsed" : ""}`}>
        <aside className="desktop-sidebar" aria-label="Primary navigation">
          <Link className="brand-lockup" to="/" aria-label="Walmart Retail Intelligence home">
            <span className="brand-mark"><Activity size={20} aria-hidden="true" /></span>
            <span className="brand-copy">
              <strong>Retail Intelligence</strong>
              <small>WALMART · ANALYTICS</small>
            </span>
          </Link>
          {renderNavigation()}
          <div className="sidebar-bottom">
            <div className="dataset-indicator">
              <span className="dataset-indicator__mark" aria-hidden="true" />
              <div>
                <strong>Simulated dataset</strong>
                <small>Static aggregate snapshot</small>
              </div>
            </div>
            <button
              type="button"
              className="collapse-button"
              onClick={() => setCollapsed((value) => !value)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <ChevronLeft size={17} aria-hidden="true" />
              <span>{collapsed ? "Expand" : "Collapse sidebar"}</span>
            </button>
          </div>
        </aside>

        <div className="workspace">
          <header className="topbar">
            <div className="topbar-leading">
              <button
                type="button"
                className="icon-button mobile-menu-button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open dashboard navigation"
              >
                <Menu size={19} aria-hidden="true" />
              </button>
              <div className="topbar-location">
                <Breadcrumb
                  ariaLabel="Page location"
                  items={[
                    { label: "Retail intelligence", href: "/" },
                    { label: currentPage.shortLabel },
                  ]}
                />
              </div>
            </div>
            <div className="topbar-actions">
              <span className="extraction-stamp">
                <span className="extraction-stamp__dot" aria-hidden="true" />
                <span>Extracted {formatTimestamp(extractedAt)}</span>
              </span>
              <button
                type="button"
                className="command-trigger"
                onClick={() => setPaletteOpen(true)}
                aria-label="Open command search"
              >
                <Command size={15} aria-hidden="true" />
                <span>Search pages</span>
                <kbd>⌘ K</kbd>
              </button>
              <button
                type="button"
                className="icon-button theme-button"
                onClick={() => setTheme((value) => value === "dark" ? "light" : "dark")}
                aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
                title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              >
                {theme === "dark" ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
              </button>
            </div>
          </header>

          <main className="page-content">{children}</main>
          <footer className="app-footer">
            <span>Walmart Retail Intelligence</span>
            <span>Simulated retail data · static aggregates</span>
          </footer>
        </div>

        <Drawer open={mobileOpen} onOpenChange={setMobileOpen}>
          <DrawerContent
            title="Retail Intelligence"
            description="Navigate dashboard sections"
            side="left"
            className="mobile-navigation-drawer"
          >
            {renderNavigation(true)}
            <div className="mobile-dataset-note">
              <Database size={15} aria-hidden="true" />
              <span>Simulated retail dataset</span>
            </div>
          </DrawerContent>
        </Drawer>

        <dialog
          ref={dialogRef}
          className="command-dialog"
          aria-label="Dashboard command palette"
          onCancel={(event) => {
            event.preventDefault()
            setPaletteOpen(false)
          }}
          onClose={() => setPaletteOpen(false)}
        >
          <CommandPalette
            items={commands}
            placeholder="Search dashboard pages"
            autoFocus
            onClose={() => setPaletteOpen(false)}
            onSelect={(item) => {
              navigate(item.id)
              setPaletteOpen(false)
            }}
          />
        </dialog>
      </div>
    </ArcProvider>
  )
}
