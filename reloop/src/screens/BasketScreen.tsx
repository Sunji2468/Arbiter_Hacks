import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { BackHeader, Button, Card, Pill, Screen, T, H1 } from '../components/ui';
import { ProductPhoto } from '../components/ProductPhoto';
import { AreaNotice } from '../components/AreaNotice';
import { splitBasket, type Disposition } from '../engine/rules';
import { useStore } from '../state/store';
import { colors, radius } from '../theme';
import type { Product } from '../types';

type Line = { productId: string; qty: number; product: Product; disposition: Disposition };

const SECTIONS = [
  { key: 'curbside', title: 'Curbside', icon: 'trash-bin-outline' },
  { key: 'dropoff', title: 'Needs a drop-off', icon: 'location-outline' },
  { key: 'trash', title: 'Not recyclable here', icon: 'close-circle-outline' },
  { key: 'unknown', title: 'Check before you sort', icon: 'help-circle-outline' },
] as const;

export default function BasketScreen() {
  const nav = useNavigation<any>();
  const { basket, product, resolved, setQty } = useStore();
  const lines = basket.flatMap((l) => { const p = product(l.productId); return p ? [{ ...l, product: p }] : []; });
  const split = splitBasket(lines, resolved.region);
  const kinds = new Set(split.dropoff.map((d) => d.product.basketStream));

  return (
    <Screen scroll={false} edges={['top', 'bottom']}>
      <BackHeader onBack={() => nav.goBack()} />
      <Screen scroll edges={[]} style={{ paddingTop: 4 }}>
        <H1>My recycling basket</H1>
        <T style={{ color: colors.muted }}>The items you're ready to recycle, with the best next step.</T>
        <AreaNotice compact />
        {lines.length === 0 && (
          <Card style={{ gap: 12 }}>
            <T style={{ color: colors.muted }}>Your basket is empty. Scan an item and tap "Add to recycling basket".</T>
            <Button label="Scan an item" icon="camera-outline" onPress={() => nav.navigate('Scanner')} />
          </Card>
        )}
        {SECTIONS.map((sec) => split[sec.key].length > 0 && (
          <View key={sec.key}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 4 }}>
              <Ionicons name={sec.icon} size={18} color={colors.forest} />
              <T weight="extrabold" style={{ fontSize: 17 }}>{sec.title}</T>
            </View>
            {split[sec.key].map((l) => <LineRow key={l.productId} l={l} setQty={setQty} onOpen={() => nav.navigate('Guide', { productId: l.productId })} />)}
          </View>
        ))}
        {lines.length > 0 && resolved.region && (
          <T style={{ color: colors.muted }}>
            {split.dropoff.length === 0
              ? 'Nothing here needs a special trip.'
              : `${kinds.size} kind${kinds.size > 1 ? 's' : ''} of material need${kinds.size > 1 ? '' : 's'} a drop-off.${split.curbside.length ? ' The rest goes in your home cart.' : ''}`}
          </T>
        )}
        <Button label="Plan my route" icon="arrow-forward" disabled={split.dropoff.length === 0 || !resolved.region} onPress={() => nav.navigate('Route')} />
      </Screen>
    </Screen>
  );
}

function LineRow({ l, setQty, onOpen }: { l: Line; setQty: (id: string, q: number) => void; onOpen: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`Open ${l.product.name}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
        <ProductPhoto product={l.product} size={58} radius={radius.md} />
        <View style={{ flex: 1, gap: 4 }}>
          <T weight="bold">{l.product.name}</T>
          <Pill label={l.disposition.headline} tone={l.disposition.kind === 'trash' || l.disposition.kind === 'unknown' ? 'warn' : 'lime'} />
        </View>
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: '#fff' }}>
        <Pressable onPress={() => setQty(l.productId, l.qty - 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Decrease ${l.product.name}`}>
          <Ionicons name={l.qty === 1 ? 'trash-outline' : 'remove'} size={18} color={colors.ink} />
        </Pressable>
        <T weight="bold" style={{ minWidth: 20, textAlign: 'center' }} accessibilityLabel={`Quantity ${l.qty}`}>{l.qty}</T>
        <Pressable onPress={() => setQty(l.productId, l.qty + 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Increase ${l.product.name}`}>
          <Ionicons name="add" size={18} color={colors.ink} />
        </Pressable>
      </View>
    </View>
  );
}
