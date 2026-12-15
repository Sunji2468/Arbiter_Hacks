import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import type { Component } from '../types';
import { MATERIALS } from '../data/materials';
import { ProductArt } from './ProductArt';
import { colors, fonts } from '../theme';

const CANVAS = 300;
const BADGE_X = 282;

/**
 * Exploded component diagram. Parts animate apart; once exploded, each part gets a leader line
 * to a numbered callout matching the list below the diagram.
 */
export function ExplodedView({ components, exploded, selectedId, onSelect }: {
  components: Component[]; exploded: boolean; selectedId?: string; onSelect: (id: string) => void;
}) {
  const t = useRef(new Animated.Value(exploded ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: exploded ? 1 : 0, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [exploded, t]);

  // Callout targets: right edge, vertical centre of each part in its exploded position.
  const anchors = components.map((c) => ({ x: c.exploded.x + c.size.w * 0.85, y: c.exploded.y + c.size.h / 2 }));

  return (
    <View style={{ width: CANVAS, height: CANVAS, alignSelf: 'center' }} accessibilityLabel="Breakdown view of product parts">
      <Animated.View pointerEvents="none" style={{ position: 'absolute', inset: 0, opacity: t }}>
        <Svg width={CANVAS} height={CANVAS}>
          {anchors.map((a, i) => (
            <React.Fragment key={components[i].id}>
              <Line x1={a.x} y1={a.y} x2={BADGE_X - 11} y2={a.y} stroke={colors.ink} strokeOpacity={0.45} strokeWidth={1} />
              <Circle cx={a.x} cy={a.y} r={2.5} fill={colors.ink} />
            </React.Fragment>
          ))}
        </Svg>
      </Animated.View>

      {components.map((c, i) => {
        const translateX = t.interpolate({ inputRange: [0, 1], outputRange: [c.assembled.x, c.exploded.x] });
        const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [c.assembled.y, c.exploded.y] });
        const selected = c.id === selectedId;
        return (
          <Animated.View key={c.id} style={{ position: 'absolute', left: 0, top: 0, width: c.size.w, height: c.size.h, transform: [{ translateX }, { translateY }], zIndex: components.length - i }}>
            <Pressable onPress={() => onSelect(c.id)} accessibilityRole="button" accessibilityLabel={`Part ${i + 1}: ${c.name}, ${MATERIALS[c.material].label}`}
              style={{ flex: 1, borderRadius: 10, borderWidth: selected ? 2 : 0, borderColor: colors.forest, borderStyle: 'dashed' }}>
              <ProductArt kind={c.shape} color={MATERIALS[c.material].color} width={c.size.w} height={c.size.h} />
            </Pressable>
          </Animated.View>
        );
      })}

      {components.map((c, i) => (
        <Animated.View key={`b-${c.id}`} style={{ position: 'absolute', left: BADGE_X - 11, top: anchors[i].y - 11, opacity: t, zIndex: 99 }}>
          <Pressable onPress={() => onSelect(c.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Select part ${i + 1}`}
            style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: c.id === selectedId ? colors.forest : colors.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Animated.Text style={{ color: '#fff', fontFamily: fonts.bold, fontSize: 12 }}>{i + 1}</Animated.Text>
          </Pressable>
        </Animated.View>
      ))}
    </View>
  );
}
