import React from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Disposition } from '../engine/rules';
import { colors } from '../theme';
import { Pill, T } from './ui';

/** Provenance for a rule: verified official, demo, or unavailable. */
export function SourceLine({ d }: { d: Disposition }) {
  if (d.status === 'demo') return <Pill label="Demo rule (fictional)" tone="warn" icon="flask-outline" />;
  if (d.status === 'unavailable') return <Pill label="No verified local rule" tone="warn" icon="alert-circle-outline" />;
  return (
    <View style={{ gap: 4 }}>
      <Pill label={`Verified · ${d.jurisdiction}`} icon="shield-checkmark" tone="lime" />
      {d.sourceUrl && (
        <Pressable onPress={() => Linking.openURL(d.sourceUrl!)} accessibilityRole="link" style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <T style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>
            Source: <T weight="semibold" style={{ fontSize: 12, color: colors.forest, textDecorationLine: 'underline' }}>{hostPath(d.sourceUrl)}</T> · checked {d.verifiedAt}
          </T>
          <Ionicons name="open-outline" size={12} color={colors.muted} />
        </Pressable>
      )}
    </View>
  );
}

const hostPath = (u: string) => u.replace(/^https?:\/\//, '').replace(/\/$/, '').slice(0, 42) + (u.length > 50 ? '…' : '');
