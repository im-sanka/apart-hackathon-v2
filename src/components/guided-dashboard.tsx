"use client";

import { useMemo, useRef, useState } from "react";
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
import type { IncidentResult, NotificationResult, QuestionnaireInput, RiskGroupResult, ScoringResult } from "@/lib/types";

type IntakeResult = { facts: Array<{ label: string; value: string }>; followUpQuestions: string[] };
type AgentStatus = "idle" | "running" | "done" | "error";

const emptyScoring: ScoringResult = { score: 0, category: "Low", confidence: 45, rationale: [] };
const emptyIncident: IncidentResult = { category: "Minor", needsExpertInput: false, expertOverrideAllowed: true, reasoning: "Run assessment to classify incident." };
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
const emptyNotification: NotificationResult = { priority: "Routine", relevantAlerts: [], contextualRecommendation: "Run assessment to get contextual recommendation." };
const narrativeTemplates = [
  {
    label: "RG3 airborne incident",
    text:
      "Influenza-like virus detected in respiratory samples\nPotential aerosol exposure during centrifugation\nSeverity: severe\nContainment: bsl3\nLab biosafety level: bsl3\nProcedures: aerosol generation, sample transport\nNo prophylaxis confirmed yet\nNeed urgent triage and ventilation protocol review",
  },
  {
    label: "Minor bench spill",
    text:
      "Bacterial culture spill on bench surface in clinical lab\nNo aerosol observed\nSeverity: minimal\nContainment: bsl2\nLab biosafety level: bsl2\nProcedures: decontamination, waste handling\nTreatment available\nTeam requests guidance for minor incident logging",
  },
  {
    label: "Unknown environmental sample",
    text:
      "Unknown pathogen from wastewater surveillance\nSource: environmental\nTransmission unknown\nSeverity: moderate\nContainment currently bsl2, may need escalation\nProcedures: sample transport, PCR testing\nUncertainty high and treatment unknown\nNeed expert input for classification and notification priority",
  },
] as const;

function inferFromNarrative(text: string): QuestionnaireInput {
  const lower = text.toLowerCase();
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  const detect = (list: string[]) => list.some((k) => lower.includes(k));

  return {
    ...initialQuestionnaire,
    agentName: lines[0] ?? "",
    notes: lines,
    incidentSummary: text,
    agentType: detect(["virus", "viral"]) ? "virus" : detect(["fung", "spore"]) ? "fungus" : detect(["parasite"]) ? "parasite" : detect(["toxin"]) ? "toxin" : "bacteria",
    source: detect(["environment", "wastewater", "surface"]) ? "environmental" : detect(["animal"]) ? "animal" : detect(["food"]) ? "food" : detect(["unknown"]) ? "unknown" : "clinical",
    transmission: detect(["airborne", "aerosol"]) ? "airborne" : detect(["vector", "mosquito", "tick"]) ? "vector" : detect(["droplet"]) ? "droplet" : detect(["unknown transmission"]) ? "unknown" : "contact",
    severity: detect(["life-threatening", "fatal"]) ? "life-threatening" : detect(["severe", "critical"]) ? "severe" : detect(["minimal", "mild"]) ? "minimal" : "moderate",
    prophylaxis: detect(["no treatment", "none available", "no prophylaxis"]) ? "none" : detect(["limited treatment", "limited access"]) ? "limited" : detect(["unknown treatment"]) ? "unknown" : "available",
    scale: detect(["large scale", "production scale"]) ? "large" : detect(["pilot"]) ? "pilot" : "bench",
    containment: detect(["bsl4"]) ? "bsl4" : detect(["bsl3"]) ? "bsl3" : detect(["bsl1"]) ? "bsl1" : "bsl2",
    uncertainty: detect(["unknown", "uncertain", "unclear"]) ? "high" : detect(["partial", "incomplete"]) ? "medium" : "low",
    procedures: procedureOptions.filter((p) => lower.includes(p.value) || lower.includes(p.label.toLowerCase())).map((p) => p.value),
    labBiosafetyLevel: detect(["lab bsl4", "facility bsl4"]) ? "bsl4" : detect(["lab bsl3", "facility bsl3"]) ? "bsl3" : detect(["lab bsl1"]) ? "bsl1" : "bsl2",
    labPathogenTypes: labPathogenTypeOptions.filter((item) => lower.includes(item)),
  };
}

