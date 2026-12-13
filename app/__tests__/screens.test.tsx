/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock 이후에 화면을 불러오려고 require 를 쓴다 */
/**
 * 화면 스모크 테스트: 가짜 저장소(픽스처)로 모든 화면이 예외 없이 그려지는지 확인한다.
 * (기기에서 처음 열었을 때 흔한 런타임 오류 — 훅 순서, undefined 접근, 잘못된 import — 를 잡는 용도)
 */
import React from 'react';
import renderer, { act } from 'react-test-renderer';

import { makeBookmark } from '../src/lib/share';
import { DEFAULT_PREFS } from '../src/lib/types';
import { allEditions, edition, indexFixture } from './helpers';

const eds = allEditions();
const b = edition('b');
let mockParams: Record<string, string> = {};
const mockStore = {
  ready: true, prefs: DEFAULT_PREFS, setPrefs: jest.fn(async () => {}), hasToken: false, setToken: jest.fn(), removeToken: jest.fn(),
  index: indexFixture(), editions: eds, latest: eds[0],
  status: { refreshing: false, offline: false, error: undefined as string | undefined, fetchedAt: '2026-11-27T10:00:00Z', futureSchema: false, warnings: [] as string[] },
  hasNew: true, markSeen: jest.fn(), refresh: jest.fn(async () => {}),
  getEdition: jest.fn(async (id: string) => eds.find((e) => e.id === id) ?? null),
  bookmarks: [makeBookmark(b, b.regions[0], b.regions[0].items[0], '메모 내용')],
  isBookmarked: jest.fn((e: string, i: string) => e === '2026-11-27-am' && i === 'kr-1'),
  toggleBookmark: jest.fn(async () => true), setNote: jest.fn(), removeBookmark: jest.fn(),
  market: null as import('../src/lib/market').Market | null,
  tech: null as import('../src/lib/tech').Tech | null,
  guides: [] as never[], digest: null as never,
  newerApk: null as import('../src/lib/update').LatestApk | null, checkUpdate: jest.fn(async () => ({ n: 20, tag: 'apk-20', apkUrl: 'https://github.com/hwet-j/world-brief/releases/download/apk-20/world-brief-20.apk', page: 'https://github.com/hwet-j/world-brief/releases/tag/apk-20', publishedAt: null })),
  cache: jest.fn(async () => ({ editions: 3, bytes: 20_000 })), clearCache: jest.fn(async () => {}),
};

jest.mock('../src/store', () => ({ useBrief: () => mockStore, BriefProvider: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn() },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (cb: () => void) => { require('react').useEffect(cb, [cb]); },
  Stack: Object.assign(() => null, { Screen: () => null }),
  Tabs: Object.assign(() => null, { Screen: () => null }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }), SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({})) }));
jest.mock('expo-notifications', () => ({ AndroidImportance: { DEFAULT: 3 }, SchedulableTriggerInputTypes: { DAILY: 'daily' } }));
jest.mock('expo-sqlite', () => ({}));
jest.mock('expo-linking', () => ({ openURL: jest.fn(async () => true) }));
jest.mock('expo-secure-store', () => ({}));

const render = async (el: React.ReactElement) => {
  let r!: renderer.ReactTestRenderer;
  await act(async () => { r = renderer.create(el); });
  return r;
};
const collect = (n: unknown): string => (n == null ? '' : typeof n === 'string' ? n : Array.isArray(n) ? n.map(collect).join('') : collect((n as { children?: unknown }).children));
const text = (r: renderer.ReactTestRenderer) => collect(r.toJSON());
/** 글자로 버튼(onPress 가 있는 노드)을 찾아 누른다 */
const instText = (n: renderer.ReactTestInstance | string): string => (typeof n === 'string' ? n : n.children.map(instText).join(''));
const press = async (r: renderer.ReactTestRenderer, label: string) => {
  const node = r.root.findAll((n) => typeof n.props.onPress === 'function' && instText(n).includes(label))[0];
  if (!node) throw new Error(`버튼을 못 찾음: ${label}`);
  await act(async () => { node.props.onPress(); });
};

