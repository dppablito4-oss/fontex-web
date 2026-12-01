import { gradeLevel, gradeOutOfTwenty, universityQuestionCount } from "./assessment-score";
import "./assessments.css";

export function AssessmentScore({ score, total = universityQuestionCount }: { score: number; total?: number }) {
  const level = gradeLevel(score, total);
  return <span className="assessment-score" data-tone={level.tone} style={{ color: level.ink, backgroundColor: level.fill }}>
    <strong>{gradeOutOfTwenty(score, total).toLocaleString("es-PE")}/20</strong> · {level.label}
  </span>;
}
