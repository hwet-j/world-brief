import React, { useMemo, useState } from 'react';
import { View } from 'react-native';

import { ItemCard } from '../../components/ItemCard';
import { router } from 'expo-router';
import { Screen } from '../../components/Screen';
import { SearchBar } from '../../components/SearchBar';
import { Badge, Button, Card, Chip, Empty, SectionTitle, Txt, useUi } from '../../components/ui';
import { STAGE_LABEL, flowStories } from '../../lib/flow';
import { textMatch } from '../../lib/search';
import { kstStamp, slotLabel } from '../../lib/time';
import { useBrief } from '../../store';

const dayLabel = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

export default function Flow() {
  const { t } = useUi();
  const { editions, latest, status, refresh, digest } = useBrief();
  const [q, setQ] = useState('');
  const allStories = useMemo(() => flowStories(editions), [editions]);
  const stories = useMemo(() => allStories.filter((s) => textMatch(q, s.title, s.summary, s.today, ...s.timeline.map((p) => p.text), ...s.items.map((x) => x.item.title))), [allStories, q]);
  const [showOld, setShowOld] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const current = stories.filter((s) => s.current);
  const old = stories.filter((s) => !s.current);

  return (
    <Screen title="세계 흐름" subtitle="최근 며칠을 종합한 리포트와, 이어지고 있는 큰 이야기" onRefresh={() => refresh({ force: true })} refreshing={status.refreshing}>
      <SearchBar value={q} onChange={setQ} placeholder="이야기·흐름 검색 (예: 관세)" label="흐름 검색" />
      {digest && !q.trim() ? (
        <View style={{ gap: 10 }}>
          <SectionTitle>📰 최근 흐름 종합</SectionTitle>
          <Card style={{ gap: 10, backgroundColor: t.primarySoft, borderWidth: 0 }}>
            <Txt size={12} bold color={t.primary}>{`${dayLabel(digest.from)} – ${dayLabel(digest.to)} 브리핑을 종합했습니다${digest.updatedAt ? ` · ${kstStamp(digest.updatedAt)} 작성` : ''}`}</Txt>
            <Txt size={18} bold>{digest.title}</Txt>
            <Txt>{digest.lead}</Txt>
          </Card>
          {digest.sections.map((sec) => (
            <Card key={sec.heading} style={{ gap: 8 }}>
              <Txt size={16} bold>{sec.heading}</Txt>
              <Txt>{sec.body}</Txt>
              {sec.keyDates.length ? (
                <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: t.line, paddingTop: 8 }}>
                  {sec.keyDates.map((k) => (
                    <View key={k.date + k.text} style={{ flexDirection: 'row', gap: 8 }}>
                      <Txt size={12} color={t.faint} style={{ width: 40 }}>{dayLabel(k.date)}</Txt>
                      <Txt size={13} color={t.sub} style={{ flex: 1 } as never}>{k.text}</Txt>
                    </View>
                  ))}
                </View>
              ) : null}
            </Card>
          ))}
          {digest.outlook ? (
            <Card style={{ gap: 4 }}>
              <Txt size={13} bold color={t.primary}>앞으로의 관전 포인트</Txt>
              <Txt color={t.sub}>{digest.outlook}</Txt>
            </Card>
          ) : null}
        </View>
      ) : null}
      {stories.length ? <SectionTitle>🧵 이어지고 있는 이야기</SectionTitle> : null}
      {q.trim() && !stories.length ? <Empty icon="search-outline" title="찾는 이야기가 없어요" hint="다른 낱말로 찾아보세요." /> : null}
      {!q.trim() && (!latest || !stories.length) ? <Empty title="아직 이어지는 이야기가 없어요" hint="브리핑이 쌓이면 같은 이야기가 며칠에 걸쳐 어떻게 이어졌는지 여기에 모여요." /> : null}
      {current.map((s) => {
        const expanded = open === s.id;
        return (
          <Card key={s.id} style={{ gap: 10 }} onPress={() => setOpen(expanded ? null : s.id)} label={`${s.title} 자세히`}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Badge label={STAGE_LABEL[s.stage]} tone={s.stage === 'new' ? 'warn' : s.stage === 'cooling' ? 'plain' : 'primary'} />
              {s.timeline.length > 1 ? <Txt size={12} color={t.faint}>{`${dayLabel(s.timeline[0].date)}부터 ${s.timeline.length}번 이어짐`}</Txt> : null}
            </View>
            <Txt bold size={17}>{s.title}</Txt>
            <Txt color={t.sub}>{s.summary}</Txt>
            <View style={{ backgroundColor: t.primarySoft, borderRadius: 10, padding: 10, gap: 2 }}>
              <Txt size={12} bold color={t.primary}>최근 변화</Txt>
              <Txt>{s.today}</Txt>
            </View>
            {expanded ? (
              <View style={{ gap: 10 }}>
                {s.timeline.length > 1 ? (
                  <View style={{ gap: 6 }}>
                    <Txt size={12} bold color={t.sub}>전개 과정</Txt>
                    {[...s.timeline].reverse().map((p) => (
                      <View key={p.editionId} style={{ flexDirection: 'row', gap: 8 }}>
                        <Txt size={12} color={t.faint} style={{ width: 52 }}>{`${dayLabel(p.date)} ${slotLabel(p.slot)}`}</Txt>
                        <View style={{ flex: 1 }}><Txt size={13}>{p.text}</Txt></View>
                      </View>
                    ))}
                  </View>
                ) : null}
                {s.items.length ? <Txt size={12} bold color={t.sub}>관련 소식</Txt> : null}
                {s.items.map(({ region, item }) => (
                  <ItemCard key={item.id} edition={latest!} region={{ code: region.code, name: region.name, flag: region.flag }} item={item} compact />
                ))}
              </View>
            ) : <Txt size={12} color={t.faint}>이어진 과정 보기 ›</Txt>}
          </Card>
        );
      })}
      {old.length ? (
        <>
          <Chip label={showOld ? '지난 이야기 접기' : `지난 이야기 ${old.length}개 보기`} onPress={() => setShowOld((v) => !v)} />
          {showOld ? old.map((s) => (
            <Card key={s.id} style={{ gap: 4 }}>
              <Txt bold>{s.title}</Txt>
              <Txt size={13} color={t.sub}>{s.timeline[s.timeline.length - 1]?.text}</Txt>
              <Txt size={12} color={t.faint}>{`마지막 언급 ${dayLabel(s.lastDate)}`}</Txt>
            </Card>
          )) : null}
        </>
      ) : null}
      <Button title="📚 용어 사전 열기" kind="soft" onPress={() => router.push('/glossary')} />
    </Screen>
  );
}
