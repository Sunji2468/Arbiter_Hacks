import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, TextProps, TextStyle, View, ViewStyle, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius } from '../theme';
import type { Evidence } from '../types';

export function T({ style, weight = 'regular', ...p }: TextProps & { weight?: keyof typeof fonts }) {
  return <Text {...p} style={[{ fontFamily: fonts[weight], color: colors.ink, fontSize: 15 }, style]} />;
}

export const H1 = ({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) => (
  <T weight="extrabold" style={[{ fontSize: 30, lineHeight: 36, letterSpacing: -0.5 }, style]}>{children}</T>
);

export function Screen({ children, scroll = true, style, edges, scrollEnabled = true }: { children: React.ReactNode; scroll?: boolean; style?: StyleProp<ViewStyle>; edges?: ('top' | 'bottom')[]; scrollEnabled?: boolean }) {
  return (
    <SafeAreaView edges={edges ?? ['top']} style={{ flex: 1, backgroundColor: colors.ivory }}>
      {scroll ? (
        <ScrollView scrollEnabled={scrollEnabled} contentContainerStyle={[{ padding: 20, paddingBottom: 32, gap: 16 }, style]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, style]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Button({ label, onPress, variant = 'primary', icon, disabled, style }: {
  label: string; onPress?: () => void; variant?: 'primary' | 'outline' | 'lime' | 'ghost';
  icon?: keyof typeof Ionicons.glyphMap; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const bg = variant === 'primary' ? colors.forest : variant === 'lime' ? colors.lime : 'transparent';
  const fg = variant === 'primary' ? colors.white : colors.forest;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        { backgroundColor: bg, borderRadius: radius.md, paddingVertical: 15, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        variant === 'outline' && { borderWidth: 1.5, borderColor: colors.forest },
        style,
      ]}
    >
      {icon && <Ionicons name={icon} size={18} color={fg} />}
      <T weight="bold" style={{ color: fg, fontSize: 16 }}>{label}</T>
    </Pressable>
  );
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: keyof typeof Ionicons.glyphMap }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      style={{ backgroundColor: active ? colors.forest : colors.white, borderWidth: 1, borderColor: active ? colors.forest : colors.line, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 16, flexDirection: 'row', gap: 6, alignItems: 'center' }}
    >
      {icon && <Ionicons name={icon} size={14} color={active ? colors.white : colors.forest} />}
      <T weight="semibold" style={{ color: active ? colors.white : colors.ink, fontSize: 14 }}>{label}</T>
    </Pressable>
  );
}

export const Card = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 16 }, style]}>{children}</View>
);

export function Pill({ label, tone = 'lime', icon }: { label: string; tone?: 'lime' | 'warn' | 'sage'; icon?: keyof typeof Ionicons.glyphMap }) {
  const bg = tone === 'lime' ? colors.lime : tone === 'warn' ? colors.warnBg : colors.sage;
  const fg = tone === 'warn' ? colors.warn : colors.forest;
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingVertical: 4, paddingHorizontal: 10, flexDirection: 'row', gap: 4, alignItems: 'center', alignSelf: 'flex-start' }}>
      {icon && <Ionicons name={icon} size={12} color={fg} />}
      <T weight="bold" style={{ color: fg, fontSize: 12 }}>{label}</T>
    </View>
  );
}

const EVIDENCE: Record<Evidence, { label: string; icon: keyof typeof Ionicons.glyphMap; tone: 'lime' | 'warn' | 'sage' }> = {
  manufacturer: { label: 'Manufacturer', icon: 'ribbon-outline', tone: 'lime' },
  database: { label: 'Database-reported', icon: 'server-outline', tone: 'sage' },
  confirmed: { label: 'Confirmed', icon: 'checkmark-circle', tone: 'lime' },
  estimate: { label: 'Estimate', icon: 'help-circle-outline', tone: 'warn' },
  unknown: { label: 'Unknown', icon: 'alert-circle-outline', tone: 'warn' },
};
export const evidenceLabel = (e: Evidence) => EVIDENCE[e].label;

export const EVIDENCE_HELP: Record<Evidence, string> = {
  manufacturer: 'Supplied by the brand via the Open Food Facts producer platform.',
  database: 'Reported by Open Food Facts contributors. Not checked by the brand.',
  confirmed: 'True for every product of this generic type.',
  estimate: 'Typical for this packaging type. Not reported for this product.',
  unknown: 'No usable material information.',
};

export const EvidenceBadge = ({ evidence }: { evidence: Evidence }) => {
  const e = EVIDENCE[evidence];
  return (
    <View accessible accessibilityLabel={`Evidence: ${e.label}`}>
      <Pill label={e.label} icon={e.icon} tone={e.tone} />
    </View>
  );
};

export function Row({ children, onPress, style, label }: { children: React.ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; label?: string }) {
  const body = <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }, style]}>{children}</View>;
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>{body}</Pressable> : body;
}

export function Logo() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Ionicons name="sync-circle" size={30} color={colors.forest} />
      <T weight="extrabold" style={{ fontSize: 22, color: colors.forest }}>ReLoop</T>
    </View>
  );
}

export function BackHeader({ title, onBack, right, center }: { title?: string; onBack: () => void; right?: React.ReactNode; center?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 }}>
      <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Go back"><Ionicons name="arrow-back" size={24} color={colors.ink} /></Pressable>
      {center ?? (title ? <T weight="bold" style={{ fontSize: 16 }}>{title}</T> : <View />)}
      <View style={{ minWidth: 24 }}>{right}</View>
    </View>
  );
}

export const Divider = () => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line }} />;

/** Labelled detail: bold dark heading, regular body. One or many lines (many render as a list). */
export function Field({ label, value }: { label: string; value: string | string[] }) {
  const lines = Array.isArray(value) ? value : [value];
  return (
    <View style={{ gap: 2 }}>
      <T weight="extrabold" style={{ fontSize: 15, color: colors.ink }}>{label}</T>
      {lines.length === 1 ? (
        <T style={{ fontSize: 15, lineHeight: 21, color: colors.ink }}>{lines[0]}</T>
      ) : (
        lines.map((l, i) => (
          <View key={l} style={{ flexDirection: 'row', gap: 6 }}>
            <T weight="bold" style={{ fontSize: 15, lineHeight: 21, color: colors.forest }}>{i + 1}.</T>
            <T style={{ fontSize: 15, lineHeight: 21, flex: 1 }}>{l}</T>
          </View>
        ))
      )}
    </View>
  );
}
