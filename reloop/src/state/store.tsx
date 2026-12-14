import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import type { BasketLine, LatLng, Product } from '../types';
import { getProduct as catalogProduct } from '../data/products';
import { resolveArea, type AreaChoice, type ResolvedArea } from '../data/regions';
import type { CompostAnswers } from '../engine/compost';

export interface Post {
  id: string;
  author: string;
  when: string;
  kind: 'question' | 'tip';
  text: string;
  replies: number;
}

export type ReportKind = 'hours' | 'materials' | 'closed' | 'accessibility' | 'other';
export interface FacilityReport { id: string; facilityId: string; kind: ReportKind; note: string; at: number }

export interface ActivityEvent { at: number; type: 'sorted' | 'dropoff' | 'reused'; amount: number }

export interface ScrapEntry { id: string; at: number; item: string; kind: 'green' | 'brown'; amount: 1 | 2 | 3 }
export interface Reminder { id: string; title: string; everyDays: number; lastDone: number; notificationId?: string }

export type LocationStatus = 'pending' | 'granted' | 'denied' | 'error';

interface Persisted {
  basket: BasketLine[];
  /** Most recent first. */
  history: { id: string; at: number }[];
  passport: string[];
  custom: Record<string, Product>;
  posts: Post[];
  reports: FacilityReport[];
  area: AreaChoice;
  compost: CompostAnswers | null;
  scraps: ScrapEntry[];
  reminders: Reminder[];
  activity: ActivityEvent[];
}

const SEED_POSTS: Post[] = [
  { id: 'p1', author: 'Maya L.', when: '2 days ago', kind: 'question', text: 'Can I recycle paper cups? My office goes through a lot of paper coffee cups. Are they recyclable, or do they need to go in the trash?', replies: 6 },
  { id: 'p2', author: 'Daniel R.', when: '4 days ago', kind: 'tip', text: 'Apartment composting tip: I keep a lidded bin in the freezer and empty it at the county food-scrap drop-off once a week. No smell at all.', replies: 12 },
];

const INITIAL: Persisted = {
  basket: [], history: [], passport: [], custom: {}, posts: SEED_POSTS, reports: [],
  area: 'auto', compost: null, scraps: [], reminders: [], activity: [],
};

interface Store extends Persisted {
  ready: boolean;
  device: LatLng | null;
  locationStatus: LocationStatus;
  refreshLocation: () => Promise<void>;
  resolved: ResolvedArea;
  setArea: (a: AreaChoice) => void;
  product: (id: string) => Product | undefined;
  recent: string[];
  registerProduct: (p: Product) => void;
  markViewed: (id: string) => void;
  addToBasket: (productId: string, qty?: number) => void;
  setQty: (productId: string, qty: number) => void;
  togglePassport: (id: string) => void;
  addPost: (p: Pick<Post, 'text' | 'kind'>) => void;
  addReport: (r: Omit<FacilityReport, 'id' | 'at'>) => void;
  setCompost: (a: CompostAnswers) => void;
  logScrap: (e: Omit<ScrapEntry, 'id' | 'at'>) => void;
  removeScrap: (id: string) => void;
  setReminders: (r: Reminder[]) => void;
  completeReminder: (id: string) => void;
  completeTrip: (dropoffs: number, coveredProductIds: string[]) => void;
  logActivity: (type: ActivityEvent['type'], amount?: number) => void;
}

const Ctx = createContext<Store | null>(null);
const KEY = 'reloop:v2';

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<Persisted>(INITIAL);
  const [ready, setReady] = useState(false);
  const [device, setDevice] = useState<LatLng | null>(null);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>('pending');
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => { if (raw) setS({ ...INITIAL, ...JSON.parse(raw) }); })
      .catch(() => {})
      .finally(() => { loaded.current = true; setReady(true); });
  }, []);
  useEffect(() => { if (loaded.current) AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {}); }, [s]);

  const refreshLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { setLocationStatus('denied'); return; }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setDevice({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setLocationStatus('granted');
    } catch {
      setLocationStatus('error');
    }
  }, []);
  useEffect(() => { refreshLocation(); }, [refreshLocation]);

  const product = useCallback((id: string) => catalogProduct(id) ?? s.custom[id], [s.custom]);
  const bump = (h: Persisted['history'], id: string) => [{ id, at: Date.now() }, ...h.filter((r) => r.id !== id)].slice(0, 50);
  const resolved = useMemo(() => resolveArea(s.area, device), [s.area, device]);

  const value = useMemo<Store>(() => ({
    ...s, ready, device, locationStatus, refreshLocation, resolved, product,
    recent: s.history.map((h) => h.id),
    setArea: (area) => setS((x) => ({ ...x, area })),
    registerProduct: (p) => setS((x) => ({ ...x, custom: { ...x.custom, [p.id]: p }, history: bump(x.history, p.id) })),
    markViewed: (id) => setS((x) => (x.history[0]?.id === id ? x : { ...x, history: bump(x.history, id) })),
    addToBasket: (id, qty = 1) => setS((x) => {
      const has = x.basket.find((l) => l.productId === id);
      const basket = has ? x.basket.map((l) => (l.productId === id ? { ...l, qty: l.qty + qty } : l)) : [...x.basket, { productId: id, qty }];
      return { ...x, basket, activity: [...x.activity, { at: Date.now(), type: 'sorted', amount: qty }] };
    }),
    setQty: (id, qty) => setS((x) => ({ ...x, basket: qty <= 0 ? x.basket.filter((l) => l.productId !== id) : x.basket.map((l) => (l.productId === id ? { ...l, qty } : l)) })),
    togglePassport: (id) => setS((x) => ({ ...x, passport: x.passport.includes(id) ? x.passport.filter((p) => p !== id) : [id, ...x.passport] })),
    addPost: ({ text, kind }) => setS((x) => ({ ...x, posts: [{ id: `p${Date.now()}`, author: 'You', when: 'just now', kind, text, replies: 0 }, ...x.posts] })),
    addReport: (r) => setS((x) => ({ ...x, reports: [{ ...r, id: `r${Date.now()}`, at: Date.now() }, ...x.reports] })),
    setCompost: (a) => setS((x) => ({ ...x, compost: a })),
    logScrap: (e) => setS((x) => ({ ...x, scraps: [{ ...e, id: `s${Date.now()}`, at: Date.now() }, ...x.scraps].slice(0, 500) })),
    removeScrap: (id) => setS((x) => ({ ...x, scraps: x.scraps.filter((e) => e.id !== id) })),
    setReminders: (reminders) => setS((x) => ({ ...x, reminders })),
    completeReminder: (id) => setS((x) => ({ ...x, reminders: x.reminders.map((r) => (r.id === id ? { ...r, lastDone: Date.now() } : r)) })),
    completeTrip: (n, covered) => setS((x) => ({
      ...x,
      basket: x.basket.filter((l) => !covered.includes(l.productId)),
      activity: [...x.activity, { at: Date.now(), type: 'dropoff', amount: n }],
    })),
    logActivity: (type, amount = 1) => setS((x) => ({ ...x, activity: [...x.activity, { at: Date.now(), type, amount }] })),
  }), [s, ready, device, locationStatus, refreshLocation, resolved, product]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const v = useContext(Ctx);
  if (!v) throw new Error('StoreProvider missing');
  return v;
}

/** Convenience: current region, origin and facilities. */
export function useArea() {
  const { resolved } = useStore();
  return { region: resolved.region, origin: resolved.origin, originLabel: resolved.originLabel, notice: resolved.notice, facilities: resolved.region?.facilities ?? [] };
}
