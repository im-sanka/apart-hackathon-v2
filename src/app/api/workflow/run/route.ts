import { runFullWorkflow } from "@/lib/workflow";
import type { QuestionnaireInput } from "@/lib/types";

export async function POST(request: Request) {
  const payload = (await request.json()) as QuestionnaireInput;
  const data = await runFullWorkflow(payload);
  return Response.json(data);
}
