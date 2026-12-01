import type { DiagnosticLevel } from "./service";

export const universityQuestionCount = 10;
export const universityTechnicalCount = 6;
export const assessmentSections = ["Análisis de situaciones", "Uso educativo"] as const;

const levels = [
  { max: 2, label: "Inicial", tone: "red", fill: "#FEE2E2", ink: "#991B1B" },
  { max: 4, label: "Básico", tone: "orange", fill: "#FFEDD5", ink: "#9A3412" },
  { max: 6, label: "En desarrollo", tone: "yellow", fill: "#FEF3C7", ink: "#854D0E" },
  { max: 8, label: "Competente", tone: "blue", fill: "#DBEAFE", ink: "#1E40AF" },
  { max: 10, label: "Avanzado", tone: "green", fill: "#DCFCE7", ink: "#166534" },
] as const;

export function assessmentLevel(score: number) {
  return levels.find((level) => score <= level.max) ?? levels[4];
}

export function gradeOutOfTwenty(correct: number, total: number) {
  return Math.round(correct * 2000 / total) / 100;
}

export function gradeLevel(correct: number, total: number) {
  return assessmentLevel(correct * universityQuestionCount / total);
}
const diagnosticLabels: Record<DiagnosticLevel, string> = {
  1: "Muy bajo", 2: "Bajo", 3: "Medio", 4: "Alto", 5: "Muy alto",
};

export function diagnosticLevelStyle(level: DiagnosticLevel) {
  const { tone, fill, ink } = levels[level - 1]!;
  return { label: diagnosticLabels[level], tone, fill, ink };
}
