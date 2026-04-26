"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { initialQuestionnaire, labPathogenTypeOptions, procedureOptions } from "@/lib/constants";
import {
  callIncidentAgent,
  callIntakeAgent,
  callNotificationAgent,
  callRiskGroupAgent,
  callScoringAgent,
} from "@/lib/api-client";
import { readable } from "@/lib/risk-engine";
import { runInletCheck } from "@/lib/inlet-outlet";
import type {
  IncidentResult,
  NotificationResult,
  QuestionnaireInput,
  RiskGroupResult,
  ScoringResult,
} from "@/lib/types";

declare global {
  interface Window {
    lucide?: { createIcons: () => void };
  }
}

type IntakeResult = { facts: Array<{ label: string; value: string }>; followUpQuestions: string[] };
type AgentStatus = "idle" | "running" | "done" | "error";

const emptyScoring: ScoringResult = { score: 0, category: "Low", confidence: 45, rationale: [] };
const emptyIncident: IncidentResult = {
  category: "Minor",
  needsExpertInput: false,
  expertOverrideAllowed: true,
  reasoning: "Run assessment to classify incident.",
};
const emptyRisk: RiskGroupResult = {
  riskGroup: "RG1",
  label: "RG1 (provisional placeholder)",
  explanation: "Run assessment to map provisional risk group.",
  allGroupsGuide: [
    { id: "RG1", summary: "Low individual and community risk." },
    { id: "RG2", summary: "Moderate individual risk; treatment often available." },
    { id: "RG3", summary: "High individual risk; tighter controls required." },
    { id: "RG4", summary: "High individual/community risk; maximum containment." },
  ],
};
const emptyNotification: NotificationResult = {
  priority: "Routine",
  relevantAlerts: [],
  contextualRecommendation: "Run assessment to get contextual recommendation.",
};

const narrativeTemplates = [
  {
    label: "RG3 airborne incident",
    text: "Influenza-like virus detected in respiratory samples\nPotential aerosol exposure during centrifugation\nSeverity: severe\nContainment: bsl3\nLab biosafety level: bsl3\nProcedures: aerosol generation, sample transport\nNo prophylaxis confirmed yet\nNeed urgent triage and ventilation protocol review",
  },
  {
    label: "Minor bench spill",
    text: "Bacterial culture spill on bench surface in clinical lab\nNo aerosol observed\nSeverity: minimal\nContainment: bsl2\nLab biosafety level: bsl2\nProcedures: decontamination, waste handling\nTreatment available\nTeam requests guidance for minor incident logging",
  },
  {
    label: "Unknown environmental sample",
    text: "Unknown pathogen from wastewater surveillance\nSource: environmental\nTransmission unknown\nSeverity: moderate\nContainment currently bsl2, may need escalation\nProcedures: sample transport, PCR testing\nUncertainty high and treatment unknown\nNeed expert input for classification and notification priority",
  },
] as const;

