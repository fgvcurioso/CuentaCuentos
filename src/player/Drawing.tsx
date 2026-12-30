import { memo } from 'react';
import { Animated, StyleSheet } from 'react-native';
import Svg, { SvgXml, Text as SvgText } from 'react-native-svg';
import { paint } from '../core/art';
import { faceValue } from '../core/compile';
import { inLanguage } from '../core/text';
import type { Art, ArtPart, Element, Loop } from '../core/types';
import { fonts, palette } from '../ui/theme';
import { loopFrames } from './loops';
import { follow, followAngle, trackOf, useScene, type Scene } from './scene';

type Transform = Record<string, unknown>[];

/** Turns and stretches happen around the centre of a view, so move the pivot there and back. */
const around = (dx: number, dy: number, inner: Transform): Transform =>
  inner.length === 0 ? [] : [{ translateX: dx }, { translateY: dy }, ...inner, { translateX: -dx }, { translateY: -dy }];

function loopTransforms(scene: Scene, loops: Loop[], unit: number): { transform: Transform; opacity?: unknown } {
  const transform: Transform = [];
  let opacity: unknown;
  for (const loop of loops) {
    const { input, output } = loopFrames(loop);
    const clock = scene.loops.get(loop.period);
    const run = (values: number[] | string[]) => clock.interpolate({ inputRange: input, outputRange: values as number[] });
    switch (loop.prop) {
      case 'x': transform.push({ translateX: run(output.map(v => v * unit)) }); break;
      case 'y': transform.push({ translateY: run(output.map(v => v * unit)) }); break;
      case 'rotate': transform.push({ rotate: run(output.map(v => `${v.toFixed(3)}deg`)) }); break;
      case 'scaleY': transform.push({ scaleY: run(output) }); break;
      case 'opacity': opacity = run(output); break;
    }
  }
  return { transform, opacity };
}

/** From the part everything hangs from down to the part itself. */
function chainOf(art: Art, part: ArtPart): ArtPart[] {
  const chain = [part];
  while (chain[0]!.parent) chain.unshift(art.parts.find(p => p.id === chain[0]!.parent)!);
  return chain;
}

function Part({ art, part, element, unit }: { art: Art; part: ArtPart; element: Element; unit: number }) {
  const scene = useScene();
  const [x, y, w, h] = part.box;
  const centre = [x + w / 2, y + h / 2] as const;
  let opacity: unknown;
  const transform = chainOf(art, part).flatMap(link => {
    const target = `${element.id}.${link.id}`;
    const inner: Transform = [];
    const angle = element.pose?.[link.id] ?? 0;
    if (angle !== 0 || trackOf(scene, target, 'rotate')) inner.push({ rotate: followAngle(scene, target, angle) });
    const loops = loopTransforms(scene, [...art.loops, ...(element.loops ?? [])].filter(l => l.part === link.id), unit);
    inner.push(...loops.transform);
    if (link === part) opacity = loops.opacity;
    return around((link.pivot[0] - centre[0]) * unit, (link.pivot[1] - centre[1]) * unit, inner);
  });
  return (
    <Animated.View style={{
      position: 'absolute', left: x * unit, top: y * unit, width: w * unit, height: h * unit,
      transform: transform as never, opacity: (opacity ?? 1) as never,
    }}>
      <SvgXml xml={paint(part.xml, { ...art.colors, ...element.colors })} width="100%" height="100%" />
    </Animated.View>
  );
}

/** Uncovers its children from left to right without redrawing them. */
function Reveal({ element, width, children }: { element: Element; width: number; children: React.ReactNode }) {
  const scene = useScene();
  if (element.reveal === undefined && !trackOf(scene, element.id, 'reveal')) return <>{children}</>;
  const shift = (sign: number) => follow(scene, element.id, 'reveal', element.reveal ?? 1, v => sign * (v - 1) * width);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden', transform: [{ translateX: shift(1) }] as never }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: shift(-1) }] as never }]}>{children}</Animated.View>
    </Animated.View>
  );
}

const TEXT_WIDTH = 0.62;

export const Drawing = memo(function Drawing({ element: e }: { element: Element }) {
  const scene = useScene();
  const s = scene.scale;
  const art = e.art === undefined ? undefined : scene.library[e.art]!;
  const text = e.text === undefined ? '' : inLanguage(e.text, scene.language);
  const unit = art ? (e.height / art.height) * s : s;
  const width = art ? art.width * unit : (text.length * TEXT_WIDTH + 1) * e.height * s;
  const height = art ? art.height * unit : e.height * 1.4 * s;
  const anchor = art ? [art.anchor[0] * unit, art.anchor[1] * unit] as const : [width / 2, height / 2] as const;

  const own = loopTransforms(scene, (e.loops ?? []).filter(l => l.part === undefined), s);
  const inner: Transform = [];
  if (e.rotate || trackOf(scene, e.id, 'rotate')) inner.push({ rotate: followAngle(scene, e.id, e.rotate ?? 0) });
  inner.push(...own.transform);
  if (e.scale !== undefined || trackOf(scene, e.id, 'scale')) inner.push({ scale: follow(scene, e.id, 'scale', e.scale ?? 1) });
  if (e.face || trackOf(scene, e.id, 'face')) inner.push({ scaleX: follow(scene, e.id, 'face', faceValue(e.face)) });

  return (
    <Animated.View style={{
      position: 'absolute', left: e.x * s - anchor[0], top: e.y * s - anchor[1], width, height,
      opacity: follow(scene, e.id, 'opacity', e.opacity ?? 1) as never,
      transform: [
        { translateX: follow(scene, e.id, 'x', e.x, v => (v - e.x) * s) },
        { translateY: follow(scene, e.id, 'y', e.y, v => (v - e.y) * s) },
        ...around(anchor[0] - width / 2, anchor[1] - height / 2, inner),
      ] as never,
    }}>
      <Animated.View style={[StyleSheet.absoluteFill, own.opacity ? { opacity: own.opacity as never } : null]}>
        <Reveal element={e} width={width}>
          {art
            ? art.parts.filter(p => !e.hide?.includes(p.id)).map(p => <Part key={p.id} art={art} part={p} element={e} unit={unit} />)
            : <Lettering text={text} color={e.color ?? palette.thread} size={e.height * s} width={width} height={height} />}
        </Reveal>
      </Animated.View>
    </Animated.View>
  );
});

function Lettering({ text, color, size, width, height }: { text: string; color: string; size: number; width: number; height: number }) {
  const common = { x: width / 2, y: height * 0.72, fontSize: size, fontFamily: fonts.title, textAnchor: 'middle' as const };
  return (
    <Svg width={width} height={height}>
      <SvgText {...common} stroke={palette.ink} strokeWidth={size * 0.2} strokeLinejoin="round" fill={palette.ink}>{text}</SvgText>
      <SvgText {...common} fill={color}>{text}</SvgText>
    </Svg>
  );
}
