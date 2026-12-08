import * as WebBrowser from 'expo-web-browser';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';

import { ItemCard } from '../../components/ItemCard';
import { Screen } from '../../components/Screen';
import { SearchBar } from '../../components/SearchBar';
import { textMatch } from '../../lib/search';
import { Badge, Button, Card, Chip, Empty, SectionTitle, Txt, useUi } from '../../components/ui';
import { kstStamp } from '../../lib/time';
import type { SkillStat } from '../../lib/tech';
import { useBrief } from '../../store';

const open = (url: string) => { WebBrowser.openBrowserAsync(url).catch(() => undefined); };

/** 막대로 보는 기술 요구 비율 */
function SkillBars({ rows, max = 12 }: { rows: SkillStat[]; max?: number }) {
  const { t } = useUi();
  return (
    <View style={{ gap: 6 }}>
      {rows.slice(0, max).map((s) => (
        <View key={s.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Txt size={13} style={{ width: 92 } as never}>{s.name}</Txt>
          <View style={{ flex: 1, height: 10, backgroundColor: t.input, borderRadius: 5, overflow: 'hidden' }}>
            <View style={{ width: `${Math.max(3, s.pct)}%`, height: 10, backgroundColor: t.primary, borderRadius: 5 }} />
          </View>
          <Txt size={12} color={t.sub} style={{ width: 70, textAlign: 'right' } as never}>{`${s.pct}% · ${s.count}건`}</Txt>
        </View>
      ))}
    </View>
  );
}

export default function Engineer() {
  const { t } = useUi();
  const { tech, latest, status, refresh } = useBrief();
  const [mode, setMode] = useState<'kr' | 'mid' | 'all'>('mid');
  const [allRel, setAllRel] = useState(false);
  const [q, setQ] = useState('');
  const searching = !!q.trim();
  const de = latest?.regions.find((r) => r.code === 'DE') ?? null;
  const releases = useMemo(() => [...(tech?.releases ?? [])].filter((r) => textMatch(q, r.name, r.version, r.notes)).sort((a, b) => Number(b.isNew) - Number(a.isNew)), [tech, q]);
  const shownRel = allRel || searching ? releases : releases.slice(0, 6);
  const deItems = useMemo(() => (de?.items ?? []).filter((it) => textMatch(q, it.title, it.summary, it.background, ...it.tags, ...it.terms.map((x) => `${x.term} ${x.meaning}`))), [de, q]);
  const newsList = useMemo(() => (tech?.news ?? []).filter((n) => textMatch(q, n.title, n.source)), [tech, q]);
  const postings = useMemo(() => (tech?.jobs?.postings ?? []).filter((p) => textMatch(q, p.title, p.company, p.source, ...p.skills)), [tech, q]);
  const jobs = tech?.jobs ?? null;
  const skills = jobs ? (mode === 'kr' ? jobs.krMidSkills : mode === 'mid' ? jobs.midSkills : jobs.skills) : [];
  const hasKr = !!jobs && jobs.krMidSample > 0;

  return (
    <Screen title="엔지니어" subtitle={tech?.updatedAt ? `Databricks·Spark·AWS·Azure 소식과 공고 동향 · 수집 ${kstStamp(tech.updatedAt)}` : '데이터 엔지니어를 위한 소식과 공고 동향'} onRefresh={() => refresh({ force: true })} refreshing={status.refreshing}>
      {(tech || de) ? <SearchBar value={q} onChange={setQ} placeholder="새 기능·글·버전·공고 검색 (예: Delta)" label="엔지니어 검색" /> : null}
      {searching && !deItems.length && !newsList.length && !releases.length && !postings.length ? <Empty icon="search-outline" title="찾는 내용이 없어요" hint="다른 낱말로 찾아보세요." /> : null}
      {!tech && !de ? <Empty icon="construct-outline" title="아직 엔지니어 정보가 없어요" hint="당겨서 새로고침해 보세요. 도구 버전과 공고 동향은 하루 3번 갱신돼요." /> : null}

      {de && deItems.length ? (
        <View style={{ gap: 10 }}>
          <SectionTitle>🆕 새 기능·글 모음</SectionTitle>
          {de.summary ? <Txt size={13} color={t.sub}>{de.summary}</Txt> : null}
          {deItems.map((it) => <ItemCard key={it.id} edition={latest!} region={de} item={it} collapsible />)}
        </View>
      ) : null}

      {newsList.length ? (
        <View style={{ gap: 10 }}>
          <SectionTitle>📰 블로그 새 글 · 커뮤니티 인기글</SectionTitle>
          {newsList.map((n) => (
            <Card key={n.url} style={{ gap: 4 }} onPress={() => open(n.url)} label={n.title}>
              <Txt size={12} color={t.faint}>{`${n.source}${n.date ? ` · ${Number(n.date.slice(5, 7))}월 ${Number(n.date.slice(8, 10))}일` : ''}`}</Txt>
              <Txt bold>{n.title}</Txt>
            </Card>
          ))}
          <Txt size={12} color={t.faint}>※ 각 글의 게시일 기준이며, 수집 시점 이후의 글은 다음 갱신에 반영돼요.</Txt>
        </View>
      ) : null}

      {releases.length ? (
        <View style={{ gap: 10 }}>
          <SectionTitle>📦 도구 최신 버전</SectionTitle>
          <Txt size={12} color={t.faint}>GitHub 정식 릴리스 기준이에요. 최근 7일 안에 바뀐 버전은 NEW 로 표시돼요.</Txt>
          {shownRel.map((r) => (
            <Card key={r.id} style={{ gap: 6 }} onPress={() => open(r.url)} label={`${r.name} 릴리스 노트 열기`}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Txt bold style={{ flex: 1 } as never}>{r.name}</Txt>
                {r.isNew ? <Badge label="NEW" tone="warn" /> : null}
                <Txt bold color={t.primary}>{r.version}</Txt>
              </View>
              <Txt size={12} color={t.faint}>{r.publishedAt ? `${r.publishedAt} 배포` : ''}{r.isNew && r.prevVersion ? ` · 이전 ${r.prevVersion}` : ''}</Txt>
              {r.notes ? <Txt size={13} color={t.sub} lines={3}>{r.notes}</Txt> : null}
            </Card>
          ))}
          {!searching && releases.length > 6 ? <Button title={allRel ? '접기' : `나머지 ${releases.length - 6}개 더 보기`} kind="soft" onPress={() => setAllRel(!allRel)} /> : null}
        </View>
      ) : null}

      {jobs && !searching ? (
        <View style={{ gap: 10 }}>
          <SectionTitle>📋 데이터 엔지니어 공고 동향</SectionTitle>
          <Txt size={12} color={t.faint}>{`공고 ${jobs.sample}건 분석(${jobs.sources.join(' · ')}) · 요구 경력 2~5년이거나 명시 없는 공고 ${jobs.midSample}건이 3년차 기준${hasKr ? `, 그중 국내 ${jobs.krMidSample}건` : ''}이에요.`}</Txt>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {hasKr ? <Chip label="국내 3년차" on={mode === 'kr'} onPress={() => setMode('kr')} /> : null}
            <Chip label="3년차 기준" on={mode === 'mid'} onPress={() => setMode('mid')} />
            <Chip label="전체" on={mode === 'all'} onPress={() => setMode('all')} />
          </View>
          <Card style={{ gap: 8 }}>
            <Txt bold>{mode === 'kr' ? '국내 3년차 공고가 가장 많이 요구하는 기술' : mode === 'mid' ? '3년차 공고가 가장 많이 요구하는 기술' : '전체 공고가 가장 많이 요구하는 기술'}</Txt>
            {skills.length ? <SkillBars rows={skills} /> : <Txt size={13} color={t.sub}>분석할 공고가 아직 부족해요.</Txt>}
          </Card>
          {jobs.postings.length ? (
            <View style={{ gap: 8 }}>
              <Txt bold>최근 맞는 공고</Txt>
              {jobs.postings.map((p, i) => (
                <Card key={i} style={{ gap: 4 }} onPress={() => open(p.url)} label={`${p.title} 열기`}>
                  <Txt bold lines={2}>{p.title}</Txt>
                  <Txt size={12} color={t.faint}>{[p.kr ? '🇰🇷' : '', p.company, p.source, p.date, p.years !== null ? `경력 ${p.years}년+` : '경력 미명시'].filter(Boolean).join(' · ')}</Txt>
                  {p.skills.length ? <Txt size={12} color={t.sub}>{p.skills.join(' · ')}</Txt> : null}
                </Card>
              ))}
            </View>
          ) : null}
          <Txt size={12} color={t.faint}>{hasKr ? '※ 국내(점핏)와 해외·원격 공고를 함께 분석해요. 표본이 작아 경향 참고용이에요.' : '※ 해외·원격 공고 위주의 표본이라 국내 시장과 다를 수 있어요.'}</Txt>
        </View>
      ) : null}
      {searching && postings.length ? (
        <View style={{ gap: 8 }}>
          <SectionTitle>📋 공고</SectionTitle>
          {postings.map((p, i) => (
            <Card key={i} style={{ gap: 4 }} onPress={() => open(p.url)} label={`${p.title} 열기`}>
              <Txt bold lines={2}>{p.title}</Txt>
              <Txt size={12} color={t.faint}>{[p.company, p.source, p.date].filter(Boolean).join(' · ')}</Txt>
              {p.skills.length ? <Txt size={12} color={t.sub}>{p.skills.join(' · ')}</Txt> : null}
            </Card>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
