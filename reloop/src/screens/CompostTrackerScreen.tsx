import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { BackHeader, Button, Card, Chip, Divider, Pill, Screen, T, H1 } from '../components/ui';
import { BROWNS, GREENS, REMINDER_TEMPLATES, TROUBLESHOOTING, balance, recommendCompost } from '../engine/compost';
import { daysUntil, scheduleReminders, cancelReminders } from '../services/reminders';
import { useStore, type ScrapEntry } from '../state/store';
import { colors, radius } from '../theme';

const QUICK: { item: string; kind: ScrapEntry['kind'] }[] = [
  { item: 'Fruit & veg scraps', kind: 'green' },
  { item: 'Coffee grounds', kind: 'green' },
  { item: 'Eggshells', kind: 'green' },
  { item: 'Dry leaves', kind: 'brown' },
  { item: 'Shredded cardboard', kind: 'brown' },
  { item: 'Shredded paper', kind: 'brown' },
];
const AMOUNTS: { n: 1 | 2 | 3; label: string }[] = [{ n: 1, label: 'Handful' }, { n: 2, label: 'Caddy half' }, { n: 3, label: 'Full caddy' }];

export default function CompostTrackerScreen() {
  const nav = useNavigation<any>();
  const { compost, scraps, logScrap, removeScrap, reminders, setReminders, completeReminder } = useStore();
  const [amount, setAmount] = useState<1 | 2 | 3>(1);
  const [trouble, setTrouble] = useState<number | null>(null);
  const plan = compost ? recommendCompost(compost) : null;
  const b = balance(scraps);
  const week = scraps.filter((s) => s.at > Date.now() - 7 * 86400000);
  const showBalance = plan?.id === 'backyard' || plan?.id === 'worm';

  const enableReminders = async () => {
    if (!plan) return;
    const list = REMINDER_TEMPLATES[plan.id].map((t) => ({ ...t, lastDone: Date.now() }));
    const scheduled = await scheduleReminders(list);
    if (scheduled) setReminders(scheduled);
    else {
      setReminders(list);
      Alert.alert('Notifications are off', 'Reminders will show here in the app. Turn on notifications in Settings to get alerts.');
    }
  };
  const disableReminders = async () => { await cancelReminders(reminders); setReminders([]); };

  return (
    <Screen scroll={false} edges={['top', 'bottom']}>
      <BackHeader onBack={() => nav.goBack()} title="Compost tracker" />
      <Screen scroll edges={[]} style={{ paddingTop: 0 }}>
        <H1 style={{ fontSize: 26 }}>Log your scraps</H1>
        <T style={{ color: colors.muted }}>{week.length} {week.length === 1 ? 'entry' : 'entries'} this week. Tap what you added.</T>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          {AMOUNTS.map((a) => <Chip key={a.n} label={a.label} active={amount === a.n} onPress={() => setAmount(a.n)} />)}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {QUICK.map((q) => (
            <Pressable key={q.item} onPress={() => logScrap({ item: q.item, kind: q.kind, amount })} accessibilityRole="button" accessibilityLabel={`Log ${q.item}`}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: pressed ? colors.sage : '#fff' })}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: q.kind === 'green' ? '#7FB850' : '#A67C52' }} />
              <T weight="semibold" style={{ fontSize: 14 }}>{q.item}</T>
            </Pressable>
          ))}
        </View>

        {showBalance && (
          <Card style={{ gap: 8 }}>
            <T weight="extrabold">Green / brown balance · 14 days</T>
            <View style={{ flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', backgroundColor: colors.sage }}>
              <View style={{ flex: b.green || 0.0001, backgroundColor: '#7FB850' }} />
              <View style={{ flex: b.brown || 0.0001, backgroundColor: '#A67C52' }} />
            </View>
            <T style={{ fontSize: 13, color: colors.muted }}>Greens {b.green} · Browns {b.brown}{b.ratio !== null ? ` · ${b.ratio.toFixed(1)} browns per green` : ''}</T>
            <Pill label={b.advice} tone={b.tone === 'good' ? 'lime' : 'warn'} />
          </Card>
        )}

        {scraps.slice(0, 5).map((s) => (
          <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: s.kind === 'green' ? '#7FB850' : '#A67C52' }} />
            <T style={{ flex: 1, fontSize: 14 }}>{s.item} · {AMOUNTS.find((a) => a.n === s.amount)?.label}</T>
            <T style={{ color: colors.muted, fontSize: 12 }}>{new Date(s.at).toLocaleDateString()}</T>
            <Pressable onPress={() => removeScrap(s.id)} hitSlop={8} accessibilityLabel={`Delete ${s.item} entry`}><Ionicons name="close" size={16} color={colors.muted} /></Pressable>
          </View>
        ))}

        <Divider />
        <T weight="extrabold" style={{ fontSize: 18 }}>Maintenance reminders</T>
        {!plan && <T style={{ color: colors.muted }}>Find your compost setup first to get a schedule.</T>}
        {plan && reminders.length === 0 && (
          <>
            <T style={{ color: colors.muted }}>A simple schedule for {plan.title.toLowerCase()}.</T>
            <Button label="Turn on reminders" icon="notifications-outline" variant="outline" onPress={enableReminders} />
          </>
        )}
        {reminders.map((r) => {
          const d = daysUntil(r);
          return (
            <Card key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 }}>
              <View style={{ flex: 1 }}>
                <T weight="bold" style={{ fontSize: 14 }}>{r.title}</T>
                <T style={{ color: d <= 0 ? colors.warn : colors.muted, fontSize: 13 }}>{d <= 0 ? 'Due now' : `Due in ${d} day${d > 1 ? 's' : ''}`} · every {r.everyDays} days</T>
              </View>
              <Button label="Done" variant="lime" style={{ paddingVertical: 8, paddingHorizontal: 14 }} onPress={() => completeReminder(r.id)} />
            </Card>
          );
        })}
        {reminders.length > 0 && <Button label="Turn off reminders" variant="ghost" onPress={disableReminders} />}

        <Divider />
        <T weight="extrabold" style={{ fontSize: 18 }}>Greens and browns</T>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Card style={{ flex: 1, gap: 4, padding: 12 }}>
            <T weight="bold" style={{ color: '#4E7F2A' }}>Greens (nitrogen)</T>
            {GREENS.map((g) => <T key={g} style={{ fontSize: 13 }}>• {g}</T>)}
          </Card>
          <Card style={{ flex: 1, gap: 4, padding: 12 }}>
            <T weight="bold" style={{ color: '#7A5534' }}>Browns (carbon)</T>
            {BROWNS.map((g) => <T key={g} style={{ fontSize: 13 }}>• {g}</T>)}
          </Card>
        </View>
        <T style={{ color: colors.muted, fontSize: 13 }}>Aim for roughly 2-3 parts browns to 1 part greens by volume, with moisture like a wrung-out sponge.</T>

        <Divider />
        <T weight="extrabold" style={{ fontSize: 18 }}>Odors and pests</T>
        {TROUBLESHOOTING.map((t, i) => (
          <Card key={t.problem} style={{ gap: 6, paddingVertical: 12 }}>
            <Pressable onPress={() => setTrouble(trouble === i ? null : i)} accessibilityRole="button" accessibilityLabel={t.problem} accessibilityState={{ expanded: trouble === i }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <T weight="bold" style={{ flex: 1 }}>{t.problem}</T>
              <Ionicons name={trouble === i ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
            </Pressable>
            {trouble === i && (
              <>
                <T style={{ fontSize: 14 }}><T weight="bold" style={{ fontSize: 14 }}>Why: </T>{t.cause}</T>
                <T style={{ fontSize: 14 }}><T weight="bold" style={{ fontSize: 14 }}>Fix: </T>{t.fix}</T>
              </>
            )}
          </Card>
        ))}
        <T style={{ color: colors.muted, fontSize: 12 }}>Guidance adapted from the US EPA "Composting at Home" page.</T>
      </Screen>
    </Screen>
  );
}