beforeAll(() => { jest.useFakeTimers().setSystemTime(new Date('2026-11-27T12:00:00+09:00')); });
afterAll(() => { jest.useRealTimers(); });
beforeEach(() => { mockParams = {}; mockStore.status = { ...mockStore.status, refreshing: false, offline: false, futureSchema: false, warnings: [] }; mockStore.latest = eds[0]; });

test('오늘: 헤드라인·지역 카드·앞으로 예정된 일', async () => {
  const Today = require('../src/app/(tabs)/index').default;
  const r = await render(<Today />);
  const t = text(r);
  expect(t).toContain('World Brief');
  expect(t).toContain('오늘의 핵심');
  expect(t).toContain('대한민국');
  r.unmount();
  mockStore.latest = b;
  const r2 = await render(<Today />);
  expect(text(r2)).toContain('앞으로 예정된 일');
  expect(text(r2)).toContain('가상의 정상회담');
  expect(text(r2)).not.toContain('이미 지난 일정');
  await press(r2, '미국');
  expect(text(r2)).toContain('미국');
});

test('오늘: 첫 실행(데이터 없음)·오프라인·오류·새 형식 배너', async () => {
  const Today = require('../src/app/(tabs)/index').default;
  mockStore.latest = null as never;
  expect(text(await render(<Today />))).toContain('아직 올라온 브리핑이 없어요');
  mockStore.status = { ...mockStore.status, offline: true, error: '네트워크에 연결할 수 없어요', futureSchema: true, warnings: ['w'] };
  mockStore.latest = eds[0];
  const t = text(await render(<Today />));
  expect(t).toContain('저장된 브리핑을 보여 드려요');
  expect(t).toContain('앱 업데이트가 필요');
  expect(t).toContain('건너뛰었어요');
});

test('보관함: 날짜별 목록과 검색(결과·없음)', async () => {
  const Archive = require('../src/app/(tabs)/archive').default;
  const r = await render(<Archive />);
  expect(text(r)).toContain('11월 27일 (금)');
  expect(text(r)).toContain('저녁');
  const input = r.root.findByProps({ accessibilityLabel: '소식 검색' });
  await act(async () => { input.props.onChangeText('반도체'); });
  expect(text(r)).toContain('3건');
  await act(async () => { input.props.onChangeText('zzzz없음'); });
  expect(text(r)).toContain('검색 결과가 없어요');
});

test('풀이 탭: 글 목록을 펼쳐 본다 / 흐름 탭: 종합 리포트와 용어 사전', async () => {
  const Guides = require('../src/app/(tabs)/guides').default;
  mockStore.guides = [{ id: 'g', emoji: '🔐', title: '테스트 글', asOf: '2026-12-03', lead: '리드 문장', sections: [{ heading: '소제목', body: '본문 내용', bullets: [] }], terms: [], sources: [] }] as never;
  const r = await render(<Guides />);
  expect(text(r)).toContain('테스트 글');
  await press(r, '테스트 글');
  expect(text(r)).toContain('본문 내용');
  mockStore.guides = [] as never;
  expect(text(await render(<Guides />))).toContain('아직 글이 없어요');
  const Flow = require('../src/app/(tabs)/flow').default;
  mockStore.digest = { updatedAt: '2026-12-04T19:00:00+09:00', from: '2026-12-02', to: '2026-12-04', title: '종합 제목', lead: '종합 리드', sections: [{ heading: '섹션', body: '섹션 본문', keyDates: [{ date: '2026-12-03', text: '사건' }] }], outlook: '전망' } as never;
  const f = text(await render(<Flow />));
  expect(f).toContain('종합 제목');
  expect(f).toContain('앞으로의 관전 포인트');
});

test('내 관심사 탭: 비었을 때 안내, 키워드가 있으면 소식 묶음', async () => {
  const Interests = require('../src/app/(tabs)/interests').default;
  mockStore.prefs = { ...DEFAULT_PREFS, interests: [] };
  expect(text(await render(<Interests />))).toContain('아직 관심사가 없어요');
  mockStore.prefs = { ...DEFAULT_PREFS, interests: ['__없는말__'] };
  const out = text(await render(<Interests />));
  expect(out).toContain('__없는말__');
  expect(out).toContain('0건');
  mockStore.prefs = DEFAULT_PREFS;
});

