import React, { useState } from 'react';
import { Image, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import type { Product } from '../types';
import { PRODUCT_PHOTOS } from '../data/images';
import { MATERIALS } from '../data/materials';
import { ProductArt } from './ProductArt';
import { colors } from '../theme';

/** Bundled photo for catalog items, Open Food Facts photo for looked-up products, else null. */
export const photoSource = (p: Product): ImageSourcePropType | null =>
  PRODUCT_PHOTOS[p.id] ?? (p.off?.imageUrl ? { uri: p.off.imageUrl } : null);

/** Real photo when we have one; otherwise the product's illustration on a sage tile. */
export function ProductPhoto({ product, size, radius = 16, style }: { product: Product; size: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const [failed, setFailed] = useState(false);
  const src = failed ? null : photoSource(product);
  return (
    <View style={[{ width: size, height: size, borderRadius: radius, overflow: 'hidden', backgroundColor: colors.sage, alignItems: 'center', justifyContent: 'center' }, style]}>
      {src ? (
        <Image source={src} style={{ width: size, height: size }} resizeMode={product.off ? 'contain' : 'cover'} onError={() => setFailed(true)} accessibilityIgnoresInvertColors />
      ) : (
        <ProductArt kind={product.art} color={MATERIALS[product.components[0].material].color} width={size * 0.6} height={size * 0.7} />
      )}
    </View>
  );
}
