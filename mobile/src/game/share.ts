function formatDuration(milliseconds: number) {
  const total = Math.floor(milliseconds / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
    : `${minutes}:${seconds}`;
}

export type ShareInput = {
  dateLabel: string;
  status: 'won' | 'lost';
  completion: number;
  clicks: number;
  timeMs?: number | null;
  efficiency?: number | null;
  streak?: number | null;
  difficulty?: string | null;
  url: string;
};

// Recreated from the web client so result shares carry the same details.
export function buildShareText(input: ShareInput): string {
  const title = `Sweeple · ${input.dateLabel}${input.difficulty ? ` (${input.difficulty})` : ''}`;
  const result = input.status === 'won'
    ? `✅ Solved · ${input.completion}% cleared`
    : `💥 Not solved · ${input.completion}% cleared`;
  const details = [
    input.timeMs !== null && input.timeMs !== undefined ? `⏱ ${formatDuration(input.timeMs)}` : null,
    `🖱 ${input.clicks} ${input.clicks === 1 ? 'click' : 'clicks'}`,
    input.status === 'won' && input.efficiency ? `${input.efficiency}% efficiency` : null,
  ].filter(Boolean).join(' · ');
  const lines = [title, result, details];
  if (input.streak && input.streak > 0) lines.push(`🔥 ${input.streak}-day streak`);
  lines.push(input.url);
  return lines.join('\n');
}

export function shareUrl(seed: string, origin: string) {
  return `${origin.replace(/\/+$/, '')}/archive/${encodeURIComponent(seed)}`;
}
