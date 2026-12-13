import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import type { ColorValue } from 'react-native';

import { useUi } from '../../components/ui';
import { useBrief } from '../../store';

type Icon = keyof typeof Ionicons.glyphMap;
const tab = (title: string, on: Icon, off: Icon, badge?: boolean) => ({
  title,
  tabBarBadge: badge ? '' : undefined,
  tabBarBadgeStyle: badge ? { minWidth: 10, height: 10, borderRadius: 5, fontSize: 1 } : undefined,
  tabBarIcon: ({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) => <Ionicons name={focused ? on : off} size={size} color={color as string} />,
});

export default function TabsLayout() {
  const { t } = useUi();
  const { hasNew } = useBrief();
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: t.primary, tabBarInactiveTintColor: t.faint, tabBarStyle: { backgroundColor: t.card, borderTopColor: t.line }, tabBarLabelStyle: { fontWeight: '700', fontSize: 11 } }}>
      <Tabs.Screen name="index" options={tab('오늘', 'globe', 'globe-outline', hasNew)} />
      <Tabs.Screen name="interests" options={tab('관심사', 'star', 'star-outline')} />
      <Tabs.Screen name="market" options={tab('시세', 'stats-chart', 'stats-chart-outline')} />
      <Tabs.Screen name="engineer" options={tab('엔지니어', 'construct', 'construct-outline')} />
      <Tabs.Screen name="flow" options={tab('흐름', 'trending-up', 'trending-up-outline')} />
      <Tabs.Screen name="archive" options={{ href: null }} />
      <Tabs.Screen name="guides" options={tab('풀이', 'book', 'book-outline')} />
      <Tabs.Screen name="glossary" options={tab('용어', 'library', 'library-outline')} />
      <Tabs.Screen name="saved" options={{ href: null }} />
      <Tabs.Screen name="settings" options={tab('설정', 'settings', 'settings-outline')} />
    </Tabs>
  );
}
