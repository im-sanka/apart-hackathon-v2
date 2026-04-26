"use client";

import { useState, type CSSProperties } from "react";
import { RISK_DIMENSIONS } from "../data";
import type { Severity } from "../types";

function statusClassByScore(score: number) {
  if (score >= 80) return "status-good";
  if (score >= 65) return "status-medium";
  return "status-bad";
}

export function RiskAssessmentPanel() {
  const [assessmentModal, setAssessmentModal] = useState(false);

  return (
    <>
      <section className="panel">
        <div className="section-head">
          <div>
            <h2>Lab Risk Assessment</h2>
            <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 4 }}>
              Continuous scoring across key biosafety dimensions
            </p>
          </div>
          <button className="ghost-btn" onClick={() => setAssessmentModal(true)}>Open checklist</button>
        </div>

        <div className="risk-gauge-wrap">
          <div className="risk-gauge" style={{ ["--score" as string]: 72 } as CSSProperties}>
            <strong className="mono">72/100</strong>
            <span>Overall Risk Score</span>
          </div>
          <div className="risk-dimensions">
            {RISK_DIMENSIONS.map((d) => (
              <article key={d.name}>
                <header>
                  <h4>{d.name}</h4>
                  <span className={`chip ${statusClassByScore(d.score)}`}>{d.score}</span>
                </header>
                <div className="bar"><b style={{ width: `${d.score}%` }} /></div>
                <small className="mono">Last assessed: {d.assessed}</small>
              </article>
            ))}
          </div>
        </div>
        <button className="primary-btn" style={{ marginTop: 14 }}>Run Full Assessment →</button>
      </section>

      {assessmentModal && (
        <div className="modal-backdrop" onClick={() => setAssessmentModal(false)}>
          <section className="modal-card" role="dialog" aria-labelledby="assessment-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="assessment-title">Expanded Lab Assessment</h3>
            {RISK_DIMENSIONS.map((d) => (
              <article key={d.name} className="assessment-item" style={{ borderBottom: "1px solid var(--border)", padding: "12px 0" }}>
                <h4>{d.name}</h4>
                <p style={{ color: "var(--text-muted)", margin: "6px 0" }}>
                  Checklist includes SOP verification, control logs, and evidence bundle review.
                </p>
              </article>
            ))}
            <div className="inline-actions" style={{ marginTop: 14 }}>
              <button className="ghost-btn">Upload evidence</button>
              <input type="date" />
              <button className="primary-btn" onClick={() => setAssessmentModal(false)}>Close</button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
