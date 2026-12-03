import { isHttps, parseEdition, parseIndex } from '../src/lib/parse';
import { edition, raw } from './helpers';

test('정상 픽스처는 경고 없이 파싱', () => {
  const p = parseEdition(raw('edition-b.json'));
  expect(p.warnings).toEqual([]);
  expect(p.futureSchema).toBe(false);
  expect(p.value?.regions.map((r) => r.code)).toEqual(['KR', 'US', 'CN', 'GLOBAL']);
  expect(p.value?.regions[0].items[0].isUpdate).toBe(true);
  expect(p.value?.watchlist).toHaveLength(2);
});

test('알 수 없는 필드는 버리고, 선택 필드가 없어도 동작', () => {
  const p = parseEdition({ id: '2026-11-27-am', date: '2026-11-27', mystery: 1, regions: [{ code: 'KR', extra: true, items: [{ id: 'kr-1', title: 'T', summary: 'S', weird: 5 }] }] });
  expect(p.value).not.toBeNull();
  const it = p.value!.regions[0].items[0];
  expect(it).toMatchObject({ topic: 'other', importance: 2, confidence: 'medium', isUpdate: false, tags: [], sources: [] });
  expect('weird' in it).toBe(false);
  expect(p.value!.regions[0].name).toBe('KR');
  expect(p.value!.headline).toEqual([]);
  expect(p.value!.slot).toBe('am');
});

test('타입이 틀린 값은 기본값, 잘못된 항목은 그 항목만 건너뛰고 경고', () => {
  const p = parseEdition({
    id: 'x-am', date: '2026-11-27',
    regions: [
      { code: 'KR', items: [{ id: 'a', title: 'ok', summary: 's', importance: 9, confidence: 'wow', topic: 'cooking', tags: 'no', sources: 'no' }, 'bad', { id: 'b' }, { id: 'a', title: 'dup', summary: 'x' }] },
      'broken', { name: '코드 없음', items: [] },
    ],
  });
  expect(p.value!.regions).toHaveLength(1);
  const items = p.value!.regions[0].items;
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({ importance: 2, confidence: 'medium', topic: 'other', tags: [], sources: [] });
  expect(p.warnings.length).toBe(5);
});

test('출처 URL 은 https 만 남김', () => {
  const p = parseEdition({ id: 'x-am', date: '2026-11-27', regions: [{ code: 'KR', items: [{ id: 'a', title: 't', summary: 's', sources: [{ name: 'A', url: 'http://a.com' }, { name: 'B', url: 'javascript:alert(1)' }, { name: 'C', url: 'https://c.com/x' }, { url: 'https://noname.com' }] }] }] });
  expect(p.value!.regions[0].items[0].sources).toEqual([{ name: 'C', url: 'https://c.com/x', lang: undefined }]);
  expect(isHttps('https://a.b/c')).toBe(true);
  expect(isHttps('http://a.b')).toBe(false);
  expect(isHttps('https://a b')).toBe(false);
  expect(isHttps(null)).toBe(false);
});

test('HTML 은 해석하지 않고 문자열 그대로 둔다', () => {
  const p = parseEdition({ id: 'x-am', date: '2026-11-27', title: '<b>제목</b>', regions: [{ code: 'KR', items: [{ id: 'a', title: '<script>x</script>', summary: '<img src=x onerror=1>' }] }] });
  expect(p.value!.title).toBe('<b>제목</b>');
  expect(p.value!.regions[0].items[0].title).toBe('<script>x</script>');
});

test('schemaVersion 이 더 크면 futureSchema, 그래도 읽을 수 있는 건 읽음', () => {
  const p = parseEdition({ schemaVersion: 2, id: 'x-am', date: '2026-11-27', regions: [{ code: 'KR', items: [{ id: 'a', title: 't', summary: 's' }] }], newField: 1 });
  expect(p.futureSchema).toBe(true);
  expect(p.value).not.toBeNull();
});

test('치명적 오류는 value null', () => {
  expect(parseEdition(null).value).toBeNull();
  expect(parseEdition([]).value).toBeNull();
  expect(parseEdition({ id: 'x' }).value).toBeNull();
  expect(parseEdition({ id: 'x-am', date: '어제' }).value).toBeNull();
});

test('목록 파서: 최신순 정렬, 깨진 항목 건너뜀', () => {
  const p = parseIndex({ schemaVersion: 1, updatedAt: 't', latest: 'b', editions: [{ id: '2026-11-26-am', date: '2026-11-26' }, 5, { id: '2026-11-27-pm', date: '2026-11-27', slot: 'pm', headline: ['a', 2, 'b'], regions: ['KR', 3] }, { id: '', date: 'x' }] });
  expect(p.value!.editions.map((e) => e.id)).toEqual(['2026-11-27-pm', '2026-11-26-am']);
  expect(p.value!.editions[0]).toMatchObject({ slot: 'pm', headline: ['a', 'b'], regions: ['KR'], path: 'data/editions/2026-11-27-pm.json' });
  expect(p.warnings).toHaveLength(2);
  expect(parseIndex('x').value).toBeNull();
  expect(parseIndex({ schemaVersion: 3, editions: [] }).futureSchema).toBe(true);
});

