import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Button, Card, Logo, Screen, T, H1 } from '../components/ui';
import { ProductPhoto } from '../components/ProductPhoto';
import { AreaNotice } from '../components/AreaNotice';
import { PRODUCTS } from '../data/products';
import { useStore } from '../state/store';
import { colors, radius } from '../theme';

export default function HomeScreen() {
  const nav = useNavigation<any>();
  const { recent, product, basket, resolved } = useStore();
  const recentProducts = (recent.length ? recent : PRODUCTS.slice(0, 3).map((p) => p.id))
    .map(product).filter((p, i, arr): p is NonNullable<typeof p> => !!p && arr.findIndex((x) => x?.id === p.id) === i).slice(0, 8);
  const count = basket.reduce((n, l) => n + l.qty, 0);
  const place = resolved.region?.dataset === 'official' ? 'Charlotte, NC' : resolved.region ? 'Demo City' : 'Set location';

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Logo />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Ionicons name="location" size={14} color={colors.forest} />
          <T weight="semibold" style={{ fontSize: 14 }}>{place}</T>
        </View>
      </View>

      <H1 style={{ marginTop: 8 }}>What are you getting rid of?</H1>
      <AreaNotice />
      <Button label="Scan an item" icon="camera-outline" onPress={() => nav.navigate('Scanner')} />

      <Pressable onPress={() => nav.navigate('Search')} accessibilityRole="search" accessibilityLabel="Search items"
        style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 14, gap: 8 }}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <T style={{ color: colors.muted, fontSize: 15, flex: 1 }}>Search an item or brand (e.g., Pepsi can)</T>
      </Pressable>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <T weight="extrabold" style={{ fontSize: 18 }}>{recent.length ? 'Recently scanned' : 'Common items'}</T>
        <Pressable onPress={() => nav.navigate('Library')} accessibilityRole="button" accessibilityLabel="See all products" hitSlop={8}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <T weight="bold" style={{ color: colors.forest, fontSize: 14 }}>See all</T>
            <Ionicons name="arrow-forward" size={14} color={colors.forest} />
          </View>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
        {recentProducts.map((p) => (
          <Pressable key={p.id} onPress={() => nav.navigate('Breakdown', { productId: p.id })} accessibilityRole="button" accessibilityLabel={p.name} style={{ alignItems: 'center', gap: 6, width: 100 }}>
            <ProductPhoto product={p} size={100} />
            <T weight="medium" style={{ fontSize: 13, textAlign: 'center' }} numberOfLines={1}>{p.name}</T>
          </Pressable>
        ))}
      </ScrollView>

      <Pressable onPress={() => nav.navigate('Basket')} accessibilityRole="button" accessibilityLabel={`Your recycling basket, ${count} ${count === 1 ? 'item' : 'items'}`}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Ionicons name="basket-outline" size={22} color={colors.forest} />
          <T weight="bold" style={{ flex: 1 }}>Your recycling basket · {count} {count === 1 ? 'item' : 'items'}</T>
          <Ionicons name="chevron-forward" size={18} color={colors.forest} />
        </Card>
      </Pressable>
    </Screen>
  );
}
