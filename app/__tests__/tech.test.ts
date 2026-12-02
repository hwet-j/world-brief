import { parseTech } from '../src/lib/tech';

const rel = (over: Record<string, unknown> = {}) => ({ id: 'spark', name: 'Apache Spark', version: 'v4.1.0', prevVersion: null, publishedAt: '2026-12-01', url: 'https://github.com/apache/spark/releases/tag/v4.1.0', notes: '새 기능', isNew: true, ...over });

test('tech 파싱: 올바른 릴리스·채용 분석만 남김', () => {
  const t = parseTech({ schemaVersion: 1, updatedAt: '2026-12-02T00:00:00Z', releases: [rel(), rel({ id: 'bad', url: 'http://x' }), rel({ id: 'x', version: undefined })], jobs: { sample: 30, midSample: 20, skills: [{ name: 'SQL', count: 25, pct: 83 }, { name: 1 }], midSkills: [], yearsDist: { '3': 5, x: 'no' }, sources: ['HN'], postings: [{ title: 'Data Engineer', company: 'A', url: 'https://a.com/1', date: '2026-12-01', years: 3, skills: ['SQL', 1], source: 'HN' }, { title: 'no url' }] } });
  expect(t?.releases.map((r) => r.id)).toEqual(['spark']);
  expect(t?.releases[0].isNew).toBe(true);
  expect(t?.jobs?.skills).toEqual([{ name: 'SQL', count: 25, pct: 83 }]);
  expect(t?.jobs?.yearsDist).toEqual({ '3': 5 });
  expect(t?.jobs?.postings).toHaveLength(1);
  expect(t?.jobs?.postings[0].skills).toEqual(['SQL']);
});
test('tech 파싱: 형식이 다르거나 비어 있으면 null', () => {
  expect(parseTech(null)).toBeNull();
  expect(parseTech({ schemaVersion: 2 })).toBeNull();
  expect(parseTech({ schemaVersion: 1, releases: [] })).toBeNull();
});
