import { runScoringAgent } from "@/lib/agents/scoring-agent";
import type { QuestionnaireInput } from "@/lib/types";

export const maxDuration = 60;

export async function POST(request: Request) {
  const payload = (await request.json()) as QuestionnaireInput;
  const data = await runScoringAgent(payload);
  return Response.json(data);
}
