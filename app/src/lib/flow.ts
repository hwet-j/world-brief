import { cmpId } from './time';
import type { Edition, FlowStage, Item, Region, Slot, Term } from './types';

export interface FlowPoint { date: string; slot: Slot; editionId: string; text: string }
export interface FlowStory {
  id: string; title: string; stage: FlowStage; summary: string; today: string;
  /** 가장 최근 회차의 관련 항목 */
  items: { region: Region; item: Item }[];
  /** 오래된 → 최신. 같은 날 같은 말은 한 번만 */
  timeline: FlowPoint[];
  /** 가장 최근 회차에도 나왔는지 (아니면 지난 이야기) */
  current: boolean;
  lastDate: string;
}

export const STAGE_LABEL: Record<FlowStage, string> = { new: '새로 떠올랐어요', ongoing: '이어지는 중', cooling: '가라앉는 중' };

/** 모든 회차의 worldFlow 를 id 로 이어 붙여 이야기별 타임라인을 만든다. 최신 회차에 있는 이야기가 먼저 */
export function flowStories(editions: Edition[]): FlowStory[] {
  const sorted = [...editions].sort((a, b) => cmpId(a.id, b.id));
  const latestId = sorted.length ? sorted[sorted.length - 1].id : '';
  const map = new Map<string, FlowStory>();
  for (const e of sorted) {
    for (const w of e.worldFlow ?? []) {
      const cur = map.get(w.id);
      const point: FlowPoint = { date: e.date, slot: e.slot, editionId: e.id, text: w.today };
      const items = w.items.flatMap((id) => {
        for (const region of e.regions) { const item = region.items.find((i) => i.id === id); if (item) return [{ region, item }]; }
        return [];
      });
      const story: FlowStory = cur ?? { id: w.id, title: w.title, stage: w.stage, summary: w.summary, today: w.today, items, timeline: [], current: false, lastDate: e.date };
      // 최신 회차의 제목·단계·요약으로 덮어쓴다
      Object.assign(story, { title: w.title, stage: w.stage, summary: w.summary, today: w.today, items, lastDate: e.date });
      const last = story.timeline[story.timeline.length - 1];
      if (!last || last.text !== point.text) story.timeline.push(point);
      story.current = e.id === latestId;
      map.set(w.id, story);
    }
  }
  const rank = (s: FlowStory) => (s.current ? 0 : 1);
  const stageRank: Record<FlowStage, number> = { new: 0, ongoing: 1, cooling: 2 };
  return [...map.values()].sort((a, b) => rank(a) - rank(b) || b.lastDate.localeCompare(a.lastDate) || stageRank[a.stage] - stageRank[b.stage] || b.timeline.length - a.timeline.length);
}

export interface GlossaryEntry extends Term { count: number; lastDate: string }

/** 모든 회차의 용어 풀이를 한곳에 (같은 용어는 최신 설명, 가나다순) */
export function glossary(editions: Edition[]): GlossaryEntry[] {
  const map = new Map<string, GlossaryEntry>();
  for (const e of [...editions].sort((a, b) => cmpId(a.id, b.id))) {
    for (const r of e.regions) for (const it of r.items) for (const t of it.terms) {
      const key = t.term.trim().toLowerCase();
      const cur = map.get(key);
      map.set(key, { term: t.term, meaning: t.meaning, count: (cur?.count ?? 0) + 1, lastDate: e.date });
    }
  }
  return [...map.values()].sort((a, b) => a.term.localeCompare(b.term, 'ko'));
}
