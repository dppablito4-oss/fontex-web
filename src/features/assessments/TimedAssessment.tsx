import { ArrowLeft, ArrowRight } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { AssessmentQuestionField } from "./AssessmentQuestionField";
import { maxQuestionDurationMs } from "./assessment-time";
import { assessmentDraftKey, type Draft, restoreDraft } from "./timed-assessment-draft";
import type { AssessmentQuestion, StudentAnswer } from "./service";

function addElapsed(draft: Draft, position: number, start: number): Draft {
  const elapsed = Math.round(Math.max(0, performance.now() - start));
  return {
    ...draft,
    durations: { ...draft.durations, [position]: Math.min(maxQuestionDurationMs, (draft.durations[position] ?? 0) + elapsed) },
  };
}

export function TimedAssessment({ token, version, questions, pending, error, onSubmit }: {
  token: string;
  version: number;
  questions: AssessmentQuestion[];
  pending: boolean;
  error: string;
  onSubmit: (name: string, answers: StudentAnswer[], durations: number[]) => void;
}) {
  const key = assessmentDraftKey(token);
  const [draft, setDraft] = useState(() => restoreDraft(key, version, questions.length));
  const [storageError, setStorageError] = useState(false);
  const [message, setMessage] = useState("");
  const latest = useRef(draft);
  const activeSince = useRef<number | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const focusQuestion = useRef(false);
  const question = questions[draft.index]!;

  function save(next: Draft) {
    latest.current = next;
    setDraft(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      setStorageError(true);
    }
  }

  function checkpoint() {
    const start = activeSince.current;
    activeSince.current = null;
    if (start === null) return latest.current;
    const current = latest.current;
    const position = questions[current.index]!.position;
    return addElapsed(current, position, start);
  }

  useEffect(() => {
    if (!draft.started || pending) return;
    const position = question.position;

    function pause() {
      const start = activeSince.current;
      activeSince.current = null;
      if (start === null) return;
      const next = addElapsed(latest.current, position, start);
      latest.current = next;
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* The current attempt can still be submitted. */ }
    }

    function resume() {
      if (document.visibilityState === "visible") activeSince.current ??= performance.now();
    }

    function visibilityChanged() {
      if (document.visibilityState === "visible") resume();
      else pause();
    }

    resume();
    document.addEventListener("visibilitychange", visibilityChanged);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", resume);
    return () => {
      pause();
      document.removeEventListener("visibilitychange", visibilityChanged);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("pageshow", resume);
    };
  }, [draft.started, key, pending, question.position]);

  useEffect(() => {
    if (focusQuestion.current && draft.started) {
      title.current?.focus();
      focusQuestion.current = false;
    }
  }, [draft.index, draft.started]);

  function navigate(index: number) {
    focusQuestion.current = true;
    save({ ...checkpoint(), index });
    setMessage("");
  }

  function begin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.name.trim()) { setMessage("Escribe tu nombre y apellidos."); return; }
    focusQuestion.current = true;
    save({ ...latest.current, started: true });
    setMessage("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const current = latest.current;
    const answers = questions.map(({ position }) => {
      const answer = current.answers[position];
      return typeof answer === "string" ? answer.trim() : answer ?? [];
    });
    if (!answers[draft.index]?.length) {
      setMessage("Responde esta pregunta para continuar.");
      return;
    }
    if (draft.index < questions.length - 1) {
      navigate(draft.index + 1);
      return;
    }
    const incomplete = answers.findIndex((answer) => !answer.length);
    if (incomplete >= 0) {
      navigate(incomplete);
      setMessage("Completa esta pregunta antes de enviar.");
      return;
    }
    const recorded = checkpoint();
    save(recorded);
    onSubmit(recorded.name.trim(), answers, questions.map(({ position }) => recorded.durations[position] ?? 0));
  }

  if (!draft.started) return <form onSubmit={begin} className="space-y-4">
    <Card className="space-y-4 p-5">
      <h2 className="text-lg font-semibold">Antes de comenzar</h2>
      <label className="form-field"><span>Nombres y apellidos</span>
        <input maxLength={100} autoComplete="name" required value={draft.name}
          onChange={(event) => save({ ...latest.current, name: event.target.value })} />
      </label>
      <p className="text-sm text-muted-foreground">Verás una pregunta a la vez. El tiempo se registra cuando la pregunta está visible. Puedes usar papel para tus cálculos. Usa el mismo nombre en ambas pruebas.</p>
      <p className="text-sm text-muted-foreground">Puedes enviar una sola vez desde este navegador.</p>
      {message && <p role="alert" className="text-error">{message}</p>}
      <Button type="submit">Empezar evaluación</Button>
    </Card>
  </form>;

  return <form onSubmit={submit} className="space-y-4">
    <div className="space-y-2">
      <h2 ref={title} tabIndex={-1} className="text-sm font-semibold">Pregunta {draft.index + 1} de {questions.length}</h2>
      <progress className="h-2 w-full accent-primary" aria-label="Avance de la evaluación" value={draft.index + 1} max={questions.length} />
    </div>
    <AssessmentQuestionField key={question.position} question={question} index={draft.index} disabled={pending}
      answer={draft.answers[question.position]} onAnswer={(value) => {
        const current = latest.current;
        save({ ...current, answers: { ...current.answers, [question.position]: value } });
      }} />
    {storageError && <p role="status" className="text-sm text-muted-foreground">Este navegador no pudo guardar el borrador. Mantén la pestaña abierta hasta el envío.</p>}
    {(message || error) && <p role="alert" className="text-error">{message || error}</p>}
    <div className="flex flex-wrap justify-between gap-2">
      <Button type="button" variant="secondary" disabled={pending || draft.index === 0} onClick={() => navigate(draft.index - 1)}>
        <ArrowLeft className="size-4" aria-hidden /> Anterior
      </Button>
      <Button type="submit" disabled={pending}>{pending ? "Enviando…" : draft.index === questions.length - 1 ? "Enviar respuestas" : <>
        Siguiente <ArrowRight className="size-4" aria-hidden />
      </>}</Button>
    </div>
  </form>;
}