test('용어 탭: 일반 뜻과 소식별 쓰임, 검색', async () => {
  const Glossary = require('../src/app/(tabs)/glossary').default;
  const ed = structuredClone(mockStore.editions[0]) as typeof mockStore.editions[0];
  ed.regions[0].items[0].topic = 'tech';
  ed.regions[0].items[0].terms = [{ term: '모델', meaning: 'AI가 학습한 결과물.', general: '단순하게 나타낸 틀이나 본보기.' }];
  const prev = mockStore.editions; mockStore.editions = [ed] as never;
  const r = await render(<Glossary />);
  expect(text(r)).toContain('모델');
  expect(text(r)).toContain('일반적인 뜻');
  expect(text(r)).toContain('단순하게 나타낸 틀이나 본보기.');
  const input = r.root.findByProps({ accessibilityLabel: '용어 검색' });
  await act(async () => { input.props.onChangeText('zzzz없음'); });
  expect(text(r)).toContain('찾는 용어가 없어요');
  await act(async () => { input.props.onChangeText('학습한'); });
  expect(text(r)).toContain('모델');
  mockStore.editions = prev;
});

test('오늘 탭: 검색 입력줄이 검색 화면으로 이동', async () => {
  const Today = require('../src/app/(tabs)/index').default;
  const r = await render(<Today />);
  const bar = r.root.findByProps({ accessibilityLabel: '소식 검색 열기' });
  await act(async () => { bar.props.onPress(); });
  const { router } = require('expo-router');
  expect(router.push).toHaveBeenCalledWith({ pathname: '/archive', params: { focus: '1' } });
});

test('저장·설정·회차·지역·태그 화면', async () => {
  expect(text(await render(React.createElement(require('../src/app/(tabs)/saved').default)))).toContain('메모 내용');
  mockStore.bookmarks = [];
  expect(text(await render(React.createElement(require('../src/app/(tabs)/saved').default)))).toContain('저장한 소식이 없어요');
  expect(text(await render(React.createElement(require('../src/app/(tabs)/settings').default)))).toContain('데이터 저장소');

  mockParams = { id: '2026-11-27-am' };
  const Ed = require('../src/app/edition/[id]').default;
  expect(text(await render(<Ed />))).toContain('11월 27일 아침 브리핑');
  mockParams = { id: 'nope' };
  expect(text(await render(<Ed />))).toContain('불러올 수 없어요');

  mockParams = { editionId: '2026-11-27-am', code: 'KR' };
  const Reg = require('../src/app/region/[editionId]/[code]').default;
  const t = text(await render(<Reg />));
  expect(t).toContain('경제');
  expect(t).toContain('후속');
  expect(t).toContain('왜 중요할까요');
  mockParams = { editionId: '2026-11-27-am', code: 'ZZ' };
  expect(text(await render(<Reg />))).toContain('이번 회차에 없어요');

  mockParams = { tag: '반도체' };
  const Tag = require('../src/app/tag/[tag]').default;
  expect(text(await render(<Tag />))).toContain('11월 26일');
  mockParams = { tag: '없는태그' };
  expect(text(await render(<Tag />))).toContain('없어요');
});

test('세계 흐름: 이어지는 이야기와 타임라인', async () => {
  const Flow = require('../src/app/(tabs)/flow').default;
  const r = await render(<Flow />);
  const t = text(r);
  expect(t).toContain('세계 흐름');
  expect(t).toContain('반도체 경쟁');
  expect(t).toContain('관세 갈등');
  expect(t).toContain('최근 변화');
  await press(r, '관세 갈등');
  expect(text(r)).toContain('전개 과정');
  await press(r, '지난 이야기');
  expect(text(r)).toContain('잠잠해졌어요');
});

