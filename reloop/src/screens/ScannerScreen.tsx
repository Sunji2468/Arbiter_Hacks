import React, { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Platform, Pressable, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { CommonActions, useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Pill, T } from '../components/ui';
import { ProductPhoto } from '../components/ProductPhoto';
import { PRODUCTS, searchProducts } from '../data/products';
import { identifyBarcode, identifyPhoto, type IdentifyResult } from '../services/identify';
import { useStore } from '../state/store';
import { colors, radius } from '../theme';
import type { Product } from '../types';

export default function ScannerScreen() {
  const nav = useNavigation<any>();
  const { registerProduct } = useStore();
  const [perm, requestPerm] = useCameraPermissions();
  const [mode, setMode] = useState<'barcode' | 'photo'>('barcode');
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState<{ message: string; candidates: Product[] } | null>(null);
  const [q, setQ] = useState('');
  const [camError, setCamError] = useState<string | null>(null);
  const cam = useRef<CameraView>(null);
  const locked = useRef(false);

  // Navigating while a Modal is still on screen can freeze iOS, so close the picker first
  // and navigate once it has dismissed.
  const pending = useRef<(() => void) | null>(null);
  const afterPicker = (go: () => void) => {
    if (!picker) { go(); return; }
    pending.current = go;
    setPicker(null);
    if (Platform.OS !== 'ios') setTimeout(() => { pending.current?.(); pending.current = null; }, 250);
  };
  const onPickerDismiss = () => { pending.current?.(); pending.current = null; };

  /** Leave the full-screen scanner for `name` in one step: the stack becomes [Tabs, name]. */
  const leaveTo = (name: string, params: object) => {
    const state = nav.getState();
    const tabs = state.routes.find((r: { name: string }) => r.name === 'Tabs');
    nav.dispatch(CommonActions.reset({ index: 1, routes: [tabs ?? { name: 'Tabs' }, { name, params }] }));
  };

  const open = (p: Product) => {
    if (!PRODUCTS.some((x) => x.id === p.id)) registerProduct(p);
    afterPicker(() => leaveTo('Breakdown', { productId: p.id }));
  };

  const handle = (r: IdentifyResult) => {
    if (r.status === 'found') return open(r.product);
    if (r.status === 'uncertain') return setPicker({ message: r.message, candidates: r.candidates });
    setPicker({ message: r.message, candidates: PRODUCTS });
  };

  const onBarcode = async ({ data }: { data: string }) => {
    if (mode !== 'barcode' || locked.current) return;
    locked.current = true;
    setBusy(true);
    try { handle(await identifyBarcode(data)); } finally { setBusy(false); }
    setTimeout(() => { locked.current = false; }, 1500);
  };

  const photo = async (uri: string) => {
    setBusy(true);
    handle(await identifyPhoto(uri, PRODUCTS));
    setBusy(false);
  };

  const shoot = async () => {
    if (mode === 'barcode') { setPicker({ message: 'Choose what you are holding.', candidates: PRODUCTS }); return; }
    try {
      const pic = await cam.current?.takePictureAsync({ quality: 0.5 });
      if (pic?.uri) await photo(pic.uri);
    } catch {
      setPicker({ message: 'Could not take a photo. Choose what you are holding.', candidates: PRODUCTS });
    }
  };

  const gallery = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5 });
    if (!r.canceled) await photo(r.assets[0].uri);
  };

  if (!perm) return <View style={{ flex: 1, backgroundColor: colors.forest }} />;
  if (!perm.granted) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.ivory, padding: 24, justifyContent: 'center', gap: 16 }}>
        <T weight="extrabold" style={{ fontSize: 24 }}>Camera access</T>
        <T style={{ color: colors.muted }}>ReLoop uses the camera to read barcodes and photograph products. You can also search or pick a material manually.</T>
        <Button label="Allow camera" onPress={requestPerm} />
        <Button label="Choose manually" variant="outline" onPress={() => setPicker({ message: 'Choose what you are holding.', candidates: PRODUCTS })} />
        <Button label="Close" variant="ghost" onPress={() => nav.goBack()} />
        <PickerModal state={picker} q={q} setQ={setQ} onClose={() => setPicker(null)} onPick={open} onBrandSearch={() => afterPicker(() => leaveTo('Search', { q }))} onDismiss={onPickerDismiss} />
      </SafeAreaView>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView ref={cam} style={{ flex: 1 }} facing="back" onBarcodeScanned={busy ? undefined : onBarcode}
        onMountError={(e) => setCamError(e.message || 'Camera unavailable')}
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'qr', 'code128'] }} />
      <SafeAreaView edges={['top']} style={{ position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', width: '100%', justifyContent: 'space-between', paddingHorizontal: 16, alignItems: 'center' }}>
          <Pressable onPress={() => nav.goBack()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close scanner"><Ionicons name="arrow-back" size={26} color="#fff" /></Pressable>
          <View style={{ flexDirection: 'row', backgroundColor: colors.ivory, borderRadius: radius.pill, padding: 3 }}>
            {(['barcode', 'photo'] as const).map((m) => (
              <Pressable key={m} onPress={() => setMode(m)} accessibilityRole="button" accessibilityLabel={m === 'barcode' ? 'Barcode mode' : 'Photo mode'} accessibilityState={{ selected: mode === m }} style={{ paddingVertical: 8, paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: mode === m ? colors.forest : 'transparent' }}>
                <T weight="bold" style={{ color: mode === m ? '#fff' : colors.ink, textTransform: 'capitalize' }}>{m}</T>
              </Pressable>
            ))}
          </View>
          <View style={{ width: 26 }} />
        </View>
      </SafeAreaView>

      {camError && (
        <View style={{ position: 'absolute', top: '40%', left: 24, right: 24, backgroundColor: colors.ivory, borderRadius: radius.md, padding: 16, gap: 8, zIndex: 10 }}>
          <T weight="bold">Camera unavailable</T>
          <T style={{ color: colors.muted, fontSize: 14 }}>Pick a photo from your library or enter the item manually.</T>
        </View>
      )}
      <View pointerEvents="none" style={{ position: 'absolute', top: '28%', left: '12%', right: '12%', height: 200, borderColor: colors.lime, borderWidth: 3, borderRadius: 18 }} />
      <View style={{ position: 'absolute', top: '28%', marginTop: 214, width: '100%', alignItems: 'center' }}>
        <View style={{ alignSelf: 'center' }}><Pill label={mode === 'barcode' ? 'Point at a barcode or QR code' : 'Photograph the item'} tone="sage" /></View>
      </View>

      <SafeAreaView edges={['bottom']} style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: colors.forest }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 28, paddingVertical: 18 }}>
          <Pressable onPress={gallery} accessibilityRole="button" accessibilityLabel="Choose photo from library"><Ionicons name="image-outline" size={28} color="#fff" /></Pressable>
          <Pressable onPress={shoot} accessibilityRole="button" accessibilityLabel={mode === 'photo' ? 'Take photo' : 'Choose manually'} style={{ width: 70, height: 70, borderRadius: 35, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
            {busy ? <ActivityIndicator color="#fff" /> : <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#fff' }} />}
          </Pressable>
          <Pressable onPress={() => setPicker({ message: 'Choose what you are holding.', candidates: PRODUCTS })} accessibilityRole="button" accessibilityLabel="Enter manually"><T weight="semibold" style={{ color: '#fff', fontSize: 14 }}>Enter{'\n'}manually</T></Pressable>
        </View>
      </SafeAreaView>
      <PickerModal state={picker} q={q} setQ={setQ} onClose={() => setPicker(null)} onPick={open} onBrandSearch={() => afterPicker(() => leaveTo('Search', { q }))} onDismiss={onPickerDismiss} />
    </View>
  );
}

function PickerModal({ state, q, setQ, onClose, onPick, onBrandSearch, onDismiss }: { state: { message: string; candidates: Product[] } | null; q: string; setQ: (s: string) => void; onClose: () => void; onPick: (p: Product) => void; onBrandSearch?: () => void; onDismiss?: () => void }) {
  const list = state ? (q.trim() ? searchProducts(q) : state.candidates) : [];
  return (
    <Modal visible={!!state} animationType="slide" onRequestClose={onClose} onDismiss={onDismiss}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.ivory, padding: 20, gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T weight="extrabold" style={{ fontSize: 22 }}>Confirm the item</T>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close"><Ionicons name="close" size={26} color={colors.ink} /></Pressable>
        </View>
        <T style={{ color: colors.muted }}>{state?.message}</T>
        {onBrandSearch && <Button label="Search brands and barcodes" variant="outline" icon="search" onPress={onBrandSearch} />}
        <TextInput value={q} onChangeText={setQ} placeholder="Search common items" accessibilityLabel="Search common items" placeholderTextColor={colors.muted} style={{ backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 14, fontFamily: 'Manrope_500Medium' }} />
        <FlatList data={list} keyExtractor={(p) => p.id} ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: colors.line }} />}
          renderItem={({ item }) => (
            <Pressable onPress={() => onPick(item)} accessibilityRole="button" accessibilityLabel={item.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
              <ProductPhoto product={item} size={44} radius={10} />
              <T weight="semibold" style={{ flex: 1 }}>{item.name}</T>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          )} />
      </SafeAreaView>
    </Modal>
  );
}
