import type {
  CaseFact,
  IncidentResult,
  NotificationResult,
  QuestionnaireInput,
  RiskGroupResult,
  ScoringResult,
} from "./types";

const rgGuide: RiskGroupResult["allGroupsGuide"] = [
  { id: "RG1", summary: "Low individual and community risk. Organisms are unlikely to cause disease in healthy adults." },
  { id: "RG2", summary: "Moderate individual risk, limited community risk. Disease may occur but treatment is usually available." },
  { id: "RG3", summary: "High individual risk, low-to-moderate community risk. Serious disease can occur; additional controls required." },
  { id: "RG4", summary: "High individual and community risk. Severe disease and limited interventions; maximum containment required." },
];

export function readable(value: string) {
  return value.replaceAll("-", " ").replace(/^./, (letter) => letter.toUpperCase());
}

export function extractCaseFacts(input: QuestionnaireInput): CaseFact[] {
  return [
    { label: "Agent / material", value: input.agentName || "Unspecified material" },
    { label: "Agent type", value: readable(input.agentType) },
    { label: "Sample source", value: readable(input.source) },
    { label: "Transmission concern", value: readable(input.transmission) },
    { label: "Human health severity", value: readable(input.severity) },
    { label: "Prophylaxis / treatment", value: readable(input.prophylaxis) },
    {
      label: "Planned procedures",
      value: input.procedures.length ? input.procedures.map(readable).join(", ") : "Routine handling only",
    },
    { label: "Current containment", value: input.containment.toUpperCase() },
    { label: "Information certainty", value: readable(input.uncertainty) },
    { label: "Additional notes", value: input.notes.length ? `${input.notes.length} note(s)` : "None" },
  ];
}

export function evaluateScoring(input: QuestionnaireInput): ScoringResult {
  let score = 0;
  const rationale: string[] = [];

  const add = (points: number, reason: string) => {
    score += points;
    rationale.push(reason);
  };

  if (input.agentType === "virus") add(18, "Viral agent selected: higher containment review baseline.");
  if (input.agentType === "fungus" || input.agentType === "parasite") add(10, "Non-bacterial pathogen class adds complexity.");
  if (input.source === "unknown") add(15, "Unknown source increases uncertainty and screening needs.");
  if (input.source === "environmental") add(8, "Environmental samples may contain mixed or uncharacterized organisms.");
  if (input.transmission === "airborne") add(28, "Airborne transmission is a major escalation factor.");
  if (input.transmission === "vector") add(14, "Vector-borne transmission requires added controls.");
  if (input.severity === "severe") add(26, "Severe disease potential raises provisional risk concerns.");
  if (input.severity === "life-threatening") add(40, "Life-threatening disease potential triggers high-risk handling.");
  if (input.prophylaxis === "limited") add(14, "Limited medical countermeasures increase residual risk.");
  if (input.prophylaxis === "none") add(26, "No known prophylaxis or treatment requires expert review.");
  if (input.scale === "large") add(16, "Large-scale work increases exposure and release consequences.");

  const procedurePoints: Record<string, number> = {
    aerosol: 20,
    culture: 12,
    animals: 18,
    sharps: 8,
    genetic: 14,
  };

  input.procedures.forEach((procedure) => add(procedurePoints[procedure] ?? 0, `${readable(procedure)} adds procedural risk.`));

  const containmentPenalty: Record<string, number> = { bsl1: 18, bsl2: 8, bsl3: -10, bsl4: -18 };
  score += containmentPenalty[input.containment] ?? 0;
  rationale.push(`${input.containment.toUpperCase()} controls adjusted the residual risk score.`);

  const uncertaintyPenalty: Record<string, number> = { low: 0, medium: 12, high: 24 };
  score += uncertaintyPenalty[input.uncertainty] ?? 0;
  if (input.uncertainty !== "low") rationale.push("Incomplete or ambiguous details reduce automated decision confidence.");

  if (!input.agentName.trim()) add(8, "Missing agent name reduced clarity.");
  if (input.notes.length === 0) add(4, "No supporting notes provided for context.");

  const boundedScore = Math.max(0, score);
  const confidence = Math.max(45, Math.min(96, 95 - uncertaintyPenalty[input.uncertainty] - (input.notes.length ? 0 : 6)));
  const category = boundedScore > 60 ? "High" : boundedScore >= 30 ? "Medium" : "Low";

  return { score: boundedScore, category, confidence, rationale };
}

