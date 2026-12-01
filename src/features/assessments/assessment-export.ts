import type { SheetData } from "write-excel-file/browser";
import { type AssessmentDetail, assessmentKindLabel } from "./service";
import { diagnosticLevelStyle, gradeLevel, gradeOutOfTwenty, universityQuestionCount } from "./assessment-score";
import { summarizeTimes, timeBand, totalDuration } from "./assessment-time";

function textCell(value: string) {
  return { type: String, value, wrap: true, alignVertical: "top" as const };
}

export function assessmentWorkbookSheets(
  form: AssessmentDetail,
  answers: ReadonlyMap<string, string[]>,
) {
  const diagnostic = form.kind === "diagnostic";
  const heading = ["Estudiante", "Fecha de entrega (UTC)",
    ...(form.graded ? ["Nota /20", "Nivel"] : []),
    ...(diagnostic ? ["Nivel de familiaridad y uso"] : []),
    ...form.questions.map((question, index) => `${index + 1}. ${question.prompt}`),
  ];
  const scoreMax = form.score_max ?? universityQuestionCount;
  const data: SheetData = [heading.map((label) => ({ ...textCell(label), fontWeight: "bold" }))];

  for (const item of form.codes) {
    const values = answers.get(item.code);
    if (!item.student_name || !item.submitted_at || !values) continue;
    const level = item.score == null ? null : gradeLevel(item.score, scoreMax);
    const grade = item.score != null && level
      ? [{ type: Number, value: gradeOutOfTwenty(item.score, scoreMax) }, {
        ...textCell(level.label), textColor: level.ink, backgroundColor: level.fill,
      }]
      : [null, null];
    const diagnosticLevel = item.diagnostic_level == null ? null : diagnosticLevelStyle(item.diagnostic_level);
    const diagnosticCell = diagnosticLevel ? {
      ...textCell(`Nivel ${item.diagnostic_level}/5 · ${diagnosticLevel.label}`),
      textColor: diagnosticLevel.ink, backgroundColor: diagnosticLevel.fill,
    } : null;
    data.push([
      textCell(item.student_name),
      { type: Date, value: new Date(item.submitted_at), format: "yyyy-mm-dd hh:mm:ss" },
      ...(form.graded ? grade : []),
      ...(diagnostic ? [diagnosticCell] : []),
      ...values.map(textCell),
    ]);
  }
  const stats = summarizeTimes(form.codes, form.questions.length);
  const timeData: SheetData = [
    ["Estudiante", "Tiempo activo total (s)", ...form.questions.map((_, index) => `P${index + 1} (s)`)],
    ["Máximo por pregunta", null, ...stats.map(({ maximum }) => maximum === null ? null : maximum / 1000)],
    ["Mediana por pregunta", null, ...stats.map(({ median }) => median === null ? null : median / 1000)],
  ];
  for (const item of form.codes) {
    if (!item.student_name || !item.submitted_at) continue;
    const total = totalDuration(item.durations_ms);
    timeData.push([textCell(item.student_name), total === null ? null : total / 1000, ...stats.map(({ maximum }, index) => {
      const time = item.durations_ms?.[index];
      const band = timeBand(time, maximum);
      return time == null || !band ? null : { type: Number, value: time / 1000, backgroundColor: band.fill, textColor: band.ink };
    })]);
  }
  return [
    {
      data, sheet: "Respuestas", stickyRowsCount: 1,
      columns: [{ width: 32 }, { width: 26 }, ...(form.graded ? [{ width: 14 }, { width: 20 }] : []),
        ...(diagnostic ? [{ width: 30 }] : []),
        ...form.questions.map(() => ({ width: 44 }))],
    },
    ...(form.kind === "pretest" || form.kind === "posttest" ? [{
      sheet: "Tiempos", data: timeData, stickyRowsCount: 1,
      columns: [{ width: 32 }, { width: 26 }, ...form.questions.map(() => ({ width: 14 }))],
    }] : []),
    {
      sheet: "Evaluación", columns: [{ width: 24 }, { width: 72 }],
      data: [
        ["Título", textCell(form.title)],
        ["Tipo", assessmentKindLabel[form.kind]],
        ["Indicaciones", textCell(form.description)],
      ] satisfies SheetData,
    },
  ];
}

export async function downloadAssessmentWorkbook(form: AssessmentDetail, answers: ReadonlyMap<string, string[]>) {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  const name = form.title.replace(/[<>:"/\\|?*]/g, "-").slice(0, 80);
  await writeExcelFile(assessmentWorkbookSheets(form, answers)).toFile(`${name}.xlsx`);
}
