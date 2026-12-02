/** 환율·주가 시세(data/market.json) 파싱과 표시용 계산. 앱은 저장소의 JSON 을 읽기만 한다 */
export type MarketGroup = 'fx' | 'kr' | 'us';
export interface MarketItem {
  id: string; name: string; sub?: string; group: MarketGroup; unit: string;
  price: number; prev: number; change: number; changePct: number; asOf: string | null; stale: boolean;
  series: { d: string; c: number }[];
}
export interface Market { updatedAt: string; items: MarketItem[] }

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const GROUPS: MarketGroup[] = ['fx', 'kr', 'us'];

export function parseMarket(raw: unknown): Market | null {
  const r = raw as { schemaVersion?: unknown; updatedAt?: unknown; items?: unknown } | null;
  if (!r || typeof r !== 'object' || r.schemaVersion !== 1 || !Array.isArray(r.items)) return null;
  const items: MarketItem[] = [];
  for (const x of r.items as Record<string, unknown>[]) {
    const price = num(x?.price);
    if (!x || typeof x.id !== 'string' || typeof x.name !== 'string' || price === null || !GROUPS.includes(x.group as MarketGroup) || !Array.isArray(x.series)) continue;
    const series = (x.series as unknown[]).flatMap((p) => (Array.isArray(p) && typeof p[0] === 'string' && num(p[1]) !== null ? [{ d: p[0], c: p[1] as number }] : []));
    if (series.length < 2) continue;
    items.push({
      id: x.id, name: x.name, sub: typeof x.sub === 'string' ? x.sub : undefined, group: x.group as MarketGroup, unit: typeof x.unit === 'string' ? x.unit : '',
      price, prev: num(x.prev) ?? series[series.length - 2].c, change: num(x.change) ?? 0, changePct: num(x.changePct) ?? 0,
      asOf: typeof x.asOf === 'string' ? x.asOf : null, stale: x.stale === true, series,
    });
  }
  if (!items.length) return null;
  return { updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : '', items };
}

/** 1,234.5 형태. 값이 크면 소수점을 줄인다 */
export function fmtNum(n: number): string {
  const digits = Math.abs(n) >= 1000 ? 0 : Math.abs(n) >= 100 ? 1 : 2;
  const [i, f] = n.toFixed(digits).split('.');
  return `${i.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${f ? `.${f}` : ''}`;
}
export const fmtChange = (c: number, pct: number): string => `${c > 0 ? '▲' : c < 0 ? '▼' : '–'} ${fmtNum(Math.abs(c))} (${pct > 0 ? '+' : pct < 0 ? '-' : ''}${Math.abs(pct).toFixed(2)}%)`;

export interface Range { label: string; days: number }
export const RANGES: Range[] = [{ label: '1주', days: 7 }, { label: '1개월', days: 30 }, { label: '3개월', days: 90 }];
/** 최근 n개 점(시리즈가 짧으면 전부)의 최고·최저·기간 변화 */
export function rangeStats(series: { c: number }[], points: number): { values: number[]; hi: number; lo: number; first: number; last: number; pct: number } {
  const values = series.slice(-Math.max(2, points)).map((p) => p.c);
  const first = values[0];
  const last = values[values.length - 1];
  return { values, hi: Math.max(...values), lo: Math.min(...values), first, last, pct: first ? ((last - first) / first) * 100 : 0 };
}
/** 막대 높이(0~1): 최저를 0.12 로 깔아 변화가 작아도 막대가 보이게 */
export function barHeights(values: number[]): number[] {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo;
  return values.map((v) => (span === 0 ? 0.5 : 0.12 + 0.88 * ((v - lo) / span)));
}