test('시세: 없으면 안내, 있으면 환율·주가 그룹과 추이를 보여 주고 눌러서 펼친다', async () => {
  const Market = require('../src/app/(tabs)/market').default;
  mockStore.market = null;
  let r = await render(<Market />);
  expect(text(r)).toContain('아직 시세가 없어요');
  const series = (base: number) => Array.from({ length: 30 }, (_, i) => ({ d: `2026-11-${String(i + 1).padStart(2, '0')}`, c: base + i }));
  mockStore.market = { updatedAt: '2026-11-27T02:00:00Z', items: [
    { id: 'usdkrw', name: '달러/원', sub: '1달러', group: 'fx', unit: '원', price: 1430, prev: 1429, change: 1, changePct: 0.07, asOf: null, stale: false, series: series(1400) },
    { id: 'kospi', name: '코스피', group: 'kr', unit: '', price: 2600, prev: 2610, change: -10, changePct: -0.38, asOf: null, stale: true, series: series(2500) },
    { id: 'nasdaq', name: '나스닥', group: 'us', unit: '', price: 18000, prev: 17900, change: 100, changePct: 0.56, asOf: null, stale: false, series: series(17000) },
  ] };
  r = await render(<Market />);
  const t = text(r);
  expect(t).toContain('환율 (미국·일본)');
  expect(t).toContain('한국 주가');
  expect(t).toContain('미국 주가');
  expect(t).toContain('1,430');
  expect(t).toContain('이전 값');
  await press(r, '달러/원');
  expect(text(r)).toContain('최고');
  mockStore.market = null;
});

test('엔지니어: 없으면 안내, 있으면 버전·공고 동향(3년차 기준)을 보여 준다', async () => {
  const Engineer = require('../src/app/(tabs)/engineer').default;
  mockStore.tech = null;
  let r = await render(<Engineer />);
  expect(text(r)).toContain('아직 엔지니어 정보가 없어요');
  mockStore.tech = { updatedAt: '2026-12-02T02:00:00Z', news: [{ source: 'Databricks Blog', title: '새 블로그 글', url: 'https://b.example/1', date: '2026-12-03' }], releases: [
    { id: 'spark', name: 'Apache Spark', version: 'v4.1.1', prevVersion: 'v4.1.0', publishedAt: '2026-12-01', url: 'https://github.com/apache/spark/releases/tag/v4.1.1', notes: '버그 수정', isNew: true, stale: false },
  ], jobs: { sample: 40, midSample: 28, krSample: 0, krMidSample: 0, krMidSkills: [], skills: [{ name: 'SQL', count: 38, pct: 95 }], midSkills: [{ name: 'Spark', count: 20, pct: 71 }], yearsDist: { '3': 10 }, sources: ['Remotive', 'HN'],
    postings: [{ title: 'Data Engineer', company: 'Acme', url: 'https://a.com/1', date: '2026-12-01', years: 3, skills: ['Spark', 'SQL'], source: 'HN', kr: false }] } };
  r = await render(<Engineer />);
  const t = text(r);
  expect(t).toContain('도구 최신 버전');
  expect(text(await render(React.createElement(require('../src/app/(tabs)/engineer').default)))).toContain('새 블로그 글');
  expect(t).toContain('v4.1.1');
  expect(t).toContain('NEW');
  expect(t).toContain('Spark');
  expect(t).toContain('71%');
  await press(r, '전체');
  expect(text(r)).toContain('95%');
  mockStore.tech = null;
});

test('설정: 앱 업데이트 섹션에서 새 버전을 확인하고 APK 받기 버튼을 누를 수 있다', async () => {
  const Settings = require('../src/app/(tabs)/settings').default;
  const Linking = require('expo-linking');
  const r = await render(<Settings />);
  expect(text(r)).toContain('앱 업데이트');
  expect(text(r)).toContain('아직 확인하지 않았어요');
  await press(r, '새 버전 확인');
  expect(mockStore.checkUpdate).toHaveBeenCalled();
  expect(text(r)).toContain('빌드 #20');
  await press(r, '최신 APK 받기');
  expect(Linking.openURL).toHaveBeenCalledWith('https://github.com/hwet-j/world-brief/releases/download/apk-20/world-brief-20.apk');
});
