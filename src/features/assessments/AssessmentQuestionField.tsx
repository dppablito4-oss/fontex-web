import { Card } from "../../components/ui/card";
import type { AssessmentQuestion, StudentAnswer } from "./service";

export function AssessmentQuestionField({ question, index, answer, onAnswer, disabled }: {
  question: AssessmentQuestion;
  index: number;
  answer?: StudentAnswer;
  onAnswer: (value: StudentAnswer) => void;
  disabled: boolean;
}) {
  const prompt = `${index + 1}. ${question.prompt}`;
  if (question.kind === "text") return <Card className="p-5">
    <label className="form-field">
      <span>{prompt}</span>
      <textarea rows={4} maxLength={800} required disabled={disabled} value={typeof answer === "string" ? answer : ""}
        onChange={(event) => onAnswer(event.target.value)} />
    </label>
  </Card>;

  const multiple = question.kind === "multiple";
  const selected = Array.isArray(answer) ? answer : [];
  return <Card className="p-5">
    <fieldset disabled={disabled} className="space-y-3">
      <legend className="mb-3 font-semibold">{prompt}</legend>
      {multiple && <p className="text-sm text-muted-foreground">Marca todas las alternativas que correspondan.</p>}
      {question.options.map((option) => (
        <label key={option} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 has-checked:border-primary has-checked:bg-primary/5">
          <input type={multiple ? "checkbox" : "radio"} className="mt-1" name={`question-${question.position}`} required={!multiple}
            checked={multiple ? selected.includes(option) : answer === option}
            onChange={() => onAnswer(multiple
              ? (selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option])
              : option)} />
          <span className="min-w-0 break-words">{option}</span>
        </label>
      ))}
    </fieldset>
  </Card>;
}
