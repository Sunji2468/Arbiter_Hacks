import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Linking, Pressable, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Pill, T } from '../components/ui';
import { ProductPhoto } from '../components/ProductPhoto';
import { searchProducts } from '../data/products';
import { useDebounced } from '../hooks/useDebounced';
import { DBS, DB_ORDER, off, OffError, parseQuery, variantLabel, type Db, type OffErrorKind, type OffHit } from '../services/off';
import { buildProduct } from '../services/offProduct';
import { useStore } from '../state/store';
import { colors, radius } from '../theme';
import type { Product } from '../types';

type Status =
  | { s: 'idle' }
  | { s: 'loading' }
  | { s: 'done'; hits: OffHit[]; dbStatus: Record<Db, 'ok' | OffErrorKind> }
  | { s: 'error'; kind: OffError['kind']; retryAfterMs?: number };

type Row = { type: 'header'; title: string; sub?: string } | { type: 'local'; p: Product } | { type: 'hit'; h: OffHit; dupName: boolean } | { type: 'state' } | { type: 'dbnote'; text: string };

/** Brand and product search: common items instantly, Open Food Facts after a pause in typing. */
export default function SearchScreen() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const { registerProduct } = useStore();
  const [q, setQ] = useState<string>(route.params?.q ?? '');
  const [status, setStatus] = useState<Status>({ s: 'idle' });
  const [opening, setOpening] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const parsed = parseQuery(q);
  const debounced = useDebounced(q.trim(), parsed.kind === 'barcode' ? 150 : 450);
  const abort = useRef<AbortController | null>(null);

  const local = useMemo(() => (q.trim() && parsed.kind === 'text' ? searchProducts(parsed.text).slice(0, 5) : []), [q]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    abort.current?.abort();
    if (debounced.length < 2) { setStatus({ s: 'idle' }); return; }
    const ctrl = new AbortController();
    abort.current = ctrl;
    setStatus({ s: 'loading' });
    off.searchAll(debounced, ctrl.signal)
      .then(({ hits, status: dbStatus }) => { if (!ctrl.signal.aborted) setStatus({ s: 'done', hits, dbStatus }); })
      .catch((e) => {
        if (ctrl.signal.aborted || (e instanceof OffError && e.kind === 'aborted')) return;
        setStatus({ s: 'error', kind: e instanceof OffError ? e.kind : 'network', retryAfterMs: e?.retryAfterMs });
      });
    return () => ctrl.abort();
  }, [debounced, attempt]);

  const choose = async (h: OffHit) => {
    setOpening(h.code);
    setOpenError(null);
    try {
      const product = buildProduct(await off.product(h.code, undefined, h.db), new Date(), h.db);
      registerProduct(product);
      nav.navigate('Breakdown', { productId: product.id });
    } catch (e) {
      const kind = e instanceof OffError ? e.kind : 'network';
      setOpenError(kind === 'rate_limited' ? 'Too many lookups. Wait a few seconds and tap again.'
        : kind === 'not_found' ? 'This product is no longer available in Open Food Facts.'
        : 'Could not load this product. Check your connection and try again.');
    } finally {
      setOpening(null);
    }
  };

  const all = status.s === 'done' ? status.hits : [];
  const hits = all.filter((h) => !h.weak);
  const weak = all.filter((h) => h.weak);
  const down = status.s === 'done' ? DB_ORDER.filter((d) => status.dbStatus[d] !== 'ok') : [];
  const nameCount = hits.reduce<Record<string, number>>((m, h) => ({ ...m, [h.name.toLowerCase()]: (m[h.name.toLowerCase()] ?? 0) + 1 }), {});
  const rows: Row[] = [
    ...(local.length ? [{ type: 'header', title: 'Common items' } as Row, ...local.map((p) => ({ type: 'local', p }) as Row)] : []),
    ...(debounced.length >= 2 ? [{ type: 'header', title: 'Brand products', sub: hits.length > 1 ? 'Pick the exact size and barcode you have.' : 'Food, beauty and household products from the Open Facts databases.' } as Row] : []),
    ...down.map((d) => ({ type: 'dbnote', text: `${DBS[d].label} ${status.s === 'done' && status.dbStatus[d] === 'rate_limited' ? 'is limiting requests' : 'did not respond'}, so its products are missing. Other results are shown.` }) as Row),
    ...hits.map((h) => ({ type: 'hit', h, dupName: nameCount[h.name.toLowerCase()] > 1 }) as Row),
    ...(debounced.length >= 2 && status.s !== 'done' ? [{ type: 'state' } as Row] : []),
    ...(status.s === 'done' && hits.length === 0 && weak.length === 0 ? [{ type: 'state' } as Row] : []),
    ...(weak.length ? [{ type: 'header', title: 'Possible matches', sub: "These don't mention your search words. Check it is the right product." } as Row, ...weak.slice(0, 6).map((h) => ({ type: 'hit', h, dupName: false }) as Row)] : []),
  ];

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.ivory }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 8 }}>
        <Pressable onPress={() => nav.goBack()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Go back"><Ionicons name="arrow-back" size={24} color={colors.ink} /></Pressable>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, gap: 8 }}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput autoFocus value={q} onChangeText={(t) => { setQ(t); setOpenError(null); }} placeholder="Brand, product or barcode" placeholderTextColor={colors.muted}
            accessibilityLabel="Search brand, product or barcode" returnKeyType="search" autoCorrect={false}
            style={{ flex: 1, paddingVertical: 12, fontFamily: 'Manrope_500Medium', fontSize: 15, color: colors.ink }} />
          {!!q && <Pressable onPress={() => setQ('')} accessibilityLabel="Clear search" hitSlop={8}><Ionicons name="close-circle" size={18} color={colors.muted} /></Pressable>}
        </View>
      </View>
      {openError && <View style={{ marginHorizontal: 16 }}><Pill label={openError} tone="warn" icon="alert-circle-outline" /></View>}

      <FlatList
        data={rows}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(r, i) => (r.type === 'hit' ? `${r.h.db}-${r.h.code}` : r.type === 'local' ? `l-${r.p.id}` : `${r.type}-${i}`)}
        contentContainerStyle={{ padding: 16, paddingBottom: 24, gap: 8 }}
        ListEmptyComponent={<Hint />}
        ListFooterComponent={hits.length ? <Attribution /> : undefined}
        renderItem={({ item: r }) => {
          if (r.type === 'header') return (
            <View style={{ marginTop: 8 }}>
              <T weight="extrabold" style={{ fontSize: 17 }} accessibilityRole="header">{r.title}</T>
              {r.sub && <T style={{ color: colors.muted, fontSize: 13 }}>{r.sub}</T>}
            </View>
          );
          if (r.type === 'local') return (
            <Pressable onPress={() => nav.navigate('Breakdown', { productId: r.p.id })} accessibilityRole="button" accessibilityLabel={`${r.p.name}, common item`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 10 }}>
              <ProductPhoto product={r.p} size={48} radius={10} />
              <View style={{ flex: 1 }}>
                <T weight="bold">{r.p.name}</T>
                <T style={{ color: colors.muted, fontSize: 13 }}>{r.p.category && r.p.category !== 'packaging' && r.p.category !== 'food' ? `${CATEGORY_LABEL[r.p.category]} · typical parts` : 'Typical materials for this item type'}</T>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          );
          if (r.type === 'dbnote') return <Pill label={r.text} tone="warn" icon="cloud-offline-outline" />;
          if (r.type === 'hit') return <HitRow h={r.h} dupName={r.dupName} busy={opening === r.h.code} disabled={!!opening} onPress={() => choose(r.h)} />;
          return <StateRow status={status} query={debounced} barcode={parsed.kind === 'barcode'} onRetry={() => setAttempt((a) => a + 1)} />;
        }}
      />
    </SafeAreaView>
  );
}