export function evaluateIncident(input: QuestionnaireInput, scoring: ScoringResult): IncidentResult {
  const majorTriggers = [
    scoring.category === "High",
    input.incidentSummary.toLowerCase().includes("exposure"),
    input.incidentSummary.toLowerCase().includes("spill"),
    input.transmission === "airborne",
  ];

  const major = majorTriggers.filter(Boolean).length >= 2;
  return {
    category: major ? "Major" : "Minor",
    needsExpertInput: major || scoring.confidence < 75,
    expertOverrideAllowed: true,
    reasoning: major
      ? "Potential consequence and likelihood indicators crossed escalation threshold; classify as Major pending expert input."
      : "Current indicators suggest controlled impact; classify as Minor unless experts override.",
  };
}

export function evaluateRiskGroup(scoring: ScoringResult): RiskGroupResult {
  const riskGroup = scoring.score > 90 ? "RG4" : scoring.score > 60 ? "RG3" : scoring.score >= 30 ? "RG2" : "RG1";
  const explanation =
    riskGroup === "RG4"
      ? "Placeholder mapping suggests RG4 due to very high risk score and severe consequence profile."
      : riskGroup === "RG3"
        ? "Placeholder mapping suggests RG3 due to high risk score needing advanced containment."
        : riskGroup === "RG2"
          ? "Placeholder mapping suggests RG2 due to moderate risk score with manageable controls."
          : "Placeholder mapping suggests RG1 due to low risk score and routine controls.";

  return { riskGroup, label: `${riskGroup} (provisional placeholder)`, explanation, allGroupsGuide: rgGuide };
}

export function evaluateNotification(input: QuestionnaireInput, scoring: ScoringResult, risk: RiskGroupResult): NotificationResult {
  const priority =
    scoring.score > 90 || risk.riskGroup === "RG4"
      ? "Immediate"
      : scoring.score > 60 || risk.riskGroup === "RG3"
        ? "Urgent"
        : scoring.score >= 30
          ? "Elevated"
          : "Routine";

  const mockAlerts = [
    { tag: "virus", minBsl: "bsl3", text: "WHO alert on RG3 airborne pathogens: review ventilation protocols." },
    { tag: "bacteria", minBsl: "bsl2", text: "CDC advisory for multidrug-resistant bacterial workflows: reinforce waste segregation." },
    { tag: "fungus", minBsl: "bsl2", text: "Regional notice on fungal spore aerosol controls in sample prep." },
  ];

  const bslRank: Record<QuestionnaireInput["labBiosafetyLevel"], number> = { bsl1: 1, bsl2: 2, bsl3: 3, bsl4: 4 };
  const labRank = bslRank[input.labBiosafetyLevel];
  const relevantAlerts = mockAlerts
    .filter((alert) => input.labPathogenTypes.includes(alert.tag) && labRank >= bslRank[alert.minBsl as QuestionnaireInput["labBiosafetyLevel"]])
    .map((alert) => alert.text);

  const contextualRecommendation = relevantAlerts[0]
    ? relevantAlerts[0]
    : `No high-match external alert. Continue ${input.labBiosafetyLevel.toUpperCase()} controls and routine monitoring for ${input.labPathogenTypes.join(", ") || "selected pathogens"}.`;

  return { priority, relevantAlerts, contextualRecommendation };
}

export function getFollowUpQuestions(input: QuestionnaireInput) {
  const questions: string[] = [];
  if (!input.agentName.trim()) questions.push("Can you specify the organism/material identity or nearest known classification?");
  if (input.source === "unknown") questions.push("What is the likely source or collection context of this sample?");
  if (input.transmission === "unknown") questions.push("Do you have evidence for contact, droplet, airborne, or vector transmission?");
  if (input.uncertainty !== "low") questions.push("Which missing documents (SDS, literature, prior incidents) can reduce uncertainty?");
  if (!input.notes.length) questions.push("Please add at least one free-text note about objective, hazards, or assumptions.");
  return questions;
}
