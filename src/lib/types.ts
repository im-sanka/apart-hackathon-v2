export type Severity = "minimal" | "moderate" | "severe" | "life-threatening";

export type QuestionnaireInput = {
  agentName: string;
  agentType: "bacteria" | "virus" | "fungus" | "parasite" | "toxin";
  source: "clinical" | "environmental" | "food" | "animal" | "unknown";
  transmission: "contact" | "droplet" | "airborne" | "vector" | "unknown";
  severity: Severity;
  prophylaxis: "available" | "limited" | "none" | "unknown";
  procedures: string[];
  scale: "bench" | "pilot" | "large";
  containment: "bsl1" | "bsl2" | "bsl3" | "bsl4";
  uncertainty: "low" | "medium" | "high";
  notes: string[];
  incidentSummary: string;
  labBiosafetyLevel: "bsl1" | "bsl2" | "bsl3" | "bsl4";
  labPathogenTypes: string[];
};

export type CaseFact = {
  label: string;
  value: string;
};

export type ScoringResult = {
  score: number;
  category: "Low" | "Medium" | "High";
  confidence: number;
  rationale: string[];
};

export type IncidentResult = {
  category: "Minor" | "Major";
  needsExpertInput: boolean;
  expertOverrideAllowed: true;
  reasoning: string;
};

export type RiskGroupResult = {
  riskGroup: "RG1" | "RG2" | "RG3" | "RG4";
  label: string;
  explanation: string;
  allGroupsGuide: Array<{ id: "RG1" | "RG2" | "RG3" | "RG4"; summary: string }>;
};

export type NotificationResult = {
  priority: "Routine" | "Elevated" | "Urgent" | "Immediate";
  relevantAlerts: string[];
  contextualRecommendation: string;
};
