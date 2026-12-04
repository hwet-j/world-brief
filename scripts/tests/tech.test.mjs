import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeJobs, fitsMid, latestFromTags, minYears, parseRelease, skillsOf } from '../fetch-tech.mjs';

const tool = { id: 'spark', name: 'Apache Spark', repo: 'apache/spark' };
const rel = (tag) => ({ tag_name: tag, published_at: '2026-12-01T10:00:00Z', html_url: 'https://github.com/apache/spark/releases/tag/' + tag, body: '## 새 기능\n* **A** (https://x.y) 개선' });

test('새 버전이면 changed/isNew, 같으면 이전 기록 유지', () => {
  const now = new Date('2026-12-02T00:00:00Z');
  const first = parseRelease(tool, rel('v4.1.0'), null, now);
  assert.equal(first.isNew, false);
  const bumped = parseRelease(tool, rel('v4.1.1'), first, now);
  assert.equal(bumped.isNew, true);
  assert.equal(bumped.prevVersion, 'v4.1.0');
  const later = parseRelease(tool, rel('v4.1.1'), bumped, new Date('2026-12-20T00:00:00Z'));
  assert.equal(later.isNew, false);
  assert.equal(parseRelease(tool, {}, null), null);
  assert.ok(!bumped.notes.includes('http'));
});
test('요구 경력과 3년차 적합 판정', () => {
  assert.equal(minYears('Requires 3+ years of experience'), 3);
  assert.equal(minYears('2-4 years in data'), 2);
  assert.equal(minYears('경력 5년 이상'), 5);
  assert.equal(minYears('no experience stated'), null);
  assert.ok(fitsMid(3) && fitsMid(null) && !fitsMid(8) && !fitsMid(1));
});
test('기술 키워드와 집계', () => {
  assert.deepEqual(skillsOf('Python, SQL, PySpark on Databricks and AWS Glue'), ['SQL', 'Python', 'Spark', 'Databricks', 'AWS', 'Glue']);
  const a = analyzeJobs([{ years: 3, skills: ['SQL', 'Spark'], kr: true }, { years: 9, skills: ['SQL'] }, { years: null, skills: ['SQL', 'dbt'] }]);
  assert.equal(a.krMidSample, 1); assert.equal(a.krMidSkills[0].name, 'SQL');
  assert.equal(a.sample, 3); assert.equal(a.midSample, 2);
  assert.equal(a.skills[0].name, 'SQL'); assert.equal(a.skills[0].pct, 100);
  assert.equal(a.midSkills.find((s) => s.name === 'Spark').pct, 50);
});

test('태그에서 정식 최신 버전 고르기', () => {
  const tags = ['v4.2.0-preview1', 'v4.1.1', 'v4.1.10', 'v4.1.2', 'v4.2.0-rc1'].map((name) => ({ name }));
  assert.equal(latestFromTags({ repo: 'apache/spark' }, tags).tag_name, 'v4.1.10');
  assert.equal(latestFromTags({ repo: 'a/b' }, []), null);
});

import { newsFrom } from '../fetch-tech.mjs';
test('블로그·HN 새 글을 한 목록으로 합친다', () => {
  const n = newsFrom([{ source: 'B', items: [{ title: '새 기능', link: 'https://b.example/1', publishedAt: '2026-12-03' }] }], [{ title: 'Show HN', url: 'http://x', objectID: '9', points: 120, created_at: '2026-12-03T01:00:00Z' }, { title: '', objectID: '1' }]);
  assert.equal(n.length, 2);
  assert.equal(n[1].url, 'https://news.ycombinator.com/item?id=9');
  assert.equal(n[1].source, 'Hacker News ▲120');
});
