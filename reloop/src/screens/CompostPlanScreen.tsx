import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { BackHeader, Button, Card, Pill, Row, Screen, T, H1, Divider } from '../components/ui';
import { ALL_PLANS, COMPOST_LINKS, recommendCompost, type CompostPlan } from '../engine/compost';
import { useArea, useStore } from '../state/store';
import { colors, radius } from '../theme';

/** Mecklenburg's food-scrap drop-off list differs from home composting (meat is accepted). */
const MECK_IN = ['Anything edible, including meat, dairy and bones', 'Fruit and vegetable scraps', 'Coffee grounds', 'Eggshells'];
const MECK_OUT = ['Food packaging and cans', 'Plastic-coated paper plates and to-go cups', 'Paper towels and napkins', 'Compostable utensils and plates', 'Plastic or zip-lock bags, snack wrappers'];

export default function CompostPlanScreen() {
  const nav = useNavigation<any>();
  const { compost } = useStore();
  const { region, facilities } = useArea();
  const [open, setOpen] = useState<'in' | 'out' | null>(null);
  const [showAll, setShowAll] = useState(false);
  if (!compost) {
    return (
      <Screen edges={['top', 'bottom']}>
        <BackHeader onBack={() => nav.goBack()} />
        <T>Answer three quick questions first.</T>
        <Button label="Find your compost setup" onPress={() => nav.replace('CompostQuiz')} />
      </Screen>
    );
  }
  const plan = recommendCompost(compost);
  const sites = facilities.filter((f) => f.accepts.includes('organic'));
  const offSite = plan.id === 'community' || plan.id === 'service';
  const official = region?.dataset === 'official' && offSite;
  const goesIn = official ? MECK_IN : plan.goesIn;
  const staysOut = official ? MECK_OUT : plan.staysOut;
  const badge = plan.id === 'community' ? (sites.length ? `${sites.length} drop-off sites near you` : 'Check for local drop-off') : plan.badge;

  return (
    <Screen scroll={false} edges={['top', 'bottom']}>
      <BackHeader onBack={() => nav.goBack()} />
      <Screen scroll edges={[]} style={{ paddingTop: 0 }}>
        <H1>Your compost plan</H1>
        <T style={{ color: colors.muted }}>A practical way to compost based on your space and preferences.</T>
        <View style={{ backgroundColor: colors.lime, borderRadius: radius.md, padding: 14, gap: 6, borderWidth: 1, borderColor: colors.forest }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name={offSite ? 'location-outline' : 'home-outline'} size={20} color={colors.forest} />
            <T weight="extrabold" style={{ color: colors.forest, fontSize: 17 }}>{plan.title}</T>
          </View>
          <T weight="semibold" style={{ color: colors.forest, fontSize: 13 }}>{badge}</T>
          <T style={{ color: colors.ink, lineHeight: 20 }}>{plan.why}</T>
        </View>

        <View>
          {plan.steps.map((s, i) => (
            <View key={s.title}>
              <Row style={{ alignItems: 'flex-start' }}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}><T weight="bold" style={{ color: colors.forest }}>{i + 1}</T></View>
                <View style={{ flex: 1 }}>
                  <T weight="bold">{s.title}</T>
                  <T style={{ color: colors.muted, lineHeight: 20 }}>{s.body}</T>
                </View>
              </Row>
              <Divider />
            </View>
          ))}
        </View>

        <Card style={{ paddingVertical: 6 }}>
          <Row onPress={() => setOpen(open === 'in' ? null : 'in')} label="What goes in"><Ionicons name="leaf-outline" size={20} color={colors.forest} /><T weight="bold" style={{ flex: 1 }}>What goes in</T><Ionicons name={open === 'in' ? 'chevron-down' : 'chevron-forward'} size={18} color={colors.muted} /></Row>
          {open === 'in' && <View style={{ paddingBottom: 10, gap: 2 }}>{goesIn.map((x) => <T key={x} style={{ color: colors.muted }}>• {x}</T>)}</View>}
          <Divider />
          <Row onPress={() => setOpen(open === 'out' ? null : 'out')} label="What stays out"><Ionicons name="ban-outline" size={20} color={colors.forest} /><T weight="bold" style={{ flex: 1 }}>What stays out</T><Ionicons name={open === 'out' ? 'chevron-down' : 'chevron-forward'} size={18} color={colors.muted} /></Row>
          {open === 'out' && <View style={{ paddingBottom: 10, gap: 2 }}>{staysOut.map((x) => <T key={x} style={{ color: colors.muted }}>• {x}</T>)}</View>}
          <Divider />
          <Row onPress={() => nav.navigate('Tabs', { screen: 'Explore', params: { stream: 'organic' } })} label="Find compost drop-off">
            <Ionicons name="location-outline" size={20} color={colors.forest} /><T weight="bold" style={{ flex: 1 }}>Find compost drop-off</T><Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Row>
          <Divider />
          <Row onPress={() => nav.navigate('CompostTracker')} label="Log scraps, reminders and troubleshooting">
            <Ionicons name="clipboard-outline" size={20} color={colors.forest} /><T weight="bold" style={{ flex: 1 }}>Log scraps, reminders and troubleshooting</T><Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Row>
        </Card>
        {official && <Pill label={`Drop-off rules: ${region!.jurisdiction}`} icon="shield-checkmark" />}

        <Pressable onPress={() => setShowAll((v) => !v)} accessibilityRole="button" accessibilityLabel={showAll ? 'Hide other options' : 'Compare home and community options'}>
          <T weight="bold" style={{ color: colors.forest }}>{showAll ? 'Hide other options' : 'Compare home and community options'}</T>
        </Pressable>
        {showAll && ALL_PLANS().map((o) => <OptionCard key={o.id} plan={o} current={o.id === plan.id} />)}

        <T weight="extrabold" style={{ fontSize: 16 }}>Learn more</T>
        {COMPOST_LINKS.map((l) => (
          <Pressable key={l.url} onPress={() => Linking.openURL(l.url)} accessibilityRole="link" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="open-outline" size={14} color={colors.forest} />
            <T weight="semibold" style={{ color: colors.forest, textDecorationLine: 'underline' }}>{l.label}</T>
          </Pressable>
        ))}
        <Button label="Retake questions" variant="ghost" onPress={() => nav.replace('CompostQuiz')} />
      </Screen>
    </Screen>
  );
}

function OptionCard({ plan, current }: { plan: CompostPlan; current: boolean }) {
  return (
    <Card style={{ gap: 4, borderColor: current ? colors.forest : colors.line }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T weight="bold">{plan.title}</T>
        {current && <Pill label="Recommended" />}
      </View>
      <T style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>{plan.why}</T>
    </Card>
  );
}
