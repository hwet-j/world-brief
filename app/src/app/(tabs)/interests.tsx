import React, { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { ItemCard } from '../../components/ItemCard';
import { Screen } from '../../components/Screen';
import { Button, Card, Chip, Empty, SectionTitle, Txt, useUi } from '../../components/ui';
import { addInterest, interestHits, removeInterest, suggestKeywords } from '../../lib/interests';
import { R } from '../../theme';
import { useBrief } from '../../store';

/** 내 관심사: 직접 정한 키워드로 세계 소식을 모아 본다 */
export default function InterestsScreen() {
  const { t, fs } = useUi();
  const { prefs, setPrefs, editions } = useBrief();
  const [text, setText] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const groups = useMemo(() => interestHits(editions, prefs.interests), [editions, prefs.interests]);
  const suggestions = useMemo(() => suggestKeywords(editions, prefs.interests), [editions, prefs.interests]);
  const add = (k: string) => { const next = addInterest(prefs.interests, k); if (next !== prefs.interests) setPrefs({ interests: next }); setText(''); };

  return (
    <Screen title="⭐ 내 관심사" subtitle="키워드를 정하면 세계 소식을 그 기준으로 모아 줘요">
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <TextInput value={text} onChangeText={setText} onSubmitEditing={() => add(text)} placeholder="관심 키워드 추가 (예: 반도체, 금리)" placeholderTextColor={t.faint}
          accessibilityLabel="관심 키워드 입력" returnKeyType="done" autoCorrect={false} autoCapitalize="none"
          style={{ flex: 1, minHeight: 46, fontSize: fs(15), color: t.text, backgroundColor: t.card, borderRadius: R.md, borderWidth: 1, borderColor: t.line, paddingHorizontal: 12 }} />
        <Button title="추가" onPress={() => add(text)} disabled={!text.trim()} />
      </View>
      {suggestions.length ? (
        <View style={{ gap: 6 }}>
          <Txt size={12} bold color={t.faint}>최근 소식에서 자주 나온 말 (눌러서 추가)</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{suggestions.map((k) => <Chip key={k} label={`+ ${k}`} onPress={() => add(k)} />)}</View>
        </View>
      ) : null}
      {prefs.interests.length === 0 ? <Empty icon="star-outline" title="아직 관심사가 없어요" hint="위에 키워드를 넣거나 추천을 눌러 추가해 보세요. 오늘 화면에도 내 관심사 소식이 먼저 보여요." /> : null}
      {groups.map((g) => {
        const isOpen = open === g.keyword;
        return (
          <View key={g.keyword} style={{ gap: 10 }}>
            <SectionTitle right={<Txt size={13} color={t.danger} onPress={() => setPrefs({ interests: removeInterest(prefs.interests, g.keyword) })}>삭제</Txt>}>{`⭐ ${g.keyword} · ${g.hits.length}건`}</SectionTitle>
            {g.hits.length === 0 ? <Card><Txt size={14} color={t.sub}>최근 브리핑에는 아직 없어요. 새 소식이 올라오면 여기에 모여요.</Txt></Card> : null}
            {(isOpen ? g.hits : g.hits.slice(0, 3)).map((h) => (
              <ItemCard key={`${h.editionId}/${h.item.id}`} edition={{ id: h.editionId, date: h.editionDate }} region={{ code: h.regionCode, name: h.regionName, flag: h.flag }} item={h.item} query={g.keyword} collapsible />
            ))}
            {g.hits.length > 3 ? <Button title={isOpen ? '접기' : `${g.hits.length - 3}건 더 보기`} kind="soft" onPress={() => setOpen(isOpen ? null : g.keyword)} /> : null}
          </View>
        );
      })}
    </Screen>
  );
}
