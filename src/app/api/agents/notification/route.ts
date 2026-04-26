import { runNotificationAgent } from "@/lib/agents/notification-agent";
import type { QuestionnaireInput, RiskGroupResult, ScoringResult } from "@/lib/types";

export const maxDuration = 60;

type NotificationPayload = {
  questionnaire: QuestionnaireInput;
  scoring: ScoringResult;
  riskGroup: RiskGroupResult;
};

export async function POST(request: Request) {
  const payload = (await request.json()) as NotificationPayload;
  const data = await runNotificationAgent(payload.questionnaire, payload.scoring, payload.riskGroup);
  return Response.json(data);
}
