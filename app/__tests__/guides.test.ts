import fs from 'fs';
import path from 'path';

import { parseGuides } from '../src/lib/guides';

test('실제 data/guides.json 이 앱 파서를 통과한다', () => {
  const raw = JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/guides.json'), 'utf8'));
  const g = parseGuides(raw)!;
  expect(g.map((x) => x.id)).toEqual(['rsa-bitcoin', 'warm-winter']);
  expect(g[0].sections.length).toBeGreaterThan(3);
  expect(g.every((x) => x.sources.every((s) => s.url.startsWith('https://')))).toBe(true);
});

test('형식이 틀린 글은 건너뛰고, 전부 틀리면 null', () => {
  expect(parseGuides({ schemaVersion: 2, guides: [] })).toBeNull();
  expect(parseGuides({ schemaVersion: 1, guides: [{ id: 'a', title: 't' }] })).toBeNull();
  const ok = parseGuides({ schemaVersion: 1, guides: [{ id: 'a', title: 't', lead: 'l', sections: [{ heading: 'h', body: 'b' }], sources: [{ title: 'x', url: 'http://bad' }] }, { id: 'b' }] })!;
  expect(ok).toHaveLength(1);
  expect(ok[0].sources).toEqual([]);
});
