import { addInterest, cleanKeyword, interestHits, MAX_INTERESTS, removeInterest, suggestKeywords } from '../src/lib/interests';
import { allEditions } from './helpers';

describe('interests', () => {
  it('키워드를 정리하고 중복·빈 값은 무시한다', () => {
    expect(cleanKeyword('  반도체   수출 ')).toBe('반도체 수출');
    expect(cleanKeyword('   ')).toBeNull();
    expect(addInterest(['AI'], 'ai')).toEqual(['AI']);
    expect(addInterest(['AI'], '')).toEqual(['AI']);
    expect(addInterest(['AI'], '금리')).toEqual(['AI', '금리']);
    const full = Array.from({ length: MAX_INTERESTS }, (_, i) => `k${i}`);
    expect(addInterest(full, '새것')).toBe(full);
  });
  it('삭제는 대소문자 구분 없이', () => {
    expect(removeInterest(['AI', '금리'], 'ai')).toEqual(['금리']);
  });
  it('관심사별로 소식을 찾고 추천은 이미 고른 것을 뺀다', () => {
    const eds = allEditions();
    const tag = eds[0].regions.flatMap((r) => r.items).flatMap((i) => i.tags)[0];
    if (!tag) return;
    const g = interestHits(eds, [tag, '__없는말__']);
    expect(g[0].hits.length).toBeGreaterThan(0);
    expect(g[1].hits).toEqual([]);
    expect(suggestKeywords(eds, [tag])).not.toContain(tag);
  });
});
