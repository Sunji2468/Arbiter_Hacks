import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Image, PanResponder, View, type ImageSourcePropType } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '../theme';

const MAX_DEG = 14;

/**
 * Product photo that tilts in 3D as you drag, with a moving light sheen.
 * Springs back on release. Static when Reduce Motion is on.
 */
export function TiltPhoto({ source, label, height = 260, fallback }: { source: ImageSourcePropType | null; label: string; height?: number; fallback?: React.ReactNode }) {
  const x = useRef(new Animated.Value(0)).current;
  const y = useRef(new Animated.Value(0)).current;
  const size = useRef({ w: 1, h: 1 });
  const [reduce, setReduce] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  useEffect(() => setFailed(false), [source]);

  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 2 || Math.abs(g.dy) > 2,
    onPanResponderTerminationRequest: () => true,
    onPanResponderMove: (e) => {
      const { locationX, locationY } = e.nativeEvent;
      x.setValue(Math.max(-1, Math.min(1, (locationX / size.current.w) * 2 - 1)));
      y.setValue(Math.max(-1, Math.min(1, (locationY / size.current.h) * 2 - 1)));
    },
    onPanResponderRelease: () => {
      Animated.parallel([
        Animated.spring(x, { toValue: 0, useNativeDriver: true, friction: 5 }),
        Animated.spring(y, { toValue: 0, useNativeDriver: true, friction: 5 }),
      ]).start();
    },
  })).current;

  const rotateY = x.interpolate({ inputRange: [-1, 1], outputRange: [`-${MAX_DEG}deg`, `${MAX_DEG}deg`] });
  const rotateX = y.interpolate({ inputRange: [-1, 1], outputRange: [`${MAX_DEG}deg`, `-${MAX_DEG}deg`] });
  const sheenX = x.interpolate({ inputRange: [-1, 1], outputRange: [-160, 160] });
  const showImage = source && !failed;

  return (
    <View
      {...(reduce ? {} : pan.panHandlers)}
      onLayout={(e) => { size.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }; }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      accessibilityHint={reduce ? undefined : 'Drag to tilt the photo'}
      style={{ height, alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View style={{
        width: height * 0.82, height: height * 0.92, borderRadius: 22, backgroundColor: colors.white, overflow: 'hidden',
        shadowColor: colors.ink, shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 12 },
        transform: reduce ? [] : [{ perspective: 700 }, { rotateX }, { rotateY }],
      }}>
        {showImage ? (
          <Image source={source!} style={{ width: '100%', height: '100%' }} resizeMode="contain" onError={() => setFailed(true)} accessibilityIgnoresInvertColors />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sage }}>{fallback}</View>
        )}
        {!reduce && (
          <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, width: 140, left: '30%', transform: [{ translateX: sheenX }, { skewX: '-18deg' }] }}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="sheen" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
                  <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.32" />
                  <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#sheen)" />
            </Svg>
          </Animated.View>
        )}
      </Animated.View>
    </View>
  );
}
