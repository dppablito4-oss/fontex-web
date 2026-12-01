import { createPortal } from "react-dom";
import { type AssessmentCode, type AssessmentDetail, assessmentKindLabel, deliveryDate } from "./service";
import { AssessmentDiagnosticLevel, AssessmentScore } from "./AssessmentScore";
import { TimeCell } from "./AssessmentTimingResults";
import { formatDuration, summarizeTimes, totalDuration } from "./assessment-time";
import "./assessments.css";

export function AssessmentSheet({ form, entry, answers, printOnly }: {
  form: AssessmentDetail;
  entry: AssessmentCode;
  answers: string[];
  printOnly?: boolean;
}) {
  const times = summarizeTimes(form.codes, form.questions.length);
  const total = totalDuration(entry.durations_ms);
  const sheet = <article className={printOnly ? "assessment-print-sheet" : "assessment-response"}>
    <header>
      <p>{assessmentKindLabel[form.kind]} · Fontex</p>
      <h3>{form.title}</h3>
      <p><strong>Estudiante </strong>{entry.student_name}</p>
      {entry.submitted_at && <p><strong>Entrega </strong>{deliveryDate(entry.submitted_at)}</p>}
      {entry.score != null && <p><AssessmentScore score={entry.score} total={form.score_max ?? undefined} /></p>}
      {entry.diagnostic_level != null && <p><AssessmentDiagnosticLevel level={entry.diagnostic_level} /></p>}
      {total !== null && <p><strong>Tiempo total </strong>{formatDuration(total)}</p>}
    </header>
    <ol>
      {form.questions.map((question, index) => <li key={question.position}>
        <p><strong>{question.prompt}</strong></p>
        <p className="assessment-answer">{answers[index]}</p>
        {entry.durations_ms?.[index] != null && <TimeCell duration={entry.durations_ms[index]} maximum={times[index]?.maximum ?? null} />}
      </li>)}
    </ol>
  </article>;

  return printOnly ? createPortal(sheet, document.body) : sheet;
}
