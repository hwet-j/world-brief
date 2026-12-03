import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { View } from 'react-native';

import { Screen } from '../components/Screen';
import { Card, Empty, Txt, useUi } from '../components/ui';
import { useBrief } from '../store';

/** 관심사 풀이: 궁금했던 주제를 쉬운 말로 풀어 쓴 글 모음 */
export default function GuidesScreen() {
  const { t } = useUi();
  const { guides } = useBrief();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Screen topInset={false} title="📘 관심사 풀이" subtitle="궁금했던 주제를 쉽게 풀어 정리했어요">
      {guides.length === 0 ? <Empty icon="book-outline" title="아직 글이 없어요" hint="새로고침하면 불러와요." /> : null}
      {guides.map((g) => {
        const isOpen = open === g.id;
        return (
          <Card key={g.id} style={{ gap: 12 }} onPress={() => setOpen(isOpen ? null : g.id)} label={`${g.title} ${isOpen ? '접기' : '펼치기'}`}>
            <Txt size={18} bold>{`${g.emoji} ${g.title}`}</Txt>
            <Txt color={t.sub}>{g.lead}</Txt>
            {isOpen ? (
              <View style={{ gap: 14 }}>
                {g.sections.map((s) => (
                  <View key={s.heading} style={{ gap: 4 }}>
                    <Txt size={15} bold color={t.primary}>{s.heading}</Txt>
                    <Txt>{s.body}</Txt>
                    {s.bullets.map((b, i) => <Txt key={i} size={14} color={t.sub}>{`• ${b}`}</Txt>)}
                  </View>
                ))}
                {g.terms.length ? (
                  <View style={{ gap: 4 }}>
                    <Txt size={15} bold color={t.primary}>📚 용어 풀이</Txt>
                    {g.terms.map((x) => <Txt key={x.term} size={14}><Txt size={14} bold>{x.term}</Txt>{` — ${x.easy}`}</Txt>)}
                  </View>
                ) : null}
                {g.sources.length ? (
                  <View style={{ gap: 4 }}>
                    <Txt size={13} bold color={t.sub}>출처</Txt>
                    {g.sources.map((x) => <Txt key={x.url} size={13} color={t.primary} onPress={() => { WebBrowser.openBrowserAsync(x.url).catch(() => undefined); }}>{`${x.title} ›`}</Txt>)}
                  </View>
                ) : null}
                {g.asOf ? <Txt size={12} color={t.faint}>{`${g.asOf} 기준으로 정리한 내용이에요. 시간이 지나면 달라질 수 있어요.`}</Txt> : null}
              </View>
            ) : <Txt size={13} color={t.faint}>{`${g.sections.length}개 항목`}</Txt>}
          </Card>
        );
      })}
    </Screen>
  );
}
