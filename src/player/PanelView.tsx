import { memo, useMemo } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import type { Element, Library, Panel } from '../core/types';
import { palette } from '../ui/theme';
import { Drawing } from './Drawing';
import { follow, useScene } from './scene';

const BORDER = 7;

/** Centres the scenery and makes it just large enough to fill the panel. */
function backdropElement(panel: Panel, library: Library): Element | null {
  if (!panel.backdrop) return null;
  const art = library[panel.backdrop]!;
  const [, , w, h] = panel.rect;
  const at = panel.backdropAt ?? { x: w / 2, y: h / 2, height: Math.max(h, (w * art.height) / art.width) };
  return { id: `backdrop:${panel.id}`, art: panel.backdrop, ...at };
}

export const PanelView = memo(function PanelView({ panel }: { panel: Panel }) {
  const scene = useScene();
  const s = scene.scale;
  const [x, y, w, h] = panel.rect;
  const target = `panel:${panel.id}`;
  const backdrop = useMemo(() => backdropElement(panel, scene.library), [panel, scene.library]);
  return (
    <Animated.View style={{
      position: 'absolute', left: x * s, top: y * s, width: w * s, height: h * s,
      borderRadius: 14 * s, overflow: 'hidden', backgroundColor: panel.color ?? palette.paper,
      opacity: follow(scene, target, 'opacity', 1) as never,
    }}>
      <Animated.View style={[StyleSheet.absoluteFill, {
        transform: [
          { translateX: follow(scene, target, 'x', 0, v => v * s) },
          { translateY: follow(scene, target, 'y', 0, v => v * s) },
          { scale: follow(scene, target, 'scale', 1) },
        ] as never,
      }]}>
        {backdrop && <Drawing element={backdrop} />}
        {panel.elements.map(e => <Drawing key={e.id} element={e} />)}
      </Animated.View>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderWidth: BORDER * s, borderColor: palette.ink, borderRadius: 14 * s }]} />
    </Animated.View>
  );
});
