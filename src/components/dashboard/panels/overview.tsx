"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { COUNTRY_RISK, INCIDENTS, RECOMMENDATIONS } from "../data";
import type { CountryRisk, Incident, Severity, SourceFilter } from "../types";

const sourceOptions: SourceFilter[] = ["All", "WHO", "CDC", "UNODA", "NTI Bio", "Unclassified"];

function badgeClassBySeverity(severity: Severity) {
  if (severity === "CRITICAL") return "sev-critical";
  if (severity === "HIGH") return "sev-high";
  if (severity === "MEDIUM") return "sev-medium";
  return "sev-low";
}

function priorityColor(priority: "CRITICAL" | "HIGH" | "MEDIUM") {
  if (priority === "CRITICAL") return "var(--color-error)";
  if (priority === "HIGH") return "var(--color-warning)";
  return "var(--color-primary)";
}

declare global {
  interface Window {
    L?: any;
  }
}

export function OverviewPanel() {
  const [activeFilter, setActiveFilter] = useState<SourceFilter>("All");
  const [visibleCount, setVisibleCount] = useState(8);
  const [incidentModal, setIncidentModal] = useState<Incident | null>(null);
  const [countryDrawer, setCountryDrawer] = useState<CountryRisk | null>(null);
  const [doneRecs, setDoneRecs] = useState<Record<string, boolean>>({});
  const mapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const addCss = document.createElement("link");
    addCss.rel = "stylesheet";
    addCss.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(addCss);

    const leafScript = document.createElement("script");
    leafScript.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    leafScript.onload = () => {
      if (!mapRef.current || !window.L) return;
      const map = window.L.map(mapRef.current, { zoomControl: false }).setView([20, 10], 2);
      window.L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
        attribution: "&copy; CartoDB",
      }).addTo(map);
      COUNTRY_RISK.forEach((c) => {
        const color = c.tier === 1 ? "#7f1d1d" : c.tier === 2 ? "#d19a17" : c.tier === 3 ? "#01696f" : "#37403e";
        const marker = window.L.circleMarker([c.lat, c.lng], {
          radius: 7,
          color,
          fillColor: color,
          fillOpacity: 0.9,
          weight: 1,
        }).addTo(map);
        marker.on("click", () => setCountryDrawer(c));
        marker.bindTooltip(`${c.country} · Tier ${c.tier}`);
      });
      setTimeout(() => map.invalidateSize(), 100);
    };
    document.body.appendChild(leafScript);

    return () => {
      leafScript.remove();
      addCss.remove();
    };
  }, []);

  const filteredIncidents = useMemo(() => {
    const base = activeFilter === "All" ? INCIDENTS : INCIDENTS.filter((i) => i.source === activeFilter);
    return base.slice(0, visibleCount);
  }, [activeFilter, visibleCount]);

  return (
    <>
      {/* KPI strip */}
      <section className="panel-grid kpi-grid">
        <article className="panel kpi-card">
          <p>Active Biosecurity Incidents</p>
          <h3 className="mono count">14</h3>
          <small>↑3 from last 7 days <span className="chip warning">Rising</span></small>
        </article>
        <article className="panel kpi-card">
          <p>Global Risk Level</p>
          <h3 className="mono">HIGH</h3>
          <small>BSL-3 Advisory in effect <span className="chip danger">Critical</span></small>
        </article>
        <article className="panel kpi-card">
          <p>Policies Updated (30d)</p>
          <h3 className="mono count">7</h3>
          <small>WHO:3 · CDC:2 · UNODA:1 · NTI:1</small>
        </article>
        <article className="panel kpi-card">
          <p>AI Analyses Completed</p>
          <h3 className="mono count">128</h3>
          <small>Last run: 4 min ago <span className="chip good">Healthy</span></small>
        </article>
      </section>

      {/* Map + Incidents row */}
      <section className="panel-grid row-2col">
        <article className="panel map-panel">
          <div className="section-head">
            <h2>Global Threat Map</h2>
            <small className="mono">Updated 2026-04-26 21:04 UTC</small>
          </div>
          <div className="map-wrapper">
            <div ref={mapRef} className="leaflet-map" />
          </div>
          <div className="legend">
            <span><b style={{ background: "#7f1d1d" }} /> Tier 1 Critical</span>
            <span><b style={{ background: "#d19a17" }} /> Tier 2 Elevated</span>
            <span><b style={{ background: "#01696f" }} /> Tier 3 Monitored</span>
            <span><b style={{ background: "#37403e" }} /> Tier 4 Low</span>
          </div>
        </article>

        <article className="panel incident-panel">
          <div className="section-head">
            <h2>Live Incident Feed</h2>
            <small>{INCIDENTS.length} events</small>
          </div>
          <div className="chips">
            {sourceOptions.map((s) => (
              <button key={s} className={`chip ${activeFilter === s ? "active" : ""}`} onClick={() => setActiveFilter(s)}>
                {s}
              </button>
            ))}
          </div>
          <div className="incident-scroll">
            {filteredIncidents.map((incident) => (
              <button key={incident.id} className="incident-card" onClick={() => setIncidentModal(incident)}>
                <div>
                  <span className={`sev ${badgeClassBySeverity(incident.severity)}`}>{incident.severity}</span>
                  <h4>{incident.agent}</h4>
                </div>
                <p>{incident.summary}</p>
                <small className="mono">
                  {incident.source} · {incident.location} · {incident.timestamp}
                </small>
              </button>
            ))}
          </div>
          <button className="ghost-btn" onClick={() => setVisibleCount((v) => v + 4)}>Load more</button>
        </article>
      </section>

      {/* Recommendations */}
      <section className="panel recommendations">
        <div className="section-head">
          <h2>Contextual Action Recommendations</h2>
          <span className="chip">AI</span>
        </div>
        <div className="recommend-grid">
          {RECOMMENDATIONS.map((r) => (
            <article key={r.id} className={doneRecs[r.id] ? "done" : ""} style={{ borderTopColor: priorityColor(r.priority) }}>
              <header>
                <span className={`sev ${badgeClassBySeverity(r.priority as Severity)}`}>{r.priority}</span>
              </header>
              <h3>{r.title}</h3>
              <p>{r.rationale}</p>
              <small>{r.source}</small>
              <div className="inline-actions">
                <button className="ghost-btn" onClick={() => setDoneRecs((prev) => ({ ...prev, [r.id]: true }))}>
                  Mark as Done
                </button>
                <button className="primary-btn">View Details</button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Country drawer */}
      {countryDrawer && (
        <aside className="country-drawer" role="dialog" aria-labelledby="country-title">
          <header>
            <h3 id="country-title">{countryDrawer.country}</h3>
            <button onClick={() => setCountryDrawer(null)}>Close</button>
          </header>
          <p>Risk Tier: <strong>{countryDrawer.tier}</strong></p>
          <p>Compliance Score: <strong className="mono">{countryDrawer.compliance}</strong></p>
          <p>Incidents (30d): <strong className="mono">{countryDrawer.incidents30d}</strong></p>
          <h4>Active Agents</h4>
          <ul>{countryDrawer.activeAgents.map((a) => <li key={a}>{a}</li>)}</ul>
        </aside>
      )}

      {/* Incident modal */}
      {incidentModal && (
        <div className="modal-backdrop" onClick={() => setIncidentModal(null)}>
          <section className="modal-card" role="dialog" aria-labelledby="incident-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="incident-title">{incidentModal.id} · {incidentModal.agent}</h3>
            <p>{incidentModal.fullSummary}</p>
            <h4>Recommended Actions</h4>
            <ol>{incidentModal.actions.map((a) => <li key={a}>{a}</li>)}</ol>
            <h4>Policy References</h4>
            <ul>{incidentModal.policyLinks.map((p) => <li key={p}><a href="#">{p}</a></li>)}</ul>
            <label>Classify Incident
              <select><option>Confirmed</option><option>Needs Review</option><option>Dismissed</option></select>
            </label>
            <div className="inline-actions">
              <button className="ghost-btn">Share</button>
              <button className="primary-btn" onClick={() => setIncidentModal(null)}>Close</button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
