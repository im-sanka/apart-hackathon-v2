import { runIncidentAgent } from "@/lib/agents/incident-agent";
import type { QuestionnaireInput, ScoringResult } from "@/lib/types";

export const maxDuration = 60;

type IncidentPayload = {
  questionnaire: QuestionnaireInput;
  scoring: ScoringResult;
};

export async function POST(request: Request) {
  const payload = (await request.json()) as IncidentPayload;
  const data = await runIncidentAgent(payload.questionnaire, payload.scoring);
  return Response.json(data);
}
