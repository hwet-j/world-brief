import { flowStories, glossary } from '../src/lib/flow';
import { parseEdition } from '../src/lib/parse';
import { allEditions, edition, raw } from './helpers';

test('파서: 잘못된 id 의 이야기는 버리고 없는 항목 id 는 걸러낸다', () => {
  const c = edition('c');
  expect(c.worldFlow.map((w) => w.id)).toEqual(['tariffs', 'chips']);
  const p = parseEdition({ ...(raw('edition-c.json') as object), worldFlow: [
    { id: 'x-1', title: 't', stage: 'weird', summary: 's', today: 'd', items: ['kr-1', 'nope'] },
    { id: 'Bad Id!', title: '버려짐', stage: 'new', summary: 's', today: 'd', items: [] },
  ] });
  expect(p.value!.worldFlow.map((w) => w.id)).toEqual(['x-1']);
  expect(p.value!.worldFlow[0]).toMatchObject({ stage: 'ongoing', items: ['kr-1'] });
});

test('worldFlow 가 없는 예전 회차는 빈 목록', () => {
  const r = raw('edition-a.json') as Record<string, unknown>;
  delete r.worldFlow;
  expect(parseEdition(r).value!.worldFlow).toEqual([]);
});

test('이야기별 타임라인: 같은 id 를 날짜순으로 잇고, 같은 말은 한 번만, 최신 회차 것이 먼저', () => {
  const s = flowStories(allEditions());
  // 최신 회차에 있는 이야기 먼저, 그 안에서는 새로 떠오른 것 → 이어지는 것, 지난 이야기는 맨 뒤
  expect(s.map((x) => x.id)).toEqual(['chips', 'tariffs', 'old-story']);
  const t = s.find((x) => x.id === 'tariffs')!;
  expect(t.current).toBe(true);
  expect(t.stage).toBe('ongoing');
  expect(t.summary).toBe('관세 이야기가 계속돼요.');
  // a(관세안이 처음 나왔어요) → b(협상이 시작됐어요) → c(같은 말이라 합침)
  expect(t.timeline.map((p) => p.text)).toEqual(['관세안이 처음 나왔어요.', '협상이 시작됐어요.']);
  expect(t.timeline[0].date < t.timeline[1].date).toBe(true);
  expect(t.items.map((x) => x.item.id)).toEqual(['kr-1']);
  const old = s[2];
  expect(old.current).toBe(false);
});

test('용어사전: 같은 용어는 최신 설명, 가나다순, 등장 횟수', () => {
  const g = glossary(allEditions());
  expect(g.map((x) => x.term)).toEqual(['GDP', '관세'].sort((a, b) => a.localeCompare(b, 'ko')));
  const tariff = g.find((x) => x.term === '관세')!;
  expect(tariff.meaning).toBe('수입품에 붙는 세금(최신 설명).');
  expect(tariff.count).toBe(2);
});
