import { evaluateScoring } from "@/lib/risk-engine";
import { compactQuestionnaireForModel } from "@/lib/inlet-outlet";
import { requestNvidiaJson } from "@/lib/nvidia-llm";
import type { QuestionnaireInput } from "@/lib/types";

export async function runScoringAgent(input: QuestionnaireInput) {
  const fallback = evaluateScoring(input);

  const llmResult = await requestNvidiaJson<typeof fallback>([
    {
      role: "system",
      content:
        "You are a biosafety scoring agent. Return ONLY valid JSON with keys: score (number), category (Low|Medium|High), confidence (number), rationale (string array).",
    },
    {
      role: "user",
      content: `Assess this questionnaire and produce scoring JSON: ${JSON.stringify(compactQuestionnaireForModel(input))}`,
    },
  ]);

  if (
    !llmResult ||
    typeof llmResult.score !== "number" ||
    typeof llmResult.confidence !== "number" ||
    !Array.isArray(llmResult.rationale)
  ) {
    return fallback;
  }

  return llmResult;
}
