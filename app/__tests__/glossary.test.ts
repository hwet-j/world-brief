import { buildGlossary, searchGlossary } from '../src/lib/glossary';
import { addDays, searchEditions, textMatch } from '../src/lib/search';
import type { Edition } from '../src/lib/types';
import { allEditions } from './helpers';

/** 같은 낱말("모델")이 서로 다른 분야 소식에서 다른 뜻으로 쓰인 상황을 만든다 */
function twoUsage(): Edition[] {
  const [c, b] = allEditions();
  const tech = structuredClone(c) as Edition;
  const econ = structuredClone(b) as Edition;
  tech.regions[0].items[0].topic = 'tech';
  tech.regions[0].items[0].terms = [{ term: '모델', meaning: 'AI가 학습한 결과물인 프로그램.', general: '어떤 것을 단순하게 나타낸 틀이나 본보기.' }];
  econ.regions[0].items[0].topic = 'economy';
  econ.regions[0].items[0].terms = [{ term: '모델', meaning: '경제 전망을 계산하는 수식 체계.' }];
  return [tech, econ];
}

test('용어: 같은 낱말은 한 항목으로 묶고 일반 뜻과 분야별 쓰임을 나눈다', () => {
  const g = buildGlossary(twoUsage()).find((x) => x.term === '모델')!;
  expect(g.count).toBe(2);
  expect(g.general).toBe('어떤 것을 단순하게 나타낸 틀이나 본보기.');
  expect(g.uses.map((u) => u.label).sort()).toEqual(['경제', '기술']);
  expect(g.uses.every((u) => u.meaning && u.editionId)).toBe(true);
});

test('용어: 일반 뜻이 없는 옛 데이터는 general 없이 분야별 설명만, 같은 설명은 한 번만', () => {
  const [a] = twoUsage();
  const dup = structuredClone(a) as Edition;
  dup.id = '2026-11-20-am'; dup.date = '2026-11-20';
  dup.regions[0].items[0].terms = [{ term: '모델', meaning: 'AI가 학습한 결과물인 프로그램.' }];
  const only = buildGlossary([dup]).find((x) => x.term === '모델')!;
  expect(only.general).toBeUndefined();
  const merged = buildGlossary([a, dup]).find((x) => x.term === '모델')!;
  expect(merged.uses).toHaveLength(1);
  expect(merged.count).toBe(2);
});

test('용어: 관심사 풀이 용어도 포함하고 가나다순', () => {
  const guides = [{ id: 'g', emoji: '🔐', title: 'RSA와 비트코인', asOf: '2026-12-03', lead: '', sections: [], terms: [{ term: '소인수분해', easy: '큰 수를 곱셈의 재료로 쪼개기.' }], sources: [] }];
  const list = buildGlossary(twoUsage(), guides as never);
  const f = list.find((x) => x.term === '소인수분해')!;
  expect(f.uses[0].topic).toBe('guide');
  expect(f.uses[0].label).toContain('RSA와 비트코인');
  const names = list.map((x) => x.term);
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'ko')));
});

test('용어 검색: 낱말·뜻·분야로 찾고 낱말 일치가 먼저, 빈 검색어는 전체', () => {
  const list = buildGlossary(twoUsage());
  expect(searchGlossary(list, '')).toBe(list);
  expect(searchGlossary(list, '모델')[0].term).toBe('모델');
  expect(searchGlossary(list, '수식 체계').map((x) => x.term)).toEqual(['모델']); // 뜻 안의 말로 찾기
  expect(searchGlossary(list, '본보기').map((x) => x.term)).toEqual(['모델']); // 일반 뜻으로 찾기
  expect(searchGlossary(list, '없는낱말없음')).toEqual([]);
});

test('textMatch: 모든 낱말 포함, 빈 검색어는 통과, 대소문자·유니코드 정규화 무시', () => {
  expect(textMatch('', 'a')).toBe(true);
  expect(textMatch('Delta Lake', 'delta lake 4.0 릴리스')).toBe(true);
  expect(textMatch('delta spark', 'delta lake')).toBe(false);
  expect(textMatch('한글', undefined, '한글'.normalize('NFD'))).toBe(true);
});

test('날짜 검색: 범위 안의 회차만, 검색어 없이 날짜만으로도 목록', () => {
  const eds = allEditions();
  const dates = eds.map((e) => e.date).sort();
  const first = dates[0];
  const only = searchEditions(eds, '', { range: { from: first, to: first } });
  expect(only.length).toBeGreaterThan(0);
  expect(only.every((h) => h.editionDate === first)).toBe(true);
  expect(searchEditions(eds, '', {})).toEqual([]);
  expect(searchEditions(eds, '', { range: { from: addDays(dates[dates.length - 1], 1) } })).toEqual([]);
  expect(addDays('2026-12-01', -1)).toBe('2026-11-30');
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
});
