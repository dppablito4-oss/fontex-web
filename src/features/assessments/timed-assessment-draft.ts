import { z } from "zod";
import { maxQuestionDurationMs } from "./assessment-time";

const draftSchema = z.object({
  version: z.number(),
  name: z.string().max(100),
  index: z.number().int().nonnegative(),
  started: z.boolean(),
  answers: z.record(z.string(), z.union([z.string().max(800), z.array(z.string()).max(8)])),
  durations: z.record(z.string(), z.number().int().min(0).max(maxQuestionDurationMs)),
});
export type Draft = z.infer<typeof draftSchema>;

export function restoreDraft(key: string, version: number, count: number): Draft {
  try {
    const saved = draftSchema.safeParse(JSON.parse(localStorage.getItem(key) ?? "null"));
    if (saved.success && saved.data.version === version && saved.data.index < count) return saved.data;
  } catch {
    // A damaged or unavailable draft should not prevent opening the evaluation.
  }
  return { version, name: "", index: 0, started: false, answers: {}, durations: {} };
}

export function assessmentDraftKey(token: string) {
  return `fontex-assessment-draft:${token}`;
}

export function clearAssessmentDraft(token: string) {
  try { localStorage.removeItem(assessmentDraftKey(token)); } catch { /* The receipt is already confirmed. */ }
}
