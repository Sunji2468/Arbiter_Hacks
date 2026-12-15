import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Linking, PanResponder, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, EVIDENCE_HELP, EvidenceBadge, evidenceLabel, Field, Pill, T } from '../components/ui';
import { ExplodedView } from '../components/ExplodedView';
import { Product3D, type Product3DHandle } from '../components/Product3D';
import { ProductPhoto, photoSource } from '../components/ProductPhoto';
import { SourceLine } from '../components/SourceLine';
import { modelKindFor } from '../three/models';
import { MATERIALS, RESIN_NOTE, STREAM_LABELS, componentStream } from '../data/materials';
import { PHOTO_CREDITS } from '../data/images';
import { componentDisposition } from '../engine/rules';
import { useStore } from '../state/store';
import { colors, radius } from '../theme';
import type { Component, Evidence, Product } from '../types';
import type { Region } from '../data/regions/types';

const SAFETY = {
  safe: { label: 'Safe to do', icon: 'checkmark-circle-outline', tone: 'lime' },
  caution: { label: 'Only if it comes out easily', icon: 'warning-outline', tone: 'warn' },
  do_not: { label: 'Do not remove', icon: 'hand-left-outline', tone: 'warn' },
} as const;

/** One-line disposal for a part: safety first, then whether it travels with the product, then the local rule. */
const disposalShort = (p: Product, c: Component, region: Region | null) => {
  if (c.recovery?.safety === 'do_not') return 'Do not remove';
  const parent = c.withParent ? p.components.find((x) => x.id === c.withParent) : undefined;
  if (parent) return c.recovery?.action === 'remove_for_reuse' ? 'Reuse, or leave in' : `Stays with the ${parent.name.toLowerCase()}`;
  return componentDisposition(p, c, region).headline;
};

const materialShort = (c: Component) =>
  c.material === 'UNKNOWN' ? (c.materialDetail ? 'Mixed materials' : 'Material unknown') : MATERIALS[c.material].label;

/**
 * Product detail: one ivory canvas with the 3D model as the main visual, a Product / Exploded switch,
 * numbered callouts, and a bottom sheet with parts, materials and guidance. Same layout for every product.
 */
