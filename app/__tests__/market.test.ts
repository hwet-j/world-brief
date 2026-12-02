import { barHeights, fmtChange, fmtNum, parseMarket, rangeStats } from '../src/lib/market';

const item = (over: Record<string, unknown> = {}) => ({ id: 'usdkrw', name: '달러/원', group: 'fx', unit: '원', price: 1400.5, prev: 1390, change: 10.5, changePct: 0.76, asOf: null, series: [['2026-12-01', 1390], ['2026-12-02', 1400.5]], ...over });

test('시세 파싱: 올바른 항목만 남기고 잘못된 건 건너뜀', () => {
  const m = parseMarket({ schemaVersion: 1, updatedAt: '2026-12-02T00:00:00Z', items: [item(), item({ id: 'bad', series: [['2026-12-01', 1]] }), item({ id: 'g', group: 'zz' }), null, item({ id: 's', stale: true })] });
  expect(m?.items.map((i) => i.id)).toEqual(['usdkrw', 's']);
  expect(m?.items[1].stale).toBe(true);
  expect(m?.items[0].series[1]).toEqual({ d: '2026-12-02', c: 1400.5 });
});
test('시세 파싱: 형식이 다르면 null', () => {
  expect(parseMarket(null)).toBeNull();
  expect(parseMarket({ schemaVersion: 2, items: [] })).toBeNull();
  expect(parseMarket({ schemaVersion: 1, items: [] })).toBeNull();
});
test('숫자·변화 표기', () => {
  expect(fmtNum(1400.5)).toBe('1,401');
  expect(fmtNum(9.123)).toBe('9.12');
  expect(fmtChange(10.5, 0.76)).toBe('▲ 10.50 (+0.76%)');
  expect(fmtChange(-2, -0.5)).toBe('▼ 2.00 (-0.50%)');
  expect(fmtChange(0, 0)).toBe('– 0.00 (0.00%)');
});
test('기간 통계와 막대 높이', () => {
  const s = [10, 20, 15, 30].map((c) => ({ c }));
  const st = rangeStats(s, 3);
  expect(st).toMatchObject({ hi: 30, lo: 15, first: 20, last: 30, pct: 50 });
  const hs = barHeights([1, 2, 3]);
  expect(hs[0]).toBeCloseTo(0.12);
  expect(hs[2]).toBeCloseTo(1);
  expect(barHeights([5, 5])).toEqual([0.5, 0.5]);
});
