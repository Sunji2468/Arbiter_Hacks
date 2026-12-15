import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Image, PanResponder, Pressable, View, type GestureResponderEvent, type ImageSourcePropType } from 'react-native';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { Asset } from 'expo-asset';
import Svg, { Circle, Line } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import * as THREE from 'three';
import type { Component } from '../types';
import { buildModel } from '../three/models';
import { patchGL } from '../three/glCompat';
import * as Device from 'expo-device';
import { shadowTexture } from '../three/textures';
import { colors } from '../theme';
import { T } from './ui';

/** The simulator's software GPU cannot present full-resolution frames continuously; render at half size there. */
const RENDER_SCALE = Device.isDevice ? 1 : 0.5;
const HIGHLIGHT = new THREE.Color(0x3f8f63);
/** Starting view per model family: laptops tilted to show the keyboard, containers nearly upright. */
const POSES: Record<string, { x: number; y: number; ex?: number }> = {
  laptop: { x: 0.34, y: -0.45, ex: -0.2 }, phone: { x: 0.1, y: -0.35 }, tv: { x: 0.05, y: -0.35 }, microwave: { x: 0.12, y: -0.4 }, fridge: { x: 0.08, y: -0.4 },
  box: { x: 0.3, y: -0.5 }, tray: { x: 0.35, y: -0.4 }, plank: { x: 0.35, y: -0.4 }, default: { x: 0.12, y: -0.5 },
};
const BLACK = new THREE.Color(0);

type Callout = { id: string; n: number; label: string; ax: number; ay: number; lx: number; ly: number; side: 'left' | 'right' };

/**
 * Illustrative 3D product viewer, the same for every product family:
 * slow auto-rotation, drag to rotate 360°, pinch to zoom, smooth explode/assemble,
 * tap a part to select it (others fade), callouts with leader lines, reset view.
 */
export interface Product3DHandle { reset: () => void }

type Product3DProps = {
  kind: Parameters<typeof buildModel>[0];
  components: Component[];
  selectedId?: string;
  /** When true, parts other than the selected one fade out. */
  focused: boolean;
  onSelect: (id: string | undefined) => void;
  exploded: boolean;
  photo?: ImageSourcePropType | null;
  /** Off by default: the model stays still unless the user drags or turns this on. */
  autoRotate?: boolean;
  onDrag?: (dragging: boolean) => void;
  onError?: () => void;
};

