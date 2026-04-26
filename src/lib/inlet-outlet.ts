import type { QuestionnaireInput, RiskGroupResult, ScoringResult } from "@/lib/types";

const BIOSAFETY_KEYWORDS = [
  "pathogen",
  "biosafety",
  "bsl",
  "risk",
  "incident",
  "exposure",
  "spill",
  "airborne",
  "droplet",
  "containment",
  "prophylaxis",
  "sample",
  "clinical",
  "environmental",
  "agent",
  "virus",
  "bacteria",
  "fung",
  "parasite",
  "toxin",
  "aerosol",
  "culture",
  "animal",
  "sharps",
  "lab",
  "rg1",
  "rg2",
  "rg3",
  "rg4",
];

const GREETING_ONLY = /^(hi|hello|hey|test|ok|oke|halo|yo|sup|ping|check)([.!?\s]*)$/i;

export type InletResult = {
  ok: boolean;
  reason?: string;
  cleanedNarrative: string;
};

export function runInletCheck(narrative: string): InletResult {
  const trimmed = narrative.trim();
  if (!trimmed) {
    return { ok: false, reason: "Please add context first (agent, incident, risk, or lab details).", cleanedNarrative: "" };
  }

  if (GREETING_ONLY.test(trimmed)) {
    return {
      ok: false,
      reason: "Input looks like a greeting only. Please include biosafety context before running agents.",
      cleanedNarrative: "",
    };
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length < 8 || trimmed.length < 40) {
    return {
      ok: false,
      reason: "Add more detail so agents can reason (at least objective, hazard, and lab/containment context).",
      cleanedNarrative: "",
    };
  }

  const lower = trimmed.toLowerCase();
  const relevanceHits = BIOSAFETY_KEYWORDS.filter((keyword) => lower.includes(keyword)).length;
  if (relevanceHits < 2) {
    return {
      ok: false,
      reason: "Context seems unrelated to biosafety. Please mention pathogen/lab/incident/risk details.",
      cleanedNarrative: "",
    };
  }

  const lines = narrative
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => {
      const lineLower = line.toLowerCase();
      return line.length >= 10 || BIOSAFETY_KEYWORDS.some((k) => lineLower.includes(k));
    })
    .slice(0, 16);

  const cleanedNarrative = lines.join("\n").slice(0, 2400);
  return { ok: true, cleanedNarrative: cleanedNarrative || trimmed.slice(0, 2400) };
}

export function compactQuestionnaireForModel(input: QuestionnaireInput) {
  return {
    agentName: input.agentName,
    agentType: input.agentType,
    source: input.source,
    transmission: input.transmission,
    severity: input.severity,
    prophylaxis: input.prophylaxis,
    procedures: input.procedures.slice(0, 8),
    scale: input.scale,
    containment: input.containment,
    uncertainty: input.uncertainty,
    incidentSummary: input.incidentSummary.slice(0, 600),
    notes: input.notes.slice(0, 8).map((note) => note.slice(0, 180)),
    labBiosafetyLevel: input.labBiosafetyLevel,
    labPathogenTypes: input.labPathogenTypes.slice(0, 8),
  };
}

export function compactScoringForModel(scoring: ScoringResult) {
  return {
    score: scoring.score,
    category: scoring.category,
    confidence: scoring.confidence,
    rationale: scoring.rationale.slice(0, 8),
  };
}

export function compactRiskGroupForModel(riskGroup: RiskGroupResult) {
  return {
    riskGroup: riskGroup.riskGroup,
    label: riskGroup.label,
    explanation: riskGroup.explanation,
  };
}
