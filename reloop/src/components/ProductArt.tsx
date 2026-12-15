import React, { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { ShapeKind } from '../types';

const INK = '#1C3028';

/**
 * Shaded vector illustrations of packaging parts, used in the exploded view.
 * Each part uses a soft horizontal gradient and a highlight so it reads as a 3D object.
 */
export function ProductArt({ kind, color = '#CFE7EE', width = 60, height = 60 }: { kind: ShapeKind; color?: string; width?: number; height?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const g = `g${id}`;
  const hl = `h${id}`;
  const fill = `url(#${g})`;
  const edge = { stroke: INK, strokeOpacity: 0.18, strokeWidth: 1.5 };
  return (
    <Svg width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={g} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={color} stopOpacity="1" />
          <Stop offset="0.35" stopColor="#FFFFFF" stopOpacity="0.95" />
          <Stop offset="0.6" stopColor={color} stopOpacity="1" />
          <Stop offset="1" stopColor={color} stopOpacity="0.75" />
        </LinearGradient>
        <LinearGradient id={hl} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
          <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.7" />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </LinearGradient>
      </Defs>

      {kind === 'cap' && (
        <G>
          <Rect x={8} y={18} width={84} height={66} rx={10} fill={fill} {...edge} />
          {[18, 28, 38, 48, 58, 68, 78].map((x) => <Line key={x} x1={x} y1={24} x2={x} y2={78} stroke={INK} strokeOpacity={0.12} strokeWidth={3} />)}
          <Rect x={8} y={18} width={84} height={12} rx={6} fill="#FFFFFF" fillOpacity={0.5} />
        </G>
      )}
      {kind === 'bottle' && (
        <G>
          <Path d="M40 2h20v9q0 5 8 12 12 11 12 26v38q0 11-11 11H31q-11 0-11-11V49q0-15 12-26 8-7 8-12z" fill={fill} fillOpacity={0.85} {...edge} />
          {[56, 64, 72].map((y) => <Path key={y} d={`M21 ${y}q29 5 58 0`} stroke={INK} strokeOpacity={0.1} strokeWidth={1.5} fill="none" />)}
          <Rect x={30} y={30} width={8} height={60} rx={4} fill={`url(#${hl})`} />
        </G>
      )}
      {kind === 'sleeve' && (
        <G>
          <Rect x={2} y={10} width={96} height={80} rx={8} fill="#FFFFFF" {...edge} />
          <Path d="M2 58q16-14 32 0t32 0 32 0v24q0 8-8 8H10q-8 0-8-8z" fill="#7FB3DD" />
          <Path d="M2 66q16-12 32 0t32 0 32 0" stroke="#FFFFFF" strokeWidth={2} fill="none" />
          <Rect x={18} y={24} width={64} height={8} rx={4} fill="#2F6FA8" fillOpacity={0.8} />
          <Rect x={2} y={10} width={96} height={80} rx={8} fill={`url(#${hl})`} fillOpacity={0.6} />
        </G>
      )}
      {kind === 'can' && (
        <G>
          <Rect x={14} y={10} width={72} height={82} rx={9} fill={fill} {...edge} />
          <Ellipse cx={50} cy={12} rx={36} ry={7} fill="#E8ECEE" {...edge} />
          <Rect x={14} y={36} width={72} height={30} fill={color} fillOpacity={0.55} />
          <Rect x={30} y={14} width={8} height={76} rx={4} fill={`url(#${hl})`} />
        </G>
      )}
      {kind === 'lid' && (
        <G>
          <Ellipse cx={50} cy={56} rx={46} ry={22} fill={fill} {...edge} />
          <Ellipse cx={50} cy={46} rx={40} ry={16} fill={color} fillOpacity={0.9} {...edge} />
          <Ellipse cx={64} cy={42} rx={8} ry={3} fill={INK} fillOpacity={0.25} />
        </G>
      )}
      {kind === 'cup' && (
        <G>
          <Path d="M8 6h84l-12 90H20z" fill={fill} {...edge} />
          <Rect x={8} y={4} width={84} height={6} rx={3} fill="#FFFFFF" {...edge} />
          <Path d="M30 10l6 84" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={5} />
        </G>
      )}
      {kind === 'box' && (
        <G>
          <Path d="M4 30l46-18 46 18v58H4z" fill={fill} {...edge} />
          <Path d="M4 30l46 14 46-14" stroke={INK} strokeOpacity={0.2} strokeWidth={1.5} fill="none" />
          <Line x1={50} y1={44} x2={50} y2={88} stroke={INK} strokeOpacity={0.2} strokeWidth={1.5} />
        </G>
      )}
      {kind === 'laptop' && (
        <G>
          <Rect x={16} y={8} width={68} height={54} rx={4} fill="#3B4A45" {...edge} />
          <Rect x={20} y={12} width={60} height={44} rx={2} fill="#7FB3DD" />
          <Path d="M4 66h92l-8 22H12z" fill={fill} {...edge} />
          <Rect x={40} y={78} width={20} height={5} rx={2} fill={INK} fillOpacity={0.2} />
        </G>
      )}
      {kind === 'battery' && (
        <G>
          {[10, 54].map((x, i) => (
            <G key={x}>
              <Rect x={x} y={22} width={36} height={68} rx={6} fill={i ? '#2B2B2B' : '#E7C97B'} {...edge} />
              <Rect x={x} y={22} width={36} height={24} rx={6} fill={i ? '#C9A24A' : '#2B2B2B'} />
              <Rect x={x + 12} y={14} width={12} height={8} rx={2} fill="#AEB7BB" />
              <Rect x={x + 6} y={26} width={6} height={60} rx={3} fill="#FFFFFF" fillOpacity={0.35} />
            </G>
          ))}
        </G>
      )}
      {kind === 'film' && (
        <G>
          <Path d="M14 18q10-12 18 0h36q8-12 18 0l6 72q-42 10-84 0z" fill={fill} fillOpacity={0.8} {...edge} />
          <Path d="M28 40q22 12 44 0" stroke={INK} strokeOpacity={0.12} strokeWidth={2} fill="none" />
        </G>
      )}
      {kind === 'jar' && (
        <G>
          <Rect x={20} y={4} width={60} height={14} rx={3} fill="#AEB7BB" {...edge} />
          <Rect x={10} y={18} width={80} height={76} rx={14} fill={fill} fillOpacity={0.8} {...edge} />
          <Rect x={14} y={44} width={72} height={28} fill="#F7F7EF" fillOpacity={0.9} />
          <Rect x={22} y={24} width={7} height={64} rx={3} fill={`url(#${hl})`} />
        </G>
      )}
      {kind === 'tray' && (
        <G>
          <Path d="M6 40h88l-8 46H14z" fill={fill} fillOpacity={0.75} {...edge} />
          <Path d="M10 40q40-34 80 0" fill={color} fillOpacity={0.45} {...edge} />
          <Line x1={6} y1={40} x2={94} y2={40} stroke={INK} strokeOpacity={0.25} strokeWidth={2} />
        </G>
      )}
      {kind === 'part' && (
        <G>
          <Rect x={8} y={14} width={84} height={72} rx={14} fill={fill} {...edge} />
          <Rect x={8} y={14} width={84} height={72} rx={14} fill="none" stroke={INK} strokeOpacity={0.35} strokeWidth={2} strokeDasharray="6 5" />
        </G>
      )}
      {kind === 'screen' && (
        <G>
          <Rect x={4} y={10} width={92} height={80} rx={6} fill="#2E3B37" {...edge} />
          <Rect x={10} y={16} width={80} height={68} rx={3} fill="#7FB3DD" />
          <Rect x={14} y={20} width={20} height={60} rx={3} fill="#FFFFFF" fillOpacity={0.25} />
        </G>
      )}
      {kind === 'board' && (
        <G>
          <Rect x={4} y={14} width={92} height={72} rx={4} fill="#2F7D4F" {...edge} />
          {[22, 46, 70].map((x) => <Rect key={x} x={x} y={30} width={14} height={14} rx={2} fill="#1C3028" />)}
          {[12, 24, 36, 48, 60, 72, 84].map((x) => <Rect key={`p${x}`} x={x} y={78} width={6} height={8} fill="#E7C97B" />)}
          <Line x1={10} y1={58} x2={90} y2={58} stroke="#E7C97B" strokeOpacity={0.6} strokeWidth={2} />
        </G>
      )}
      {kind === 'plank' && (
        <G>
          <Rect x={2} y={26} width={96} height={48} rx={4} fill="#D9B98A" {...edge} />
          {[38, 50, 62].map((y) => <Path key={y} d={`M6 ${y}q30 -6 60 0t30 0`} stroke="#A67C52" strokeOpacity={0.5} strokeWidth={1.5} fill="none" />)}
        </G>
      )}
      {kind === 'garment' && (
        <Path d="M30 8l-24 16 10 18 10-6v58h48V36l10 6 10-18-24-16q-10 10-20 10T30 8z" fill={fill} {...edge} />
      )}
      {kind === 'tube' && (
        <G>
          <Rect x={34} y={30} width={32} height={66} rx={8} fill={fill} {...edge} />
          <Rect x={36} y={4} width={28} height={28} rx={6} fill="#2E3B37" {...edge} />
        </G>
      )}
      {kind === 'scraps' && (
        <G>
          <Circle cx={34} cy={62} r={24} fill="#E96A4C" />
          <Circle cx={68} cy={58} r={22} fill="#B7D68A" />
          <Circle cx={50} cy={34} r={18} fill="#F2C14E" />
          <Circle cx={42} cy={54} r={6} fill="#FFFFFF" fillOpacity={0.5} />
        </G>
      )}
    </Svg>
  );
}
