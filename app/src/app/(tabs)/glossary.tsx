import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Screen } from '../../components/Screen';
import { SearchBar } from '../../components/SearchBar';
import { Badge, Card, Empty, Txt, useUi } from '../../components/ui';
import { buildGlossary, searchGlossary } from '../../lib/glossary';
import { useBrief } from '../../store';

const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

/** 용어 사전: 소식과 관심사 풀이에 나온 낱말을 한곳에. 일반적인 뜻과 소식별 쓰임을 나눠 보여 준다 */
export default function GlossaryScreen() {
  const { t } = useUi();
  const { editions, guides, status, refresh } = useBrief();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const all = useMemo(() => buildGlossary(editions, guides), [editions, guides]);
  const list = useMemo(() => searchGlossary(all, q), [all, q]);

  return (
    <Screen title="📚 용어" subtitle={`${all.length}개 낱말 · 소식에 나온 말을 쉽게 풀어 모았어요`} onRefresh={() => refresh({ force: true })} refreshing={status.refreshing}>
      <SearchBar value={q} onChange={setQ} placeholder="용어·뜻 검색 (예: 인플레이션)" label="용어 검색" />
      {!all.length ? <Empty icon="library-outline" title="아직 모인 용어가 없어요" hint="브리핑에 용어 풀이가 포함되면 여기에 쌓여요." /> : null}
      {all.length && !list.length ? <Empty icon="search-outline" title="찾는 용어가 없어요" hint="다른 낱말로 찾아보세요. 뜻 안의 말로도 찾을 수 있어요." /> : null}
      {q.trim() && list.length ? <Txt size={13} color={t.sub}>{list.length}개 찾았어요</Txt> : null}
      {list.map((g) => {
        const isOpen = open === g.key || (!!q.trim() && list.length <= 3);
        const shown = isOpen ? g.uses : g.uses.slice(0, 1);
        return (
          <Card key={g.key} style={{ gap: 8 }} onPress={() => setOpen(open === g.key ? null : g.key)} label={`${g.term} ${isOpen ? '접기' : '자세히'}`}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Txt bold size={17} style={{ flex: 1 } as never}>{g.term}</Txt>
              <Txt size={12} color={t.faint}>{`${g.count}번 · ${md(g.lastDate)}`}</Txt>
            </View>
            {g.general ? (
              <View style={{ gap: 2 }}>
                <Txt size={12} bold color={t.primary}>일반적인 뜻</Txt>
                <Txt>{g.general}</Txt>
              </View>
            ) : (
              <Txt size={12} color={t.faint}>아래 설명은 나온 소식 기준이에요. 이 말은 다른 분야에서도 쓰일 수 있어요.</Txt>
            )}
            <View style={{ gap: 6 }}>
              {g.general ? <Txt size={12} bold color={t.sub}>이 소식들에서는</Txt> : null}
              {shown.map((u, i) => (
                <View key={`${u.date}-${i}`} style={{ gap: 3 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Badge label={u.label} />
                    <Txt size={12} color={t.faint}>{md(u.date)}</Txt>
                  </View>
                  <Txt color={t.sub}>{u.meaning}</Txt>
                  {isOpen && u.editionId ? (
                    <Txt size={12} color={t.primary} onPress={() => router.push({ pathname: '/edition/[id]', params: { id: u.editionId as string } })}>{`${u.itemTitle ?? '소식'} 보기 ›`}</Txt>
                  ) : null}
                </View>
              ))}
              {!isOpen && g.uses.length > 1 ? <Txt size={12} color={t.faint}>{`다른 쓰임 ${g.uses.length - 1}개 더 보기 ›`}</Txt> : null}
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}
