import { formatDuration, summarizeTimes, timeBand, timeBands } from "./assessment-time";
import type { AssessmentCode, AssessmentDetail } from "./service";

export function TimeCell({ duration, maximum }: { duration?: number | null; maximum: number | null }) {
  const band = timeBand(duration, maximum);
  if (duration == null || !band) return <span className="text-muted-foreground">Sin registro</span>;
  return <span className="assessment-score whitespace-nowrap tabular-nums" title={band.label + " del máximo de la pregunta"}
    style={{ color: band.ink, backgroundColor: band.fill }}>
    {formatDuration(duration)}
  </span>;
}

export function AssessmentTimingResults({ form, deliveries }: { form: AssessmentDetail; deliveries: AssessmentCode[] }) {
  if (form.kind === "survey") return null;
  const stats = summarizeTimes(deliveries, form.questions.length);
  const hasTimes = stats.some(({ count }) => count > 0);

  return <section className="space-y-3" aria-labelledby="assessment-questions-report">
    <h4 id="assessment-questions-report" className="text-base font-semibold">Resultados por pregunta</h4>
    {!hasTimes && !form.graded ? <p className="text-sm text-muted-foreground">Los tiempos aparecerán con la primera entrega cronometrada.</p> : <>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead className="bg-subtle/60"><tr>
            <th scope="col" className="p-3">Pregunta</th>
            {form.graded && <th scope="col" className="px-3 py-2">Aciertos</th>}
            <th scope="col" className="px-3 py-2">Mediana</th>
            <th scope="col" className="px-3 py-2">Máximo</th>
          </tr></thead>
          <tbody>{form.questions.map((question, index) => {
            const { count, maximum, median } = stats[index]!;
            const result = form.question_results?.[index];
            return <tr className="border-t border-border" key={question.position}>
              <th scope="row" className="p-3 font-medium">{index + 1}. {question.prompt}</th>
              {form.graded && <td className="whitespace-nowrap px-3 py-2">{result?.answered ? `${result.correct}/${result.answered}` : "—"}</td>}
              <td className="whitespace-nowrap px-3 py-2">
                {median === null ? "—" : <><TimeCell duration={median} maximum={maximum} /><small className="ml-2 text-muted-foreground">n={count}</small></>}
              </td>
              <td className="whitespace-nowrap px-3 py-2"><TimeCell duration={maximum} maximum={maximum} /></td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      {hasTimes && <>
        <p className="text-sm text-muted-foreground">Cada color indica una proporción del máximo de su pregunta en este grupo. Para comparar pretest y postest, usa los tiempos en segundos o minutos.</p>
        <ul className="flex flex-wrap gap-2" aria-label="Escala de tiempo">
          {timeBands.map(({ label, fill, ink }) => <li key={label}
            className="assessment-score whitespace-nowrap" style={{ color: ink, backgroundColor: fill }}>{label}</li>)}
        </ul>
      </>}
    </>}
  </section>;
}
