import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { BackHeader, Button, Logo, Screen, T } from '../components/ui';
import type { Home, Priority } from '../engine/compost';
import { useStore } from '../state/store';
import { colors, radius } from '../theme';

function Option({ label, icon, active, onPress, wide }: { label: string; icon: keyof typeof Ionicons.glyphMap; active: boolean; onPress: () => void; wide?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ selected: active, checked: active }}
      style={{ flex: wide ? undefined : 1, flexDirection: wide ? 'row' : 'column', alignItems: 'center', gap: 10, padding: 14, borderRadius: radius.md, borderWidth: 1.5, borderColor: active ? colors.forest : colors.line, backgroundColor: active ? colors.lime : '#fff' }}>
      <Ionicons name={icon} size={22} color={colors.forest} />
      <T weight="semibold" style={{ fontSize: 14 }}>{label}</T>
    </Pressable>
  );
}

export default function CompostQuizScreen() {
  const nav = useNavigation<any>();
  const { setCompost } = useStore();
  const [home, setHome] = useState<Home>('apartment');
  const [outdoor, setOutdoor] = useState(true);
  const [priority, setPriority] = useState<Priority>('low_maintenance');
  return (
    <Screen scroll={false} edges={['top', 'bottom']}>
      <BackHeader onBack={() => nav.goBack()} />
      <Screen scroll edges={[]} style={{ paddingTop: 0 }}>
        <Logo />
        <T weight="extrabold" style={{ fontSize: 22 }}>Where do you live?</T>
        <T style={{ color: colors.muted }}>This helps us recommend a compost setup that works for your space.</T>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Option label="Apartment" icon="business-outline" active={home === 'apartment'} onPress={() => setHome('apartment')} />
          <Option label="House" icon="home-outline" active={home === 'house'} onPress={() => setHome('house')} />
          <Option label="Other" icon="ellipsis-horizontal" active={home === 'other'} onPress={() => setHome('other')} />
        </View>
        <T weight="extrabold" style={{ fontSize: 20 }}>Do you have outdoor space?</T>
        <T style={{ color: colors.muted }}>Such as a yard, patio, balcony, or shared garden.</T>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Option label="Yes" icon="checkmark-circle-outline" active={outdoor} onPress={() => setOutdoor(true)} />
          <Option label="No" icon="close-circle-outline" active={!outdoor} onPress={() => setOutdoor(false)} />
        </View>
        <T weight="extrabold" style={{ fontSize: 20 }}>What matters most?</T>
        <T style={{ color: colors.muted }}>Choose one to tailor your recommendation.</T>
        <Option wide label="Low maintenance" icon="settings-outline" active={priority === 'low_maintenance'} onPress={() => setPriority('low_maintenance')} />
        <Option wide label="Small space" icon="resize-outline" active={priority === 'small_space'} onPress={() => setPriority('small_space')} />
        <Option wide label="Avoid odors" icon="cloud-outline" active={priority === 'avoid_odors'} onPress={() => setPriority('avoid_odors')} />
        <Button label="Continue" icon="arrow-forward" onPress={() => { setCompost({ home, outdoor, priority }); nav.replace('CompostPlan'); }} />
      </Screen>
    </Screen>
  );
}
