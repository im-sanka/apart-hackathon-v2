import type {
  IncidentResult,
  NotificationResult,
  QuestionnaireInput,
  RiskGroupResult,
  ScoringResult,
} from "@/lib/types";

async function postJson<TResponse>(url: string, body: unknown, signal?: AbortSignal): Promise<TResponse> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Request failed for ${url}: ${response.status}`);
  }

  return (await response.json()) as TResponse;
}

export async function callIntakeAgent(questionnaire: QuestionnaireInput, signal?: AbortSignal) {
  return postJson<{ facts: Array<{ label: string; value: string }>; followUpQuestions: string[] }>("/api/agents/intake", questionnaire, signal);
}

export async function callScoringAgent(questionnaire: QuestionnaireInput, signal?: AbortSignal) {
  return postJson<ScoringResult>("/api/agents/scoring", questionnaire, signal);
}

export async function callIncidentAgent(questionnaire: QuestionnaireInput, scoring: ScoringResult, signal?: AbortSignal) {
  return postJson<IncidentResult>("/api/agents/incident", { questionnaire, scoring }, signal);
}

export async function callRiskGroupAgent(scoring: ScoringResult, signal?: AbortSignal) {
  return postJson<RiskGroupResult>("/api/agents/risk-group", { scoring }, signal);
}

export async function callNotificationAgent(
  questionnaire: QuestionnaireInput,
  scoring: ScoringResult,
  riskGroup: RiskGroupResult,
  signal?: AbortSignal,
) {
  return postJson<NotificationResult>("/api/agents/notification", { questionnaire, scoring, riskGroup }, signal);
}
