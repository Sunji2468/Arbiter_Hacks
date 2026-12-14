import React, { useState } from 'react';
import { Modal, Pressable, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Chip, Logo, Pill, Screen, T, H1 } from '../components/ui';
import { useStore } from '../state/store';
import { colors, radius } from '../theme';

export default function CommunityScreen() {
  const { posts, addPost, resolved } = useStore();
  const city = resolved.region?.dataset === 'official' ? 'Charlotte, NC' : resolved.region ? 'Demo City' : 'Your area';
  const [tab, setTab] = useState<'question' | 'tip'>('question');
  const [compose, setCompose] = useState(false);
  const [text, setText] = useState('');
  const list = posts.filter((p) => p.kind === tab);
  const submit = () => {
    if (!text.trim()) return;
    addPost({ text: text.trim(), kind: tab });
    setText('');
    setCompose(false);
  };
  return (
    <>
      <Screen>
        <Logo />
        <H1>Your community</H1>
        <T style={{ color: colors.muted }}>Share questions, get local tips, and learn what works in your area.</T>
        <Pill label={city} icon="location" tone="sage" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Questions" active={tab === 'question'} onPress={() => setTab('question')} />
          <Chip label="Local tips" active={tab === 'tip'} onPress={() => setTab('tip')} />
        </View>
        {list.length === 0 && <T style={{ color: colors.muted }}>Nothing here yet. Be the first to post.</T>}
        {list.map((p) => (
          <Card key={p.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.sage, alignItems: 'center', justifyContent: 'center' }}><T weight="bold" style={{ color: colors.forest }}>{p.author[0]}</T></View>
              <View style={{ flex: 1 }}><T weight="bold">{p.author}</T><T style={{ color: colors.muted, fontSize: 12 }}>{p.when}</T></View>
              <Pill label="Community" tone="sage" />
            </View>
            <T style={{ lineHeight: 21 }}>{p.text}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="chatbubble-outline" size={16} color={colors.muted} /><T style={{ color: colors.muted, fontSize: 13 }}>{p.replies} replies</T>
            </View>
          </Card>
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <T style={{ flex: 1, color: colors.muted, fontSize: 12 }}>Community advice. Verify local rules before you act on it.</T>
          <Button label="New post" icon="add" variant="lime" onPress={() => setCompose(true)} />
        </View>
      </Screen>
      <Modal visible={compose} animationType="slide" onRequestClose={() => setCompose(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.ivory, padding: 20, gap: 12 }}>
          <T weight="extrabold" style={{ fontSize: 22 }}>New {tab === 'question' ? 'question' : 'tip'}</T>
          <TextInput value={text} onChangeText={setText} multiline accessibilityLabel="Post text" returnKeyType="done" blurOnSubmit placeholder="Write something helpful" placeholderTextColor={colors.muted}
            style={{ minHeight: 140, backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 14, fontFamily: 'Manrope_500Medium', textAlignVertical: 'top' }} />
          <T style={{ color: colors.muted, fontSize: 12 }}>Posts are saved on this device until the community backend is connected.</T>
          <Button label="Post" onPress={submit} disabled={!text.trim()} />
          <Pressable onPress={() => setCompose(false)} accessibilityRole="button" accessibilityLabel="Cancel"><T weight="semibold" style={{ textAlign: 'center', color: colors.muted }}>Cancel</T></Pressable>
        </SafeAreaView>
      </Modal>
    </>
  );
}
