import { cmpId } from './time';
import type { BriefIndex, Confidence, Edition, ExplainImpact, ExplainSection, Explainer, IndexEntry, Item, Parsed, Region, Source, Term, Theme, Topic, Watch, WorldFlow } from './types';

export const TOPICS: Topic[] = ['politics', 'economy', 'society', 'world', 'tech', 'security', 'energy', 'climate', 'health', 'culture', 'entertainment', 'game', 'sports', 'science', 'trivia', 'viral', 'career', 'data', 'money', 'policy', 'release', 'job', 'other'];
const CONF: Confidence[] = ['high', 'medium', 'low'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SUPPORTED = 1;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max = 2000): string | undefined => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** https 주소만 허용 (앱에서 열 링크 검사용) */
export const isHttps = (u: unknown): u is string => typeof u === 'string' && /^https:\/\/[^\s]+$/.test(u) && u.length <= 500;

function parseSource(raw: unknown): Source | null {
  if (!isObj(raw)) return null;
  const name = str(raw.name, 60);
  if (!name || !isHttps(raw.url)) return null;
  return { name, url: raw.url, lang: str(raw.lang, 8) };
}

function parseTerm(raw: unknown): Term | null {
  if (!isObj(raw)) return null;
  const term = str(raw.term, 40);
  const meaning = str(raw.meaning, 300);
  if (!term || !meaning) return null;
  const general = str(raw.general, 200);
  return general ? { term, meaning, general } : { term, meaning };
}

function parseItem(raw: unknown, where: string, warnings: string[]): Item | null {
  if (!isObj(raw)) { warnings.push(`${where}: 항목이 객체가 아니라 건너뜀`); return null; }
  const id = str(raw.id, 40);
  const title = str(raw.title, 200);
  const summary = str(raw.summary, 1500);
  if (!id || !title || !summary) { warnings.push(`${where}: id/제목/요약이 없어 건너뜀`); return null; }
  const topic = TOPICS.includes(raw.topic as Topic) ? (raw.topic as Topic) : 'other';
  const importance = raw.importance === 3 || raw.importance === 2 || raw.importance === 1 ? raw.importance : 2;
  const confidence = CONF.includes(raw.confidence as Confidence) ? (raw.confidence as Confidence) : 'medium';
  const sources = arr(raw.sources).map(parseSource).filter((s): s is Source => !!s).slice(0, 6);
  const tags = arr(raw.tags).map((t) => str(t, 40)).filter((t): t is string => !!t).slice(0, 8);
  const pub = typeof raw.publishedAt === 'string' && DATE_RE.test(raw.publishedAt) ? raw.publishedAt : undefined;
  return { id, topic, title, summary, whyItMatters: str(raw.whyItMatters, 400), easy: str(raw.easy, 400), background: str(raw.background, 800), terms: arr(raw.terms).map(parseTerm).filter((x): x is Term => !!x).slice(0, 5), importance, confidence, publishedAt: pub, isUpdate: raw.isUpdate === true, tags, sources };
}

function parseRegion(raw: unknown, ri: number, warnings: string[]): Region | null {
  if (!isObj(raw)) { warnings.push(`지역 ${ri + 1}: 형식 오류로 건너뜀`); return null; }
  const code = str(raw.code, 12);
  if (!code) { warnings.push(`지역 ${ri + 1}: code 가 없어 건너뜀`); return null; }
  const seen = new Set<string>();
  const items: Item[] = [];
  arr(raw.items).forEach((it, i) => {
    const p = parseItem(it, `${code} 항목 ${i + 1}`, warnings);
    if (p && !seen.has(p.id)) { seen.add(p.id); items.push(p); } else if (p) warnings.push(`${code}: 중복 id(${p.id}) 건너뜀`);
  });
  return { code, name: str(raw.name, 40) ?? code, flag: str(raw.flag, 10) ?? '🌐', summary: str(raw.summary, 400) ?? '', items };
}

function parseThemes(raw: unknown, regions: Region[]): Theme[] {
  const ids = new Set(regions.flatMap((r) => r.items.map((i) => i.id)));
  return arr(raw).map((t): Theme | null => {
    if (!isObj(t)) return null;
    const title = str(t.title, 60);
    const summary = str(t.summary, 600);
    const items = arr(t.items).filter((x): x is string => typeof x === 'string' && ids.has(x)).slice(0, 10);
    return title && summary && items.length ? { title, summary, items } : null;
  }).filter((t): t is Theme => !!t).slice(0, 6);
}

function parseExplainer(raw: unknown, regions: Region[]): Explainer | undefined {
  if (!isObj(raw)) return undefined;
  const ids = new Set(regions.flatMap((r) => r.items.map((i) => i.id)));
  const sections = arr(raw.sections).map((s): ExplainSection | null => {
    if (!isObj(s)) return null;
    const heading = str(s.heading, 80);
    const happened = str(s.happened, 1200);
    const toKnow = str(s.toKnow, 1200);
    const impact = arr(s.impact).flatMap((m): ExplainImpact[] => { if (!isObj(m)) return []; const area = str(m.area, 20); const text = str(m.text, 300); return area && text ? [{ area, text }] : []; }).slice(0, 4);
    if (!heading || !happened || !toKnow || !impact.length) return null;
    const level = s.level === 'must' || s.level === 'good' || s.level === 'fyi' ? s.level : undefined;
    return { id: str(s.id, 40) ?? heading, heading, happened, toKnow, impact, level, items: arr(s.items).filter((x): x is string => typeof x === 'string' && ids.has(x)).slice(0, 8) };
  }).filter((s): s is ExplainSection => !!s).slice(0, 8);
  const title = str(raw.title, 60);
  const lead = str(raw.lead, 900);
  return title && lead && sections.length ? { title, lead, sections, closing: str(raw.closing, 600) } : undefined;
}

