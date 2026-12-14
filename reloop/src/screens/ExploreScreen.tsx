import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Chip, Logo, Pill, T } from '../components/ui';
import { FacilityModal, isOpenNow } from '../components/FacilityModal';
import { STREAM_LABELS } from '../data/materials';
import { haversineKm, kmToMi } from '../engine/geo';
import { useArea, useStore } from '../state/store';
import { AreaNotice } from '../components/AreaNotice';
import { colors, radius } from '../theme';
import type { Facility, Stream } from '../types';

const FILTERS: { label: string; streams: Stream[] | null }[] = [
  { label: 'All', streams: null },
  { label: 'Plastic', streams: ['rigid_plastic', 'plastic_film', 'foam'] },
  { label: 'E-waste', streams: ['ewaste'] },
  { label: 'Batteries', streams: ['battery', 'hazardous'] },
  { label: 'Compost', streams: ['organic'] },
  { label: 'Glass', streams: ['glass'] },
  { label: 'Metal', streams: ['metal'] },
  { label: 'Paper', streams: ['paper'] },
  { label: 'Textile', streams: ['textile'] },
];

const CATEGORY: Partial<Record<Facility['category'], string>> = { full_service: 'Full-service center', staffed: 'Staffed center' };

export default function ExploreScreen() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const { origin, facilities, region } = useArea();
  const { reports } = useStore();
  const [filter, setFilter] = useState(0);
  const [q, setQ] = useState('');
  const [freeOnly, setFreeOnly] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const [showOpts, setShowOpts] = useState(false);
  const [sel, setSel] = useState<Facility | null>(null);

  // Deep link from the Guide ("Find drop-off") selects the matching filter.
  const incoming: Stream | undefined = route.params?.stream;
  useEffect(() => {
    if (!incoming) return;
    const i = FILTERS.findIndex((f) => f.streams?.includes(incoming));
    if (i >= 0) setFilter(i);
  }, [incoming]);

  const list = useMemo(() => {
    const streams = FILTERS[filter].streams;
    return facilities
      .filter((f) => !streams || f.accepts.some((s) => streams.includes(s)))
      .filter((f) => !q.trim() || f.name.toLowerCase().includes(q.toLowerCase()))
      .filter((f) => !freeOnly || f.feeUsd === 0)
      .filter((f) => !openOnly || isOpenNow(f))
      .map((f) => ({ f, km: origin ? haversineKm(origin, f.position) : 0 }))
      .sort((a, b) => a.km - b.km);
  }, [facilities, filter, q, freeOnly, openOnly, origin]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.ivory }}>
      <View style={{ paddingHorizontal: 20, gap: 10, paddingBottom: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Logo />
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <Pressable onPress={() => nav.navigate('Journey')} accessibilityRole="button" accessibilityLabel="Along my journey"><Ionicons name="trail-sign-outline" size={24} color={colors.forest} /></Pressable>
            <Pressable onPress={() => nav.navigate('Basket')} accessibilityRole="button" accessibilityLabel="Recycling basket"><Ionicons name="basket-outline" size={24} color={colors.forest} /></Pressable>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, gap: 8 }}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder="Find a drop-off" placeholderTextColor={colors.muted} style={{ flex: 1, paddingVertical: 12, fontFamily: 'Manrope_500Medium' }} />
          <Pressable onPress={() => setShowOpts((s) => !s)} accessibilityRole="button" accessibilityLabel="Filters"><Ionicons name="options-outline" size={20} color={colors.forest} /></Pressable>
        </View>
        {showOpts && (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Chip label="Free only" active={freeOnly} onPress={() => setFreeOnly((v) => !v)} />
            <Chip label="Open now" active={openOnly} onPress={() => setOpenOnly((v) => !v)} />
          </View>
        )}
        <AreaNotice compact />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {FILTERS.map((f, i) => <Chip key={f.label} label={f.label} active={i === filter} onPress={() => setFilter(i)} />)}
        </ScrollView>
      </View>

      {!region || !origin ? (
        <View style={{ flex: 1, padding: 20 }}><AreaNotice /></View>
      ) : (
      <>
      <MapView key={`${region.id}-${origin.lat.toFixed(3)}`} style={{ flex: 1 }} showsUserLocation initialRegion={{ latitude: origin.lat, longitude: origin.lng, latitudeDelta: 0.35, longitudeDelta: 0.35 }}>
        {list.map(({ f }) => (
          <Marker key={f.id} coordinate={{ latitude: f.position.lat, longitude: f.position.lng }} title={f.name} onCalloutPress={() => setSel(f)}
            pinColor={f.category === 'full_service' ? '#165B40' : '#E08A1E'} />
        ))}
      </MapView>

      <View style={{ maxHeight: 250, backgroundColor: colors.ivory, borderTopLeftRadius: 20, borderTopRightRadius: 20, marginTop: -16, paddingTop: 8 }}>
        <FlatList data={list} keyExtractor={(x) => x.f.id} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 8 }}
          ListEmptyComponent={<T style={{ color: colors.muted, padding: 16 }}>No facilities match these filters.</T>}
          renderItem={({ item: { f, km } }) => (
            <Pressable onPress={() => setSel(f)} accessibilityRole="button" accessibilityLabel={`${f.name}, ${kmToMi(km).toFixed(1)} miles, ${isOpenNow(f) ? 'open now' : 'closed now'}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line }}>
              <View style={{ flex: 1, gap: 3 }}>
                <T weight="bold">{f.name}</T>
                <T style={{ color: colors.muted, fontSize: 13 }}>{kmToMi(km).toFixed(1)} mi · {isOpenNow(f) ? 'Open now' : 'Closed now'} · {CATEGORY[f.category] ?? 'Drop-off'}</T>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {f.dataset === 'official'
                    ? <Pill label={`Official · checked ${f.verifiedAt}`} icon="shield-checkmark-outline" />
                    : <Pill label="Demo · fictional" icon="flask-outline" tone="warn" />}
                  {reports.some((r) => r.facilityId === f.id) && <Pill label="Community report" icon="people-outline" tone="sage" />}
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          )} />
      </View>
      </>
      )}
      <FacilityModal facility={sel} onClose={() => setSel(null)} />
    </SafeAreaView>
  );
}
