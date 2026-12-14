import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { BackHeader, Button, Card, Divider, Row, Screen, T, H1 } from '../components/ui';
import { ProductPhoto } from '../components/ProductPhoto';
import { SourceLine } from '../components/SourceLine';
import { AreaNotice } from '../components/AreaNotice';
import { componentRoutes, guideSteps } from '../engine/guide';
import { decideProduct } from '../engine/rules';
import { useStore } from '../state/store';
import { colors, radius } from '../theme';

const DEST_ICON = { curbside: 'trash-bin', dropoff: 'location', trash: 'trash-outline', unknown: 'help-circle-outline' } as const;

export default function GuideScreen() {
  const nav = useNavigation<any>();
  const { params } = useRoute<any>();
  const { product, resolved, addToBasket, logActivity, basket } = useStore();
  const [showRules, setShowRules] = useState(false);
  const p = product(params.productId);
  if (!p) return <Screen edges={['top', 'bottom']}><BackHeader onBack={() => nav.goBack()} /><T>Product not found.</T></Screen>;
  const region = resolved.region;
  const disp = decideProduct(p, region);
  const steps = guideSteps(p, region);
  const routes = componentRoutes(p, region);
  const inBasket = basket.find((l) => l.productId === p.id)?.qty ?? 0;

  return (
    <Screen scroll={false} edges={['top', 'bottom']}>
      <BackHeader onBack={() => nav.goBack()} />
      <Screen scroll edges={[]} style={{ paddingTop: 4 }}>
        <H1>Sort this {p.name.toLowerCase()}</H1>
        {!region && <AreaNotice />}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', backgroundColor: colors.sage, borderRadius: radius.lg, paddingVertical: 18 }}>
          <ProductPhoto product={p} size={96} />
          <Ionicons name="arrow-forward" size={26} color={colors.forest} />
          <View style={{ alignItems: 'center', gap: 6, maxWidth: 140 }}>
            <Ionicons name={DEST_ICON[disp.kind]} size={56} color={colors.forest} />
            <T weight="bold" style={{ textAlign: 'center', fontSize: 14 }}>{disp.headline}</T>
          </View>
        </View>

        <Pressable onPress={() => setShowRules((s) => !s)} accessibilityRole="button" accessibilityLabel={region ? 'Local rule and source' : 'Check local acceptance'} accessibilityState={{ expanded: showRules }}
          style={{ backgroundColor: colors.lime, borderRadius: radius.md, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="information-circle-outline" size={20} color={colors.forest} />
          <T weight="bold" style={{ flex: 1, color: colors.forest }}>{region ? 'Local rule and source' : 'Check local acceptance'}</T>
          <Ionicons name={showRules ? 'chevron-down' : 'chevron-forward'} size={18} color={colors.forest} />
        </Pressable>
        {showRules && (
          <Card style={{ gap: 8 }}>
            <T weight="bold">{region ? region.jurisdiction : 'No verified rules for your area'}</T>
            <T style={{ color: colors.muted, lineHeight: 20 }}>{disp.reason}</T>
            <SourceLine d={disp} />
          </Card>
        )}

        <View>
          {steps.map((s) => (
            <View key={s.title}>
              <Row style={{ alignItems: 'flex-start' }}>
                <Ionicons name={s.icon} size={24} color={colors.forest} />
                <View style={{ flex: 1 }}>
                  <T weight="bold" style={{ fontSize: 16 }}>{s.title}</T>
                  <T style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}>{s.body}</T>
                </View>
              </Row>
              <Divider />
            </View>
          ))}
        </View>

        {routes.length > 1 && (
          <Card style={{ gap: 10 }}>
            <T weight="extrabold" style={{ fontSize: 16 }}>Where each part goes</T>
            {routes.map((r) => (
              <View key={r.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
                <T weight="semibold" style={{ flex: 1 }}>{r.name} <T style={{ color: colors.muted }}>· {r.label}</T></T>
                <T style={{ flex: 1.1, textAlign: 'right', color: r.disposition?.kind === 'trash' ? colors.warn : colors.muted, fontSize: 14 }}>
                  {r.travelsWith ? `With the ${r.travelsWith.toLowerCase()}` : r.disposition!.headline}
                </T>
              </View>
            ))}
          </Card>
        )}

        {disp.kind === 'trash' ? (
          <Button label="I put it in the trash" variant="outline" icon="checkmark" onPress={() => nav.popToTop()} />
        ) : (
          <Button label={inBasket ? `In basket (${inBasket}) · add another` : 'Add to recycling basket'} icon="add" onPress={() => addToBasket(p.id)} />
        )}
        {disp.kind === 'dropoff' && (
          <Button label="Find drop-off" variant="outline" icon="location-outline"
            onPress={() => nav.navigate('Tabs', { screen: 'Explore', params: { stream: p.basketStream } })} />
        )}
        {inBasket > 0 && <Button label="Go to basket" variant="ghost" icon="basket-outline" onPress={() => nav.navigate('Basket')} />}
        <Button label="I reused it instead" variant="ghost" onPress={() => { logActivity('reused'); nav.popToTop(); }} />
      </Screen>
    </Screen>
  );
}
