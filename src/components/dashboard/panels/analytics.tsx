"use client";

import { useEffect, useRef } from "react";
import { RISK_CATEGORIES, TREND_DATA, TREND_MONTHS } from "../data";

declare global {
  interface Window {
    Chart?: any;
  }
}

export function AnalyticsPanel() {
  const lineChartRef = useRef<HTMLCanvasElement | null>(null);
  const barChartRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const chartScript = document.createElement("script");
    chartScript.src = "https://cdn.jsdelivr.net/npm/chart.js";
    chartScript.onload = () => {
      if (!window.Chart || !lineChartRef.current || !barChartRef.current) return;

      const lineChart = new window.Chart(lineChartRef.current, {
        type: "line",
        data: {
          labels: TREND_MONTHS,
          datasets: [
            { label: "WHO", data: TREND_DATA.WHO, borderColor: "#01696f", backgroundColor: "#01696f" },
            { label: "CDC", data: TREND_DATA.CDC, borderColor: "#d19a17", backgroundColor: "#d19a17" },
            { label: "UNODA", data: TREND_DATA.UNODA, borderColor: "#7f1d1d", backgroundColor: "#7f1d1d" },
            { label: "NTI Bio", data: TREND_DATA["NTI Bio"], borderColor: "#4f8cff", backgroundColor: "#4f8cff" },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: "#dbe7e2" } } },
          scales: {
            x: { ticks: { color: "#91a59f" }, grid: { color: "rgba(255,255,255,0.08)" } },
            y: { ticks: { color: "#91a59f" }, grid: { color: "rgba(255,255,255,0.08)" } },
          },
        },
      });

      const barChart = new window.Chart(barChartRef.current, {
        type: "bar",
        data: {
          labels: RISK_CATEGORIES.map((d) => d.label),
          datasets: [{ label: "Incidents", data: RISK_CATEGORIES.map((d) => d.value), backgroundColor: "#01696f" }],
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: "#dbe7e2" } } },
          scales: {
            x: { ticks: { color: "#91a59f" }, grid: { color: "rgba(255,255,255,0.08)" } },
            y: { ticks: { color: "#91a59f" }, grid: { display: false } },
          },
        },
      });

      return () => {
        lineChart.destroy();
        barChart.destroy();
      };
    };
    document.body.appendChild(chartScript);
    return () => chartScript.remove();
  }, []);

  return (
    <section className="panel">
      <div className="section-head">
        <div>
          <h2>Data Visualization</h2>
          <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 4 }}>
            Incident trends and risk category breakdown by source
          </p>
        </div>
      </div>
      <div className="chart-grid">
        <article>
          <h3 style={{ marginBottom: 10 }}>Incident Trend Chart</h3>
          <div className="chart-box">
            <canvas ref={lineChartRef} />
          </div>
        </article>
        <article>
          <h3 style={{ marginBottom: 10 }}>Risk Category Breakdown</h3>
          <div className="chart-box">
            <canvas ref={barChartRef} />
          </div>
        </article>
      </div>
    </section>
  );
}
