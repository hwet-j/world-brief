import type { Guide } from './guides';
import { TOPIC_LABEL } from './group';
import { textMatch } from './search';
import { cmpId } from './time';
import type { Edition, Topic } from './types';

/** 한 낱말이 어디서 어떤 뜻으로 쓰였는지 (소식마다 설명이 다를 수 있다) */
export interface Usage {
  meaning: string;
  /** 분야 이름(정치·경제…) 또는 '관심사 풀이' */
  label: string;
  topic: Topic | 'guide';
  date: string;
  editionId?: string;
  itemTitle?: string;
}
export interface GlossaryTerm {
  key: string;
  term: string;
  /** 주제와 무관한 일반적인 뜻 (가장 최근에 적힌 것). 없으면 옛 회차라서 분야별 설명만 있다 */
  general?: string;
  uses: Usage[];
  count: number;
  lastDate: string;
}

const MAX_USES = 6;
const norm = (s: string) => s.normalize('NFC').trim().toLowerCase();

/** 모든 회차(와 관심사 풀이)의 용어를 낱말별로 묶는다: 일반 뜻은 하나, 소식별 쓰임은 여러 개. 가나다순 */
export function buildGlossary(editions: Edition[], guides: Guide[] = []): GlossaryTerm[] {
  const map = new Map<string, GlossaryTerm>();
  const touch = (term: string) => {
    const key = norm(term);
    let g = map.get(key);
    if (!g) { g = { key, term: term.trim(), uses: [], count: 0, lastDate: '' }; map.set(key, g); }
    return g;
  };
  // 오래된 회차부터 넣어 최신 설명이 덮어쓰게 한다
  for (const e of [...editions].sort((a, b) => cmpId(a.id, b.id))) {
    for (const r of e.regions) for (const it of r.items) for (const x of it.terms) {
      const g = touch(x.term);
      g.term = x.term.trim();
      g.count += 1;
      g.lastDate = e.date;
      if (x.general) g.general = x.general;
      g.uses.push({ meaning: x.meaning, label: TOPIC_LABEL[it.topic], topic: it.topic, date: e.date, editionId: e.id, itemTitle: it.title });
    }
  }
  for (const gd of guides) {
    for (const x of gd.terms) {
      const g = touch(x.term);
      g.count += 1;
      if (gd.asOf > g.lastDate) g.lastDate = gd.asOf;
      g.uses.push({ meaning: x.easy, label: `관심사 풀이 · ${gd.title}`, topic: 'guide', date: gd.asOf, itemTitle: gd.title });
    }
  }
  const out = [...map.values()];
  for (const g of out) {
    // 최신순, 같은 설명은 한 번만, 너무 길어지지 않게 자른다
    const seen = new Set<string>();
    g.uses = g.uses.sort((a, b) => b.date.localeCompare(a.date)).filter((u) => { const k = norm(u.meaning); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, MAX_USES);
  }
  return out.sort((a, b) => a.term.localeCompare(b.term, 'ko'));
}

/** 낱말·일반 뜻·소식별 설명에서 찾는다 (공백으로 나눈 모든 낱말 포함). 낱말이 일치하는 것이 먼저 */
export function searchGlossary(list: GlossaryTerm[], query: string): GlossaryTerm[] {
  const q = norm(query);
  if (!q) return list;
  const rank = (g: GlossaryTerm) => (norm(g.term) === q ? 0 : norm(g.term).startsWith(q) ? 1 : norm(g.term).includes(q) ? 2 : 3);
  return list
    .filter((g) => textMatch(query, g.term, g.general ?? '', ...g.uses.flatMap((u) => [u.meaning, u.label])))
    .sort((a, b) => rank(a) - rank(b));
}
