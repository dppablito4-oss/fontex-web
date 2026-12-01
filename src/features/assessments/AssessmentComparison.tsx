import { useState } from "react";
import { Button } from "../../components/ui/button";
import { gradeOutOfTwenty, universityQuestionCount } from "./assessment-score";
import { formatDuration, medianDuration, totalDuration } from "./assessment-time";
import { type AssessmentCode, type AssessmentDetail, type AssessmentSummary, assessmentPageSize, getAssessment, listAssessments } from "./service";

function byName(form: AssessmentDetail) {
  const records = new Map<string, AssessmentCode | null>();
  for (const entry of form.codes) {
    if (!entry.submitted_at || !entry.student_name) continue;
    const name = entry.student_name.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("es-PE");
    records.set(name, records.has(name) ? null : entry);
  }
  return records;
}

function compare(pre: AssessmentDetail, post: AssessmentDetail) {
  const baseline = byName(pre);
  const followUp = byName(post);
  const scores: { before: number; after: number }[] = [];
  const times: { before: number; after: number }[] = [];
  let matched = 0;
  for (const [name, after] of followUp) {
    const before = baseline.get(name);
    if (!before || !after) continue;
    matched++;
    if (before.score != null && after.score != null) {
      scores.push({
        before: gradeOutOfTwenty(before.score, pre.score_max ?? universityQuestionCount),
        after: gradeOutOfTwenty(after.score, post.score_max ?? universityQuestionCount),
      });
    }
    const first = totalDuration(before.durations_ms);
    const second = totalDuration(after.durations_ms);
    if (first !== null && second !== null) times.push({ before: first, after: second });
  }
  return { matched, scores, times };
}

function average(scores: number[]) {
  return (scores.reduce((sum, score) => sum + score, 0) / scores.length).toLocaleString("es-PE", { maximumFractionDigits: 2 }) + "/20";
}

function timeMedian(times: number[]) {
  const median = medianDuration(times.sort((first, second) => first - second));
  return median === null ? "—" : formatDuration(median);
}

export function AssessmentComparison({ posttest }: { posttest: AssessmentDetail }) {
  const [options, setOptions] = useState<AssessmentSummary[] | null>(null);
  const [selected, setSelected] = useState("");
  const [pretest, setPretest] = useState<AssessmentDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const result = pretest && compare(pretest, posttest);

  async function loadOptions() {
    setLoading(true);
    setError("");
    try {
      const choices: AssessmentSummary[] = [];
      let offset = 0;
      let more = true;
      while (more) {
        const page = await listAssessments(offset);
        choices.push(...page.forms.filter((form) => form.kind === "pretest"));
        more = page.hasMore;
        offset += assessmentPageSize;
      }
      setOptions(choices);
    } catch {
      setError("No se pudo cargar la lista de pretest. Vuelve a intentar.");
    } finally {
      setLoading(false);
    }
  }

  async function showComparison() {
    setLoading(true);
    setError("");
    try {
      setPretest(await getAssessment(selected));
    } catch {
      setError("No se pudo abrir el pretest. Vuelve a intentar.");
    } finally {
      setLoading(false);
    }
  }

  return <section className="space-y-3 rounded-xl border border-border p-4">
    <h4 className="font-semibold">Comparar antes y después</h4>
    {options === null ? <Button variant="secondary" size="sm" disabled={loading} onClick={() => void loadOptions()}>
      {loading ? "Cargando…" : "Elegir pretest"}
    </Button> : options.length ? <>
      <p className="text-sm text-muted-foreground">Elige el pretest del mismo tema y grupo. Las entregas se emparejan por nombre completo. Se omiten los nombres repetidos en cualquiera de las pruebas.</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="form-field min-w-48 flex-1"><span>Pretest para comparar</span>
          <select disabled={loading} value={selected} onChange={(event) => {
            setSelected(event.target.value);
            setPretest(null);
            setError("");
          }}>
            <option value="">Selecciona un pretest</option>
            {options.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
          </select>
        </label>
        <Button variant="secondary" disabled={loading || !selected} onClick={() => void showComparison()}>{loading ? "Comparando…" : "Comparar"}</Button>
      </div>
    </> : <p className="text-sm text-muted-foreground">Todavía no hay pretest publicados en tu cuenta.</p>}
    {error && <p role="alert" className="text-error">{error}</p>}
    {result && <div className="space-y-2" aria-live="polite">
      <p className="text-sm font-medium">{result.matched ? `${result.matched} participantes con entrega en ambas pruebas` : "No se encontraron participantes con entregas en ambas pruebas."}</p>
      {!!result.scores.length && <p className="text-sm">Nota promedio (n={result.scores.length}) <strong>{average(result.scores.map((score) => score.before))} → {average(result.scores.map((score) => score.after))}</strong></p>}
      {!!result.times.length && <p className="text-sm">Mediana del tiempo total (n={result.times.length}) <strong>{timeMedian(result.times.map((time) => time.before))} → {timeMedian(result.times.map((time) => time.after))}</strong></p>}
    </div>}
  </section>;
}
