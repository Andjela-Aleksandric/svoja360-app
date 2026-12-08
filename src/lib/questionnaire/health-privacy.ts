import type { Question, Template } from "./logic";

const privateCodes = new Set([
  "strength_pain", "strength_pain_details", "supplements", "sleep_energy_stress",
  "digestion", "stress_sources", "sleep_hours", "sleep_quality", "woke_rested",
  "recovery_energy", "stress", "mood_motivation",
]);

export function isPrivateAnswer(question: Pick<Question, "code" | "sensitive">) {
  return question.sensitive || privateCodes.has(question.code) || /^(cycle|menstruation|period_symptoms|pms)(_|$)/.test(question.code);
}

export function sharedCoachTemplate(template: Template): Template {
  return {
    ...template,
    sections: template.sections.map((section) => ({
      ...section,
      questions: section.questions.filter((question) => question.type === "file" || !isPrivateAnswer(question)),
    })).filter((section) => section.questions.length > 0),
  };
}
