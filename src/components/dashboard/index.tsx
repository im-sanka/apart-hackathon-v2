"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { OverviewPanel } from "./panels/overview";
import { RiskAssessmentPanel } from "./panels/risk-assessment";
import { PolicyFeedPanel } from "./panels/policy-feed";
import { AnalyticsPanel } from "./panels/analytics";
import type { ActivePage } from "./types";

declare global {
  interface Window {
    lucide?: { createIcons: () => void };
  }
}

function DashboardLogo() {
  return (
    <div className="logo-wrap" aria-label="AI Unified Dashboard for Biosecurity">
      <svg viewBox="0 0 32 32" fill="none" aria-label="AI Unified Dashboard for Biosecurity" role="img">
        <path d="M16 3.3 26.5 9.6v12.8L16 28.7 5.5 22.4V9.6L16 3.3Z" stroke="currentColor" strokeWidth="1.5" />
        <path d="M16 9.5v13M9.5 16h13M11.5 11.5l9 9M20.5 11.5l-9 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="16" cy="16" r="2.4" fill="#01696f" />
      </svg>
      <span>AI Unified Dashboard for Biosecurity</span>
    </div>
  );
}

type NavItem = {
  icon: string;
  label: string;
  page?: ActivePage;
  href?: string;
};

const NAV_ITEMS: NavItem[] = [
  { icon: "layout-dashboard", label: "Overview", page: "overview" },
  { icon: "shield-alert", label: "Risk Assessment", page: "risk-assessment" },
  { icon: "newspaper", label: "Policy Feed", page: "policy-feed" },
  { icon: "bar-chart-2", label: "Analytics", page: "analytics" },
  { icon: "route", label: "Guided Workflow", href: "/guided" },
];

export default function BiosecurityDashboard() {
  const [isDark, setIsDark] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activePage, setActivePage] = useState<ActivePage>("overview");

  useEffect(() => {
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
  }, [isDark]);

  useEffect(() => {
    const onResize = () => setSidebarCollapsed(window.innerWidth < 1024);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://unpkg.com/lucide@latest";
    script.onload = () => window.lucide?.createIcons();
    document.body.appendChild(script);
    return () => script.remove();
  }, []);

  useEffect(() => {
    window.lucide?.createIcons();
  });

  return (
    <div className="dashboard-root">
      {/* Top nav — no search, no notifications, no profile */}
      <header className="top-nav">
        <DashboardLogo />
        <div className="top-actions">
          <button className="icon-btn" aria-label="Toggle color mode" onClick={() => setIsDark((v) => !v)}>
            <i data-lucide={isDark ? "sun" : "moon"} />
          </button>
          <div className="ai-status">
            <span className="pulse active" />
            AI Engine: Active
          </div>
        </div>
      </header>

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarCollapsed ? "collapsed" : ""}`}>
        <button
          className="collapse-btn"
          onClick={() => setSidebarCollapsed((v) => !v)}
          aria-label="Collapse sidebar"
        >
          ☰
        </button>
        <nav>
          {NAV_ITEMS.map((item) => {
            const isActive = item.page === activePage && !item.href;
            if (item.href) {
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`nav-item`}
                  style={{ textDecoration: "none", color: "inherit" }}
                >
                  <i data-lucide={item.icon} />
                  {!sidebarCollapsed && <span>{item.label}</span>}
                </Link>
              );
            }
            return (
              <button
                key={item.label}
                className={`nav-item ${isActive ? "active" : ""}`}
                onClick={() => item.page && setActivePage(item.page)}
              >
                <i data-lucide={item.icon} />
                {!sidebarCollapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>
        {!sidebarCollapsed && (
          <footer>
            <small>v1.0.0</small>
            <small>Powered by AI Unified Dashboard for Biosecurity</small>
          </footer>
        )}
      </aside>

      {/* Main content area */}
      <main className="main-scroll">
        {activePage === "overview" && <OverviewPanel />}
        {activePage === "risk-assessment" && <RiskAssessmentPanel />}
        {activePage === "policy-feed" && <PolicyFeedPanel />}
        {activePage === "analytics" && <AnalyticsPanel />}
      </main>

      {/* Mobile bottom tabs */}
      <nav className="bottom-tabs">
        {NAV_ITEMS.filter((i) => !i.href).map((item) => (
          <button
            key={item.label}
            className={activePage === item.page ? "active" : ""}
            onClick={() => item.page && setActivePage(item.page)}
          >
            <i data-lucide={item.icon} />
            <span>{item.label}</span>
          </button>
        ))}
        <Link href="/guided" className="bottom-tab-link">
          <i data-lucide="route" />
          <span>Guided</span>
        </Link>
      </nav>
    </div>
  );
}
