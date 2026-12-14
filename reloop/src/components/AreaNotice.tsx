import React from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../state/store';
import { MECKLENBURG } from '../data/regions';
import { colors, radius } from '../theme';
import { Button, T } from './ui';

/**
 * Explains which data the app is using. Shown wherever local rules matter.
 * `compact` renders a single line for screens that already have a lot going on.
 */
export function AreaNotice({ compact }: { compact?: boolean }) {
  const { resolved, setArea, locationStatus, refreshLocation, area } = useStore();
  const n = resolved.notice;

  if (n === 'demo') {
    return (
      <Banner tone="warn" icon="flask-outline" title="Demo mode: fictional places and rules"
        body={compact ? undefined : 'Nothing here is a real facility. Use it to try the route planner.'}
        action={{ label: 'Exit demo', onPress: () => setArea('auto') }} />
    );
  }
  if (n === 'browsing') {
    return (
      <Banner tone="sage" icon="navigate-outline" title={`Browsing ${MECKLENBURG.name}`}
        body={compact ? undefined : `Routes start from ${resolved.originLabel} because you are not in the area.`}
        action={{ label: 'Use my location', onPress: () => setArea('auto') }} />
    );
  }
  if (n === 'unsupported' || n === 'no_location') {
    const title = n === 'unsupported' ? 'Your area is not covered yet' : locationStatus === 'denied' ? 'Location is off' : 'Finding your location…';
    const body = n === 'unsupported'
      ? `ReLoop has verified rules only for ${MECKLENBURG.name}. We will not guess rules for your area.`
      : locationStatus === 'denied'
        ? `Turn on location to use local rules, or browse ${MECKLENBURG.name}.`
        : undefined;
    if (compact) {
      return <Banner tone="warn" icon="alert-circle-outline" title={title} />;
    }
    return (
      <View style={{ backgroundColor: colors.warnBg, borderRadius: radius.md, padding: 14, gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Ionicons name="alert-circle-outline" size={20} color={colors.warn} />
          <T weight="bold" style={{ color: colors.warn, flex: 1 }}>{title}</T>
        </View>
        {body && <T style={{ fontSize: 14, lineHeight: 20 }}>{body}</T>}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Button label="Browse Charlotte" variant="primary" onPress={() => setArea('meck')} style={{ paddingVertical: 10 }} />
          <Button label="Try demo" variant="outline" onPress={() => setArea('demo')} style={{ paddingVertical: 10 }} />
          {locationStatus === 'denied' && <Button label="Settings" variant="ghost" onPress={() => Linking.openSettings()} style={{ paddingVertical: 10 }} />}
          {locationStatus === 'error' && <Button label="Retry" variant="ghost" onPress={refreshLocation} style={{ paddingVertical: 10 }} />}
        </View>
      </View>
    );
  }
  void area;
  return null;
}

function Banner({ tone, icon, title, body, action }: { tone: 'warn' | 'sage'; icon: keyof typeof Ionicons.glyphMap; title: string; body?: string; action?: { label: string; onPress: () => void } }) {
  const bg = tone === 'warn' ? colors.warnBg : colors.sage;
  const fg = tone === 'warn' ? colors.warn : colors.forest;
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Ionicons name={icon} size={18} color={fg} />
      <View style={{ flex: 1 }}>
        <T weight="bold" style={{ color: fg, fontSize: 14 }}>{title}</T>
        {body && <T style={{ fontSize: 13, lineHeight: 18 }}>{body}</T>}
      </View>
      {action && (
        <Pressable onPress={action.onPress} accessibilityRole="button" accessibilityLabel={action.label} hitSlop={8}>
          <T weight="bold" style={{ color: fg, fontSize: 13, textDecorationLine: 'underline' }}>{action.label}</T>
        </Pressable>
      )}
    </View>
  );
}
