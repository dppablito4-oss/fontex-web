export const maxQuestionDurationMs = 24 * 60 * 60 * 1000;

export const timeBands = [
  { label: "Hasta 20 %", fill: "#DCFCE7", ink: "#14532D" },
  { label: "Más de 20 hasta 40 %", fill: "#ECFCCB", ink: "#365314" },
  { label: "Más de 40 hasta 60 %", fill: "#FEF3C7", ink: "#78350F" },
  { label: "Más de 60 hasta 80 %", fill: "#FFEDD5", ink: "#7C2D12" },
  { label: "Más de 80 hasta 100 %", fill: "#FEE2E2", ink: "#7F1D1D" },
] as const;

export function timeBand(duration: number | null | undefined, maximum: number | null) {
  if (duration == null || maximum == null) return null;
  return timeBands[Math.min(4, Math.max(0, Math.ceil((maximum ? duration / maximum : 0) * 5) - 1))];
}

export function formatDuration(duration: number) {
  if (duration > 0 && duration < 1000) return "<1 s";
  const seconds = Math.floor(duration / 1000);
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes} min ${seconds % 60} s` : `${seconds} s`;
}

export function medianDuration(sorted: number[]) {
  if (!sorted.length) return null;
  return (sorted[Math.floor(sorted.length / 2)]! + sorted[Math.floor((sorted.length - 1) / 2)]!) / 2;
}

export function summarizeTimes(
  deliveries: ReadonlyArray<{ durations_ms?: Array<number | null> | null }>, questionCount: number,
) {
  return Array.from({ length: questionCount }, (_, index) => {
    const times = deliveries.flatMap(({ durations_ms }) => {
      const duration = durations_ms?.[index];
      return duration == null ? [] : [duration];
    }).sort((first, second) => first - second);
    return {
      count: times.length,
      maximum: times.at(-1) ?? null,
      median: medianDuration(times),
    };
  });
}

export function totalDuration(durations?: Array<number | null> | null) {
  if (!durations?.length || durations.some((duration) => duration === null)) return null;
  return durations.reduce<number>((total, duration) => total + (duration ?? 0), 0);
}
