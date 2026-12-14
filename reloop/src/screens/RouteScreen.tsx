import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Linking, ScrollView, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader, Button, Card, Chip, Pill, T } from '../components/ui';
import { AreaNotice } from '../components/AreaNotice';
import { STREAM_LABELS } from '../data/materials';
import { kmToMi } from '../engine/geo';
import { defaultPrefs, localDate, planTrip, type Objective, type Plan, type PlanPrefs } from '../engine/planner';
import { splitBasket } from '../engine/rules';
import { googleMatrix, routePolyline } from '../services/google';
import { hasGoogle } from '../config';
import { useArea, useStore } from '../state/store';
import { colors } from '../theme';
import type { LatLng, Stream } from '../types';

const OBJ: { id: Objective; label: string; hint: string }[] = [
  { id: 'time', label: 'Minimum travel time', hint: 'Prioritizes the fastest journey.' },
  { id: 'distance', label: 'Minimum distance', hint: 'Prioritizes the shortest distance.' },
  { id: 'stops', label: 'Fewest stops', hint: 'Combines drop-offs into as few stops as possible.' },
];

type Depart = 'now' | 'tomorrow' | 'saturday';
const DEPART: { id: Depart; label: string }[] = [{ id: 'now', label: 'Leave now' }, { id: 'tomorrow', label: 'Tomorrow 9 a.m.' }, { id: 'saturday', label: 'Saturday 9 a.m.' }];

/** Departure time for the planner. Later options let users plan when centers are closed. */
function departure(d: Depart, now = new Date()): Pick<PlanPrefs, 'day' | 'date' | 'startMin'> {
  if (d === 'now') return { day: now.getDay(), date: localDate(now), startMin: now.getHours() * 60 + now.getMinutes() };
  const t = new Date(now);
  const add = d === 'tomorrow' ? 1 : ((6 - now.getDay() + 7) % 7) || 7;
  t.setDate(now.getDate() + add);
  return { day: t.getDay(), date: localDate(t), startMin: 9 * 60 };
}

