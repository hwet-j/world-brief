import React, { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Screen } from '../../components/Screen';
import { Badge, Card, Chip, Empty, SectionTitle, Txt, useUi } from '../../components/ui';
import { RANGES, barHeights, fmtChange, fmtNum, rangeStats, type MarketGroup, type MarketItem } from '../../lib/market';
import { kstStamp } from '../../lib/time';
import { useBrief } from '../../store';

const GROUP_TITLE: Record<MarketGroup, string> = { fx: '💱 환율 (미국·일본)', kr: '🇰🇷 한국 주가', us: '🇺🇸 미국 주가' };
const dayLabel = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

/** 한국식 색: 오르면 빨강, 내리면 파랑 */
const trendColor = (c: number, t: { faint: string }) => (c > 0 ? '#E5484D' : c < 0 ? '#3B82F6' : t.faint);

/** 막대로 그린 추이 그래프(별도 차트 라이브러리 없이) */
export function Spark({ values, color, height = 36 }: { values: number[]; color: string; height?: number }) {
  const hs = barHeights(values);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 1 }} accessibilityLabel="추이 그래프">
      {hs.map((h, i) => <View key={i} style={{ flex: 1, height: Math.max(2, h * height), backgroundColor: color, opacity: i === hs.length - 1 ? 1 : 0.55, borderRadius: 1 }} />)}
    </View>
  );
}

function Row({ it, open, onPress }: { it: MarketItem; open: boolean; onPress: () => void }) {
  const { t } = useUi();
  const [days, setDays] = useState(30);
  const col = trendColor(it.change, t);
  const st = rangeStats(it.series, open ? days : 30);
  return (
    <Card style={{ gap: 8 }} onPress={onPress} label={`${it.name} 추이 ${open ? '접기' : '보기'}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Txt bold>{it.name}{it.sub ? <Txt size={12} color={t.faint}>{`  ${it.sub}`}</Txt> : null}</Txt>
          <Txt size={12} color={col}>{fmtChange(it.change, it.changePct)}</Txt>
          <Txt size={11} color={t.faint}>{it.asOf ? `기준 ${kstStamp(it.asOf)}` : '기준 시각: 수집 시각'}</Txt>
        </View>
        <View style={{ alignItems: 'flex-end', width: 150 }}>
          <Txt size={20} bold>{fmtNum(it.price)}<Txt size={12} color={t.faint}>{it.unit ? ` ${it.unit}` : ''}</Txt></Txt>
        </View>
      </View>
      {!open ? (
        <View style={{ gap: 4 }}>
          <Spark values={st.values} color={col} height={48} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt size={11} color={t.faint}>{`최근 30일 · 최저 ${fmtNum(st.lo)}`}</Txt>
            <Txt size={11} color={t.faint}>{`최고 ${fmtNum(st.hi)} · 눌러서 기간 바꾸기`}</Txt>
          </View>
        </View>
      ) : null}
      {open ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {RANGES.map((r) => <Chip key={r.days} label={r.label} on={days === r.days} onPress={() => setDays(r.days)} />)}
          </View>
          <Spark values={st.values} color={col} height={110} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt size={12} color={t.faint}>{dayLabel(it.series[Math.max(0, it.series.length - st.values.length)].d)}</Txt>
            <Txt size={12} color={t.faint}>{dayLabel(it.series[it.series.length - 1].d)}</Txt>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt size={13} color={t.sub}>최고 {fmtNum(st.hi)}</Txt>
            <Txt size={13} color={t.sub}>최저 {fmtNum(st.lo)}</Txt>
            <Txt size={13} color={trendColor(st.pct, t)}>{`기간 ${st.pct > 0 ? '+' : ''}${st.pct.toFixed(2)}%`}</Txt>
          </View>
        </View>
      ) : null}
      {it.stale ? <Badge label="최신 시세를 못 받아 이전 값이에요" tone="warn" /> : null}
    </Card>
  );
}

export default function Market() {
  const { t } = useUi();
  const { market, status, refresh } = useBrief();
  const [open, setOpen] = useState<string | null>(null);
  const groups = useMemo(() => (['fx', 'kr', 'us'] as MarketGroup[]).map((g) => ({ g, items: (market?.items ?? []).filter((i) => i.group === g) })).filter((x) => x.items.length), [market]);
  return (
    <Screen title="시세" subtitle={market?.updatedAt ? `수집 ${kstStamp(market.updatedAt)} (한국 시간)` : '환율과 주가 추이'} onRefresh={() => refresh({ force: true })} refreshing={status.refreshing}>
      {!market ? <Empty icon="stats-chart-outline" title="아직 시세가 없어요" hint="당겨서 새로고침하거나 잠시 뒤 다시 확인해 주세요. 저장소의 시세 파일을 읽어 와요." /> : null}
      {groups.map(({ g, items }) => (
        <View key={g} style={{ gap: 10 }}>
          <SectionTitle>{GROUP_TITLE[g]}</SectionTitle>
          {items.map((it) => <Row key={it.id} it={it} open={open === it.id} onPress={() => setOpen(open === it.id ? null : it.id)} />)}
        </View>
      ))}
      {market ? <Txt size={12} color={t.faint}>※ 이 화면은 저장된 값이라 실시간이 아니에요. 30분마다(한국 22시~15시 반) 또는 1시간마다(한국 16~21시) 갱신되고, 각 항목의 기준 시각이 그 값의 시세 시각이에요(한국 시간). 장이 닫혀 있으면 마지막 거래 값이에요. 직전 거래일 종가 대비 변화예요. 지연·오차가 있을 수 있는 참고용 시세이고 투자 권유가 아니에요. 빨강은 상승, 파랑은 하락이에요.</Txt> : null}
    </Screen>
  );
}
