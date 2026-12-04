import { router } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { dateLabel, relative, slotLabel, cmpId, kstStamp } from '../lib/time';
import { orderRegions, sortItems, TOPIC_ICON, TOPIC_LABEL } from '../lib/group';
import type { Edition, ExplainLevel, Explainer, IndexEntry, Item, Region, Topic } from '../lib/types';
import { dateOnly } from '../lib/misc';
import { useBrief } from '../store';
import { ItemCard } from './ItemCard';
import { useScrollToWindowY } from './Screen';
import { Badge, Banner, Button, Card, Chip, SectionTitle, Txt, useUi } from './ui';

const FIRST_PAGE = 10;

/** 이 회차보다 앞선 날짜의 마지막 회차들 (날짜마다 하나, 최근 2일) — "어제·그제는 어땠지?" */
export function previousDays(index: { editions: IndexEntry[] } | null | undefined, edition: { id: string; date: string }, days = 2): IndexEntry[] {
  if (!index) return [];
  const byDate = new Map<string, IndexEntry>();
  for (const e of [...index.editions].sort((a, b) => cmpId(b.id, a.id))) {
    if (e.date >= edition.date || byDate.has(e.date)) continue;
    byDate.set(e.date, e);
  }
  return [...byDate.values()].slice(0, days);
}

const LEVEL: Record<ExplainLevel, { label: string; tone: 'warn' | 'primary' | 'plain' }> = { must: { label: '주목', tone: 'warn' }, good: { label: '참고', tone: 'primary' }, fyi: { label: '배경 지식', tone: 'plain' } };

/** 에디터 노트: 무슨 일이었는지 · 알아두면 좋은 것 · 어디에 영향을 주는지를 항목마다 풀어서 보여 준다 */
function ExplainerCard({ ex, onShowItems }: { ex: Explainer; onShowItems: (ids: string[]) => void }) {
  const { t } = useUi();
  const [open, setOpen] = useState<string | null>(ex.sections[0]?.id ?? null);
  return (
    <View style={{ gap: 8 }}>
      <SectionTitle>📖 {ex.title}</SectionTitle>
      <Card style={{ gap: 6 }}>
        <Txt>{ex.lead}</Txt>
      </Card>
      {ex.sections.map((s) => {
        const isOpen = open === s.id;
        const lv = LEVEL[s.level ?? 'good'];
        return (
          <Card key={s.id} style={{ gap: 10 }} onPress={() => setOpen(isOpen ? null : s.id)} label={`${s.heading} ${isOpen ? '접기' : '자세히 보기'}`}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Txt size={16} bold style={{ flex: 1 } as never}>{s.heading}</Txt>
              <Badge label={lv.label} tone={lv.tone} />
            </View>
            {isOpen ? (
              <View style={{ gap: 12 }}>
                <View style={{ gap: 3 }}>
                  <Txt size={13} bold color={t.primary}>🧩 배경과 전개</Txt>
                  <Txt>{s.happened}</Txt>
                </View>
                <View style={{ gap: 3 }}>
                  <Txt size={13} bold color={t.primary}>💡 핵심 포인트</Txt>
                  <Txt>{s.toKnow}</Txt>
                </View>
                <View style={{ gap: 5 }}>
                  <Txt size={13} bold color={t.primary}>🎯 파급 영향</Txt>
                  {s.impact.map((m, i) => (
                    <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
                      <Txt size={14} bold style={{ width: 84 } as never}>{m.area}</Txt>
                      <Txt size={14} color={t.sub} style={{ flex: 1 } as never}>{m.text}</Txt>
                    </View>
                  ))}
                </View>
                {s.items.length ? <Button title={`관련 기사 ${s.items.length}건 보기`} kind="soft" onPress={() => onShowItems(s.items)} /> : null}
              </View>
            ) : <Txt size={14} color={t.sub}>{s.happened.length > 70 ? `${s.happened.slice(0, 70)}…` : s.happened}</Txt>}
          </Card>
        );
      })}
      {ex.closing ? <Txt size={14} color={t.sub}>{ex.closing}</Txt> : null}
    </View>
  );
}