function HitRow({ h, dupName, busy, disabled, onPress }: { h: OffHit; dupName: boolean; busy: boolean; disabled: boolean; onPress: () => void }) {
  const [imgFailed, setImgFailed] = useState(false);
  const brand = h.brands.join(', ');
  const variant = variantLabel(h);
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
      accessibilityLabel={`${h.name}${brand ? `, ${brand}` : ''}. ${DBS[h.db].short}. ${variant}. ${h.packagingParts ? `${h.packagingParts} packaging parts reported` : 'No packaging data'}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: pressed ? colors.sage : colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: dupName ? colors.forest : colors.line, padding: 10, opacity: disabled && !busy ? 0.6 : 1 })}>
      <View style={{ width: 56, height: 56, borderRadius: 10, backgroundColor: colors.ivory, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {h.imageSmall && !imgFailed
          ? <Image source={{ uri: h.imageSmall }} style={{ width: 56, height: 56 }} resizeMode="contain" onError={() => setImgFailed(true)} accessibilityIgnoresInvertColors />
          : <Ionicons name="image-outline" size={22} color={colors.muted} />}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="bold" numberOfLines={2}>{h.name}</T>
        {!!brand && <T weight="semibold" style={{ fontSize: 13, color: colors.forest }} numberOfLines={1}>{brand}</T>}
        <T style={{ fontSize: 12, color: colors.muted }} numberOfLines={2}>{variant}</T>
        <View style={{ flexDirection: 'row', marginTop: 2, gap: 6, flexWrap: 'wrap' }}>
          <Pill label={DBS[h.db].short} tone="sage" />
          {h.packagingParts
            ? <Pill label={`Packaging reported · ${h.packagingParts} ${h.packagingParts === 1 ? 'part' : 'parts'}`} tone="sage" icon="server-outline" />
            : <Pill label="No packaging data" tone="warn" icon="help-circle-outline" />}
        </View>
      </View>
      {busy ? <ActivityIndicator color={colors.forest} /> : <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
    </Pressable>
  );
}

function StateRow({ status, query, barcode, onRetry }: { status: Status; query: string; barcode: boolean; onRetry: () => void }) {
  if (status.s === 'loading' || status.s === 'idle') {
    return <View style={{ padding: 16, alignItems: 'center' }}><ActivityIndicator color={colors.forest} accessibilityLabel="Searching" /></View>;
  }
  if (status.s === 'done') {
    return (
      <View style={{ gap: 6, paddingVertical: 8 }}>
        <T weight="bold">{barcode ? `No product with barcode ${query}` : `No brand products for "${query}"`}</T>
        <T style={{ color: colors.muted, fontSize: 14 }}>{barcode ? 'Check the digits, or search by brand and product name.' : 'Try the brand and product name, e.g. "Pepsi can", or scan the barcode.'}</T>
      </View>
    );
  }
  const secs = Math.ceil((status.retryAfterMs ?? 0) / 1000);
  const msg = status.kind === 'rate_limited'
    ? `Open Food Facts limits how often apps can search. Try again${secs ? ` in about ${secs} seconds` : ' shortly'}.`
    : status.kind === 'network' ? 'You seem to be offline, or Open Food Facts is unreachable. Common items still work.'
    : 'Open Food Facts had a problem. Try again in a moment.';
  return (
    <View style={{ gap: 8, paddingVertical: 8 }}>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <Ionicons name={status.kind === 'rate_limited' ? 'hourglass-outline' : 'cloud-offline-outline'} size={18} color={colors.warn} />
        <T weight="bold" style={{ color: colors.warn }}>{status.kind === 'rate_limited' ? 'Slow down a little' : 'Search unavailable'}</T>
      </View>
      <T style={{ fontSize: 14 }}>{msg}</T>
      <Button label="Try again" variant="outline" icon="refresh" onPress={onRetry} style={{ alignSelf: 'flex-start', paddingVertical: 10 }} />
    </View>
  );
}

const CATEGORY_LABEL: Record<string, string> = { electronics: 'Electronics', appliance: 'Appliance', cosmetics: 'Beauty', household: 'Household', textile: 'Textiles', construction: 'Building materials' };

const Hint = () => (
  <View style={{ gap: 8, paddingTop: 8 }}>
    <T weight="bold">Search anything you want to get rid of</T>
    <T style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}>Brands like "Coca-Cola can" or "Maybelline mascara", items like "laptop", "microwave", "drywall" or "shoes", or the number under a barcode.</T>
  </View>
);

const Attribution = () => (
  <Pressable onPress={() => Linking.openURL('https://world.openfoodfacts.org/terms-of-use')} accessibilityRole="link" style={{ paddingTop: 12 }}>
    <T style={{ color: colors.muted, fontSize: 12, lineHeight: 17 }}>
      Product data from <T weight="bold" style={{ fontSize: 12, color: colors.forest, textDecorationLine: 'underline' }}>Open Food Facts, Open Beauty Facts and Open Products Facts</T> contributors under the Open Database License (ODbL). Photos CC BY-SA.
    </T>
  </Pressable>
);
