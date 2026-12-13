/** 관심사 풀이 글(data/guides.json) 파싱. 앱은 저장소의 JSON 을 읽기만 한다 */
export interface GuideSection { heading: string; body: string; bullets: string[] }
export interface Guide { id: string; emoji: string; title: string; asOf: string; lead: string; sections: GuideSection[]; terms: { term: string; easy: string }[]; sources: { title: string; url: string }[] }

const s = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim().length ? v.slice(0, max) : null);

export function parseGuides(raw: unknown): Guide[] | null {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== 'object' || r.schemaVersion !== 1 || !Array.isArray(r.guides)) return null;
  const out: Guide[] = [];
  for (const g of r.guides as Record<string, unknown>[]) {
    const id = s(g?.id, 40); const title = s(g?.title, 100); const lead = s(g?.lead, 400);
    const sections: GuideSection[] = (Array.isArray(g?.sections) ? g.sections : []).flatMap((x: Record<string, unknown>) => {
      const heading = s(x?.heading, 80); const body = s(x?.body, 1500);
      return heading && body ? [{ heading, body, bullets: (Array.isArray(x.bullets) ? x.bullets : []).flatMap((b: unknown) => { const t = s(b, 240); return t ? [t] : []; }).slice(0, 8) }] : [];
    });
    if (!id || !title || !lead || !sections.length) continue;
    out.push({
      id, title, lead, sections, emoji: s(g.emoji, 4) ?? '📘', asOf: s(g.asOf, 10) ?? '',
      terms: (Array.isArray(g.terms) ? g.terms : []).flatMap((x: Record<string, unknown>) => { const term = s(x?.term, 40); const easy = s(x?.easy, 200); return term && easy ? [{ term, easy }] : []; }).slice(0, 12),
      sources: (Array.isArray(g.sources) ? g.sources : []).flatMap((x: Record<string, unknown>) => { const title2 = s(x?.title, 100); const url = typeof x?.url === 'string' && /^https:\/\/\S+$/.test(x.url) ? x.url : null; return title2 && url ? [{ title: title2, url }] : []; }).slice(0, 6),
    });
  }
  return out.length ? out : null;
}

/** 기준일(asOf) 최신순. 기준일이 같으면 파일에서 뒤에 있는(나중에 추가한) 글이 먼저. 기준일이 없는 글은 맨 아래 */
export function sortGuides(list: Guide[]): Guide[] {
  return list.map((g, i) => ({ g, i })).sort((a, b) => (b.g.asOf || '').localeCompare(a.g.asOf || '') || b.i - a.i).map((x) => x.g);
}