const fmtTime = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(Math.round(m % 60)).padStart(2, '0')} ${m < 720 ? 'a.m.' : 'p.m.'}`;

export default function RouteScreen() {
  const nav = useNavigation<any>();
  const { basket, product, resolved, completeTrip, reports } = useStore();
  const { origin, facilities, region, originLabel } = useArea();
  const [prefs, setPrefs] = useState<PlanPrefs>(() => defaultPrefs());
  const [plan, setPlan] = useState<Plan | null>(null);
  const [line, setLine] = useState<{ points: LatLng[]; road: boolean }>({ points: [], road: false });
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [opts, setOpts] = useState(false);
  const [started, setStarted] = useState(false);
  const [depart, setDepart] = useState<Depart>('now');

  const dropoff = useMemo(() => {
    const lines = basket.flatMap((l) => { const p = product(l.productId); return p ? [{ ...l, product: p }] : []; });
    return splitBasket(lines, resolved.region).dropoff;
  }, [basket, product, resolved.region]);
  const needed = useMemo(() => [...new Set(dropoff.map((d) => d.product.basketStream))] as Stream[], [dropoff]);

  useEffect(() => {
    if (!origin || needed.length === 0) { setBusy(false); return; }
    let live = true;
    setBusy(true);
    setError(null);
    (async () => {
      try {
        const p = await planTrip(needed, origin, facilities, prefs, googleMatrix);
        const l = p.stops.length ? await routePolyline(p.path, prefs.mode) : { points: [], road: false };
        if (live) { setPlan(p); setLine(l); }
      } catch (e) {
        if (live) setError('Could not plan a route. Check your connection and try again.');
      } finally {
        if (live) setBusy(false);
      }
    })();
    return () => { live = false; };
  }, [needed, origin, facilities, prefs]);

  const set = (patch: Partial<PlanPrefs>) => setPrefs((p) => ({ ...p, ...patch }));
  const chooseDepart = (d: Depart) => { setDepart(d); set(departure(d)); setStarted(false); };
  const coveredProducts = plan ? dropoff.filter((d) => !plan.uncovered.includes(d.product.basketStream)) : [];
  const road = plan?.distanceSource === 'road';

  const start = () => {
    if (!plan?.stops.length || !origin) return;
    const dest = plan.stops[plan.stops.length - 1].facility.position;
    const mid = plan.stops.slice(0, -1).map((s) => `${s.facility.position.lat},${s.facility.position.lng}`).join('|');
    const mode = prefs.mode === 'bike' ? 'bicycling' : prefs.mode === 'walk' ? 'walking' : 'driving';
    const url = `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${dest.lat},${dest.lng}${mid ? `&waypoints=${encodeURIComponent(mid)}` : ''}&travelmode=${mode}`;
    setStarted(true);
    Linking.openURL(url).catch(() => Alert.alert('Could not open maps', 'Install Google Maps or open the link in a browser.'));
  };

  const finish = () => {
    Alert.alert('Trip complete?', 'This removes the dropped-off items from your basket.', [
      { text: 'Not yet', style: 'cancel' },
      { text: 'Yes, done', onPress: () => { completeTrip(plan?.stops.length ?? 0, coveredProducts.map((c) => c.productId)); nav.popToTop(); } },
    ]);
  };

  if (!region || !origin) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.ivory }}>
        <BackHeader title="Your recycling trip" onBack={() => nav.goBack()} />
        <View style={{ padding: 20 }}><AreaNotice /></View>
      </SafeAreaView>
    );
  }

  const coords = (line.points.length > 1 ? line.points : plan?.path ?? []).map((p) => ({ latitude: p.lat, longitude: p.lng }));

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.ivory }}>
      <BackHeader title="Your recycling trip" onBack={() => nav.goBack()} />
      <MapView style={{ height: 250 }} initialRegion={{ latitude: origin.lat, longitude: origin.lng, latitudeDelta: 0.3, longitudeDelta: 0.3 }} showsUserLocation
        key={plan?.stops.map((s) => s.facility.id).join(',') ?? 'empty'}
        onMapReady={() => {}}>
        <Marker coordinate={{ latitude: origin.lat, longitude: origin.lng }} title={originLabel} pinColor="#1C3028" />
        {coords.length > 1 && (
          <Polyline coordinates={coords} strokeColor={colors.forest} strokeWidth={5} lineDashPattern={line.road ? undefined : [8, 6]} />
        )}
        {plan?.stops.map((s, i) => (
          <Marker key={s.facility.id} coordinate={{ latitude: s.facility.position.lat, longitude: s.facility.position.lng }} title={`${i + 1}. ${s.facility.name}`} pinColor="#165B40" />
        ))}
      </MapView>

      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
        <AreaNotice compact />
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {DEPART.map((d) => <Chip key={d.id} label={d.label} icon="time-outline" active={depart === d.id} onPress={() => chooseDepart(d.id)} />)}
        </View>
        {busy && <ActivityIndicator color={colors.forest} />}
        {error && <Card><T weight="bold" style={{ color: colors.warn }}>{error}</T></Card>}
        {!busy && needed.length === 0 && <Card><T style={{ color: colors.muted }}>Nothing in your basket needs a drop-off.</T></Card>}
        {!busy && plan && needed.length > 0 && plan.stops.length === 0 && (
          <Card style={{ gap: 6 }}>
            <T weight="bold">{depart === 'now' ? 'Nothing is open right now' : 'No route for that time'}</T>
            <T style={{ color: colors.muted }}>No open residential facility accepts these items at that time. Mecklenburg centers close by 4-5 p.m., and are closed Sundays and county holidays. Pick a later start below.</T>
          </Card>
        )}
        {!busy && plan && plan.stops.length > 0 && (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name={prefs.mode === 'drive' ? 'car-outline' : prefs.mode === 'walk' ? 'walk-outline' : 'bicycle-outline'} size={22} color={colors.forest} />
              <T weight="extrabold" style={{ fontSize: 18 }}>{road ? '' : '~'}{Math.round(plan.totalMin)} min · {road ? '' : '~'}{kmToMi(plan.totalKm).toFixed(1)} mi · {plan.stops.length} {plan.stops.length === 1 ? 'stop' : 'stops'}</T>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Pill label={`Items covered ${coveredProducts.length}/${dropoff.length}`} />
              {road
                ? <Pill label="Road distances · Google Routes" icon="checkmark-circle" />
                : <Pill label={hasGoogle() ? 'Estimated: road data unavailable' : 'Estimated straight-line distances'} icon="analytics-outline" tone="warn" />}
              {plan.feeUsd > 0 && <Pill label={`Fees $${plan.feeUsd}`} tone="warn" />}
            </View>
            {!road && <T style={{ color: colors.muted, fontSize: 12 }}>Times assume straight-line distance × 1.3 at average speed. Add a Google Maps API key for real road distances.</T>}
            {plan.uncovered.length > 0 && (
              <Card style={{ gap: 4 }}>
                <T weight="bold" style={{ color: colors.warn }}>Not covered: {plan.uncovered.map((s) => STREAM_LABELS[s]).join(', ')}</T>
                <T style={{ color: colors.muted, fontSize: 13 }}>No open facility in {region.jurisdiction} accepts these with your settings.</T>
              </Card>
            )}
            {plan.stops.map((s, i) => {
              const flagged = reports.filter((r) => r.facilityId === s.facility.id).length;
              return (
                <Card key={s.facility.id} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: colors.forest, alignItems: 'center', justifyContent: 'center' }}>
                    <T weight="bold" style={{ color: '#fff' }}>{i + 1}</T>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T weight="bold">{s.facility.name}</T>
                    <T style={{ color: colors.muted, fontSize: 13 }}>{s.covers.map((c) => STREAM_LABELS[c]).join(', ')}</T>
                    <T style={{ color: colors.muted, fontSize: 12 }}>Arrive ~{fmtTime(s.arriveMin)} · {road ? '' : '~'}{kmToMi(s.legKm).toFixed(1)} mi from previous</T>
                    {flagged > 0 && <Pill label={`${flagged} unverified community report${flagged > 1 ? 's' : ''}`} icon="people-outline" tone="sage" />}
                  </View>
                </Card>
              );
            })}
            {region.dataset === 'demo' && <Pill label="Demo facilities. Not real places." tone="warn" icon="flask-outline" />}
            {depart !== 'now' ? (
              <T style={{ color: colors.muted, fontSize: 13 }}>Planned for {DEPART.find((d) => d.id === depart)!.label.toLowerCase()}. Come back then to start navigation.</T>
            ) : !started ? <Button label="Start route" icon="navigate" onPress={start} /> : <Button label="Mark trip complete" icon="checkmark-circle" onPress={finish} />}
          </>
        )}

        <Button label={opts ? 'Hide options' : 'Optimize for time'} variant="outline" icon="options-outline" onPress={() => setOpts((o) => !o)} />
        {opts && (
          <Card style={{ gap: 12 }}>
            <T weight="extrabold">Optimize my recycling trip</T>
            <View style={{ gap: 8 }}>{OBJ.map((o) => <Chip key={o.id} label={o.label} active={prefs.objective === o.id} onPress={() => set({ objective: o.id })} />)}</View>
            <T style={{ color: colors.muted, fontSize: 13 }}>{OBJ.find((o) => o.id === prefs.objective)!.hint}</T>
            <T weight="bold">Travel by</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['drive', 'walk', 'bike'] as const).map((m) => <Chip key={m} label={m[0].toUpperCase() + m.slice(1)} active={prefs.mode === m} onPress={() => set({ mode: m })} />)}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Chip label="Return home" active={prefs.returnHome} onPress={() => set({ returnHome: !prefs.returnHome })} />
            </View>
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