export default function BreakdownScreen() {
  const nav = useNavigation<any>();
  const { params } = useRoute<any>();
  const insets = useSafeAreaInsets();
  const { height: screenH } = useWindowDimensions();
  const { product, passport, togglePassport, resolved, markViewed } = useStore();
  const p = product(params.productId);
  const viewer = useRef<Product3DHandle>(null);
  const [exploded, setExploded] = useState(false);
  const [sel, setSel] = useState<string | undefined>(p?.components[0]?.id);
  const [focused, setFocused] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [glFailed, setGlFailed] = useState(false);
  const [viewerAttempt, setViewerAttempt] = useState(0);
  const [legend, setLegend] = useState(false);
  const [open, setOpen] = useState(false);
  const sheet = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (p) markViewed(p.id); }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const showParts = exploded && !focused;
  const COLLAPSED = (showParts ? 150 + Math.min(p?.components.length ?? 0, 3) * 38 : 150) + insets.bottom;
  const EXPANDED = Math.round(screenH * 0.66);
  useEffect(() => {
    Animated.timing(sheet, { toValue: open ? 1 : 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [open, sheet]);
  const drag = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderRelease: (_e, g) => { if (g.dy < -30) setOpen(true); else if (g.dy > 30) setOpen(false); },
  })).current;

  if (!p) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.ivory, padding: 20, gap: 12 }}>
        <T>We could not find that product. It may have been removed from your library.</T>
        <Button label="Back to home" onPress={() => nav.popToTop()} />
      </SafeAreaView>
    );
  }

  const comp = p.components.find((c) => c.id === sel) ?? p.components[0];
  const mat = MATERIALS[comp.material];
  const stream = componentStream(comp);
  const parent = comp.withParent ? p.components.find((c) => c.id === comp.withParent) : undefined;
  const disp = componentDisposition(p, comp, resolved.region);
  const off = p.off;
  const credit = PHOTO_CREDITS[p.id];
  const kind = modelKindFor(p);
  const usedEvidence = [...new Set(p.components.map((c) => c.evidence))] as Evidence[];
  const saved = passport.includes(p.id);
  // Photos are applied only to the front of round containers and the model stays labelled illustrative.
  const wrapPhoto = !!photoSource(p) && (kind === 'can' || kind === 'bottle' || kind === 'jar');

  const pick = (id: string | undefined) => {
    if (!id || (id === sel && focused)) { setFocused(false); return; }
    setSel(id);
    setFocused(true);
  };

  const subtitle = [off?.brand, off?.quantity].filter(Boolean).join(' · ');
  const sheetHeight = sheet.interpolate({ inputRange: [0, 1], outputRange: [COLLAPSED, EXPANDED] });

  return (
    <View style={{ flex: 1, backgroundColor: colors.ivory }}>
      <View style={{ paddingTop: insets.top + 4, paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <Pressable onPress={() => nav.goBack()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Go back" style={{ paddingTop: 6 }}>
            <Ionicons name="arrow-back" size={24} color={colors.ink} />
          </Pressable>
          <T weight="extrabold" style={{ flex: 1, textAlign: 'center', fontSize: 32, color: colors.forest, letterSpacing: -1.5 }}>ReLoop</T>
          <Pressable onPress={() => togglePassport(p.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={saved ? 'Remove from library' : 'Save to library'} style={{ paddingTop: 6 }}>
            <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={24} color={colors.forest} />
          </Pressable>
        </View>

        <View style={{ marginTop: 14, gap: 3 }}>
          <T weight="extrabold" style={{ fontSize: 28, lineHeight: 34 }} numberOfLines={2} accessibilityRole="header">{p.name}</T>
          <T style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>{subtitle ? `${subtitle} · ` : ''}{glFailed ? 'Illustrative parts diagram' : 'Illustrative 3D model'}</T>
        </View>

        <View style={{ flexDirection: 'row', backgroundColor: colors.ivory, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, padding: 3, marginTop: 12 }} accessibilityRole="tablist">
          {([['Product', false], ['Exploded', true]] as const).map(([label, ex]) => (
            <Pressable key={label} onPress={() => { setExploded(ex); setFocused(false); setOpen(false); }} accessibilityRole="tab" accessibilityLabel={`${label} view`} accessibilityState={{ selected: exploded === ex }}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.pill, backgroundColor: exploded === ex ? colors.forest : 'transparent' }}>
              <T weight="bold" style={{ fontSize: 14, color: exploded === ex ? colors.white : colors.ink }}>{label}</T>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Viewport fills the space between the header and the collapsed sheet. */}
      <View style={{ flex: 1, marginBottom: COLLAPSED - 18 }}>
        {!glFailed ? (
          <Product3D ref={viewer} key={`${p.id}-${viewerAttempt}`} kind={kind} components={p.components} selectedId={comp.id} focused={focused} onSelect={pick}
            exploded={exploded} autoRotate={autoRotate} photo={wrapPhoto ? photoSource(p) : null} onError={() => setGlFailed(true)} />
        ) : (
          <View style={{ flex: 1, justifyContent: 'center', gap: 12 }}>
            <T style={{ textAlign: 'center', color: colors.muted, fontSize: 12 }}>3D is unavailable. You can still explore the parts below.</T>
            <ExplodedView components={p.components} exploded={exploded} selectedId={comp.id} onSelect={pick} />
            <Pressable accessibilityRole="button" accessibilityLabel="Retry 3D view" onPress={() => { setViewerAttempt((v) => v + 1); setGlFailed(false); }}>
              <T weight="bold" style={{ textAlign: 'center', color: colors.forest }}>Retry 3D view</T>
            </Pressable>
          </View>
        )}
        {!glFailed && (
          <View style={{ position: 'absolute', right: 14, top: 10, gap: 8 }}>
            <Pressable onPress={() => setAutoRotate((v) => !v)} accessibilityRole="switch" accessibilityLabel="Rotate automatically" accessibilityState={{ checked: autoRotate }} hitSlop={8}
              style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: autoRotate ? colors.forest : 'rgba(255,255,255,0.8)', borderWidth: 1, borderColor: autoRotate ? colors.forest : colors.line }}>
              <Ionicons name="sync-outline" size={17} color={autoRotate ? colors.white : colors.forest} />
            </Pressable>
            <Pressable onPress={() => viewer.current?.reset()} accessibilityRole="button" accessibilityLabel="Reset view" hitSlop={8}
              style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.8)', borderWidth: 1, borderColor: colors.line }}>
              <Ionicons name="scan-outline" size={17} color={colors.forest} />
            </Pressable>
          </View>
        )}
        {!exploded && !glFailed && (
          <View pointerEvents="none" style={{ position: 'absolute', bottom: 26, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="sync-outline" size={14} color={colors.muted} />
            <T style={{ fontSize: 12, color: colors.muted }}>Drag to rotate · pinch to zoom</T>
          </View>
        )}
      </View>

      {/* Bottom sheet */}
      <Animated.View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: sheetHeight, backgroundColor: colors.white, borderTopLeftRadius: 26, borderTopRightRadius: 26,
        shadowColor: colors.ink, shadowOpacity: 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: -4 }, elevation: 8 }}>
        <View {...drag.panHandlers}>
          <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button"
            accessibilityLabel={open ? 'Collapse parts and materials' : `${focused ? `${comp.name}, ${materialShort(comp)}, ${disposalShort(p, comp, resolved.region)}. ` : ''}Expand parts and materials`} accessibilityState={{ expanded: open }}
            style={{ paddingTop: 8, paddingBottom: 4, paddingHorizontal: 20 }}>
            <View style={{ alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: colors.line, marginBottom: 10 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <T weight="extrabold" style={{ fontSize: 18 }} numberOfLines={1}>{focused ? comp.name : exploded || open ? 'Parts and materials' : p.name}</T>
                {!open && !showParts && (
                  <T style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>
                    {focused ? `${materialShort(comp)} · ${evidenceLabel(comp.evidence)} · ${disposalShort(p, comp, resolved.region)}` : p.components.map((c) => c.name).join(', ')}
                  </T>
                )}
              </View>
              <Ionicons name={open ? 'chevron-down' : 'chevron-up'} size={20} color={colors.muted} />
            </View>
          </Pressable>
        </View>

        {!open && showParts && (
          <View style={{ paddingHorizontal: 20 }}>
            {p.components.slice(0, 3).map((c, i) => (
              <Pressable key={c.id} onPress={() => pick(c.id)} accessibilityRole="button"
                accessibilityLabel={`Select ${c.name}, ${materialShort(c)}`}
                style={{ height: 38, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: colors.line }}>
                <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
                  <T weight="bold" style={{ fontSize: 13 }}>{i + 1}</T>
                </View>
                <T weight="semibold" style={{ flex: 1, fontSize: 13 }} numberOfLines={1}>{c.name} · {materialShort(c)}</T>
                <Ionicons name="chevron-forward" size={16} color={colors.ink} />
              </Pressable>
            ))}
            {p.components.length > 3 && <T style={{ color: colors.muted, fontSize: 11 }}>Expand to see all {p.components.length} parts</T>}
          </View>
        )}

        {open && (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 12 }}>
            <View>
              {p.components.map((c, i) => {
                const on = focused && c.id === comp.id;
                return (
                  <Pressable key={c.id} onPress={() => pick(c.id)} accessibilityRole="button"
                    accessibilityLabel={`${i + 1}. ${c.name}, ${materialShort(c)}, ${evidenceLabel(c.evidence)}, ${disposalShort(p, c, resolved.region)}${on ? ', selected' : ''}`}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 12, backgroundColor: on ? '#EEF6D5' : 'transparent', borderWidth: on ? 1 : 0, borderColor: colors.lime }}>
                    <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.forest : colors.lime }}>
                      <T weight="bold" style={{ fontSize: 12, color: on ? colors.white : colors.forest }}>{i + 1}</T>
                    </View>
                    <View style={{ flex: 1, gap: 3 }}>
                      <T weight="bold" style={{ fontSize: 15 }}>{c.name}</T>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <T style={{ fontSize: 13, color: colors.muted }}>{materialShort(c)}</T>
                        <EvidenceBadge evidence={c.evidence} />
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Ionicons name={c.recovery?.safety === 'do_not' ? 'hand-left-outline' : c.withParent ? 'link-outline' : 'arrow-forward-circle-outline'} size={14} color={c.recovery?.safety === 'do_not' ? colors.warn : colors.forest} />
                        <T weight="semibold" style={{ fontSize: 13, color: c.recovery?.safety === 'do_not' ? colors.warn : colors.forest }}>{disposalShort(p, c, resolved.region)}</T>
                      </View>
                    </View>
                    <Ionicons name={on ? 'chevron-down' : 'chevron-forward'} size={16} color={colors.muted} />
                  </Pressable>
                );
              })}
            </View>

            {focused && (
              <View style={{ gap: 12, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
                <T weight="extrabold" style={{ fontSize: 17 }}>{comp.name}</T>
                <Field label="Material" value={comp.materialDetail ?? `${mat.name}${mat.resin ? ` · Resin code ${mat.resin}` : ''}`} />
                {comp.recovery && (
                  <View style={{ gap: 6 }}>
                    <T weight="extrabold" style={{ fontSize: 15 }}>Before you hand it in</T>
                    <Pill label={SAFETY[comp.recovery.safety].label} icon={SAFETY[comp.recovery.safety].icon} tone={SAFETY[comp.recovery.safety].tone} />
                    <T style={{ fontSize: 15, lineHeight: 21 }}>{comp.recovery.note}</T>
                  </View>
                )}
                <Field label="How we know" value={comp.evidenceNote} />
                {stream && <Field label="Collection stream" value={STREAM_LABELS[stream]} />}
                <Field label="Where it goes" value={parent ? `With the ${parent.name.toLowerCase()}.` : `${disp.headline}. ${disp.reason}`} />
                {comp.prep.length > 0 && <Field label="Prepare" value={comp.prep} />}
                {comp.alternatives && <Field label="Alternatives" value={comp.alternatives.join(' · ')} />}
                {!parent && <SourceLine d={disp} />}
                {mat.resin ? <T style={{ color: colors.muted, fontSize: 12 }}>{RESIN_NOTE}</T> : null}
              </View>
            )}
            {!focused && <T style={{ color: colors.muted, fontSize: 13 }}>Tap a part above or on the model for its material and what to do with it.</T>}

            <Pressable onPress={() => setLegend((v) => !v)} accessibilityRole="button" accessibilityLabel="What do these labels mean?" accessibilityState={{ expanded: legend }}>
              <T weight="bold" style={{ fontSize: 13, color: colors.forest }}>What do the evidence labels mean?</T>
            </Pressable>
            {legend && usedEvidence.map((e) => (
              <View key={e} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <EvidenceBadge evidence={e} />
                <T style={{ flex: 1, fontSize: 13 }}>{EVIDENCE_HELP[e]}</T>
              </View>
            ))}

            {/* Product identification: real photo, brand, barcode and sources live here, not on the canvas. */}
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
              <ProductPhoto product={p} size={64} radius={12} />
              <View style={{ flex: 1, gap: 2 }}>
                <T weight="bold">{p.name}</T>
                {off?.brand && <T style={{ fontSize: 13, color: colors.forest }}>{off.brand}</T>}
                <T style={{ fontSize: 12, color: colors.muted }}>{[off?.quantity, p.barcode ? `Barcode ${p.barcode}` : null].filter(Boolean).join(' · ') || 'Generic item'}</T>
              </View>
            </View>
            {off && (
              <Pill label={off.dataSource === 'manufacturer' ? 'Data from the manufacturer' : off.templateOnly ? 'No packaging data · typical parts shown' : `Data from ${p.source}`}
                icon={off.dataSource === 'manufacturer' ? 'ribbon-outline' : off.templateOnly ? 'help-circle-outline' : 'server-outline'} tone={off.templateOnly ? 'warn' : 'sage'} />
            )}
            <T style={{ color: colors.muted, fontSize: 12, lineHeight: 17 }}>
              The 3D model is a generic illustration of typical parts, not the manufacturer's design.{wrapPhoto ? " The product photo is applied to the front only." : ''}
            </T>
            {off ? (
              <>
                <Pressable onPress={() => Linking.openURL(off.productUrl)} accessibilityRole="link">
                  <T style={{ color: colors.muted, fontSize: 12 }}>Data and photo: <T weight="bold" style={{ fontSize: 12, color: colors.forest, textDecorationLine: 'underline' }}>{p.source}</T> contributors (ODbL, CC BY-SA). Retrieved {off.fetchedAt}.</T>
                </Pressable>
                <Pressable onPress={() => nav.navigate('Search', { q: [off.brand, p.name].filter(Boolean).join(' ').slice(0, 40) })} accessibilityRole="button" accessibilityLabel="Not this product? Search again">
                  <T weight="bold" style={{ fontSize: 13, color: colors.forest }}>Not this product? Search again</T>
                </Pressable>
              </>
            ) : credit ? (
              <Pressable onPress={() => Linking.openURL(credit.url)} accessibilityRole="link">
                <T style={{ color: colors.muted, fontSize: 11 }}>Photo: {credit.author || 'Wikimedia Commons'} · {credit.license} · Wikimedia Commons</T>
              </Pressable>
            ) : null}
          </ScrollView>
        )}

        <View style={{ paddingHorizontal: 20, paddingTop: open ? 8 : 10, paddingBottom: insets.bottom + 10, marginTop: open ? 0 : 'auto' }}>
          <Button label={!exploded && !open && !focused ? "View materials" : "How to recycle"} icon="arrow-forward" onPress={() => {
            if (!exploded && !open && !focused) setExploded(true);
            else nav.navigate('Guide', { productId: p.id });
          }} />
        </View>
      </Animated.View>
    </View>
  );
}
