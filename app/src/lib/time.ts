/** "방금", "N분 전", "N시간 전", "어제", "N일 전" */
export function relative(iso: string, now: Date = new Date()): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, Math.round((now.getTime() - t) / 1000));
  if (s < 60) return '방금';
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  if (s < 86_400) return `${Math.floor(s / 3600)}시간 전`;
  const d = Math.floor(s / 86_400);
  return d === 1 ? '어제' : `${d}일 전`;
}

const WD = '일월화수목금토';
/** '2026-11-27' → '11월 27일 (금)' (연도가 다르면 연도 포함) */
export function dateLabel(date: string, now: Date = new Date()): string {
  const [y, m, d] = date.split('-').map(Number);
  const wd = WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${y === now.getFullYear() ? '' : `${y}년 `}${m}월 ${d}일 (${wd})`;
}
export const slotLabel = (slot: 'am' | 'md' | 'pm' | 'ev') => (slot === 'am' ? '아침' : slot === 'md' ? '점심' : slot === 'pm' ? '오후' : '저녁');

/** ISO 시각 → '12/02 (수) 15:30' (한국 시간 고정, 기기 시간대와 무관). 해석 못 하면 '' */
export function kstStamp(iso: string | null | undefined): string {
  const ms = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(ms)) return '';
  const k = new Date(ms + 9 * 3_600_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(k.getUTCMonth() + 1)}/${p(k.getUTCDate())} (${WD[k.getUTCDay()]}) ${p(k.getUTCHours())}:${p(k.getUTCMinutes())}`;
}

const SLOT_RANK: Record<string, number> = { am: 0, md: 1, pm: 2, ev: 3 };
/** 회차 id(YYYY-MM-DD-slot) 시간순 비교: 날짜 → 아침·점심·오후·저녁 */
export const cmpId = (a: string, b: string) => a.slice(0, 10).localeCompare(b.slice(0, 10)) || (SLOT_RANK[a.slice(11)] ?? 9) - (SLOT_RANK[b.slice(11)] ?? 9);
