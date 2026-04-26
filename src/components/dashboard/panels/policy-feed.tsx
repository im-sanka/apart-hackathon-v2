"use client";

import { useEffect, useState } from "react";
import { POLICY_SUMMARIES } from "../data";
import type { PolicyItem, Source } from "../types";

function useCountdown(initialSeconds = 23 * 60 + 47) {
  const [seconds, setSeconds] = useState(initialSeconds);
  useEffect(() => {
    const id = setInterval(() => setSeconds((prev) => (prev <= 0 ? initialSeconds : prev - 1)), 1000);
    return () => clearInterval(id);
  }, [initialSeconds]);
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export function PolicyFeedPanel() {
  const [activePolicyTab, setActivePolicyTab] = useState<Exclude<Source, "Unclassified">>("WHO");
  const [policyModal, setPolicyModal] = useState<PolicyItem | null>(null);
  const countdown = useCountdown();

  return (
    <>
      <section className="panel">
        <div className="section-head">
          <div>
            <h2>AI Policy Summary Feed</h2>
            <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 4 }}>
              Powered by AI summarization · model: biosentinel-llm-v2
            </p>
          </div>
          <small className="mono">Next update in {countdown}</small>
        </div>

        <div className="tabs">
          {(Object.keys(POLICY_SUMMARIES) as Array<Exclude<Source, "Unclassified">>).map((tab) => (
            <button key={tab} className={activePolicyTab === tab ? "active" : ""} onClick={() => setActivePolicyTab(tab)}>
              {tab}
            </button>
          ))}
        </div>

        <div className="policy-list">
          {POLICY_SUMMARIES[activePolicyTab].map((policy) => (
            <article key={policy.id}>
              <header>
                <span className="chip">{policy.source}</span>
                <small className="mono">{policy.date}</small>
              </header>
              <h4 style={{ margin: "8px 0 4px" }}>{policy.title}</h4>
              <p>{policy.summary}</p>
              <div className="inline-actions">
                <span className="chip">{policy.category}</span>
                <button onClick={() => setPolicyModal(policy)}>Read Full Brief</button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {policyModal && (
        <div className="modal-backdrop" onClick={() => setPolicyModal(null)}>
          <section className="modal-card" role="dialog" aria-labelledby="policy-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="policy-title">{policyModal.title}</h3>
            <p>{policyModal.summary}</p>
            <p className="muted">Source: {policyModal.source} · {policyModal.date}</p>
            <div className="inline-actions" style={{ marginTop: 14 }}>
              <button className="primary-btn" onClick={() => setPolicyModal(null)}>Close</button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
