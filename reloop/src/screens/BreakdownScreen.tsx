import React, { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { BackHeader, Button, Card, Divider, EVIDENCE_HELP, EvidenceBadge, evidenceLabel, Field, Pill, Row, Screen, T, H1 } from '../components/ui';
import { ExplodedView } from '../components/ExplodedView';
import { ProductArt } from '../components/ProductArt';
import { photoSource } from '../components/ProductPhoto';
import { TiltPhoto } from '../components/TiltPhoto';
import { SourceLine } from '../components/SourceLine';
import { MATERIALS, RESIN_NOTE, STREAM_LABELS, componentStream } from '../data/materials';
import { PHOTO_CREDITS } from '../data/images';
import { componentDisposition } from '../engine/rules';
import { useStore } from '../state/store';
import { colors } from '../theme';
import type { Evidence } from '../types';

export default function BreakdownScreen() {
  const nav = useNavigation<any>();
  const { params } = useRoute<any>();
  const { product, passport, togglePassport, resolved, markViewed } = useStore();
  const p = product(params.productId);
  const [exploded, setExploded] = useState(true);
  const [sel, setSel] = useState<string | undefined>(p?.components[0]?.id);
  const [legend, setLegend] = useState(false);
  useEffect(() => { if (p) markViewed(p.id); }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!p) {
    return (
      <Screen edges={['top', 'bottom']}>
        <BackHeader onBack={() => nav.goBack()} />
        <T>We could not find that product. It may have been removed from your library.</T>
        <Button label="Back to home" onPress={() => nav.popToTop()} />
      </Screen>
    );
  }
  const comp = p.components.find((c) => c.id === sel) ?? p.components[0];
  const mat = MATERIALS[comp.material];
  const stream = componentStream(comp);
  const saved = passport.includes(p.id);
  const parent = comp.withParent ? p.components.find((c) => c.id === comp.withParent) : undefined;
  const disp = componentDisposition(p, comp, resolved.region);
  const credit = PHOTO_CREDITS[p.id];
  const off = p.off;
  const usedEvidence = [...new Set(p.components.map((c) => c.evidence))] as Evidence[];

  return (
    <Screen scroll={false} edges={['top', 'bottom']}>
      <BackHeader onBack={() => nav.goBack()} right={
        <Pressable onPress={() => togglePassport(p.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={saved ? 'Remove from library' : 'Save to library'}>
          <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={24} color={colors.forest} />
        </Pressable>} />
      <Screen scroll edges={[]} style={{ paddingTop: 0 }}>
        <H1 style={{ fontSize: 28, lineHeight: 33 }}>{p.name}</H1>
        {off && (
          <View style={{ gap: 2, marginTop: -8 }}>
            {!!off.brand && <T weight="bold" style={{ color: colors.forest }}>{off.brand}</T>}
            <T style={{ color: colors.muted, fontSize: 13 }}>{[off.quantity, `Barcode ${off.barcode}`].filter(Boolean).join(' · ')}</T>
          </View>
        )}

        <TiltPhoto source={photoSource(p)} label={`Photo of ${p.name}`} height={240}
          fallback={<ProductArt kind={p.art} color={MATERIALS[p.components[0].material].color} width={120} height={150} />} />

        {off && (
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {off.dataSource === 'manufacturer'
              ? <Pill label="Packaging from the manufacturer" icon="ribbon-outline" />
              : off.templateOnly
                ? <Pill label="No packaging data · typical parts shown" icon="help-circle-outline" tone="warn" />
                : <Pill label={`Packaging from Open Food Facts${off.packagingComplete ? ' · marked complete' : ''}`} icon="server-outline" tone="sage" />}
          </View>
        )}

        <View style={{ backgroundColor: colors.white, borderRadius: 20, borderWidth: 1, borderColor: colors.line, paddingVertical: 8 }}>
          <T weight="extrabold" style={{ fontSize: 16, paddingHorizontal: 16, paddingTop: 6 }}>Parts and materials</T>
          <ExplodedView components={p.components} exploded={exploded} selectedId={comp.id} onSelect={setSel} />
          <Pressable onPress={() => setExploded((e) => !e)} accessibilityRole="button" accessibilityLabel={exploded ? 'Assemble parts' : 'Separate parts'} style={{ alignSelf: 'center', marginTop: 4 }}>
            <Pill label={exploded ? 'Assemble' : 'Separate parts'} icon={exploded ? 'contract-outline' : 'expand-outline'} tone="sage" />
          </Pressable>
          {off && <T style={{ color: colors.muted, fontSize: 11, textAlign: 'center', marginTop: 6 }}>Illustration of typical parts, not this brand's exact design.</T>}
        </View>

        <View>
          {p.components.map((c, i) => (
            <View key={c.id}>
              <Row onPress={() => setSel(c.id)} style={{ paddingVertical: 12 }} label={`${i + 1}. ${c.name}, ${c.material === 'UNKNOWN' ? 'material unknown' : MATERIALS[c.material].label}, ${evidenceLabel(c.evidence)}${c.id === comp.id ? ', selected' : ''}`}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: c.id === comp.id ? colors.forest : colors.ink, alignItems: 'center', justifyContent: 'center' }}>
                  <T weight="bold" style={{ color: '#fff', fontSize: 12 }}>{i + 1}</T>
                </View>
                <T weight="bold" style={{ flex: 1 }}>{c.name} · <T weight="medium" style={{ color: colors.muted }}>{c.material === 'UNKNOWN' ? 'Unknown' : c.evidence === 'estimate' && !c.resin ? 'Check label' : MATERIALS[c.material].label}</T></T>
                <EvidenceBadge evidence={c.evidence} />
              </Row>
              <Divider />
            </View>
          ))}
          <Pressable onPress={() => setLegend((v) => !v)} accessibilityRole="button" accessibilityLabel="What do these labels mean?" accessibilityState={{ expanded: legend }} style={{ paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="information-circle-outline" size={16} color={colors.forest} />
            <T weight="bold" style={{ color: colors.forest, fontSize: 14 }}>What do these labels mean?</T>
          </Pressable>
          {legend && (
            <View style={{ gap: 8 }}>
              {usedEvidence.map((e) => (
                <View key={e} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <EvidenceBadge evidence={e} />
                  <T style={{ flex: 1, fontSize: 13 }}>{EVIDENCE_HELP[e]}</T>
                </View>
              ))}
            </View>
          )}
        </View>

        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <T weight="extrabold" style={{ fontSize: 18, flex: 1 }}>{comp.name}</T>
            <EvidenceBadge evidence={comp.evidence} />
          </View>
          <Field label="Material" value={`${mat.name}${mat.resin ? ` · Resin code ${mat.resin}` : ''}`} />
          <Field label="How we know" value={comp.evidenceNote} />
          {stream && <Field label="Collection stream" value={STREAM_LABELS[stream]} />}
          <Field label="Where it goes" value={parent ? `With the ${parent.name.toLowerCase()}.` : `${disp.headline}. ${disp.reason}`} />
          <Field label="Separation" value={comp.separation === 'not_required' ? 'Not required' : comp.separation === 'do_not_separate' ? 'Do not separate at home' : 'Depends on local rules'} />
          {comp.prep.length > 0 && <Field label="Prepare" value={comp.prep} />}
          {comp.alternatives && <Field label="Alternatives" value={comp.alternatives.join(' · ')} />}
          {!parent && <SourceLine d={disp} />}
        </Card>

        {mat.resin ? <T style={{ color: colors.muted, fontSize: 12 }}>{RESIN_NOTE}</T> : null}

        {off ? (
          <View style={{ gap: 6 }}>
            <Pressable onPress={() => Linking.openURL(off.productUrl)} accessibilityRole="link">
              <T style={{ color: colors.muted, fontSize: 12, lineHeight: 17 }}>
                Product data and photo: <T weight="bold" style={{ fontSize: 12, color: colors.forest, textDecorationLine: 'underline' }}>Open Food Facts</T> contributors (data ODbL, photo CC BY-SA). Retrieved {off.fetchedAt}.
              </T>
            </Pressable>
            <Pressable onPress={() => Linking.openURL(off.productUrl)} accessibilityRole="link">
              <T style={{ color: colors.muted, fontSize: 12 }}>Packaging looks wrong? <T weight="bold" style={{ fontSize: 12, color: colors.forest, textDecorationLine: 'underline' }}>Correct it on Open Food Facts</T></T>
            </Pressable>
            <Button label="Not this product? Search again" variant="ghost" icon="search" onPress={() => nav.navigate('Search', { q: [off.brand, p.name].filter(Boolean).join(' ').slice(0, 40) })} />
          </View>
        ) : (
          <>
            <T style={{ color: colors.muted, fontSize: 12 }}>Parts: <T weight="semibold" style={{ fontSize: 12 }}>{p.source}</T></T>
            {credit && (
              <Pressable onPress={() => Linking.openURL(credit.url)} accessibilityRole="link">
                <T style={{ color: colors.muted, fontSize: 11 }}>Photo: {credit.author || 'Wikimedia Commons'} · {credit.license} · Wikimedia Commons</T>
              </Pressable>
            )}
          </>
        )}
        <Button label="See how to sort" icon="chevron-forward" onPress={() => nav.navigate('Guide', { productId: p.id })} />
      </Screen>
    </Screen>
  );
}