function inferFromNarrative(text: string): QuestionnaireInput {
  const lower = text.toLowerCase();
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const detect = (list: string[]) => list.some((k) => lower.includes(k));

  return {
    ...initialQuestionnaire,
    agentName: lines[0] ?? "",
    notes: lines,
    incidentSummary: text,
    agentType: detect(["virus", "viral"])
      ? "virus"
      : detect(["fung", "spore"])
        ? "fungus"
        : detect(["parasite"])
          ? "parasite"
          : detect(["toxin"])
            ? "toxin"
            : "bacteria",
    source: detect(["environment", "wastewater", "surface"])
      ? "environmental"
      : detect(["animal"])
        ? "animal"
        : detect(["food"])
          ? "food"
          : detect(["unknown"])
            ? "unknown"
            : "clinical",
    transmission: detect(["airborne", "aerosol"])
      ? "airborne"
      : detect(["vector", "mosquito", "tick"])
        ? "vector"
        : detect(["droplet"])
          ? "droplet"
          : detect(["unknown transmission"])
            ? "unknown"
            : "contact",
    severity: detect(["life-threatening", "fatal"])
      ? "life-threatening"
      : detect(["severe", "critical"])
        ? "severe"
        : detect(["minimal", "mild"])
          ? "minimal"
          : "moderate",
    prophylaxis: detect(["no treatment", "none available", "no prophylaxis"])
      ? "none"
      : detect(["limited treatment", "limited access"])
        ? "limited"
        : detect(["unknown treatment"])
          ? "unknown"
          : "available",
    scale: detect(["large scale", "production scale"]) ? "large" : detect(["pilot"]) ? "pilot" : "bench",
    containment: detect(["bsl4"]) ? "bsl4" : detect(["bsl3"]) ? "bsl3" : detect(["bsl1"]) ? "bsl1" : "bsl2",
    uncertainty: detect(["unknown", "uncertain", "unclear"])
      ? "high"
      : detect(["partial", "incomplete"])
        ? "medium"
        : "low",
    procedures: procedureOptions
      .filter((p) => lower.includes(p.value) || lower.includes(p.label.toLowerCase()))
      .map((p) => p.value),
    labBiosafetyLevel: detect(["lab bsl4", "facility bsl4"])
      ? "bsl4"
      : detect(["lab bsl3", "facility bsl3"])
        ? "bsl3"
        : detect(["lab bsl1"])
          ? "bsl1"
          : "bsl2",
    labPathogenTypes: labPathogenTypeOptions.filter((item) => lower.includes(item)),
  };
}

function DashboardLogo() {
  return (
    <div className="logo-wrap" aria-label="AI Unified Dashboard for Biosecurity">
      <svg viewBox="0 0 32 32" fill="none" aria-label="AI Unified Dashboard for Biosecurity" role="img">
        <path d="M16 3.3 26.5 9.6v12.8L16 28.7 5.5 22.4V9.6L16 3.3Z" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M16 9.5v13M9.5 16h13M11.5 11.5l9 9M20.5 11.5l-9 9"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="16" cy="16" r="2.4" fill="#01696f" />
      </svg>
      <span>AI Unified Dashboard for Biosecurity</span>
    </div>
  );
}

const NAV_ITEMS = [
  { icon: "layout-dashboard", label: "Overview", href: "/" },
  { icon: "shield-alert", label: "Risk Assessment", href: "/" },
  { icon: "newspaper", label: "Policy Feed", href: "/" },
  { icon: "bar-chart-2", label: "Analytics", href: "/" },
  { icon: "route", label: "Guided Workflow", href: "/guided", active: true },
];