function parseFlow(raw: unknown, regions: Region[]): WorldFlow[] {
  const ids = new Set(regions.flatMap((r) => r.items.map((i) => i.id)));
  const seen = new Set<string>();
  return arr(raw).map((w): WorldFlow | null => {
    if (!isObj(w)) return null;
    const id = str(w.id, 40);
    const title = str(w.title, 60);
    const summary = str(w.summary, 700);
    const today = str(w.today, 400);
    const stage = w.stage === 'new' || w.stage === 'cooling' ? w.stage : 'ongoing';
    if (!id || !/^[a-z0-9][a-z0-9-]*$/.test(id) || seen.has(id) || !title || !summary || !today) return null;
    seen.add(id);
    return { id, title, stage, summary, today, items: arr(w.items).filter((x): x is string => typeof x === 'string' && ids.has(x)).slice(0, 8) };
  }).filter((w): w is WorldFlow => !!w).slice(0, 8);
}

export function parseEdition(raw: unknown): Parsed<Edition> {
  const warnings: string[] = [];
  if (!isObj(raw)) return { value: null, warnings: ['회차 데이터가 객체가 아니에요'], futureSchema: false };
  const futureSchema = typeof raw.schemaVersion === 'number' && raw.schemaVersion > SUPPORTED;
  const id = str(raw.id, 40);
  const date = typeof raw.date === 'string' && DATE_RE.test(raw.date) ? raw.date : undefined;
  if (!id || !date) return { value: null, warnings: ['id 또는 date 가 올바르지 않아요'], futureSchema };
  const regions = arr(raw.regions).map((r, i) => parseRegion(r, i, warnings)).filter((r): r is Region => !!r);
  const watchlist = arr(raw.watchlist).map((w): Watch | null => {
    if (!isObj(w)) return null;
    const title = str(w.title, 200);
    return title && typeof w.date === 'string' && DATE_RE.test(w.date) ? { date: w.date, title, region: str(w.region, 12) } : null;
  }).filter((w): w is Watch => !!w).slice(0, 12);
  return {
    value: {
      schemaVersion: typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 1, id, date,
      slot: raw.slot === 'md' || raw.slot === 'pm' || raw.slot === 'ev' ? raw.slot : 'am', generatedAt: str(raw.generatedAt, 40) ?? `${date}T00:00:00+09:00`,
      title: str(raw.title, 120) ?? `${date} 브리핑`,
      headline: arr(raw.headline).map((h) => str(h, 200)).filter((h): h is string => !!h).slice(0, 6),
      regions, watchlist, notes: str(raw.notes, 600), recap: str(raw.recap, 600), themes: parseThemes(raw.themes, regions), worldFlow: parseFlow(raw.worldFlow, regions), explainer: parseExplainer(raw.explainer, regions),
    },
    warnings, futureSchema,
  };
}

export function parseIndex(raw: unknown): Parsed<BriefIndex> {
  const warnings: string[] = [];
  if (!isObj(raw)) return { value: null, warnings: ['목록 데이터가 객체가 아니에요'], futureSchema: false };
  const futureSchema = typeof raw.schemaVersion === 'number' && raw.schemaVersion > SUPPORTED;
  const editions: IndexEntry[] = [];
  arr(raw.editions).forEach((e, i) => {
    if (!isObj(e)) return void warnings.push(`목록 ${i + 1}: 형식 오류로 건너뜀`);
    const id = str(e.id, 40);
    const date = typeof e.date === 'string' && DATE_RE.test(e.date) ? e.date : undefined;
    if (!id || !date) return void warnings.push(`목록 ${i + 1}: id/date 오류로 건너뜀`);
    editions.push({
      id, date, slot: e.slot === 'md' || e.slot === 'pm' || e.slot === 'ev' ? e.slot : 'am', generatedAt: str(e.generatedAt, 40), title: str(e.title, 120) ?? id,
      headline: arr(e.headline).map((h) => str(h, 200)).filter((h): h is string => !!h).slice(0, 3),
      regions: arr(e.regions).map((c) => str(c, 12)).filter((c): c is string => !!c),
      itemCount: typeof e.itemCount === 'number' ? e.itemCount : 0, path: str(e.path, 200) ?? `data/editions/${id}.json`,
    });
  });
  editions.sort((a, b) => cmpId(b.id, a.id));
  return {
    value: { schemaVersion: typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 1, updatedAt: str(raw.updatedAt, 40) ?? '', latest: str(raw.latest, 40) ?? editions[0]?.id ?? null, editions },
    warnings, futureSchema,
  };
}
