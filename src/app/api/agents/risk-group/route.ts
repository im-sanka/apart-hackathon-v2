import { runRiskGroupAgent } from "@/lib/agents/risk-group-agent";
import type { ScoringResult } from "@/lib/types";

type RiskPayload = {
  scoring: ScoringResult;
};

export async function POST(request: Request) {
  const payload = (await request.json()) as RiskPayload;
  const data = await runRiskGroupAgent(payload.scoring);
  return Response.json(data);
}
