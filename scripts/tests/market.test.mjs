import assert from 'node:assert/strict';
import test from 'node:test';
import { buildItem, parseChart, parseFrankfurter } from '../fetch-market.mjs';

const chart = (close, price) => ({ chart: { result: [{ meta: { regularMarketPrice: price, regularMarketTime: 1_700_000_000 }, timestamp: close.map((_, i) => 1_699_000_000 + i * 86_400), indicators: { quote: [{ close }] } }] } });

test('야후 차트: 종가 배열을 [날짜, 값] 로, 빈 값은 건너뛰고 마지막은 현재가', () => {
  const got = parseChart(chart([100, null, 102, 104], 105));
  assert.equal(got.series.length, 3);
  assert.deepEqual(got.series.map((p) => p[1]), [100, 102, 105]);
  assert.match(got.series[0][0], /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(got.price, 105);
});
test('야후 차트: scale 적용(100엔 기준), 점이 2개 미만이면 null', () => {
  assert.equal(parseChart(chart([9.5, 9.6], 9.7), 100).price, 970);
  assert.equal(parseChart(chart([1], 1)), null);
  assert.equal(parseChart({}), null);
});
test('frankfurter: 엔/원은 KRW/JPY×100', () => {
  const j = { rates: { '2026-12-01': { KRW: 1400, JPY: 150 }, '2026-12-02': { KRW: 1410, JPY: 151 } } };
  assert.deepEqual(parseFrankfurter(j, 'usdkrw').series, [['2026-12-01', 1400], ['2026-12-02', 1410]]);
  assert.equal(parseFrankfurter(j, 'jpykrw').series[0][1], 933.33);
  assert.equal(parseFrankfurter({}, 'usdkrw'), null);
});
test('buildItem: 전일 대비 변화와 변화율', () => {
  const it = buildItem({ id: 'x', name: 'X', group: 'kr', unit: '' }, { series: [['a', 100], ['b', 110]], price: 110, asOf: null }, null);
  assert.equal(it.change, 10);
  assert.equal(it.changePct, 10);
});
