import React, { useMemo, useState } from 'react';
import { View } from 'react-native';

import { ItemCard } from '../../components/ItemCard';
import { Screen } from '../../components/Screen';
import { Badge, Card, Chip, Empty, Txt, useUi } from '../../components/ui';
import { STAGE_LABEL, flowStories } from '../../lib/flow';
import { slotLabel } from '../../lib/time';
import { useBrief } from '../../store';

const dayLabel = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

export default function Flow() {
  const { t } = useUi();
  const { editions, latest, status, refresh } = useBrief();
  const stories = useMemo(() => flowStories(editions), [editions]);
  const [showOld, setShowOld] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const current = stories.filter((s) => s.current);
  const old = stories.filter((s) => !s.current);

  return (
    <Screen title="세계 흐름" subtitle="지금 세상에서 이어지고 있는 큰 이야기들이에요" onRefresh={() => refresh({ force: true })} refreshing={status.refreshing}>
      {!latest || !stories.length ? <Empty title="아직 이어지는 이야기가 없어요" hint="브리핑이 쌓이면 같은 이야기가 며칠에 걸쳐 어떻게 이어졌는지 여기에 모여요." /> : null}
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
              <Txt size={12} bold color={t.primary}>오늘 달라진 점</Txt>
              <Txt>{s.today}</Txt>
            </View>
            {expanded ? (
              <View style={{ gap: 10 }}>
                {s.timeline.length > 1 ? (
                  <View style={{ gap: 6 }}>
                    <Txt size={12} bold color={t.sub}>이렇게 이어졌어요</Txt>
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
            ) : <Txt size={12} color={t.faint}>눌러서 이어진 과정과 관련 소식 보기</Txt>}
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
    </Screen>
  );
}
