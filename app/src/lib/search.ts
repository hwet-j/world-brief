import { cmpId } from './time';
import type { Edition, Item, Region } from './types';

export interface Hit { editionId: string; editionDate: string; regionCode: string; regionName: string; flag: string; item: Item; score: number; field: 'title' | 'summary' | 'tag' | 'source' }

const norm = (s: string) => s.normalize('NFC').toLowerCase();

/** 공백으로 나눈 모든 낱말이 어느 한 필드에라도 들어 있으면 true (빈 검색어는 항상 true) */
export function textMatch(query: string, ...fields: (string | undefined)[]): boolean {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = fields.map((f) => norm(f ?? '')).join('\n');
  return words.every((w) => hay.includes(w));
}

/** 날짜 범위 (YYYY-MM-DD, 양끝 포함). 비우면 제한 없음 */
export interface DateRange { from?: string; to?: string }
export const addDays = (date: string, n: number): string => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const inRange = (date: string, r?: DateRange) => !r || ((!r.from || date >= r.from) && (!r.to || date <= r.to));

/** 캐시된 모든 회차에서 제목·요약·배경·태그·출처명·용어를 부분일치로 찾는다 (공백으로 나눈 모든 낱말이 포함돼야 함, 최신 회차 우선).
 *  검색어가 비어 있어도 날짜 범위가 있으면 그 기간의 모든 소식을 돌려준다 */
export function searchEditions(editions: Edition[], query: string, opts: { range?: DateRange; limit?: number } = {}): Hit[] {
  const limit = opts.limit ?? 80;
  const words = norm(query).split(/\s+/).filter(Boolean);
  const ranged = !!(opts.range && (opts.range.from || opts.range.to));
  if (!words.length && !ranged) return [];
  const out: Hit[] = [];
  for (const e of editions) {
    if (!inRange(e.date, opts.range)) continue;
    for (const r of e.regions) {
      for (const it of r.items) {
        const title = norm(it.title), summary = norm(`${it.summary} ${it.whyItMatters ?? ''} ${it.background ?? ''}`);
        const tags = it.tags.map(norm), srcs = it.sources.map((s) => norm(s.name)), terms = it.terms.map((x) => norm(`${x.term} ${x.meaning}`));
        const hay = [title, summary, ...tags, ...srcs, ...terms].join('\n');
        if (!words.every((w) => hay.includes(w))) continue;
        const inTitle = words.some((w) => title.includes(w));
        const inTag = words.some((w) => tags.some((t) => t.includes(w)));
        const inSrc = words.some((w) => srcs.some((s) => s.includes(w)));
        const field = inTitle ? 'title' : inTag ? 'tag' : inSrc ? 'source' : 'summary';
        const score = (inTitle ? 4 : 0) + (inTag ? 3 : 0) + (inSrc ? 1 : 0) + it.importance;
        out.push({ editionId: e.id, editionDate: e.date, regionCode: r.code, regionName: r.name, flag: r.flag, item: it, score, field });
      }
    }
  }
  return out.sort((a, b) => cmpId(b.editionId, a.editionId) || b.score - a.score).slice(0, limit);
}

/** 본문에서 검색어가 나타나는 구간을 [시작, 끝) 로 돌려준다 (하이라이트용, 겹치면 합침) */
export function highlightRanges(text: string, query: string): [number, number][] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  const hay = norm(text);
  const spans: [number, number][] = [];
  for (const w of words) {
    let i = hay.indexOf(w);
    while (i >= 0) { spans.push([i, i + w.length]); i = hay.indexOf(w, i + w.length); }
  }
  spans.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const s of spans) {
    const last = merged[merged.length - 1];
    if (last && s[0] <= last[1]) last[1] = Math.max(last[1], s[1]);
    else merged.push([...s]);
  }
  return merged;
}

export type RegionRef = Pick<Region, 'code' | 'name' | 'flag'>;
