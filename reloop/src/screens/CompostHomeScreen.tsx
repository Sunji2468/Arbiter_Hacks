import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Button, Card, Logo, Pill, Screen, T, H1 } from '../components/ui';
import { COMPOST_ITEMS } from '../data/compostItems';
import { useStore } from '../state/store';
import { colors, radius } from '../theme';

export default function CompostHomeScreen() {
  const nav = useNavigation<any>();
  const { compost } = useStore();
  const [q, setQ] = useState('');
  const hits = q.trim() ? COMPOST_ITEMS.filter((i) => i.name.toLowerCase().includes(q.toLowerCase())) : [];
  return (
    <Screen>
      <Logo />
      <View style={{ backgroundColor: colors.forest, borderRadius: radius.lg, padding: 22, gap: 12, minHeight: 220, justifyContent: 'flex-end' }}>
        <Ionicons name="leaf" size={44} color={colors.lime} />
        <H1 style={{ color: '#fff' }}>Make composting simple</H1>
        <T style={{ color: colors.sage }}>Turn food scraps into something good for your community.</T>
        <Button label={compost ? 'Redo compost setup' : 'Find your compost setup'} variant="lime" icon="arrow-forward" onPress={() => nav.navigate('CompostQuiz')} />
      </View>
      {compost && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button label="My plan" variant="outline" icon="leaf-outline" style={{ flex: 1 }} onPress={() => nav.navigate('CompostPlan')} />
          <Button label="Log scraps" variant="outline" icon="clipboard-outline" style={{ flex: 1 }} onPress={() => nav.navigate('CompostTracker')} />
        </View>
      )}
      <T weight="extrabold" style={{ fontSize: 18 }}>What can I compost?</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, gap: 8 }}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search food scraps, items, or materials" placeholderTextColor={colors.muted} style={{ flex: 1, paddingVertical: 14, fontFamily: 'Manrope_500Medium' }} accessibilityLabel="Search compostable items" />
      </View>
      {q.trim() !== '' && hits.length === 0 && <T style={{ color: colors.muted }}>Not listed. Check your compost site's accepted list.</T>}
      {(q.trim() ? hits : COMPOST_ITEMS.slice(0, 6)).map((i) => (
        <Card key={i.name} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <T weight="bold" style={{ flex: 1 }}>{i.name}</T>
            <Pill label={i.verdict === 'yes' ? 'Compost' : i.verdict === 'no' ? 'Keep out' : 'Check'} tone={i.verdict === 'yes' ? 'lime' : i.verdict === 'no' ? 'warn' : 'sage'} />
          </View>
          <T style={{ color: colors.muted, fontSize: 13 }}>{i.note}</T>
        </Card>
      ))}
    </Screen>
  );
}