export function GuidedDashboard() {
  const abortControllerRef = useRef<AbortController | null>(null);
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

  const resetWorkflowState = () => {
    setHasRun(false);
    setError("");
    setForm(initialQuestionnaire);
    setAgentProgress({
      intake: "idle",
      scoring: "idle",
      incident: "idle",
      riskGroup: "idle",
      notification: "idle",
    });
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
      detail: agentProgress.intake === "done" || hasRun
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
        const runningKey = (Object.keys(current) as Array<keyof typeof current>).find((key) => current[key] === "running");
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
    <main className="relative min-h-screen overflow-hidden bg-[#04060d] text-slate-100">
      <div className="pointer-events-none absolute inset-0 opacity-70">
        <div className="animate-float absolute -left-24 -top-24 h-80 w-80 rounded-full bg-cyan-500/20 blur-3xl" />
        <div className="animate-float absolute right-[-10%] top-[20%] h-96 w-96 rounded-full bg-violet-500/20 blur-3xl [animation-delay:600ms]" />
        <div className="animate-float absolute bottom-[-8%] left-[25%] h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl [animation-delay:1100ms]" />
      </div>

      <section className="relative mx-auto w-full max-w-6xl space-y-6 px-5 py-8 sm:px-8">
        <header className="animate-rise soft-panel rounded-3xl border border-cyan-300/20 bg-[linear-gradient(130deg,rgba(14,25,55,0.88),rgba(17,10,33,0.86))] p-7 shadow-[0_20px_80px_-30px_rgba(34,211,238,0.45)]">
          <p className="inline-flex rounded-full border border-cyan-200/30 bg-cyan-300/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-100">
            Multi-agent biosafety cockpit
          </p>
          <h1 className="mt-3 bg-gradient-to-r from-cyan-100 via-sky-200 to-violet-200 bg-clip-text text-4xl font-black text-transparent sm:text-5xl">
            Guided Biosafety Workflow
          </h1>
          <p className="mt-3 max-w-3xl text-slate-300">No need to fill one-by-one. Open the intake section, type your full context, then run.</p>
        </header>

        <section className="animate-rise soft-panel rounded-3xl border border-white/10 bg-white/[0.05] p-6 shadow-[0_14px_30px_-20px_rgba(0,0,0,0.8)] [animation-delay:90ms]">
          <button type="button" onClick={() => setExpanded((v) => !v)} className="w-full rounded-xl border border-cyan-300/30 bg-cyan-300/10 px-4 py-3 text-left font-semibold text-cyan-100 transition-all duration-300 hover:bg-cyan-300/20">
            {expanded ? "▼" : "▶"} Expand guided intake text section
          </button>

          <div className={`overflow-hidden transition-all duration-500 ${expanded ? "mt-4 max-h-[580px] opacity-100" : "max-h-0 opacity-0"}`}>
            <div className="relative">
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
                rows={12}
                placeholder="Type everything here (incident, pathogen, severity, BSL, procedures, treatment, concerns). One line = one note."
                className="w-full rounded-2xl border border-white/10 bg-[#060b19]/90 px-4 py-3 pr-14 text-white outline-none ring-cyan-300/40 transition placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={loading ? stopWorkflow : runWorkflow}
                disabled={!loading && !narrative.trim()}
                className="absolute bottom-6 right-5 inline-flex h-10 min-w-12 items-center justify-center rounded-xl border border-cyan-300/40 bg-cyan-300/20 px-3 text-base font-bold text-cyan-100 transition hover:bg-cyan-300/30 disabled:cursor-not-allowed disabled:opacity-40"
                title={loading ? "Stop" : "Send"}
              >
                {loading ? "■" : "⏎"}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Use template:</span>
              {narrativeTemplates.map((template) => (
                <button
                  key={template.label}
                  type="button"
                  onClick={() => {
                    setNarrative(template.text);
                    resetWorkflowState();
                  }}
                  className="rounded-lg border border-white/15 bg-slate-900/60 px-2.5 py-1 text-xs text-slate-200 hover:border-cyan-300/30"
                >
                  {template.label}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-400">
              <span className="rounded-lg border border-white/10 px-2 py-1">Detected notes: {form.notes.length}</span>
              <span className="rounded-lg border border-white/10 px-2 py-1">Agent: {readable(form.agentType)}</span>
              <span className="rounded-lg border border-white/10 px-2 py-1">Containment: {form.containment.toUpperCase()}</span>
              <span className="rounded-lg border border-white/10 px-2 py-1">Inlet filter: greeting-only & irrelevant context blocked</span>
            </div>
            {error ? <p className="mt-3 text-sm text-rose-300">{error}</p> : null}
          </div>
        </section>

        <section className="animate-rise soft-panel rounded-3xl border border-white/10 bg-white/[0.05] p-6 [animation-delay:170ms]">
          <h2 className="mb-4 text-xl font-bold">Agents progress</h2>

          <div className="space-y-0 rounded-xl border border-cyan-300/20 bg-slate-900/55 p-3">
            {expandedRows.map((row, index) => {
              const connectorActive = index < expandedRows.length - 1 && expandedRows[index + 1].status !== "idle";
              const reached = row.status !== "idle" || hasRun;
              return (
                <div key={row.label} className="relative flex gap-3 pb-3 last:pb-0">
                  {/* dot + vertical connector */}
                  <div className="relative flex flex-col items-center">
                    <span
                      className={`relative z-10 mt-1 h-2.5 w-2.5 flex-shrink-0 rounded-full ${
                        row.status === "running"
                          ? "animate-checkpoint-pulse bg-cyan-200"
                          : row.status === "done"
                            ? "bg-emerald-200"
                            : row.status === "error"
                              ? "bg-rose-200"
                              : "bg-slate-500"
                      }`}
                    />
                    {index < expandedRows.length - 1 ? (
                      <span className="absolute top-[14px] left-1/2 -translate-x-1/2 w-[2px] -bottom-3 rounded-full bg-white/10">
                        <span
                          className={`block h-full w-full origin-top rounded-full bg-gradient-to-b from-cyan-300 to-emerald-300 transition-transform duration-700 ${
                            connectorActive ? "animate-line-flow scale-y-100" : "scale-y-0"
                          }`}
                        />
                      </span>
                    ) : null}
                  </div>

                  {/* label + detail side by side */}
                  <div className="flex min-w-0 flex-1 gap-3 pb-1">
                    <div className="w-28 flex-shrink-0">
                      <p className="text-sm font-semibold text-cyan-200">{row.label}</p>
                      <p className="text-[11px] uppercase tracking-wide text-slate-400">{row.status}</p>
                    </div>
                    <div
                      className={`flex-1 rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm transition-all duration-500 hover:border-cyan-300/30 ${
                        reached ? "translate-y-0 opacity-100" : "translate-y-1 opacity-70"
                      }`}
                      style={{ transitionDelay: `${index * 45}ms` }}
                    >
                      <p className="leading-relaxed text-slate-300">{row.detail}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {hasRun ? (
          <>
            <section className="animate-rise grid gap-6 lg:grid-cols-2 [animation-delay:230ms]">
              <Panel title="Detected follow-up">
                {intake.followUpQuestions.length ? (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-cyan-300/20 bg-cyan-300/10 p-4">
                      {intake.followUpQuestions[followIndex]}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setFollowIndex((current) => (current - 1 + intake.followUpQuestions.length) % intake.followUpQuestions.length)}
                        className="rounded-lg border border-white/15 bg-slate-900/60 px-3 py-1 text-xs font-semibold text-slate-200 hover:border-cyan-300/30"
                      >
                        Previous
                      </button>
                      <p className="text-xs text-slate-400">
                        {followIndex + 1} / {intake.followUpQuestions.length}
                      </p>
                      <button
                        type="button"
                        onClick={() => setFollowIndex((current) => (current + 1) % intake.followUpQuestions.length)}
                        className="rounded-lg border border-white/15 bg-slate-900/60 px-3 py-1 text-xs font-semibold text-slate-200 hover:border-cyan-300/30"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-400">No follow-up detected for this run.</p>
                )}
              </Panel>

              <Panel title="Questionnaire responses (auto-inferred)">
                <ul className="grid gap-2 text-sm text-slate-300">
                  <li>Agent type: <strong>{readable(form.agentType)}</strong></li>
                  <li>Source: <strong>{readable(form.source)}</strong></li>
                  <li>Transmission: <strong>{readable(form.transmission)}</strong></li>
                  <li>Severity: <strong>{readable(form.severity)}</strong></li>
                  <li>Prophylaxis: <strong>{readable(form.prophylaxis)}</strong></li>
                </ul>
              </Panel>
            </section>

            <section className="animate-rise grid gap-6 lg:grid-cols-2 [animation-delay:280ms]">
              <Panel title="Scoring + incident categorization">
                <p>Score: <strong>{scoring.score}</strong> · {scoring.category}</p>
                <p>Incident: <strong>{incident.category}</strong> ({incident.needsExpertInput ? "expert required" : "expert optional"})</p>
              </Panel>
              <Panel title="Risk group + notification">
                <p>Provisional RG: <strong>{riskGroup.riskGroup}</strong></p>
                <p>Priority: <strong>{notification.priority}</strong></p>
                <p className="text-slate-400">{notification.contextualRecommendation}</p>
              </Panel>
            </section>

            <section className="animate-rise rounded-3xl border border-cyan-300/20 bg-cyan-300/10 p-6 [animation-delay:330ms]">
              <p className="text-sm uppercase tracking-[0.2em] text-cyan-100">Final route</p>
              <p className="mt-2 text-3xl font-black">{route}</p>
            </section>
          </>
        ) : (
          <section className="animate-rise soft-panel rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-slate-400 [animation-delay:220ms]">
            Run the narrative intake to reveal follow-up questions, questionnaire extraction, scoring, risk group, and final route.
          </section>
        )}
      </section>
    </main>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.06] p-6">
      <h2 className="text-xl font-bold">{title}</h2>
      <div className="mt-3 space-y-2">{children}</div>
    </section>
  );
}
