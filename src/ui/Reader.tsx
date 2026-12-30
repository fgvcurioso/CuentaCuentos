import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { compilePage } from '../core/compile';
import { STAGE, type Page, type Story } from '../core/types';
import { library } from '../generated/content';
import { LoopClocks } from '../player/loops';
import { nativeDriver } from '../player/native';
import { PanelView } from '../player/PanelView';
import { SceneProvider } from '../player/scene';
import { usePlayback } from '../player/usePlayback';
import { phoneSpeaker } from '../player/voice';
import { Bubble } from './Bubble';
import { Icon, IconButton } from './IconButton';
import { fonts, palette } from './theme';
import { Thread } from './Thread';

export const RAIL = 72;

interface Props { story: Story; width: number; height: number; onClose: () => void }

export function Reader({ story, width, height, onClose }: Props) {
  useKeepAwake();
  const [index, setIndex] = useState(0);
  const [aloud, setAloud] = useState(true);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => back.remove();
  }, [onClose]);
  const page = story.pages[index]!;
  return (
    <PageScreen
      key={page.id} story={story} page={page} index={index} aloud={aloud} width={width} height={height}
      onAloud={() => setAloud(a => !a)} onSelect={setIndex} onClose={onClose}
    />
  );
}

interface PageProps extends Props {
  page: Page;
  index: number;
  aloud: boolean;
  onAloud: () => void;
  onSelect: (page: number) => void;
}

function PageScreen({ story, page, index, aloud, width, height, onAloud, onSelect, onClose }: PageProps) {
  const compiled = useMemo(() => compilePage(page, library), [page]);
  const { clock, beat, status, pause, resume, advance, replay } = usePlayback(story, page, compiled, aloud ? phoneSpeaker : null);
  const [loops] = useState(() => new LoopClocks());
  useEffect(() => { loops.start(); return () => loops.stop(); }, [loops]);

  const arrive = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(arrive, { toValue: 1, duration: 260, useNativeDriver: nativeDriver }).start(); }, [arrive]);

  const scale = Math.min((width - RAIL * 2) / STAGE.width, height / STAGE.height);
  const scene = useMemo(() => ({ library, tracks: compiled.tracks, clock, loops, scale }), [compiled, clock, loops, scale]);

  const line = page.beats[beat]!;
  const speaker = story.voices[line.speaker]!;
  const bubblePanel = line.bubble && page.panels.find(p => p.id === line.bubble!.panel);
  const last = index === story.pages.length - 1;
  const onStage = { playing: aloud ? pause : advance, paused: resume, waiting: advance, done: replay }[status];
  const hint = { playing: 'Pausar', paused: 'Seguir', waiting: 'Seguir', done: 'Repetir la página' }[status];

  return (
    <View style={styles.screen}>
      <View style={styles.rail}>
        <IconButton icon="home" label="Volver a los cuentos" onPress={onClose} />
        <IconButton icon={aloud ? 'voice' : 'read'} label={aloud ? 'Lee la voz. Cambiar a leer yo' : 'Leo yo. Cambiar a la voz'} onPress={onAloud} />
        <IconButton icon={status === 'playing' && aloud ? 'pause' : status === 'done' ? 'replay' : 'play'} label={hint} onPress={onStage} />
        <IconButton icon="back" label="Página anterior" disabled={index === 0} onPress={() => onSelect(index - 1)} />
      </View>

      <Pressable accessible={false} onPress={onStage}>
        <Animated.View style={{
          width: STAGE.width * scale, height: STAGE.height * scale, backgroundColor: palette.paper, borderRadius: 18 * scale, overflow: 'hidden',
          opacity: arrive, transform: [{ translateX: arrive.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }],
        }}>
          {page.panels.map(({ id, rect: [x, y, w, h] }) => (
            <View key={id} style={{
              position: 'absolute', left: x * scale, top: y * scale, width: w * scale, height: h * scale,
              borderRadius: 14 * scale, borderWidth: 4 * scale, borderColor: palette.pencil,
            }} />
          ))}
          <SceneProvider value={scene}>
            {page.panels.map(p => <PanelView key={p.id} panel={p} />)}
          </SceneProvider>
          {line.bubble && bubblePanel && <Bubble key={beat} bubble={line.bubble} panel={bubblePanel} text={line.text} scale={scale} />}
          <View style={[styles.caption, { left: 24 * scale, right: 24 * scale, height: 134 * scale }]} accessibilityLiveRegion="polite">
            {line.bubble
              ? <Text allowFontScaling={false} style={{ fontFamily: fonts.title, fontSize: 46 * scale, color: palette.inkSoft }}>{speaker.name}</Text>
              : <Text allowFontScaling={false} style={{ fontFamily: fonts.read, fontSize: 40 * scale, lineHeight: 56 * scale, color: palette.ink, textAlign: 'center' }}>{line.text}</Text>}
          </View>
          {status === 'paused' && (
            <View style={styles.veil}>
              <View style={styles.bigPlay}><Icon name="play" size={48} color={palette.ink} /></View>
            </View>
          )}
        </Animated.View>
      </Pressable>

      <View style={styles.rail}>
        <Thread titles={story.pages.map(p => p.title)} current={index} onSelect={onSelect} />
        <IconButton
          icon={last ? 'home' : 'next'} label={last ? 'Terminar' : 'Página siguiente'} strong={status === 'done'}
          onPress={() => (last ? onClose() : onSelect(index + 1))}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rail: { width: RAIL, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  caption: { position: 'absolute', bottom: 0, alignItems: 'center', justifyContent: 'center' },
  veil: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(35,24,56,0.35)' },
  bigPlay: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.thread, paddingLeft: 6 },
});
