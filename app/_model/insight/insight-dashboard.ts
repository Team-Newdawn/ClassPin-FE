type Timed = { createdAt: string };
type LectureSpan = { start: number; end: number };

/** DSH-022: from the LIVE start to the recorded end, or to the last question when no end was recorded. */
export function lectureSpan(startedAt: string | null, endedAt: string | null, questions: Timed[]): LectureSpan | null {
  const start = startedAt ? Date.parse(startedAt) : NaN;
  if (!Number.isFinite(start)) return null;
  const ended = endedAt ? Date.parse(endedAt) : NaN;
  const end = Number.isFinite(ended) ? ended : Math.max(start, ...questions.map((question) => Date.parse(question.createdAt)).filter(Number.isFinite));
  return { start, end: Math.max(start, end) };
}
