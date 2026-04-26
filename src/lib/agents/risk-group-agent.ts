import { evaluateRiskGroup } from "@/lib/risk-engine";
import { compactScoringForModel } from "@/lib/inlet-outlet";
import { requestNvidiaJson } from "@/lib/nvidia-llm";
import type { ScoringResult } from "@/lib/types";

export async function runRiskGroupAgent(scoring: ScoringResult) {
  const fallback = evaluateRiskGroup(scoring);

  const llmResult = await requestNvidiaJson<typeof fallback>([
    {
      role: "system",
      content:
        "You are a pathogen risk-group mapping agent. Return ONLY valid JSON with keys: riskGroup (RG1|RG2|RG3|RG4), label (string), explanation (string), allGroupsGuide (array of {id,summary}).",
    },
    {
      role: "user",
      content: `Map this scoring result to provisional risk group placeholder with RG1-4 guide: ${JSON.stringify(compactScoringForModel(scoring))}.`,
    },
  ]);

  if (
    !llmResult ||
    !["RG1", "RG2", "RG3", "RG4"].includes(llmResult.riskGroup) ||
    typeof llmResult.label !== "string" ||
    typeof llmResult.explanation !== "string" ||
    !Array.isArray(llmResult.allGroupsGuide)
  ) {
    return fallback;
  }

  return llmResult;
}