export function GuidedDashboard() {
  const abortControllerRef = useRef<AbortController | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isDark, setIsDark] = useState(true);
  const [expanded, setExpanded] = useState(true);
  const [narrative, setNarrative] = useState("");
  const [form, setForm] = useState<QuestionnaireInput>(initialQuestionnaire);
  const [loading, setLoading] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [error, setError] = useState("");
  const [agentProgress, setAgentProgress] = useState<Record<string, AgentStatus>>({
    intake: "idle",
    scoring: "idle",
    incident: "idle",
    riskGroup: "idle",
    notification: "idle",
  });

  const [intake, setIntake] = useState<IntakeResult>({ facts: [], followUpQuestions: [] });
  const [scoring, setScoring] = useState<ScoringResult>(emptyScoring);
  const [incident, setIncident] = useState<IncidentResult>(emptyIncident);
  const [riskGroup, setRiskGroup] = useState<RiskGroupResult>(emptyRisk);
  const [notification, setNotification] = useState<NotificationResult>(emptyNotification);
  const [followIndex, setFollowIndex] = useState(0);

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

  const resetWorkflowState = () => {
    setHasRun(false);
    setError("");
    setForm(initialQuestionnaire);
    setAgentProgress({ intake: "idle", scoring: "idle", incident: "idle", riskGroup: "idle", notification: "idle" });
    setIntake({ facts: [], followUpQuestions: [] });
    setScoring(emptyScoring);
    setIncident(emptyIncident);
    setRiskGroup(emptyRisk);
    setNotification(emptyNotification);
    setFollowIndex(0);
  };

  const route = useMemo(() => {
    const highRisk = scoring.category === "High" || riskGroup.riskGroup === "RG3" || riskGroup.riskGroup === "RG4";
    return scoring.confidence >= 75 && !highRisk ? "Output AI" : "Expert Review";
  }, [scoring, riskGroup.riskGroup]);

  const expandedRows = [
    {
      label: "Intake",
      status: agentProgress.intake,
      detail:
        agentProgress.intake === "done" || hasRun
          ? intake.facts.length
            ? `${intake.facts.length} facts extracted. Top fact: ${intake.facts[0]?.label} = ${intake.facts[0]?.value}`
            : "No facts extracted from intake yet."
          : "Waiting for intake result...",
    },
    {
      label: "Scoring",
      status: agentProgress.scoring,
      detail:
        agentProgress.scoring === "done" || hasRun
          ? `Score ${scoring.score}, category ${scoring.category}, confidence ${scoring.confidence}%.`
          : "Waiting for scoring result...",
    },
    {
      label: "Incident",
      status: agentProgress.incident,
      detail:
        agentProgress.incident === "done" || hasRun
          ? `Incident ${incident.category}, expert input ${incident.needsExpertInput ? "required" : "optional"}.`
          : "Waiting for incident categorization...",
    },
    {
      label: "Risk Group",
      status: agentProgress.riskGroup,
      detail:
        agentProgress.riskGroup === "done" || hasRun
          ? `Provisional ${riskGroup.riskGroup}. ${riskGroup.explanation}`
          : "Waiting for risk-group mapping...",
    },
    {
      label: "Notification",
      status: agentProgress.notification,
      detail:
        agentProgress.notification === "done" || hasRun
          ? `Priority ${notification.priority}. ${notification.contextualRecommendation}`
          : "Waiting for notification prioritization...",
    },
  ] as const;

  const runWorkflow = async () => {
    if (loading || !narrative.trim()) return;

    const inlet = runInletCheck(narrative);
    if (!inlet.ok) {
      setError(inlet.reason ?? "Input did not pass inlet validation.");
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    resetWorkflowState();
    try {
      const inferred = inferFromNarrative(inlet.cleanedNarrative);
      setForm(inferred);

      setAgentProgress((current) => ({ ...current, intake: "running" }));
      const intakeResult = await callIntakeAgent(inferred, controller.signal);
      setFollowIndex(0);
      setIntake(intakeResult);
      setAgentProgress((current) => ({ ...current, intake: "done", scoring: "running" }));

      const scoringResult = await callScoringAgent(inferred, controller.signal);
      setScoring(scoringResult);

      setAgentProgress((current) => ({ ...current, scoring: "done", incident: "running" }));
      setIncident(await callIncidentAgent(inferred, scoringResult, controller.signal));

      setAgentProgress((current) => ({ ...current, incident: "done", riskGroup: "running" }));
      const risk = await callRiskGroupAgent(scoringResult, controller.signal);
      setRiskGroup(risk);

      setAgentProgress((current) => ({ ...current, riskGroup: "done", notification: "running" }));
      setNotification(await callNotificationAgent(inferred, scoringResult, risk, controller.signal));
      setAgentProgress((current) => ({ ...current, notification: "done" }));
      setHasRun(true);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        resetWorkflowState();
        setError("Workflow stopped.");
        return;
      }
      setAgentProgress((current) => {
        const runningKey = (Object.keys(current) as Array<keyof typeof current>).find(
          (key) => current[key] === "running",
        );
        return runningKey ? { ...current, [runningKey]: "error" } : current;
      });
      setError("Failed to process workflow. Please refine your narrative and retry.");
    } finally {
      abortControllerRef.current = null;
      setLoading(false);
    }
  };

  const stopWorkflow = () => {
    abortControllerRef.current?.abort();
  };

  return (
    <div className="dashboard-root">
      {/* Top nav */}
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
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className={`nav-item ${item.active ? "active" : ""}`}
              style={{ textDecoration: "none", color: "inherit" }}
            >
              <i data-lucide={item.icon} />
              {!sidebarCollapsed && <span>{item.label}</span>}
            </Link>
          ))}
        </nav>
        {!sidebarCollapsed && (
          <footer>
            <small>v1.0.0</small>
            <small>Powered by AI Unified Dashboard for Biosecurity</small>
          </footer>
        )}
      </aside>

      {/* Main content */}
      <main className="main-scroll guided-scroll">
        {/* Page header */}
        <section className="panel guided-header-panel">
          <p className="guided-tag">Multi-agent biosafety cockpit</p>
          <h1 className="guided-title">Guided Biosafety Workflow</h1>
          <p style={{ color: "var(--text-muted)", marginTop: 6, maxWidth: 640 }}>
            No need to fill one-by-one. Open the intake section, type your full context, then run.
          </p>
        </section>

        {/* Intake */}
        <section className="panel">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="guided-expand-btn"
          >
            {expanded ? "▼" : "▶"} Expand guided intake text section
          </button>

          {expanded && (
            <div style={{ marginTop: 14 }}>
              <div style={{ position: "relative" }}>
                <textarea
                  value={narrative}
                  onChange={(event) => {
                    setNarrative(event.target.value);
                    resetWorkflowState();
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      if (loading) {
                        stopWorkflow();
                      } else {
                        void runWorkflow();
                      }
                    }
                  }}
                  rows={10}
                  placeholder="Type everything here (incident, pathogen, severity, BSL, procedures, treatment, concerns). One line = one note."
                  className="guided-textarea"
                />
                <button
                  type="button"
                  onClick={loading ? stopWorkflow : runWorkflow}
                  disabled={!loading && !narrative.trim()}
                  className="guided-send-btn"
                  title={loading ? "Stop" : "Send"}
                >
                  {loading ? "■" : "⏎"}
                </button>
              </div>

              <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                <span className="guided-label">Use template:</span>
                {narrativeTemplates.map((template) => (
                  <button
                    key={template.label}
                    type="button"
                    onClick={() => {
                      setNarrative(template.text);
                      resetWorkflowState();
                    }}
                    className="ghost-btn"
                    style={{ fontSize: 12 }}
                  >
                    {template.label}
                  </button>
                ))}
              </div>

              <div style={{ marginTop: 8, display: "flex", flexWrap: "wrap", gap: 6 }}>
                <span className="chip">Detected notes: {form.notes.length}</span>
                <span className="chip">Agent: {readable(form.agentType)}</span>
                <span className="chip">Containment: {form.containment.toUpperCase()}</span>
                <span className="chip">Inlet filter: active</span>
              </div>

              {error && (
                <p style={{ marginTop: 10, fontSize: 13, color: "var(--color-error)" }}>{error}</p>
              )}
            </div>
          )}
        </section>

        {/* Agents progress */}
        <style href="ap-pipeline" precedence="component">{`
          .ap-pipeline { display: flex; flex-direction: column; }
          .ap-card {
            display: flex; align-items: flex-start; gap: 12px;
            padding: 11px 14px 11px 17px;
            border-radius: 10px;
            border: 1px solid var(--border);
            background: var(--bg-elev-1);
            position: relative; overflow: hidden;
            transition: border-color 0.3s, background 0.3s;
          }
          .ap-card::before {
            content: ""; position: absolute;
            left: 0; top: 6px; bottom: 6px; width: 3px;
            border-radius: 0 2px 2px 0;
            background: var(--border);
            transition: background 0.3s;
          }
          .ap-card-running { border-color: #015f65; background: #071412; }
          .ap-card-running::before { background: #018a91; }
          .ap-card-running::after {
            content: ""; position: absolute; inset: 0; pointer-events: none;
            background: linear-gradient(105deg, transparent 35%, rgba(1,150,160,0.09) 50%, transparent 65%);
            animation: ap-sweep 2s ease-in-out infinite;
          }
          .ap-card-done { border-color: #1f4a32; background: #091510; }
          .ap-card-done::before { background: #4ade80; }
          .ap-card-error { border-color: #5a1e1e; background: #110808; }
          .ap-card-error::before { background: #ef4444; }
          @keyframes ap-sweep {
            0% { transform: translateX(-120%); }
            100% { transform: translateX(220%); }
          }
          .ap-num {
            font-size: 10px; font-weight: 700; letter-spacing: 0.06em;
            color: var(--text-muted); opacity: 0.4; padding-top: 2px;
            flex-shrink: 0; width: 16px;
            font-family: ui-monospace, "Cascadia Code", monospace;
          }
          .ap-body { flex: 1; min-width: 0; }
          .ap-head { display: flex; align-items: center; gap: 8px; }
          .ap-name { font-size: 13px; font-weight: 600; color: var(--text); line-height: 1; margin: 0; }
          .ap-badge {
            font-size: 9px; font-weight: 800; letter-spacing: 0.1em;
            text-transform: uppercase; padding: 2px 7px;
            border-radius: 999px; line-height: 1.5; flex-shrink: 0;
          }
          .ap-badge-idle { background: rgba(100,140,130,0.1); color: var(--text-muted); }
          .ap-badge-running { background: rgba(1,138,145,0.2); color: #01c2cc; }
          .ap-badge-done { background: rgba(74,222,128,0.14); color: #4ade80; }
          .ap-badge-error { background: rgba(239,68,68,0.14); color: #f87171; }
          .ap-detail {
            margin: 0; font-size: 12px; color: var(--text-muted);
            line-height: 1.55; max-height: 0; overflow: hidden;
            opacity: 0; transition: max-height 0.35s ease, opacity 0.3s ease, padding-top 0.3s;
          }
          .ap-detail-on { max-height: 60px; padding-top: 5px; opacity: 1; }
          .ap-ind {
            flex-shrink: 0; font-size: 14px; line-height: 1;
            padding-top: 0; width: 18px; text-align: center; transition: color 0.3s;
          }
          .ap-ind-idle { color: rgba(100,140,130,0.2); }
          .ap-ind-running { color: #018a91; animation: ap-pulse 1.2s ease-in-out infinite; }
          .ap-ind-done { color: #4ade80; }
          .ap-ind-error { color: #f87171; }
          @keyframes ap-pulse {
            0%, 100% { opacity: 1; } 50% { opacity: 0.35; }
          }
          .ap-join {
            height: 16px; padding-left: 21px;
            display: flex; align-items: stretch;
          }
          .ap-join-line { width: 2px; border-radius: 2px; background: var(--border); transition: background 0.4s; }
          .ap-join-active .ap-join-line { background: #018a91; }
        `}</style>

        <section className="panel">
          <div className="section-head">
            <h2>Agents progress</h2>
          </div>

          <div className="ap-pipeline">
            {expandedRows.map((row, index) => {
              const isLast = index === expandedRows.length - 1;
              const connectorActive = !isLast && expandedRows[index + 1].status !== "idle";
              const reached = row.status !== "idle" || hasRun;
              const indicator =
                row.status === "done" ? "✓" :
                row.status === "error" ? "✗" :
                row.status === "running" ? "●" : "·";
              return (
                <div key={row.label}>
                  <div className={`ap-card ap-card-${row.status}`}>
                    <span className="ap-num">{String(index + 1).padStart(2, "0")}</span>
                    <div className="ap-body">
                      <div className="ap-head">
                        <p className="ap-name">{row.label}</p>
                        <span className={`ap-badge ap-badge-${row.status}`}>{row.status}</span>
                      </div>
                      <p className={`ap-detail ${reached ? "ap-detail-on" : ""}`}>{row.detail}</p>
                    </div>
                    <span className={`ap-ind ap-ind-${row.status}`}>{indicator}</span>
                  </div>
                  {!isLast && (
                    <div className={`ap-join ${connectorActive ? "ap-join-active" : ""}`}>
                      <div className="ap-join-line" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Results */}
        {hasRun ? (
          <>
            <div className="panel-grid row-2col even">
              <section className="panel">
                <div className="section-head">
                  <h2>Detected follow-up</h2>
                </div>
                {intake.followUpQuestions.length ? (
                  <div>
                    <div className="guided-followup-box">
                      {intake.followUpQuestions[followIndex]}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 10 }}>
                      <button
                        type="button"
                        onClick={() =>
                          setFollowIndex(
                            (current) =>
                              (current - 1 + intake.followUpQuestions.length) %
                              intake.followUpQuestions.length,
                          )
                        }
                        className="ghost-btn"
                        style={{ fontSize: 12 }}
                      >
                        Previous
                      </button>
                      <p style={{ fontSize: 12, color: "var(--text-muted)" }}>
                        {followIndex + 1} / {intake.followUpQuestions.length}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setFollowIndex((current) => (current + 1) % intake.followUpQuestions.length)
                        }
                        className="ghost-btn"
                        style={{ fontSize: 12 }}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                ) : (
                  <p style={{ color: "var(--text-muted)" }}>No follow-up detected for this run.</p>
                )}
              </section>

              <section className="panel">
                <div className="section-head">
                  <h2>Questionnaire (auto-inferred)</h2>
                </div>
                <ul style={{ display: "grid", gap: 8, fontSize: 13, color: "var(--text-muted)", paddingLeft: 0, listStyle: "none" }}>
                  <li>Agent type: <strong style={{ color: "var(--text)" }}>{readable(form.agentType)}</strong></li>
                  <li>Source: <strong style={{ color: "var(--text)" }}>{readable(form.source)}</strong></li>
                  <li>Transmission: <strong style={{ color: "var(--text)" }}>{readable(form.transmission)}</strong></li>
                  <li>Severity: <strong style={{ color: "var(--text)" }}>{readable(form.severity)}</strong></li>
                  <li>Prophylaxis: <strong style={{ color: "var(--text)" }}>{readable(form.prophylaxis)}</strong></li>
                </ul>
              </section>
            </div>

            <div className="panel-grid row-2col even">
              <section className="panel">
                <div className="section-head">
                  <h2>Scoring + incident categorization</h2>
                </div>
                <div style={{ display: "grid", gap: 6, fontSize: 13 }}>
                  <p>Score: <strong>{scoring.score}</strong> · {scoring.category}</p>
                  <p>Incident: <strong>{incident.category}</strong> ({incident.needsExpertInput ? "expert required" : "expert optional"})</p>
                </div>
              </section>

              <section className="panel">
                <div className="section-head">
                  <h2>Risk group + notification</h2>
                </div>
                <div style={{ display: "grid", gap: 6, fontSize: 13 }}>
                  <p>Provisional RG: <strong>{riskGroup.riskGroup}</strong></p>
                  <p>Priority: <strong>{notification.priority}</strong></p>
                  <p style={{ color: "var(--text-muted)" }}>{notification.contextualRecommendation}</p>
                </div>
              </section>
            </div>

            <section className="panel guided-route-panel">
              <p className="guided-route-label">Final route</p>
              <p className="guided-route-value">{route}</p>
            </section>
          </>
        ) : (
          <section className="panel" style={{ color: "var(--text-muted)", fontSize: 13 }}>
            Run the narrative intake to reveal follow-up questions, questionnaire extraction, scoring, risk group, and final route.
          </section>
        )}
      </main>
    </div>
  );
}
