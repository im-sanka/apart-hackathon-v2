import { runIncidentAgent } from "@/lib/agents/incident-agent";
import { runIntakeAgent } from "@/lib/agents/intake-agent";
import { runNotificationAgent } from "@/lib/agents/notification-agent";
import { runRiskGroupAgent } from "@/lib/agents/risk-group-agent";
import { runScoringAgent } from "@/lib/agents/scoring-agent";
import type { QuestionnaireInput } from "@/lib/types";

export async function runFullWorkflow(input: QuestionnaireInput) {
  const intake = await runIntakeAgent(input);
  const scoring = await runScoringAgent(input);
  const incident = await runIncidentAgent(input, scoring);
  const riskGroup = await runRiskGroupAgent(scoring);
  const notification = await runNotificationAgent(input, scoring, riskGroup);

  return {
    intake,
    scoring,
    incident,
    riskGroup,
    notification,
    finalRoute: scoring.confidence >= 75 && scoring.category !== "High" && !["RG3", "RG4"].includes(riskGroup.riskGroup)
      ? "Output AI"
      : "Expert Review",
  };
}