export const Product3D = React.forwardRef<Product3DHandle, Product3DProps>(function Product3D({ kind, components, selectedId, focused, onSelect, exploded, photo, autoRotate = false, onDrag, onError }, ref) {
  const pose = POSES[kind as string] ?? POSES.default;
  const st = useRef({
    rotY: pose.y, rotX: pose.x, targetY: pose.y, targetX: pose.x, zoom: 1, targetZoom: 1,
    t: exploded ? 1 : 0, targetT: exploded ? 1 : 0, reduce: false, auto: autoRotate,
    selected: selectedId, focused, size: { w: 1, h: 1 },
    pick: null as null | ((x: number, y: number) => string | undefined),
    invalidate: () => {},
  });
  const [callouts, setCallouts] = useState<Callout[]>([]);
  const [ready, setReady] = useState(false);
  const raf = useRef<number | null>(null);
  const alive = useRef(true);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => { st.current.targetT = exploded ? 1 : 0; st.current.invalidate(); }, [exploded]);
  useEffect(() => { st.current.auto = autoRotate; }, [autoRotate]);
  useEffect(() => { st.current.selected = selectedId; st.current.focused = focused; }, [selectedId, focused]);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((r) => { st.current.reduce = r; }).catch(() => {});
    return () => { alive.current = false; if (raf.current) cancelAnimationFrame(raf.current); };
  }, []);

  // ---------- Gestures: one finger rotates, two fingers pinch-zoom, a tap selects ----------
  const g = useRef({ x: 0, y: 0, rotX: 0, rotY: 0, moved: false, pinch0: 0, zoom0: 1 });
  const dist = (e: GestureResponderEvent) => {
    const [a, b] = e.nativeEvent.touches;
    return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0;
  };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      const s = st.current;
      g.current = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY, rotX: s.targetX, rotY: s.targetY, moved: false, pinch0: 0, zoom0: s.targetZoom };
      onDrag?.(true);
    },
    onPanResponderMove: (e, gs) => {
      const s = st.current;
      if (e.nativeEvent.touches.length >= 2) {
        const d = dist(e);
        if (!g.current.pinch0) { g.current.pinch0 = d; g.current.zoom0 = s.targetZoom; }
        s.targetZoom = Math.max(0.6, Math.min(2.2, g.current.zoom0 * (d / Math.max(g.current.pinch0, 1))));
        g.current.moved = true;
        return;
      }
      if (Math.abs(gs.dx) + Math.abs(gs.dy) > 6) g.current.moved = true;
      s.targetY = g.current.rotY + gs.dx * 0.011;
      s.targetX = Math.max(-1.1, Math.min(1.1, g.current.rotX + gs.dy * 0.008));
    },
    onPanResponderRelease: () => {
      onDrag?.(false);
      if (!g.current.moved) onSelectRef.current(st.current.pick?.(g.current.x, g.current.y));
    },
    onPanResponderTerminate: () => onDrag?.(false),
  })).current;

  const reset = () => {
    const s = st.current;
    s.targetX = pose.x; s.targetY = Math.round(s.rotY / (Math.PI * 2)) * Math.PI * 2 + pose.y; s.targetZoom = 1;
    onSelectRef.current(undefined);
  };

  React.useImperativeHandle(ref, () => ({ reset }));

  const onContextCreate = async (gl: ExpoWebGLRenderingContext) => {
    try {
      const w = gl.drawingBufferWidth;
      const h = gl.drawingBufferHeight;
      patchGL(gl);
      const canvas = { width: w, height: h, style: {}, clientWidth: w, clientHeight: h, addEventListener: () => {}, removeEventListener: () => {}, getContext: () => gl } as any;
      // Opaque buffer: expo-gl shows a transparent buffer as empty.
      const renderer = new THREE.WebGLRenderer({ canvas, context: gl as any, antialias: true, alpha: true });
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      renderer.setClearColor(0xf7f7ef, 1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      // No tone mapping: it can route rendering through a half-float target some mobile GPUs cannot draw to.
      renderer.toneMapping = THREE.NoToneMapping;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, w / h, 0.05, 100);
      // Soft studio lighting: sky/ground fill, key from top-right, warm fill, rim from behind.
      scene.add(new THREE.HemisphereLight(0xffffff, 0xdfe6da, 1.1));
      const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(3, 6, 5); scene.add(key);
      const fill = new THREE.DirectionalLight(0xfff2e2, 0.6); fill.position.set(-5, 2, 3); scene.add(fill);
      const rim = new THREE.DirectionalLight(0xffffff, 0.9); rim.position.set(-3, 3, -6); scene.add(rim);
      const model = buildModel(kind, components);
      const pivot = new THREE.Group();
      pivot.add(model.root);
      scene.add(pivot);
      const base = new Map(model.parts.map((p) => [p.id, p.node.position.clone()]));
      const meshes: THREE.Object3D[] = [];
      model.root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          meshes.push(o);
          const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          m.userData.baseOpacity = m.opacity;
          m.userData.baseDepthWrite = m.depthWrite;
          // Always in the transparent pass: toggling 'transparent' later forces a shader recompile,
          // which takes seconds on software GPUs. Fading then only changes opacity and depth writes.
          m.transparent = true;
        }
      });

      if (photo && model.photoTarget) applyPhoto(photo, model.photoTarget.mesh).then(() => st.current.invalidate()).catch((e) => console.warn('Label photo unavailable', e));

      const placeAt = (t: number) => model.parts.forEach((p) => {
        p.node.position.copy(base.get(p.id)!).addScaledVector(p.offset, t);
        if (p.accessory) p.node.visible = t > 0.35;
      });
      placeAt(st.current.t);

      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity: 0.9 }));
      shadow.rotation.x = -Math.PI / 2;
      scene.add(shadow);

      // ---------- Camera framing ----------
      // Fit the world-space bounds of the visible parts (after rotation and separation) to the viewport.
      // The camera looks at the bounds' centre from a fixed 10 degree elevation.
      const ELEV = THREE.MathUtils.degToRad(10);
      const back = new THREE.Vector3(0, Math.sin(ELEV), Math.cos(ELEV)); // from target towards camera
      const fwd = back.clone().negate();
      const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
      const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
      const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
      const tanH = tanV * camera.aspect;
      const bounds = new THREE.Box3();
      const center = new THREE.Vector3();
      const q = new THREE.Vector3();
      const fit = (fillX: number, fillY: number) => {
        bounds.makeEmpty();
        for (const p of model.parts) if (p.node.visible) bounds.expandByObject(p.node);
        bounds.getCenter(center);
        let dist = 0.1;
        for (let i = 0; i < 8; i++) {
          q.set(i & 1 ? bounds.max.x : bounds.min.x, i & 2 ? bounds.max.y : bounds.min.y, i & 4 ? bounds.max.z : bounds.min.z).sub(center);
          const x = Math.abs(q.dot(right)), y = Math.abs(q.dot(up)), z = q.dot(fwd);
          // Depth of the corner is dist + z; it must satisfy x <= depth * tanH * fill (same for y).
          dist = Math.max(dist, x / (tanH * fillX) - z, y / (tanV * fillY) - z);
        }
        return dist;
      };

      const raycaster = new THREE.Raycaster();
      st.current.pick = (x, y) => {
        const s = st.current.size;
        raycaster.setFromCamera(new THREE.Vector2((x / s.w) * 2 - 1, -(y / s.h) * 2 + 1), camera);
        const hit = raycaster.intersectObjects(meshes, false).find((i) => i.object.visible && (i.object.parent?.visible ?? true));
        return hit?.object.userData.partId;
      };
      const index = new Map(components.map((c, i) => [c.id, i + 1]));
      const names = new Map(components.map((c) => [c.id, c.name]));
      const box = new THREE.Box3();
      const pt = new THREE.Vector3();
      const toScreen = (v: THREE.Vector3, sz: { w: number; h: number }) => { pt.copy(v).project(camera); return { x: (pt.x + 1) / 2 * sz.w, y: (1 - pt.y) / 2 * sz.h }; };
      let frame = 0;

      /**
       * Markers sit next to their own part: left-hand parts get labels on the left, right-hand parts on the right,
       * centred layers alternate sides. Short leader lines, no crossings within a side, occluded parts hidden.
       */
      const named = components.length <= 3;
      const layoutCallouts = (sz: { w: number; h: number }): Callout[] => {
        const mid = toScreen(center, sz).x;
        const items = model.parts.filter((p) => p.node.visible).map((p) => {
          box.setFromObject(p.node);
          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
          for (let i = 0; i < 8; i++) {
            q.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
            const s2 = toScreen(q, sz);
            minX = Math.min(minX, s2.x); maxX = Math.max(maxX, s2.x); minY = Math.min(minY, s2.y); maxY = Math.max(maxY, s2.y);
          }
          // Occlusion: try the centre and four points towards the part's edges; anchor on the first one in view.
          const c0 = box.getCenter(new THREE.Vector3());
          const ext = box.getSize(new THREE.Vector3()).multiplyScalar(0.32);
          const samples = [c0, c0.clone().add(new THREE.Vector3(ext.x, 0, 0)), c0.clone().add(new THREE.Vector3(-ext.x, 0, 0)), c0.clone().add(new THREE.Vector3(0, ext.y, ext.z)), c0.clone().add(new THREE.Vector3(0, 0, -ext.z))];
          const tol = 0.03 * bounds.getSize(new THREE.Vector3()).length();
          const visibleAt = samples.find((c3) => {
            raycaster.set(camera.position, c3.clone().sub(camera.position).normalize());
            const hit = raycaster.intersectObjects(meshes, false).find((i) => i.object.visible);
            return !hit || hit.object.userData.partId === p.id || hit.distance >= camera.position.distanceTo(c3) - tol;
          });
          const hidden = !visibleAt;
          const c2 = toScreen(visibleAt ?? c0, sz);
          return { id: p.id, cx: c2.x, cy: c2.y, minX, maxX, minY, maxY, hidden };
        }).filter((i) => !i.hidden);

        const byY = [...items].sort((a, b) => a.cy - b.cy);
        let alt = 0;
        const placed = byY.map((it) => {
          const off = it.cx - mid;
          const side: 'left' | 'right' = Math.abs(off) > sz.w * 0.08 ? (off < 0 ? 'left' : 'right') : (alt++ % 2 === 0 ? 'right' : 'left');
          const width = it.maxX - it.minX;
          // Anchor on the part, towards its labelled side; label just beyond the part's outline.
          const ax = it.cx + (side === 'right' ? 1 : -1) * Math.min(width * 0.18, 24);
          const room = named ? 104 : 34;
          const lx = side === 'right' ? Math.min(it.maxX + 16, sz.w - room) : Math.max(it.minX - 16, room);
          return { id: it.id, n: index.get(it.id) ?? 0, label: names.get(it.id) ?? '', ax, ay: it.cy, lx, ly: it.cy, side };
        });
        for (const side of ['left', 'right'] as const) {
          const col = placed.filter((c) => c.side === side).sort((a, b) => a.ly - b.ly);
          for (let i = 1; i < col.length; i++) col[i].ly = Math.max(col[i].ly, col[i - 1].ly + 28);
          const over = (col[col.length - 1]?.ly ?? 0) - (sz.h - 16);
          if (over > 0) col.forEach((c) => (c.ly -= over));
          col.forEach((c) => (c.ly = Math.max(14, c.ly)));
        }
        return placed;
      };

      let errors = 0;
      let lastSel: string | undefined = '__init__';
      let lastFocused = false;
      let fading = 0;
      let needsFrame = true;
      let lastSize = '';
      let firstDone = false;
      st.current.invalidate = () => { needsFrame = true; };
      const render = () => {
        try { renderFrame(); } catch (e) { if (errors++ === 0) console.warn('3D frame failed', e); }
      };
      const renderFrame = () => {
        if (!alive.current) return;
        const s = st.current;
        if (s.auto && !s.reduce) s.targetY += 0.006;
        const sizeKey = `${s.size.w}x${s.size.h}`;
        // Only draw when something changes: rotation, zoom, explode, selection, fading or viewport size.
        const moving = Math.abs(s.targetY - s.rotY) > 1e-4 || Math.abs(s.targetX - s.rotX) > 1e-4 || Math.abs(s.targetZoom - s.zoom) > 1e-4
          || Math.abs(s.targetT - s.t) > 1e-3 || s.selected !== lastSel || s.focused !== lastFocused || fading > 0 || needsFrame || sizeKey !== lastSize;
        if (!moving) { raf.current = requestAnimationFrame(render); return; }
        needsFrame = false;
        lastSize = sizeKey;
        if (s.selected !== lastSel || s.focused !== lastFocused) fading = 18;
        if (fading > 0) fading--;
        lastSel = s.selected; lastFocused = s.focused;
        s.rotY += (s.targetY - s.rotY) * 0.12;
        s.rotX += (s.targetX - s.rotX) * 0.12;
        s.zoom += (s.targetZoom - s.zoom) * 0.15;
        s.t += (s.targetT - s.t) * 0.09;
        pivot.rotation.set(s.rotX + (pose.ex ?? 0) * s.t, s.rotY, 0);
        placeAt(s.t);
        pivot.updateMatrixWorld(true);

        // Assembled: fill ~86% of the width and ~80% of the height. Exploded: leave room for labels on both sides.
        const fillX = 0.88 - 0.16 * s.t, fillY = 0.82 + 0.04 * s.t;
        let d = fit(fillX, fillY);
        camera.position.copy(center).addScaledVector(back, d);
        camera.lookAt(center);
        camera.updateMatrixWorld();
        // Refine with the projected corners of every mesh (much tighter than one world box), then re-centre.
        for (let it = 0; it < 2; it++) {
          let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
          for (const m of meshes) {
            if (!m.visible || !(m.parent?.visible ?? true)) continue;
            const g2 = (m as THREE.Mesh).geometry;
            const bb = (m as THREE.InstancedMesh).isInstancedMesh ? ((m as THREE.InstancedMesh).boundingBox ?? ((m as THREE.InstancedMesh).computeBoundingBox(), (m as THREE.InstancedMesh).boundingBox!)) : (g2.boundingBox ?? (g2.computeBoundingBox(), g2.boundingBox!));
            for (let i = 0; i < 8; i++) {
              q.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(m.matrixWorld).project(camera);
              x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
            }
          }
          const k = Math.max((x1 - x0) / 2 / fillX, (y1 - y0) / 2 / fillY);
          center.addScaledVector(right, ((x0 + x1) / 2) * tanH * d).addScaledVector(up, ((y0 + y1) / 2) * tanV * d);
          d *= k;
          camera.position.copy(center).addScaledVector(back, d);
          camera.lookAt(center);
          camera.updateMatrixWorld();
        }
        d /= s.zoom;
        camera.position.copy(center).addScaledVector(back, d);
        camera.updateMatrixWorld();
        const size = bounds.getSize(q);
        shadow.position.set(center.x, bounds.min.y - 0.01, center.z);
        shadow.scale.set(size.x * 1.25, Math.max(size.z, size.x * 0.4) * 1.25, 1);

        for (const p of model.parts) {
          const sel = p.id === s.selected && s.focused;
          const fade = s.focused && !sel;
          p.node.traverse((o) => {
            const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
            if (!m || !('emissive' in m)) return;
            if (!m.emissiveMap) { m.emissive.lerp(sel ? HIGHLIGHT : BLACK, 0.3); m.emissiveIntensity = 0.32; }
            const target = fade ? 0.22 : (m.userData.baseOpacity ?? 1);
            m.opacity += (target - m.opacity) * 0.3;
            m.depthWrite = m.opacity > 0.98 ? (m.userData.baseDepthWrite ?? true) : false;
          });
        }
        renderer.render(scene, camera);
        gl.endFrameEXP();
        if (!firstDone) { firstDone = true; setReady(true); }
        // Back-pressure: a synchronous call waits for the GL thread so frames never queue up behind the GPU.
        gl.getError();

        if (++frame % 4 === 0 || Math.abs(s.targetT - s.t) < 2e-3) {
          if (s.t > 0.55 && model.parts.length > 1) setCallouts(layoutCallouts(s.size));
          else setCallouts((c) => (c.length ? [] : c));
        }
        raf.current = requestAnimationFrame(render);
      };
      render();
    } catch (e) {
      console.warn('3D view unavailable', e);
      onError?.();
    }
  };

  const named = components.length <= 3;
  const W = st.current.size.w;
  const H = st.current.size.h;
  return (
    <View style={{ flex: 1 }}>
      <View {...pan.panHandlers} style={{ flex: 1 }}
        onLayout={(e) => { st.current.size = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }; }}
        accessible accessibilityRole="adjustable"
        accessibilityLabel="Illustrative 3D model. Drag to rotate, pinch to zoom, tap a part to select it. The parts list below has the same parts.">
        {/* The simulator's software GPU cannot present full-resolution frames continuously, so it renders at half size and scales up. */}
        <View style={{ flex: 1, overflow: 'hidden' }}>
          <GLView style={RENDER_SCALE === 1 ? { flex: 1 } : { position: 'absolute', left: 0, top: 0, width: `${RENDER_SCALE * 100}%`, height: `${RENDER_SCALE * 100}%`,
            transform: [{ translateX: `${(1 / RENDER_SCALE - 1) * 50}%` as any }, { translateY: `${(1 / RENDER_SCALE - 1) * 50}%` as any }, { scale: 1 / RENDER_SCALE }] }}
            onContextCreate={onContextCreate} />
        </View>
      </View>

      {!ready && (
        <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <ActivityIndicator color={colors.forest} />
          <T style={{ fontSize: 13, color: colors.muted }}>Preparing 3D model</T>
        </View>
      )}
      {callouts.length > 0 && (
        <Svg pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }} width={W} height={H}>
          {callouts.map((c) => {
            const dim = focused && c.id !== selectedId;
            return (
              <React.Fragment key={c.id}>
                <Line x1={c.ax} y1={c.ay} x2={c.side === 'right' ? c.lx : c.lx} y2={c.ly} stroke={colors.ink} strokeOpacity={dim ? 0.2 : 0.6} strokeWidth={1} />
                <Circle cx={c.ax} cy={c.ay} r={2.5} fill={colors.ink} fillOpacity={dim ? 0.3 : 1} />
              </React.Fragment>
            );
          })}
        </Svg>
      )}
      {callouts.map((c) => {
        const on = c.id === selectedId && focused;
        const dim = focused && !on;
        const pos = c.side === 'right' ? { left: c.lx } : { right: W - c.lx };
        return (
          <Pressable key={c.id} onPress={() => onSelect(c.id)} accessibilityRole="button" accessibilityLabel={`Select part ${c.n}, ${c.label}`} hitSlop={8}
            style={{ position: 'absolute', top: c.ly - 12, ...pos, opacity: dim ? 0.45 : 1 }}>
            {named ? (
              <View style={{ backgroundColor: on ? colors.lime : colors.white, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1, borderColor: on ? colors.forest : colors.line }}>
                <T weight="bold" style={{ fontSize: 12 }} numberOfLines={1}>{c.label}</T>
              </View>
            ) : (
              <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.forest : colors.lime, borderWidth: 1, borderColor: colors.forest }}>
                <T weight="bold" style={{ fontSize: 12, color: on ? colors.white : colors.forest }}>{c.n}</T>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
});

/**
 * Wraps the product photo around the front of a round container as its label.
 * The photo is cropped to its centre (where the product's label usually is).
 */
async function applyPhoto(photo: ImageSourcePropType, target: THREE.Mesh) {
  const asset = typeof photo === 'number' ? Asset.fromModule(photo) : Asset.fromURI((photo as { uri: string }).uri);
  await asset.downloadAsync();
  const uri = asset.localUri ?? asset.uri;
  const { width, height } = await new Promise<{ width: number; height: number }>((res, rej) => Image.getSize(uri, (w, h) => res({ width: w, height: h }), rej));
  const tex = new THREE.DataTexture({ localUri: uri } as any, width, height, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = true;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  // Crop to the centre of the photo, where the product label usually is.
  tex.repeat.set(0.46, 0.8);
  tex.offset.set(0.27, 0.1);
  tex.needsUpdate = true;

  target.geometry.computeBoundingBox();
  const bb = target.geometry.boundingBox!;
  const radius = Math.max(bb.max.x, bb.max.z) * 1.004;
  const hgt = (bb.max.y - bb.min.y) * 0.72;
  const arc = (Math.PI * 2) / 3; // front 120 degrees
  // Face the camera at the starting rotation (the model starts turned -0.5 rad).
  const geo = new THREE.CylinderGeometry(radius, radius, hgt, 64, 1, true, -arc / 2 + 0.5, arc);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3, metalness: 0.15 });
  const label = new THREE.Mesh(geo, mat);
  label.position.copy(target.position);
  label.position.y = target.position.y + (bb.min.y + bb.max.y) / 2;
  label.userData.partId = target.userData.partId;
  // Same pass and fade bookkeeping as the model's own materials; drawn after the can body it sits on.
  mat.transparent = true;
  mat.userData.baseOpacity = 1;
  mat.userData.baseDepthWrite = true;
  label.renderOrder = 1;
  target.parent?.add(label);
}
