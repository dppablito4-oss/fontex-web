import { diagnosticLevelStyle, gradeLevel, gradeOutOfTwenty, universityQuestionCount } from "./assessment-score";
import type { DiagnosticLevel } from "./service";
import "./assessments.css";

export function AssessmentScore({ score, total = universityQuestionCount }: { score: number; total?: number }) {
  const level = gradeLevel(score, total);
  return <span className="assessment-score" data-tone={level.tone} style={{ color: level.ink, backgroundColor: level.fill }}>
    <strong>{gradeOutOfTwenty(score, total).toLocaleString("es-PE")}/20</strong> · {level.label}
  </span>;
}

export function AssessmentDiagnosticLevel({ level }: { level: DiagnosticLevel }) {
  const { label, tone, ink, fill } = diagnosticLevelStyle(level);
  return <span className="assessment-score" data-tone={tone} style={{ color: ink, backgroundColor: fill }}>
    <strong>Nivel {level}/5</strong> · {label}
  </span>;
}