interface Row { item: Item; region: Pick<Region, 'code' | 'name' | 'flag'> }

/** 한 회차의 화면: 오늘의 핵심 → 큰 흐름 → 어제와 이어서 → 소식 목록(분야·나라로 거르기) → 이번 주 주목 */
export function EditionView({ edition, showNew }: { edition: Edition; showNew?: boolean }) {
  const { t, prefs } = useUi();
  const { index } = useBrief();
  const [region, setRegion] = useState<string | null>(null);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [all, setAll] = useState(false);
  const [themeIdx, setThemeIdx] = useState<number | null>(null);
  const [focusIds, setFocusIds] = useState<string[] | null>(null);
  const toWindowY = useScrollToWindowY();
  const listRef = useRef<React.ComponentRef<typeof View>>(null);
  const scrollToList = () => setTimeout(() => listRef.current?.measureInWindow((_x, y) => { if (toWindowY && Number.isFinite(y)) toWindowY(y); }), 80);
  const regions = orderRegions(edition.regions, prefs);
  const rows: Row[] = useMemo(() => {
    const picked = regions.filter((r) => !region || r.code === region);
    const flat = picked.flatMap((r) => r.items.map((item) => ({ item, region: { code: r.code, name: r.name, flag: r.flag } })));
    const order = sortItems(flat.map((x) => x.item));
    return order.map((it) => flat.find((x) => x.item === it) as Row);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edition, region, prefs.hiddenRegions, prefs.regionOrder]);
  const topics = useMemo(() => {
    const m = new Map<Topic, number>();
    for (const r of rows) m.set(r.item.topic, (m.get(r.item.topic) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows]);
  const themeIds = focusIds ? new Set(focusIds) : themeIdx !== null ? new Set(edition.themes[themeIdx]?.items ?? []) : null;
  const filtered = rows.filter((r) => (!topic || r.item.topic === topic) && (!themeIds || themeIds.has(r.item.id)));
  const shown = all ? filtered : filtered.slice(0, FIRST_PAGE);
  const upcoming = edition.watchlist.filter((w) => w.date >= dateOnly(edition.generatedAt, edition.date)).sort((a, b) => a.date.localeCompare(b.date));
  const before = previousDays(index, edition);
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Txt size={22} bold lines={2} style={{ flexShrink: 1 } as never}>{edition.title}</Txt>
          {showNew ? <Badge label="NEW" tone="primary" /> : null}
        </View>
        <Txt size={13} color={t.sub}>{dateLabel(edition.date)} {slotLabel(edition.slot)} 브리핑 · {kstStamp(edition.generatedAt)} 정리 (한국 시간) · {relative(edition.generatedAt)}</Txt>
      </View>

      {edition.headline.length ? (
        <Card style={{ gap: 10, backgroundColor: t.primarySoft, borderWidth: 0 }}>
          <Txt size={13} bold color={t.primary}>오늘의 핵심</Txt>
          {edition.headline.map((h, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
              <Txt bold color={t.primary}>{i + 1}</Txt>
              <Txt style={{ flex: 1 } as never}>{h}</Txt>
            </View>
          ))}
        </Card>
      ) : null}

      {edition.explainer ? <ExplainerCard ex={edition.explainer} onShowItems={(ids) => { setFocusIds(ids); setThemeIdx(null); setTopic(null); setRegion(null); setAll(true); scrollToList(); }} /> : null}

      {edition.themes.length ? (
        <View style={{ gap: 8 }}>
          <SectionTitle>오늘의 큰 흐름</SectionTitle>
          {edition.themes.map((th, i) => (
            <Card key={th.title} style={{ gap: 6 }} onPress={() => { setFocusIds(null); setThemeIdx(themeIdx === i ? null : i); setTopic(null); setRegion(null); setAll(true); scrollToList(); }} label={`${th.title} 관련 소식 보기`}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Txt size={16} bold style={{ flex: 1 } as never}>{th.title}</Txt>
                <Badge label={themeIdx === i ? '보는 중' : `소식 ${th.items.length}건`} tone={themeIdx === i ? 'primary' : 'plain'} />
              </View>
              <Txt size={14} color={t.sub}>{th.summary}</Txt>
            </Card>
          ))}
        </View>
      ) : null}

      {edition.recap || before.length ? (
        <Card style={{ gap: 10 }}>
          <Txt size={13} bold color={t.primary}>어제부터 이어지는 이야기</Txt>
          {edition.recap ? <Txt>{edition.recap}</Txt> : null}
          {before.map((e) => (
            <View key={e.id} style={{ gap: 4 }}>
              <Txt size={13} bold color={t.sub} onPress={() => router.push({ pathname: '/edition/[id]', params: { id: e.id } })}>{dateLabel(e.date)} {slotLabel(e.slot)} ›</Txt>
              {e.headline.slice(0, 3).map((h, i) => <Txt key={i} size={14} color={t.text} lines={2}>• {h}</Txt>)}
            </View>
          ))}
        </Card>
      ) : null}

      <View ref={listRef} collapsable={false} style={{ gap: 8 }}>
        <SectionTitle right={focusIds || themeIdx !== null ? <Txt size={13} bold color={t.primary} onPress={() => { setThemeIdx(null); setFocusIds(null); }}>모두 보기</Txt> : undefined}>{focusIds ? '해설과 관련된 소식' : themeIdx !== null ? edition.themes[themeIdx]?.title : '오늘의 소식'}</SectionTitle>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip label={`전체 ${rows.length}`} on={topic === null} onPress={() => { setTopic(null); setAll(false); }} />
          {topics.map(([tp, n]) => <Chip key={tp} icon={TOPIC_ICON[tp]} label={`${TOPIC_LABEL[tp]} ${n}`} on={topic === tp} onPress={() => { setTopic(topic === tp ? null : tp); setAll(false); }} />)}
        </ScrollView>
        {regions.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label="모든 나라" on={region === null} onPress={() => { setRegion(null); setAll(false); }} />
            {regions.map((r) => <Chip key={r.code} icon={r.flag} label={r.name} on={region === r.code} onPress={() => { setRegion(region === r.code ? null : r.code); setAll(false); }} />)}
          </ScrollView>
        ) : null}
      </View>

      {regions.length === 0 ? <Banner text="표시할 지역이 없어요. 설정 → 관심 지역에서 지역을 켜 주세요." tone="info" onPress={() => router.push('/settings')} /> : null}
      {shown.map((r) => <ItemCard key={`${r.region.code}-${r.item.id}`} edition={edition} region={r.region} item={r.item} collapsible />)}
      {filtered.length > FIRST_PAGE && !all ? <Button title={`나머지 ${filtered.length - FIRST_PAGE}건 더 보기`} kind="soft" onPress={() => setAll(true)} /> : null}

      {upcoming.length ? (
        <>
          <SectionTitle>앞으로 예정된 일</SectionTitle>
          <Card style={{ gap: 8 }}>
            <Txt size={12} color={t.faint}>지금 기사에 나온 일 중 앞으로 발표·시행될 날짜예요. 아직 일어나지 않은 일이에요.</Txt>
            {upcoming.map((w, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
                <Txt bold color={t.primary} style={{ width: 70 } as never}>{dateLabel(w.date)}</Txt>
                <Txt style={{ flex: 1 } as never}>{w.region ? `[${w.region}] ` : ''}{w.title}</Txt>
              </View>
            ))}
          </Card>
        </>
      ) : null}
      {edition.notes ? <Txt size={12} color={t.faint}>※ {edition.notes}</Txt> : null}
    </View>
  );
}
