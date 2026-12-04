/** 데이터 엔지니어링 도구 버전·채용 동향(data/tech.json) 파싱. 앱은 저장소의 JSON 을 읽기만 한다 */
export interface Release { id: string; name: string; version: string; prevVersion: string | null; publishedAt: string | null; url: string; notes: string; isNew: boolean; stale: boolean }
export interface SkillStat { name: string; count: number; pct: number }
export interface Posting { title: string; company: string; url: string; date: string | null; years: number | null; skills: string[]; source: string; kr: boolean }
export interface Jobs { sample: number; midSample: number; krSample: number; krMidSample: number; skills: SkillStat[]; midSkills: SkillStat[]; krMidSkills: SkillStat[]; yearsDist: Record<string, number>; sources: string[]; postings: Posting[] }
export interface NewsItem { source: string; title: string; url: string; date: string | null }
export interface Tech { updatedAt: string; releases: Release[]; jobs: Jobs | null; news: NewsItem[] }

const s = (v: unknown, max = 400): string | null => (typeof v === 'string' && v.length ? v.slice(0, max) : null);
const n = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const https = (v: unknown): string | null => (typeof v === 'string' && /^https:\/\/\S+$/.test(v) ? v : null);

function skills(v: unknown): SkillStat[] {
  return Array.isArray(v) ? v.flatMap((x) => { const r = x as Record<string, unknown>; const name = s(r?.name, 40); const count = n(r?.count); return name && count !== null ? [{ name, count, pct: n(r.pct) ?? 0 }] : []; }) : [];
}

export function parseTech(raw: unknown): Tech | null {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== 'object' || r.schemaVersion !== 1) return null;
  const releases: Release[] = [];
  for (const x of (Array.isArray(r.releases) ? r.releases : []) as Record<string, unknown>[]) {
    const id = s(x?.id, 30); const name = s(x?.name, 60); const version = s(x?.version, 60); const url = https(x?.url);
    if (!id || !name || !version || !url) continue;
    releases.push({ id, name, version, prevVersion: s(x.prevVersion, 60), publishedAt: s(x.publishedAt, 10), url, notes: s(x.notes, 400) ?? '', isNew: x.isNew === true, stale: x.stale === true });
  }
  let jobs: Jobs | null = null;
  const j = r.jobs as Record<string, unknown> | null;
  if (j && typeof j === 'object') {
    const postings: Posting[] = (Array.isArray(j.postings) ? j.postings : []).flatMap((x: Record<string, unknown>) => {
      const title = s(x?.title, 140); const url = https(x?.url);
      return title && url ? [{ title, company: s(x.company, 60) ?? '', url, date: s(x.date, 10), years: n(x.years), skills: Array.isArray(x.skills) ? (x.skills as unknown[]).filter((k): k is string => typeof k === 'string').slice(0, 8) : [], source: s(x.source, 30) ?? '', kr: x.kr === true }] : [];
    });
    const dist: Record<string, number> = {};
    for (const [k, v] of Object.entries((j.yearsDist as Record<string, unknown>) ?? {})) if (n(v) !== null) dist[k] = v as number;
    jobs = { sample: n(j.sample) ?? 0, midSample: n(j.midSample) ?? 0, krSample: n(j.krSample) ?? 0, krMidSample: n(j.krMidSample) ?? 0, skills: skills(j.skills), midSkills: skills(j.midSkills), krMidSkills: skills(j.krMidSkills), yearsDist: dist, sources: Array.isArray(j.sources) ? (j.sources as unknown[]).filter((k): k is string => typeof k === 'string') : [], postings };
  }
  if (!releases.length && !jobs) return null;
  const news: NewsItem[] = (Array.isArray(r.news) ? r.news : []).flatMap((x: Record<string, unknown>) => {
    const title = s(x?.title, 160); const url = https(x?.url); const source = s(x?.source, 40);
    return title && url && source ? [{ source, title, url, date: s(x.date, 10) }] : [];
  }).slice(0, 30);
  return { updatedAt: s(r.updatedAt, 40) ?? '', releases, jobs, news };
}
