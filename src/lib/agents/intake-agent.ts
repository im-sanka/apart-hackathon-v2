import { extractCaseFacts, getFollowUpQuestions } from "@/lib/risk-engine";
import { compactQuestionnaireForModel } from "@/lib/inlet-outlet";
import { requestNvidiaJson } from "@/lib/nvidia-llm";
import type { QuestionnaireInput } from "@/lib/types";

export async function runIntakeAgent(input: QuestionnaireInput) {
  const fallback = {
    facts: extractCaseFacts(input),
    followUpQuestions: getFollowUpQuestions(input),
  };

  const llmResult = await requestNvidiaJson<typeof fallback>([
    {
      role: "system",
      content:
        "You are a biosafety intake agent. Return ONLY valid JSON with keys: facts (array of {label,value}) and followUpQuestions (array of strings). No markdown.",
    },
    {
      role: "user",
      content: `Create intake summary from this questionnaire: ${JSON.stringify(compactQuestionnaireForModel(input))}`,
    },
  ]);

  if (!llmResult || !Array.isArray(llmResult.facts) || !Array.isArray(llmResult.followUpQuestions)) {
    return fallback;
  }

  return {
    facts: llmResult.facts,
    followUpQuestions: llmResult.followUpQuestions,
  };
}
