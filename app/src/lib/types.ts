/** 앱이 쓰는 브리핑 데이터 형태 (원본 스키마: 저장소 docs/schema.md). 알 수 없는 필드는 파서가 버린다 */
export type Slot = 'am' | 'md' | 'pm' | 'ev';
export type Topic = 'politics' | 'economy' | 'society' | 'world' | 'tech' | 'security' | 'energy' | 'climate' | 'health' | 'culture' | 'entertainment' | 'game' | 'sports' | 'science' | 'trivia' | 'viral' | 'career' | 'data' | 'money' | 'policy' | 'release' | 'job' | 'other';
export type Confidence = 'high' | 'medium' | 'low';

export interface Source { name: string; url: string; lang?: string }
/** meaning = 이 소식에서의 뜻, general = 주제와 무관한 일반적인 뜻(선택). 같은 낱말이 분야마다 다르게 쓰이므로 둘을 나눠 적는다 */
export interface Term { term: string; meaning: string; general?: string }
export interface Item {
  id: string; topic: Topic; title: string; summary: string; whyItMatters?: string;
  /** (예전 회차) 한두 문장 풀이 — 이제는 요약에 포함. 있으면 요약 위에 그대로 보여 준다 */
  easy?: string;
  /** 이 일이 나온 배경·맥락 */
  background?: string;
  /** 어려운 용어 풀이 */
  terms: Term[];
  importance: 1 | 2 | 3; confidence: Confidence; publishedAt?: string; isUpdate: boolean; tags: string[]; sources: Source[];
}
export interface Region { code: string; name: string; flag: string; summary: string; items: Item[] }
export interface Watch { date: string; title: string; region?: string }
export interface Edition {
  schemaVersion: number; id: string; date: string; slot: Slot; generatedAt: string; title: string;
  headline: string[]; regions: Region[]; watchlist: Watch[]; notes?: string;
  /** 어제와 이어서 본 오늘의 흐름 ("어제는 …, 오늘은 …") */
  recap?: string;
  /** 오늘 소식들을 관통하는 큰 흐름 */
  themes: Theme[];
  /** 세계 흐름: 이어지는 큰 이야기들 */
  worldFlow: WorldFlow[];
  /** 아주 쉽게 풀어 쓴 해설(무슨 일 · 알아두면 좋은 것 · 어디에 영향) */
  explainer?: Explainer;
}
export type ExplainLevel = 'must' | 'good' | 'fyi';
export interface ExplainImpact { area: string; text: string }
export interface ExplainSection { id: string; heading: string; happened: string; toKnow: string; impact: ExplainImpact[]; level?: ExplainLevel; items: string[] }
export interface Explainer { title: string; lead: string; sections: ExplainSection[]; closing?: string }
export type FlowStage = 'new' | 'ongoing' | 'cooling';
/** 며칠에 걸쳐 이어지는 큰 이야기. 같은 id 를 회차마다 이어 쓰면 앱이 날짜별 타임라인으로 쌓는다 */
export interface WorldFlow { id: string; title: string; stage: FlowStage; summary: string; today: string; items: string[] }
export interface Theme { title: string; summary: string; items: string[] }
export interface IndexEntry { id: string; date: string; generatedAt?: string; slot: Slot; title: string; headline: string[]; regions: string[]; itemCount: number; path: string }
export interface BriefIndex { schemaVersion: number; updatedAt: string; latest: string | null; editions: IndexEntry[] }

export interface Parsed<T> { value: T | null; warnings: string[]; futureSchema: boolean }

export interface Bookmark {
  key: string; // `${editionId}/${itemId}`
  editionId: string; editionDate: string; regionCode: string; regionName: string; flag: string;
  item: Item; note: string; savedAt: string;
}

export type FontScale = 'small' | 'normal' | 'large' | 'xlarge';
export type ThemeMode = 'system' | 'light' | 'dark';
export interface Prefs {
  owner: string; repo: string; branch: string;
  hiddenRegions: string[]; regionOrder: string[];
  /** 내가 직접 정한 관심사 키워드 (기기에만 저장) */
  interests: string[];
  fontScale: FontScale; theme: ThemeMode;
  refreshMinutes: number; keepEditions: number;
  notify: boolean; notifyHour: number; notifyMinute: number;
}
export const DEFAULT_PREFS: Prefs = {
  owner: 'hwet-j', repo: 'world-brief', branch: 'main',
  hiddenRegions: [], regionOrder: [], interests: [], fontScale: 'normal', theme: 'system',
  refreshMinutes: 30, keepEditions: 90, notify: false, notifyHour: 7, notifyMinute: 40,
};
