import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { Alert, Pressable, Share, Text, View } from 'react-native';

import { isHttps } from '../lib/parse';
import { highlightRanges } from '../lib/search';
import { TOPIC_LABEL } from '../lib/group';
import { shareText } from '../lib/share';
import type { Item, Region } from '../lib/types';
import { useBrief } from '../store';
import { R } from '../theme';
import { Badge, Card, Txt, useUi } from './ui';

/** 검색어가 있으면 그 부분을 강조해 그린다 */
function Hl({ text, query, size, color, bold }: { text: string; query?: string; size: number; color?: string; bold?: boolean }) {
  const { t, fs } = useUi();
  const ranges = query ? highlightRanges(text, query) : [];
  if (!ranges.length) return <Txt size={size} color={color} bold={bold}>{text}</Txt>;
  const parts: React.ReactNode[] = [];
  let at = 0;
  ranges.forEach(([a, b], i) => {
    if (a > at) parts.push(text.slice(at, a));
    parts.push(<Text key={i} style={{ backgroundColor: t.warnSoft, color: t.text }}>{text.slice(a, b)}</Text>);
    at = b;
  });
  if (at < text.length) parts.push(text.slice(at));
  return <Text style={{ fontSize: fs(size), lineHeight: fs(size) * 1.45, color: color ?? t.text, fontWeight: bold ? '700' : '400' }}>{parts}</Text>;
}

export async function openLink(url: string) {
  if (!isHttps(url)) return Alert.alert('열 수 없는 링크예요', 'https 주소만 열 수 있어요.');
  try { await WebBrowser.openBrowserAsync(url); } catch { Alert.alert('링크를 열 수 없어요'); }
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { t } = useUi();
  return (
    <View style={{ gap: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: t.line }}>
      <Txt size={12} bold color={t.faint}>{title}</Txt>
      {children}
    </View>
  );
}

/** 기사(사건) 날짜 표시: 보도일이 있으면 보도일, 없으면 정리한 날 */
const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
const stamp = (published: string | undefined, edition: string) => (published ? `📅 ${md(published)} 보도${published !== edition ? ` · ${md(edition)} 브리핑에 정리` : ''}` : `📅 ${md(edition)} 브리핑에 정리`);

export function ItemCard({ edition, region, item, query, compact, collapsible }: { edition: { id: string; date: string }; region: Pick<Region, 'code' | 'name' | 'flag'>; item: Item; query?: string; compact?: boolean; collapsible?: boolean }) {
  const { t, fs } = useUi();
  // 접을 수 있는 카드(오늘 화면)는 핵심(중요도 3)만 펼쳐서 시작한다. 검색 결과 등은 늘 펼친다
  const [open, setOpen] = useState(!collapsible || item.importance === 3);
  const { isBookmarked, toggleBookmark } = useBrief();
  const saved = isBookmarked(edition.id, item.id);
  const toggle = async () => { await toggleBookmark(edition, region, item); };
  const hasMore = !!(item.background || item.whyItMatters || item.terms.length || item.tags.length || item.sources.length);
  return (
    <Card onLongPress={toggle} label={item.title} style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontSize: fs(16) }}>{region.flag}</Text>
        <Badge label={TOPIC_LABEL[item.topic]} />
        {item.importance === 3 ? <Badge label="핵심" tone="primary" /> : null}
        {item.isUpdate ? <Badge label="후속" tone="primary" /> : null}
        {item.confidence === 'low' ? <Badge label="미확인 포함" tone="warn" /> : null}
        <View style={{ flex: 1 }} />
        <Pressable accessibilityRole="button" accessibilityLabel={saved ? '저장 해제' : '저장'} onPress={toggle} hitSlop={10}>
          <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={22} color={saved ? t.primary : t.faint} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="공유" onPress={() => Share.share({ message: shareText(item, region, edition.date) })} hitSlop={10}>
          <Ionicons name="share-outline" size={22} color={t.faint} />
        </Pressable>
      </View>

      <Txt size={11} color={t.faint}>{stamp(item.publishedAt, edition.date)}</Txt>
      <Hl text={item.title} query={query} size={compact ? 16 : 18} bold />
      {item.easy ? <Txt size={15} color={t.sub}>{item.easy}</Txt> : null}
      {open || !collapsible
        ? <Hl text={item.summary} query={query} size={15} color={t.text} />
        : <Txt size={15} color={t.text} lines={3}>{item.summary}</Txt>}

      {open && item.background ? <Section title="배경"><Txt size={14} color={t.text}>{item.background}</Txt></Section> : null}
      {open && item.whyItMatters ? <Section title="왜 중요할까요"><Txt size={14} color={t.text}>{item.whyItMatters}</Txt></Section> : null}
      {open && item.terms.length ? (
        <Section title="용어 설명">
          {item.terms.map((x) => <Txt key={x.term} size={14} color={t.text}><Text style={{ fontWeight: '800' }}>{x.term}</Text>  {x.meaning}</Txt>)}
        </Section>
      ) : null}
      {open && item.tags.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {item.tags.map((tag) => (
            <Pressable key={tag} accessibilityRole="button" accessibilityLabel={`${tag} 이슈 추적`} onPress={() => router.push({ pathname: '/tag/[tag]', params: { tag } })} hitSlop={4}
              style={{ backgroundColor: t.input, borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ color: t.sub, fontSize: fs(12), fontWeight: '600' }}>#{tag}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {open && item.sources.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {item.sources.map((s) => (
            <Pressable key={s.url} accessibilityRole="link" accessibilityLabel={`${s.name} 원문 열기`} onPress={() => openLink(s.url)} hitSlop={4}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: t.line, borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 5 }}>
              <Ionicons name="open-outline" size={13} color={t.primary} />
              <Text style={{ color: t.primary, fontSize: fs(12), fontWeight: '700' }}>{s.name} 원문</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {collapsible && (hasMore || item.summary.length > 120) ? (
        <Pressable accessibilityRole="button" accessibilityLabel={open ? '접기' : '자세히 보기'} onPress={() => setOpen((v) => !v)} hitSlop={8} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text style={{ color: t.primary, fontSize: fs(13), fontWeight: '800' }}>{open ? '접기' : '자세히 보기'}</Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={t.primary} />
        </Pressable>
      ) : null}
    </Card>
  );
}
