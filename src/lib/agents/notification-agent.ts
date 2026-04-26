import { evaluateNotification } from "@/lib/risk-engine";
import { compactQuestionnaireForModel, compactRiskGroupForModel, compactScoringForModel } from "@/lib/inlet-outlet";
import { requestNvidiaJson } from "@/lib/nvidia-llm";
import type { QuestionnaireInput, RiskGroupResult, ScoringResult } from "@/lib/types";

export async function runNotificationAgent(input: QuestionnaireInput, scoring: ScoringResult, riskGroup: RiskGroupResult) {
  const fallback = evaluateNotification(input, scoring, riskGroup);

  const llmResult = await requestNvidiaJson<typeof fallback>([
    {
      role: "system",
      content:
        "You are a biosafety notification prioritization agent. Return ONLY valid JSON with keys: priority (Routine|Elevated|Urgent|Immediate), relevantAlerts (string[]), contextualRecommendation (string).",
    },
    {
      role: "user",
      content: `Prioritize notification and generate relevant alert filtering by lab context. Questionnaire: ${JSON.stringify(compactQuestionnaireForModel(input))}. Score: ${JSON.stringify(compactScoringForModel(scoring))}. Risk group: ${JSON.stringify(compactRiskGroupForModel(riskGroup))}.`,
    },
  ]);

  if (
    !llmResult ||
    !["Routine", "Elevated", "Urgent", "Immediate"].includes(llmResult.priority) ||
    !Array.isArray(llmResult.relevantAlerts) ||
    typeof llmResult.contextualRecommendation !== "string"
  ) {
    return fallback;
  }

  return llmResult;
}
