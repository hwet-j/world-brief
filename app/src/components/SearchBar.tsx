import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { R } from '../theme';
import { useUi } from './ui';

/** 모든 탭이 같이 쓰는 검색 입력줄. onPress 를 주면 입력 대신 누르는 버튼처럼 동작한다(오늘 탭에서 검색 화면으로 이동) */
export function SearchBar({ value, onChange, placeholder, label = '검색', autoFocus, onPress }: {
  value: string; onChange?: (v: string) => void; placeholder: string; label?: string; autoFocus?: boolean; onPress?: () => void;
}) {
  const { t, fs } = useUi();
  const box = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, backgroundColor: t.card, borderRadius: R.md, paddingHorizontal: 12, borderWidth: 1, borderColor: t.line };
  if (onPress) {
    return (
      <Pressable accessibilityRole="search" accessibilityLabel={label} onPress={onPress} style={[box, { minHeight: 46 }]}>
        <Ionicons name="search" size={18} color={t.faint} />
        <Text style={{ flex: 1, fontSize: fs(15), color: t.faint }}>{placeholder}</Text>
      </Pressable>
    );
  }
  return (
    <View style={box}>
      <Ionicons name="search" size={18} color={t.faint} />
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={t.faint} accessibilityLabel={label} autoFocus={autoFocus}
        style={{ flex: 1, minHeight: 46, fontSize: fs(15), color: t.text }} returnKeyType="search" autoCorrect={false} autoCapitalize="none" />
      {value ? <Pressable onPress={() => onChange?.('')} accessibilityLabel="검색어 지우기" hitSlop={10}><Ionicons name="close-circle" size={18} color={t.faint} /></Pressable> : null}
    </View>
  );
}
