import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo } from 'react';
import { Pressable } from 'react-native';

import { EditionView } from '../../components/EditionView';
import { Screen } from '../../components/Screen';
import { SearchBar } from '../../components/SearchBar';
import { Banner, Button, Card, Empty, Skeleton, Txt, useUi } from '../../components/ui';
import { interestHits } from '../../lib/interests';
import { relative } from '../../lib/time';
import { useBrief } from '../../store';

export default function Today() {
  const { t } = useUi();
  const { ready, latest, index, status, hasNew, refresh, markSeen, newerApk, prefs, editions } = useBrief();
  const mine = useMemo(() => interestHits(editions.slice(0, 1), prefs.interests).filter((g) => g.hits.length), [editions, prefs.interests]);
  // 오늘 화면을 보면 "새 브리핑" 표시를 지운다 (잠깐 보여 준 뒤)
  useFocusEffect(useCallback(() => {
    if (!hasNew || !latest) return;
    const id = setTimeout(markSeen, 4000);
    return () => clearTimeout(id);
  }, [hasNew, latest, markSeen]));

  return (
    <Screen
      title="World Brief" subtitle={status.fetchedAt ? `마지막 확인 ${relative(status.fetchedAt)}` : '세계와 내 관심사 정리'}
      onRefresh={() => refresh({ force: true })} refreshing={status.refreshing}
      right={<Pressable accessibilityRole="button" accessibilityLabel="새로고침" onPress={() => refresh({ force: true })} hitSlop={10}><Ionicons name="refresh" size={24} color={t.primary} /></Pressable>}>
      <SearchBar value="" placeholder="지난 소식 검색 (키워드·날짜)" label="소식 검색 열기" onPress={() => router.push({ pathname: '/archive', params: { focus: '1' } })} />
      {newerApk ? <Banner text={`새 앱 버전(빌드 #${newerApk.n})이 있어요. 설정 → 앱 업데이트에서 받으세요.`} tone="info" onPress={() => router.push('/settings')} /> : null}
      {status.futureSchema ? <Banner text="데이터 형식이 새로워졌어요. 앱 업데이트가 필요할 수 있어요." /> : null}
      {status.offline ? <Banner text={`${status.error ?? '오프라인이에요'} — 저장된 브리핑을 보여 드려요.`} tone="info" onPress={() => refresh({ force: true })} /> : null}
      {status.warnings.length ? <Banner text={`일부 항목은 형식 오류로 건너뛰었어요 (${status.warnings.length}건)`} tone="info" /> : null}
      {!ready || (status.refreshing && !latest) ? <Skeleton lines={6} height={18} /> : null}
      {mine.length ? (
        <Card label="내 관심사 소식 열기" onPress={() => router.push('/interests')} style={{ gap: 6 }}>
          <Txt size={15} bold>⭐ 이번 브리핑의 내 관심사</Txt>
          {mine.map((g) => <Txt key={g.keyword} size={14} color={t.sub}>{`${g.keyword} — ${g.hits.length}건 · ${g.hits[0].item.title}`}</Txt>)}
        </Card>
      ) : null}
      {ready && latest ? <EditionView edition={latest} showNew={hasNew} /> : null}
      {ready && !latest && !status.refreshing ? (
        status.error && !index
          ? <Empty icon="cloud-offline-outline" title="브리핑을 불러오지 못했어요" hint={status.error} />
          : <Empty title="아직 올라온 브리핑이 없어요" hint="예약 작업이 첫 브리핑을 올리면 여기에 나타나요. 아래로 당겨 새로고침해 보세요." />
      ) : null}
      <Button title="🔖 저장한 소식 보기" kind="soft" onPress={() => router.push('/saved')} />
      {ready && latest ? <Button title="날짜별 보관함 열기" kind="soft" onPress={() => router.push('/archive')} /> : null}
      {ready && latest && index && index.latest && latest.id !== index.latest ? <Txt size={12} color={t.faint}>최신 회차({index.latest})를 불러오는 중이에요.</Txt> : null}
    </Screen>
  );
}
