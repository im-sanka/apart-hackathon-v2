import type { QuestionnaireInput } from "@/lib/types";

export const procedureOptions = [
  { value: "aerosol", label: "Aerosol-generating step" },
  { value: "culture", label: "Culture / propagation" },
  { value: "animals", label: "Animal work" },
  { value: "sharps", label: "Sharps or splash risk" },
  { value: "genetic", label: "Genetic modification" },
];

export const initialQuestionnaire: QuestionnaireInput = {
  agentName: "",
  agentType: "bacteria",
  source: "clinical",
  transmission: "contact",
  severity: "moderate",
  prophylaxis: "available",
  procedures: [],
  scale: "bench",
  containment: "bsl2",
  uncertainty: "low",
  notes: [],
  incidentSummary: "",
  labBiosafetyLevel: "bsl2",
  labPathogenTypes: ["bacteria"],
};

export const labPathogenTypeOptions = ["bacteria", "virus", "fungus", "parasite", "toxin"];
