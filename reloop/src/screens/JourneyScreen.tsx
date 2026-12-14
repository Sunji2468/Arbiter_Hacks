import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader, Button, Card, Chip, Pill, T } from '../components/ui';
import { AreaNotice } from '../components/AreaNotice';
import { STREAM_LABELS } from '../data/materials';
import { alongMyJourney, type JourneyOption } from '../engine/journey';
import { splitBasket } from '../engine/rules';
import { googleMatrix } from '../services/google';
import { hasGoogle } from '../config';
import { useArea, useStore } from '../state/store';
import { colors } from '../theme';
import type { LatLng, Stream } from '../types';

/** Common Charlotte destinations (coordinates from OpenStreetMap). Typed addresses need the Google key. */
const MECK_PLACES: { name: string; at: LatLng }[] = [
  { name: 'UNC Charlotte', at: { lat: 35.3071, lng: -80.7352 } },
  { name: 'SouthPark', at: { lat: 35.1526, lng: -80.8291 } },
  { name: 'CLT Airport', at: { lat: 35.214, lng: -80.9431 } },
];
const DEMO_PLACES: { name: string; at: LatLng }[] = [
  { name: 'University', at: { lat: 35.262, lng: -80.798 } },
  { name: 'Work', at: { lat: 35.197, lng: -80.813 } },
];

export default function JourneyScreen() {
  const nav = useNavigation<any>();
  const { basket, product, resolved } = useStore();
  const { origin, facilities, region, originLabel } = useArea();
  const places = region?.dataset === 'demo' ? DEMO_PLACES : MECK_PLACES;
  const [dest, setDest] = useState(places[0]);
  const [opts, setOpts] = useState<JourneyOption[] | null>(null);
  const [pick, setPick] = useState<JourneyOption | null>(null);

  const needed = useMemo(() => {
    const lines = basket.flatMap((l) => { const p = product(l.productId); return p ? [{ ...l, product: p }] : []; });
    return [...new Set(splitBasket(lines, resolved.region).dropoff.map((d) => d.product.basketStream))] as Stream[];
  }, [basket, product, resolved.region]);

  useEffect(() => { setDest(places[0]); }, [region?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!origin) return;
    let live = true;
    setOpts(null);
    alongMyJourney(origin, dest.at, facilities, needed, 'drive', googleMatrix, 20)
      .then((r) => { if (live) { setOpts(r); setPick(r[0] ?? null); } })
      .catch(() => { if (live) setOpts([]); });
    return () => { live = false; };
  }, [origin, dest, facilities, needed]);

  if (!region || !origin) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.ivory }}>
        <BackHeader title="Along my journey" onBack={() => nav.goBack()} />
        <View style={{ padding: 20 }}><AreaNotice /></View>
      </SafeAreaView>
    );
  }

  const open = () => {
    if (!pick) return;
    const f = pick.facility.position;
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${dest.at.lat},${dest.at.lng}&waypoints=${f.lat},${f.lng}&travelmode=driving`);
  };
  const toLL = (p: LatLng) => ({ latitude: p.lat, longitude: p.lng });

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.ivory }}>
      <BackHeader title="Along my journey" onBack={() => nav.goBack()} />
      <View style={{ paddingHorizontal: 16, gap: 10, paddingBottom: 10 }}>
        <Card style={{ gap: 4, paddingVertical: 12 }}>
          <T weight="semibold">From: {originLabel}</T>
          <T weight="semibold">To: {dest.name}</T>
        </Card>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{places.map((s) => <Chip key={s.name} label={s.name} active={s.name === dest.name} onPress={() => setDest(s)} />)}</View>
      </View>
      <MapView key={`${dest.name}-${pick?.facility.id}`} style={{ flex: 1 }}
        initialRegion={{ latitude: (origin.lat + dest.at.lat) / 2, longitude: (origin.lng + dest.at.lng) / 2, latitudeDelta: Math.abs(origin.lat - dest.at.lat) * 1.8 + 0.05, longitudeDelta: Math.abs(origin.lng - dest.at.lng) * 1.8 + 0.05 }}>
        <Polyline coordinates={[origin, dest.at].map(toLL)} strokeColor={colors.forest} strokeWidth={4} lineDashPattern={[8, 6]} />
        {pick && <Polyline coordinates={[origin, pick.facility.position, dest.at].map(toLL)} strokeColor="#7FB850" strokeWidth={4} lineDashPattern={[2, 6]} />}
        <Marker coordinate={toLL(origin)} title={originLabel} pinColor="#1C3028" />
        <Marker coordinate={toLL(dest.at)} title={dest.name} />
        {pick && <Marker coordinate={toLL(pick.facility.position)} title={pick.facility.name} pinColor="#165B40" />}
      </MapView>
      <View style={{ padding: 16, gap: 10 }}>
        <T weight="extrabold" style={{ fontSize: 16 }}>One extra stop</T>
        {needed.length === 0 && <T style={{ color: colors.muted }}>Add items that need a drop-off to your basket to see suggestions.</T>}
        {opts === null && needed.length > 0 && <ActivityIndicator color={colors.forest} />}
        {opts && needed.length > 0 && opts.length === 0 && <T style={{ color: colors.muted }}>No suitable stop within 20 extra minutes of this route.</T>}
        {opts && opts.slice(0, 2).map((o) => (
          <Pressable key={o.facility.id} onPress={() => setPick(o)} accessibilityRole="button" accessibilityLabel={`${o.facility.name}, about ${Math.max(1, Math.round(o.detourMin))} extra minutes`} accessibilityState={{ selected: pick?.facility.id === o.facility.id }}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderColor: pick?.facility.id === o.facility.id ? colors.forest : colors.line, borderWidth: pick?.facility.id === o.facility.id ? 2 : 1 }}>
              <View style={{ flex: 1 }}>
                <T weight="bold">{o.facility.name}</T>
                <T style={{ color: colors.muted, fontSize: 13 }}>{o.covers.map((c) => STREAM_LABELS[c]).join(', ')}</T>
              </View>
              <Pill label={`+${Math.max(1, Math.round(o.detourMin))} min${hasGoogle() ? '' : ' est.'}`} />
            </Card>
          </Pressable>
        ))}
        <Button label="Add to trip" icon="add-circle-outline" disabled={!pick} onPress={open} />
      </View>
    </SafeAreaView>
  );
}
