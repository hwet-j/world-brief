/** 최근 며칠 종합 리포트(data/digest.json) 파싱 */
export interface Digest { updatedAt: string; from: string; to: string; title: string; lead: string; sections: { heading: string; body: string; keyDates: { date: string; text: string }[] }[]; outlook: string }

const s = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim().length ? v.slice(0, max) : null);

export function parseDigest(raw: unknown): Digest | null {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== 'object' || r.schemaVersion !== 1) return null;
  const title = s(r.title, 120); const lead = s(r.lead, 900);
  const sections = (Array.isArray(r.sections) ? r.sections : []).flatMap((x: Record<string, unknown>) => {
    const heading = s(x?.heading, 80); const body = s(x?.body, 1400);
    if (!heading || !body) return [];
    const keyDates = (Array.isArray(x.keyDates) ? x.keyDates : []).flatMap((k: Record<string, unknown>) => { const date = s(k?.date, 10); const text = s(k?.text, 160); return date && text ? [{ date, text }] : []; }).slice(0, 8);
    return [{ heading, body, keyDates }];
  }).slice(0, 6);
  if (!title || !lead || !sections.length) return null;
  return { updatedAt: s(r.updatedAt, 40) ?? '', from: s(r.from, 10) ?? '', to: s(r.to, 10) ?? '', title, lead, sections, outlook: s(r.outlook, 900) ?? '' };
}
