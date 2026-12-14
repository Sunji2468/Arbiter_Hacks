import React from 'react';
import { Pressable, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';
import { T } from './ui';

const ICONS: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  Home: ['home-outline', 'home'],
  Explore: ['compass-outline', 'compass'],
  Compost: ['leaf-outline', 'leaf'],
  Community: ['people-outline', 'people'],
};

/** Five tabs, with a raised central scanner that opens the Scanner stack screen. */
export function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const routes = state.routes;
  const render = (name: string) => {
    const index = routes.findIndex((r) => r.name === name);
    const focused = state.index === index;
    const [off, on] = ICONS[name];
    return (
      <Pressable key={name} accessibilityRole="tab" accessibilityLabel={name} accessibilityState={{ selected: focused }} style={{ flex: 1, alignItems: 'center', gap: 2 }}
        onPress={() => navigation.navigate(name as never)}>
        <Ionicons name={focused ? on : off} size={22} color={focused ? colors.forest : colors.muted} />
        <T weight={focused ? 'bold' : 'medium'} style={{ fontSize: 11, color: focused ? colors.forest : colors.muted }}>{name}</T>
        <View style={{ height: 3, width: 22, borderRadius: 2, backgroundColor: focused ? colors.lime : 'transparent' }} />
      </Pressable>
    );
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', backgroundColor: colors.ivory, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 8) }}>
      {render('Home')}
      {render('Explore')}
      <Pressable accessibilityRole="tab" accessibilityLabel="Scan" onPress={() => navigation.getParent()?.navigate('Scanner' as never)} style={{ flex: 1, alignItems: 'center', marginTop: -26, gap: 2 }}>
        <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: colors.forest, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.ivory }}>
          <Ionicons name="scan" size={28} color={colors.white} />
        </View>
        <T weight="medium" style={{ fontSize: 11, color: colors.muted }}>Scan</T>
      </Pressable>
      {render('Compost')}
      {render('Community')}
    </View>
  );
}
