export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
export type Source = "WHO" | "CDC" | "UNODA" | "NTI Bio" | "Unclassified";
export type RiskTier = 1 | 2 | 3 | 4;
export type SourceFilter = "All" | Source;

export type Incident = {
  id: string;
  severity: Severity;
  source: Source;
  agent: string;
  location: string;
  timestamp: string;
  summary: string;
  fullSummary: string;
  actions: string[];
  policyLinks: string[];
};

export type PolicyItem = {
  id: string;
  source: Exclude<Source, "Unclassified">;
  date: string;
  title: string;
  summary: string;
  category: string;
};

export type CountryRisk = {
  country: string;
  lat: number;
  lng: number;
  tier: RiskTier;
  compliance: number;
  activeAgents: string[];
  incidents30d: number;
};

export type Recommendation = {
  id: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  title: string;
  rationale: string;
  source: string;
};

export type ActivePage = "overview" | "risk-assessment" | "policy-feed" | "analytics";
