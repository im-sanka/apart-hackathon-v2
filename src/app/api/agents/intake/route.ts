import { runIntakeAgent } from "@/lib/agents/intake-agent";
import type { QuestionnaireInput } from "@/lib/types";

export async function POST(request: Request) {
  const payload = (await request.json()) as QuestionnaireInput;
  const data = await runIntakeAgent(payload);
  return Response.json(data);
}
