import React, { useState } from 'react';
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Facility } from '../types';
import { STREAM_LABELS } from '../data/materials';
import { windowsOn, localDate } from '../engine/planner';
import { useStore, type ReportKind } from '../state/store';
import { Button, Chip, Divider, Field, Pill, T } from './ui';
import { colors, radius } from '../theme';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fmt = (m: number) => {
  const h = Math.floor(m / 60) % 24;
  const mm = m % 60;
  return `${h % 12 || 12}${mm ? `:${String(mm).padStart(2, '0')}` : ''} ${h < 12 ? 'a.m.' : 'p.m.'}`;
};

export const hoursText = (f: Facility) =>
  f.hours.map((h) => `${h.days.length === 7 ? 'Daily' : h.days.map((d) => DAYS[d]).join(', ')} ${fmt(h.open)}–${fmt(h.close)}`).join(' · ');

export const isOpenNow = (f: Facility, d = new Date()) => {
  const min = d.getHours() * 60 + d.getMinutes();
  return windowsOn(f, d.getDay(), localDate(d)).some((h) => min >= h.open && min < h.close);
};

export const todayClosure = (f: Facility, d = new Date()) => f.closures?.find((c) => c.date === localDate(d));

export const REPORT_KINDS: { id: ReportKind; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'hours', label: 'Wrong opening hours', icon: 'time-outline' },
  { id: 'materials', label: 'Accepted materials are wrong', icon: 'cube-outline' },
  { id: 'closed', label: 'Location is closed', icon: 'close-circle-outline' },
  { id: 'accessibility', label: 'Accessibility issue', icon: 'accessibility-outline' },
  { id: 'other', label: 'Something else', icon: 'chatbox-ellipses-outline' },
];
const kindLabel = (k: ReportKind) => REPORT_KINDS.find((r) => r.id === k)!.label;

export function FacilityModal({ facility, onClose }: { facility: Facility | null; onClose: () => void }) {
  const { reports } = useStore();
  const [reporting, setReporting] = useState(false);
  const f = facility;
  const mine = f ? reports.filter((r) => r.facilityId === f.id) : [];
  const closure = f ? todayClosure(f) : undefined;

  return (
    <Modal visible={!!f} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.ivory }}>
        {f && (
          <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <T weight="extrabold" style={{ fontSize: 22, flex: 1 }}>{f.name}</T>
              <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10}><Ionicons name="close" size={26} color={colors.ink} /></Pressable>
            </View>
            <T style={{ color: colors.muted }}>{f.address}</T>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Pill label={isOpenNow(f) ? 'Open now' : 'Closed now'} tone={isOpenNow(f) ? 'lime' : 'warn'} />
              <Pill label={f.residential ? 'Residential drop-off' : 'Commercial only'} tone={f.residential ? 'sage' : 'warn'} />
              <Pill label={f.feeUsd > 0 ? `Fee $${f.feeUsd}` : 'Free for residents'} tone="sage" />
            </View>
            {closure && <Pill label={`${closure.name}: ${closure.close ? `closes ${fmt(closure.close)}` : 'closed today'}`} tone="warn" icon="calendar-outline" />}

            <SectionHead icon={f.dataset === 'official' ? 'shield-checkmark' : 'flask-outline'} title={f.dataset === 'official' ? 'Official information' : 'Demo information (fictional)'} />
            <Field label="Accepts" value={f.accepts.map((s) => STREAM_LABELS[s]).join(', ')} />
            <Field label="Hours" value={hoursText(f)} />
            <Field label="Preparation" value={f.prep.length ? f.prep : 'None listed'} />
            <Field label="Restrictions" value={f.restrictions.length ? f.restrictions : 'None listed'} />
            <Field label="Jurisdiction" value={f.jurisdiction} />
            {f.dataset === 'official' ? (
              <Pressable onPress={() => Linking.openURL(f.sourceUrl)} accessibilityRole="link">
                <Field label="Source" value={`${f.source} · checked ${f.verifiedAt}`} />
                <T weight="semibold" style={{ color: colors.forest, textDecorationLine: 'underline', fontSize: 13 }}>{f.sourceUrl.replace('https://', '')}</T>
              </Pressable>
            ) : (
              <Pill label="Not a real location" tone="warn" icon="alert-circle" />
            )}

            <Divider />
            <SectionHead icon="people-outline" title="Community reports" />
            <T style={{ color: colors.muted, fontSize: 13 }}>Reports come from ReLoop users. They are not verified and do not change the official information above.</T>
            {mine.length === 0 && <T style={{ color: colors.muted }}>No reports yet.</T>}
            {mine.map((r) => (
              <View key={r.id} style={{ backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T weight="bold" style={{ fontSize: 14 }}>{kindLabel(r.kind)}</T>
                  <Pill label="Unverified" tone="sage" />
                </View>
                {!!r.note && <T style={{ fontSize: 14 }}>{r.note}</T>}
                <T style={{ color: colors.muted, fontSize: 12 }}>{new Date(r.at).toLocaleDateString()}</T>
              </View>
            ))}
            <Button label="Report a problem" variant="outline" icon="flag-outline" onPress={() => setReporting(true)} />
            <Button label="Directions" icon="navigate-outline"
              onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${f.position.lat},${f.position.lng}`)} />
          </ScrollView>
        )}
        {f && <ReportSheet facility={f} visible={reporting} onClose={() => setReporting(false)} />}
      </SafeAreaView>
    </Modal>
  );
}

function ReportSheet({ facility, visible, onClose }: { facility: Facility; visible: boolean; onClose: () => void }) {
  const { addReport } = useStore();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState<ReportKind | null>(null);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);
  const close = () => { setKind(null); setNote(''); setSent(false); onClose(); };
  const submit = () => {
    if (!kind) return;
    addReport({ facilityId: facility.id, kind, note: note.trim().slice(0, 500) });
    setSent(true);
  };
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(28,48,40,0.35)', paddingTop: insets.top + 12 }}>
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.ivory, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12, maxHeight: '100%' }}>
          {sent ? (
            <>
              <Ionicons name="checkmark-circle" size={36} color={colors.forest} />
              <T weight="extrabold" style={{ fontSize: 20 }}>Thanks for the report</T>
              <T style={{ color: colors.muted }}>It appears as an unverified community report. Official details stay unchanged until the source is rechecked.</T>
              <Button label="Done" onPress={close} />
            </>
          ) : (
            <>
              <T weight="extrabold" style={{ fontSize: 20 }}>What's wrong?</T>
              <T style={{ color: colors.muted, fontSize: 13 }}>{facility.name}</T>
              <View style={{ gap: 8 }}>
                {REPORT_KINDS.map((k) => <Chip key={k.id} label={k.label} icon={k.icon} active={kind === k.id} onPress={() => setKind(k.id)} />)}
              </View>
              <TextInput value={note} onChangeText={setNote} multiline maxLength={500} placeholder="Details (optional), e.g. closes at 3 p.m. on Saturdays"
                placeholderTextColor={colors.muted} accessibilityLabel="Report details"
                style={{ minHeight: 80, backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12, fontFamily: 'Manrope_500Medium', textAlignVertical: 'top' }} />
              <Button label="Send report" onPress={submit} disabled={!kind} />
              <Button label="Cancel" variant="ghost" onPress={close} />
            </>
          )}
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const SectionHead = ({ icon, title }: { icon: keyof typeof Ionicons.glyphMap; title: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    <Ionicons name={icon} size={18} color={colors.forest} />
    <T weight="extrabold" style={{ fontSize: 16 }}>{title}</T>
  </View>
);
