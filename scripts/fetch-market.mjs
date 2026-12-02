#!/usr/bin/env node
// 환율(미국·일본)과 주가(한국·미국) 시세를 모아 data/market.json 에 저장한다 (AI·API 비용 없음).
//   node scripts/fetch-market.mjs   → 최근 3개월 일별 종가(추이)와 현재가. 못 받은 항목은 이전 값을 유지(stale)한다.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';

export const MARKET_PATH = path.join(ROOT, 'data', 'market.json');
// group: fx 환율 · kr 한국 주가 · us 미국 주가. scale: 표시용 배수(엔/원은 100엔 기준)
export const SYMBOLS = [
  { id: 'usdkrw', sym: 'KRW=X', name: '달러/원', sub: '1달러', group: 'fx', unit: '원' },
  { id: 'jpykrw', sym: 'JPYKRW=X', name: '엔/원', sub: '100엔', group: 'fx', unit: '원', scale: 100 },
  { id: 'usdjpy', sym: 'JPY=X', name: '달러/엔', sub: '1달러', group: 'fx', unit: '엔' },
  { id: 'kospi', sym: '^KS11', name: '코스피', group: 'kr', unit: '' },
  { id: 'kosdaq', sym: '^KQ11', name: '코스닥', group: 'kr', unit: '' },
  { id: 'samsung', sym: '005930.KS', name: '삼성전자', group: 'kr', unit: '원' },
  { id: 'skhynix', sym: '000660.KS', name: 'SK하이닉스', group: 'kr', unit: '원' },
  { id: 'sp500', sym: '^GSPC', name: 'S&P 500', group: 'us', unit: '' },
  { id: 'nasdaq', sym: '^IXIC', name: '나스닥', group: 'us', unit: '' },
  { id: 'dow', sym: '^DJI', name: '다우존스', group: 'us', unit: '' },
  { id: 'nvda', sym: 'NVDA', name: '엔비디아', group: 'us', unit: '달러' },
  { id: 'aapl', sym: 'AAPL', name: '애플', group: 'us', unit: '달러' },
  { id: 'msft', sym: 'MSFT', name: '마이크로소프트', group: 'us', unit: '달러' },
];
const MAX_POINTS = 66;
const r2 = (n) => Math.round(n * 100) / 100;

/** Yahoo chart API 응답 → { series:[[날짜,종가],…], price, asOf } 또는 null */
export function parseChart(json, scale = 1) {
  const res = json?.chart?.result?.[0];
  const ts = res?.timestamp;
  const close = res?.indicators?.quote?.[0]?.close;
  if (!Array.isArray(ts) || !Array.isArray(close)) return null;
  const series = [];
  ts.forEach((t, i) => {
    const c = close[i];
    if (typeof c !== 'number' || !Number.isFinite(c)) return;
    const day = new Date((t + 9 * 3600) * 1000).toISOString().slice(0, 10); // 한국 시각 기준 날짜
    if (series.length && series[series.length - 1][0] === day) series[series.length - 1][1] = r2(c * scale);
    else series.push([day, r2(c * scale)]);
  });
  if (series.length < 2) return null;
  const meta = res.meta ?? {};
  const price = typeof meta.regularMarketPrice === 'number' ? r2(meta.regularMarketPrice * scale) : series[series.length - 1][1];
  series[series.length - 1][1] = price; // 마지막 점은 현재가로
  return { series: series.slice(-MAX_POINTS), price, asOf: typeof meta.regularMarketTime === 'number' ? new Date(meta.regularMarketTime * 1000).toISOString() : null };
}

/** frankfurter(유럽중앙은행 환율) 시계열 → 환율 항목용 { series, price } (야후가 막힐 때의 대체) */
export function parseFrankfurter(json, id) {
  const rates = json?.rates;
  if (!rates || typeof rates !== 'object') return null;
  const series = [];
  for (const day of Object.keys(rates).sort()) {
    const r = rates[day];
    const v = id === 'usdkrw' ? r.KRW : id === 'usdjpy' ? r.JPY : id === 'jpykrw' ? (r.KRW / r.JPY) * 100 : undefined;
    if (typeof v === 'number' && Number.isFinite(v)) series.push([day, r2(v)]);
  }
  if (series.length < 2) return null;
  return { series: series.slice(-MAX_POINTS), price: series[series.length - 1][1], asOf: null };
}

export function buildItem(def, got, prev) {
  const s = got.series;
  const last = s[s.length - 1][1];
  const before = s[s.length - 2][1];
  return {
    id: def.id, name: def.name, ...(def.sub ? { sub: def.sub } : {}), group: def.group, unit: def.unit,
    price: got.price ?? last, prev: before, change: r2((got.price ?? last) - before),
    changePct: before ? r2((((got.price ?? last) - before) / before) * 100) : 0,
    asOf: got.asOf ?? prev?.asOf ?? null, series: s,
  };
}

const HEAD = { 'User-Agent': 'Mozilla/5.0 (compatible; world-brief-market/1.0; +https://github.com/hwet-j/world-brief)', Accept: 'application/json' };
async function getJson(url) {
  const res = await fetch(url, { headers: HEAD, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchOne(def) {
  let lastErr;
  for (const host of ['query1', 'query2']) {
    try {
      const got = parseChart(await getJson(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(def.sym)}?range=3mo&interval=1d`), def.scale ?? 1);
      if (got) return got;
      lastErr = new Error('빈 응답');
    } catch (e) { lastErr = e; }
  }
  if (def.group === 'fx') {
    try {
      const start = new Date(Date.now() - 100 * 86_400_000).toISOString().slice(0, 10);
      const got = parseFrankfurter(await getJson(`https://api.frankfurter.dev/v1/${start}..?base=USD&symbols=KRW,JPY`), def.id);
      if (got) return got;
    } catch (e) { lastErr = e; }
  }
  throw lastErr ?? new Error('실패');
}

async function main() {
  let prev = { items: [] };
  try { prev = JSON.parse(fs.readFileSync(MARKET_PATH, 'utf8')); } catch { /* 첫 실행 */ }
  const items = [];
  await Promise.all(SYMBOLS.map(async (def) => {
    const old = prev.items?.find((x) => x.id === def.id);
    try {
      const it = buildItem(def, await fetchOne(def), old);
      items.push(it);
      console.log(`${def.id}: ${it.price} (${it.changePct}%)`);
    } catch (e) {
      console.warn(`${def.id}: 건너뜀 (${e.message}) — 이전 값 유지`);
      if (old) items.push({ ...old, stale: true });
    }
  }));
  if (items.filter((i) => !i.stale).length < 3) { console.error('새로 받은 시세가 너무 적어요. 저장하지 않아요.'); process.exit(1); }
  items.sort((a, b) => SYMBOLS.findIndex((s) => s.id === a.id) - SYMBOLS.findIndex((s) => s.id === b.id));
  const out = { schemaVersion: 1, updatedAt: new Date().toISOString(), items };
  fs.mkdirSync(path.dirname(MARKET_PATH), { recursive: true });
  fs.writeFileSync(MARKET_PATH, `${JSON.stringify(out)}\n`);
  console.log(`저장: ${items.length}개 항목`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) await main();
