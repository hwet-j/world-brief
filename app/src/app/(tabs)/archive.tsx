import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { ItemCard } from '../../components/ItemCard';
import { Screen } from '../../components/Screen';
import { SearchBar } from '../../components/SearchBar';
import { Badge, Card, Chip, Empty, Txt, useUi } from '../../components/ui';
import { addDays, searchEditions, type DateRange } from '../../lib/search';
import { dateLabel, slotLabel } from '../../lib/time';
import type { IndexEntry } from '../../lib/types';
import { useBrief } from '../../store';

type Preset = 'all' | 'today' | '7' | '30' | { date: string };
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

/** 보관함·검색: 키워드와 날짜(오늘·최근 7일·30일·특정 날짜)로 지난 소식을 찾는다 */
export default function Archive() {
  const { t } = useUi();
  const { index, editions, status, refresh } = useBrief();
  const params = useLocalSearchParams<{ focus?: string }>();
  const [q, setQ] = useState('');
  const [preset, setPreset] = useState<Preset>('all');
  const days = useMemo(() => {
    const m = new Map<string, IndexEntry[]>();
    for (const e of index?.editions ?? []) m.set(e.date, [...(m.get(e.date) ?? []), e]);
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [index]);
  // '오늘'은 달력의 오늘이 아니라 가장 최근 회차의 날짜 (오늘 브리핑이 아직 없을 수 있어서)
  const newest = days[0]?.[0] ?? editions.map((e) => e.date).sort().pop() ?? '';
  const range: DateRange | undefined = useMemo(() => {
    if (!newest || preset === 'all') return undefined;
    if (preset === 'today') return { from: newest, to: newest };
    if (preset === '7') return { from: addDays(newest, -6), to: newest };
    if (preset === '30') return { from: addDays(newest, -29), to: newest };
    return { from: preset.date, to: preset.date };
  }, [preset, newest]);
  const hits = useMemo(() => searchEditions(editions, q, { range }), [editions, q, range]);
  const searching = !!q.trim() || !!range;
  const edById = useMemo(() => new Map(editions.map((e) => [e.id, e])), [editions]);
  const is = (p: Preset) => (typeof p === 'string' ? preset === p : typeof preset === 'object' && preset.date === p.date);

  return (
    <Screen title="검색·보관함" subtitle={`저장된 회차 ${editions.length}개에서 찾아요`} onRefresh={() => refresh({ force: true })} refreshing={status.refreshing}>
      <SearchBar value={q} onChange={setQ} placeholder="제목·요약·태그·출처·용어 검색 (예: 반도체)" label="소식 검색" autoFocus={params.focus === '1'} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
        <Chip label="전체" on={is('all')} onPress={() => setPreset('all')} />
        <Chip label="최근 날짜" on={is('today')} onPress={() => setPreset('today')} />
        <Chip label="7일" on={is('7')} onPress={() => setPreset('7')} />
        <Chip label="30일" on={is('30')} onPress={() => setPreset('30')} />
        {days.slice(0, 21).map(([d]) => <Chip key={d} label={md(d)} on={is({ date: d })} onPress={() => setPreset({ date: d })} />)}
      </ScrollView>

      {searching ? (
        hits.length ? (
          <>
            <Txt size={13} color={t.sub}>{hits.length}건{hits.length >= 80 ? '+' : ''} 찾았어요{range ? ` · ${range.from === range.to ? md(range.from ?? '') : `${md(range.from ?? '')}–${md(range.to ?? '')}`}` : ''}</Txt>
            {hits.map((h) => {
              const ed = edById.get(h.editionId);
              return ed ? (
                <View key={`${h.editionId}/${h.item.id}`} style={{ gap: 4 }}>
                  <Txt size={12} color={t.faint}>{dateLabel(h.editionDate)} · {h.flag} {h.regionName}</Txt>
                  <ItemCard edition={ed} region={{ code: h.regionCode, name: h.regionName, flag: h.flag }} item={h.item} query={q} compact />
                </View>
              ) : null;
            })}
          </>
        ) : <Empty icon="search-outline" title="검색 결과가 없어요" hint="다른 낱말이나 날짜로 찾아보세요. 앱에 저장된 회차에서만 검색해요." />
      ) : days.length ? (
        days.map(([date, list]) => (
          <View key={date} style={{ gap: 8 }}>
            <Txt bold>{dateLabel(date)}</Txt>
            {list.map((e) => (
              <Card key={e.id} onPress={() => router.push({ pathname: '/edition/[id]', params: { id: e.id } })} label={`${e.title} 열기`} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Badge label={slotLabel(e.slot)} tone="primary" />
                  <Txt bold style={{ flex: 1 } as never} lines={1}>{e.title}</Txt>
                  <Txt size={12} color={t.faint}>{e.itemCount}건</Txt>
                </View>
                {e.headline.map((h, i) => <Txt key={i} size={14} color={t.sub} lines={1}>• {h}</Txt>)}
              </Card>
            ))}
          </View>
        ))
      ) : <Empty title="아직 보관된 브리핑이 없어요" hint="새 브리핑이 올라오면 날짜별로 쌓여요." />}
    </Screen>
  );
}
