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
import { CONDITION_QUESTION, firstStep, type Condition } from '../engine/condition';
import { Linking } from 'react-native';
import { useStore } from '../state/store';
import { colors, radius } from '../theme';

const DEST_ICON = { curbside: 'trash-bin', dropoff: 'location', trash: 'trash-outline', unknown: 'help-circle-outline' } as const;

export default function GuideScreen() {
  const nav = useNavigation<any>();
  const { params } = useRoute<any>();
  const { product, resolved, addToBasket, logActivity, basket } = useStore();
  const [showRules, setShowRules] = useState(false);
  const [condition, setCondition] = useState<Condition | null>(null);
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

        {p.condition && (
          <Card style={{ gap: 10 }}>
            <T weight="extrabold" style={{ fontSize: 17 }}>{CONDITION_QUESTION[p.condition].question}</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {CONDITION_QUESTION[p.condition].options.map((o) => (
                <Pressable key={o.id} onPress={() => setCondition(o.id)} accessibilityRole="radio" accessibilityLabel={o.label} accessibilityState={{ checked: condition === o.id }}
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: radius.md, borderWidth: 1.5, borderColor: condition === o.id ? colors.forest : colors.line, backgroundColor: condition === o.id ? colors.lime : colors.white }}>
                  <Ionicons name={o.icon as any} size={18} color={colors.forest} />
                  <T weight="bold" style={{ fontSize: 14 }}>{o.label}</T>
                </Pressable>
              ))}
            </View>
            {condition && (() => {
              const f = firstStep(p, condition, region);
              return (
                <View style={{ gap: 4, backgroundColor: f.disposeNow ? colors.ivory : colors.sage, borderRadius: radius.md, padding: 12 }}>
                  <T weight="extrabold" style={{ color: colors.forest }}>{f.title}</T>
                  <T style={{ fontSize: 14, lineHeight: 20 }}>{f.body}</T>
                  {f.sourceUrl && (
                    <Pressable onPress={() => Linking.openURL(f.sourceUrl!)} accessibilityRole="link">
                      <T weight="semibold" style={{ fontSize: 12, color: colors.forest, textDecorationLine: 'underline' }}>Source: {region?.jurisdiction}</T>
                    </Pressable>
                  )}
                  {!f.disposeNow && (
                    <Button label="I'll reuse, donate or repair it" variant="outline" icon="refresh-outline" style={{ marginTop: 6, paddingVertical: 11 }}
                      onPress={() => { logActivity('reused'); nav.popToTop(); }} />
                  )}
                </View>
              );
            })()}
          </Card>
        )}
        {condition && !firstStep(p, condition, region).disposeNow && <T weight="extrabold" style={{ fontSize: 16 }}>If it can't be reused</T>}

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
