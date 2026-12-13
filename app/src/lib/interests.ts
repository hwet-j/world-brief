import { searchEditions, type Hit } from './search';
import type { Edition } from './types';

export const MAX_INTERESTS = 30;
export const MAX_KEYWORD_LEN = 30;

/** 입력을 정리한다: 앞뒤·중복 공백 제거, 길이 제한. 비면 null */
export function cleanKeyword(raw: string): string | null {
  const s = raw.normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, MAX_KEYWORD_LEN);
  return s || null;
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** 관심사를 더한다. 비었거나 이미 있거나 한도를 넘으면 그대로 돌려준다 */
export function addInterest(list: string[], raw: string): string[] {
  const k = cleanKeyword(raw);
  if (!k || list.some((x) => same(x, k)) || list.length >= MAX_INTERESTS) return list;
  return [...list, k];
}

export const removeInterest = (list: string[], k: string): string[] => list.filter((x) => !same(x, k));

export interface InterestGroup { keyword: string; hits: Hit[] }

/** 관심사마다 캐시된 회차에서 찾은 소식 (최신 우선). 같은 소식은 한 관심사 안에서 한 번만 */
export function interestHits(editions: Edition[], interests: string[], perKeyword = 20): InterestGroup[] {
  return interests.map((keyword) => ({ keyword, hits: searchEditions(editions, keyword, { limit: perKeyword }) }));
}

/** 최근 회차의 태그 중 자주 나온 것 (관심사 추천용). 이미 정한 관심사는 뺀다 */
export function suggestKeywords(editions: Edition[], exclude: string[], n = 12): string[] {
  const count = new Map<string, number>();
  for (const e of editions.slice(0, 12)) {
    for (const r of e.regions) for (const it of r.items) for (const t of it.tags) {
      const k = cleanKeyword(t);
      if (k && k.length >= 2) count.set(k, (count.get(k) ?? 0) + 1);
    }
  }
  return [...count.entries()]
    .filter(([k]) => !exclude.some((x) => same(x, k)))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n).map(([k]) => k);
}