test('픽스처 객체는 불변으로 안전하게 재파싱', () => {
  expect(edition('a').regions[0].items[0].tags).toEqual(['반도체', '수출']);
});

describe('쉬운 설명 필드', () => {
  const base = { schemaVersion: 1, id: '2026-11-28-pm', date: '2026-11-28', slot: 'pm', generatedAt: '2026-11-28T18:00:00+09:00', title: 't', headline: ['a', 'b', 'c'], regions: [{ code: 'KR', name: '한국', flag: '🇰🇷', summary: 's', items: [] }] };
  const item = (extra: Record<string, unknown>) => ({ id: 'kr-1', topic: 'tech', title: '제목', summary: '요약 문장이에요 길게 적어요.', importance: 3, confidence: 'high', sources: [{ name: 'A', url: 'https://e.com/a' }], ...extra });

  test('easy·terms·recap 를 읽고, 깨진 용어는 버린다', () => {
    const raw = { ...base, recap: '어제는 A, 오늘은 B', regions: [{ ...base.regions[0], items: [item({ easy: '쉽게 말하면 이런 뜻', terms: [{ term: 'GW', meaning: '전기 단위' }, { term: '', meaning: 'x' }, { term: 'k' }, 'bad'] })] }] };
    const e = parseEdition(raw).value!;
    expect(e.recap).toBe('어제는 A, 오늘은 B');
    const it = e.regions[0].items[0];
    expect(it.easy).toBe('쉽게 말하면 이런 뜻');
    expect(it.terms).toEqual([{ term: 'GW', meaning: '전기 단위' }]);
  });

  test('필드가 없어도(예전 회차) 기본값으로 읽힌다', () => {
    const e = parseEdition({ ...base, regions: [{ ...base.regions[0], items: [item({})] }] }).value!;
    expect(e.recap).toBeUndefined();
    expect(e.regions[0].items[0].easy).toBeUndefined();
    expect(e.regions[0].items[0].terms).toEqual([]);
  });
});

describe('큰 흐름(themes)·배경', () => {
  const base = { schemaVersion: 1, id: '2026-11-29-am', date: '2026-11-29', slot: 'am', generatedAt: '2026-11-29T01:00:00+09:00', title: 't', headline: ['a', 'b', 'c'] };
  const reg = { code: 'KR', name: '한국', flag: '🇰🇷', summary: 's', items: [{ id: 'kr-1', topic: 'tech', title: '제목', summary: '요약 문장이에요 길게 적어요.', background: '배경이에요', importance: 3, confidence: 'high', sources: [{ name: 'A', url: 'https://e.com/a' }] }] };
  test('themes 는 존재하는 항목 id 만 남기고, 항목이 없으면 버린다', () => {
    const e = parseEdition({ ...base, regions: [reg], themes: [{ title: 'AI', summary: '흐름 요약', items: ['kr-1', 'zz-9'] }, { title: '빈것', summary: 'x', items: ['zz-1'] }, { title: '', summary: 'x', items: ['kr-1'] }] }).value!;
    expect(e.themes).toEqual([{ title: 'AI', summary: '흐름 요약', items: ['kr-1'] }]);
    expect(e.regions[0].items[0].background).toBe('배경이에요');
    expect(parseEdition({ ...base, regions: [reg] }).value!.themes).toEqual([]);
  });
});

test('해설(explainer): 올바른 구역만 남기고 없는 항목 id 는 걸러낸다', () => {
  const base = raw('edition-a.json') as Record<string, unknown>;
  const regions = base.regions as { items: { id: string }[] }[];
  const goodId = regions[0].items[0].id;
  const withEx = { ...base, explainer: { title: '오늘 소식, 아주 쉽게', lead: '한눈에 보는 정리예요.', closing: '끝', sections: [
    { id: 'a', heading: '예산', happened: '무슨 일', toKnow: '알아둘 것', level: 'must', impact: [{ area: '내 지갑', text: '세금이 달라져요' }, { area: '', text: 'x' }], items: [goodId, 'nope-1'] },
    { id: 'b', heading: '영향 없는 구역', happened: 'x', toKnow: 'y', impact: [] },
    'bad',
  ] } };
  const p = parseEdition(withEx);
  const ex = p.value?.explainer;
  expect(ex?.sections).toHaveLength(1);
  expect(ex?.sections[0].impact).toEqual([{ area: '내 지갑', text: '세금이 달라져요' }]);
  expect(ex?.sections[0].items).toEqual([goodId]);
  expect(ex?.sections[0].level).toBe('must');
  expect(parseEdition({ ...base, explainer: { title: 't', lead: 'l', sections: [] } }).value?.explainer).toBeUndefined();
});
