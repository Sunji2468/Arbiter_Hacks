import React, { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader, Button, Chip, Pill, T } from '../components/ui';
import { ProductPhoto } from '../components/ProductPhoto';
import { MATERIALS } from '../data/materials';
import { componentDisposition } from '../engine/rules';
import { useStore } from '../state/store';
import { colors, radius } from '../theme';
import type { Product } from '../types';

/** Saved and previously scanned products, with each part and where it goes. */
export default function LibraryScreen() {
  const nav = useNavigation<any>();
  const { passport, history, product, resolved, togglePassport, addToBasket } = useStore();
  const [tab, setTab] = useState<'saved' | 'recent'>(passport.length ? 'saved' : 'recent');
  const [open, setOpen] = useState<string | null>(null);
  const ids = tab === 'saved' ? passport : history.map((h) => h.id);
  const items = ids.map(product).filter((p, i, arr): p is Product => !!p && arr.findIndex((x) => x?.id === p.id) === i);
  const when = (id: string) => history.find((h) => h.id === id)?.at;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.ivory }}>
      <BackHeader title="My products" onBack={() => nav.goBack()} />
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingBottom: 8 }}>
        <Chip label={`Saved (${passport.length})`} active={tab === 'saved'} onPress={() => setTab('saved')} icon="bookmark-outline" />
        <Chip label={`Recent (${history.length})`} active={tab === 'recent'} onPress={() => setTab('recent')} icon="time-outline" />
      </View>
      <FlatList
        data={items}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 12 }}
        ListEmptyComponent={
          <View style={{ gap: 12, paddingTop: 20 }}>
            <T style={{ color: colors.muted }}>{tab === 'saved' ? 'Tap the bookmark on any product to keep it here.' : 'Products you scan or open appear here.'}</T>
            <Button label="Scan an item" icon="camera-outline" onPress={() => nav.navigate('Scanner')} />
          </View>
        }
        renderItem={({ item: p }) => {
          const expanded = open === p.id;
          const saved = passport.includes(p.id);
          const t = when(p.id);
          return (
            <View style={{ backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
              <Pressable onPress={() => setOpen(expanded ? null : p.id)} accessibilityRole="button" accessibilityLabel={`${p.name}, ${p.components.length} parts`} accessibilityState={{ expanded }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
                <ProductPhoto product={p} size={60} radius={12} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T weight="bold">{p.name}</T>
                  <T style={{ color: colors.muted, fontSize: 13 }}>{p.components.length} {p.components.length === 1 ? 'part' : 'parts'}{t ? ` · ${new Date(t).toLocaleDateString()}` : ''}</T>
                </View>
                <Pressable onPress={() => togglePassport(p.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={saved ? 'Remove from saved' : 'Save'}>
                  <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={22} color={colors.forest} />
                </Pressable>
                <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
              </Pressable>
              {expanded && (
                <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 10, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
                  {p.components.map((c, i) => {
                    const parent = c.withParent ? p.components.find((x) => x.id === c.withParent) : undefined;
                    const d = componentDisposition(p, c, resolved.region);
                    return (
                      <View key={c.id} style={{ gap: 2 }}>
                        <T weight="bold" style={{ fontSize: 14 }}>{i + 1}. {c.name} <T style={{ color: colors.muted, fontSize: 14 }}>· {MATERIALS[c.material].label}</T></T>
                        <T style={{ color: colors.muted, fontSize: 13 }}>{parent ? `Goes with the ${parent.name.toLowerCase()}` : d.headline}</T>
                      </View>
                    );
                  })}
                  {resolved.region ? <Pill label={resolved.region.dataset === 'official' ? `Rules: ${resolved.region.jurisdiction}` : 'Demo rules'} tone={resolved.region.dataset === 'official' ? 'lime' : 'warn'} /> : <Pill label="No verified local rules" tone="warn" />}
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button label="How to sort" style={{ flex: 1, paddingVertical: 11 }} onPress={() => nav.navigate('Guide', { productId: p.id })} />
                    <Button label="Add" icon="add" variant="outline" style={{ paddingVertical: 11 }} onPress={() => addToBasket(p.id)} />
                  </View>
                </View>
              )}
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}
