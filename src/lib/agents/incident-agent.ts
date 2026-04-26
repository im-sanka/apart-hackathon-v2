import { evaluateIncident } from "@/lib/risk-engine";
import { compactQuestionnaireForModel, compactScoringForModel } from "@/lib/inlet-outlet";
import { requestNvidiaJson } from "@/lib/nvidia-llm";
import type { QuestionnaireInput, ScoringResult } from "@/lib/types";

export async function runIncidentAgent(input: QuestionnaireInput, scoring: ScoringResult) {
  const fallback = evaluateIncident(input, scoring);

  const llmResult = await requestNvidiaJson<typeof fallback>([
    {
      role: "system",
      content:
        "You are an incident categorization biosafety agent. Return ONLY valid JSON with keys: category (Minor|Major), needsExpertInput (boolean), expertOverrideAllowed (true), reasoning (string).",
    },
    {
      role: "user",
      content: `Classify this case incident severity. Questionnaire: ${JSON.stringify(compactQuestionnaireForModel(input))}. Score context: ${JSON.stringify(compactScoringForModel(scoring))}.`,
    },
  ]);

  if (
    !llmResult ||
    (llmResult.category !== "Minor" && llmResult.category !== "Major") ||
    typeof llmResult.needsExpertInput !== "boolean" ||
    typeof llmResult.reasoning !== "string"
  ) {
    return fallback;
  }

  return { ...llmResult, expertOverrideAllowed: true };
}
