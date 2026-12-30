import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { compilePage } from '../core/compile';
import { lineId } from '../core/recordings';
import { inLanguage, storyLanguage } from '../core/text';
import { STAGE, type Book, type Page } from '../core/types';
import { LoopClocks } from '../player/loops';
import { nativeDriver } from '../player/native';
import { PanelView } from '../player/PanelView';
import { SceneProvider } from '../player/scene';
import { recordedSpeaker } from '../player/recorded';
import { usePlayback } from '../player/usePlayback';
import { phoneSpeaker } from '../player/voice';
import { useRecordings, type Recordings } from '../shelf/useRecordings';
import { Bubble } from './Bubble';
import { Icon, IconButton } from './IconButton';
import { useLanguage } from './language';
import { LanguageButton } from './LanguageButton';
import { fonts, palette } from './theme';
import { Thread } from './Thread';
import { VoiceStudio } from './VoiceStudio';

export const RAIL = 72;

interface Props { book: Book; width: number; height: number; onClose: () => void }

export function Reader({ book, width, height, onClose }: Props) {
  useKeepAwake();
  const [index, setIndex] = useState(0);
  const [aloud, setAloud] = useState(true);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => back.remove();
  }, [onClose]);
  const recordings = useRecordings(book.story.id);
  const page = book.story.pages[index]!;
  if (!recordings.ready) return null;
  return (
    <PageScreen
      key={page.id} book={book} page={page} index={index} aloud={aloud} recordings={recordings} width={width} height={height}
      onAloud={setAloud} onSelect={setIndex} onClose={onClose}
    />
  );
}

interface PageProps extends Props {
  page: Page;
  index: number;
  aloud: boolean;
  recordings: Recordings;
  onAloud: (aloud: boolean) => void;
  onSelect: (page: number) => void;
}

function PageScreen({ book, page, index, aloud, recordings, width, height, onAloud, onSelect, onClose }: PageProps) {
  const { story, art } = book;
  const { language: wanted, t } = useLanguage();
  const language = storyLanguage(story.languages, wanted);
  const compiled = useMemo(() => compilePage(page, art), [page, art]);
  const { find } = recordings;
  const speaker = useMemo(() => (aloud ? recordedSpeaker(find, phoneSpeaker) : null), [aloud, find]);
  const { clock, beat, status, pause, resume, advance, replay, hold } = usePlayback(story, page, compiled, speaker, language);
  const [studio, setStudio] = useState(false);
  const closeStudio = (changed: boolean) => {
    setStudio(false);
    // The new voice makes the line play by itself, if voices are on.
    if (changed) onAloud(true);
  };
  const [loops] = useState(() => new LoopClocks());
  useEffect(() => { loops.start(); return () => loops.stop(); }, [loops]);

  const arrive = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(arrive, { toValue: 1, duration: 260, useNativeDriver: nativeDriver }).start(); }, [arrive]);

  const scale = Math.min((width - RAIL * 2) / STAGE.width, height / STAGE.height);
  const scene = useMemo(() => ({ library: art, tracks: compiled.tracks, clock, loops, language, scale }), [art, compiled, clock, loops, language, scale]);

  const line = page.beats[beat]!;
  const text = inLanguage(line.text, language);
  const character = story.voices[line.speaker]!;
  const recorded = find(lineId(story, page, line), language) !== undefined;
  const bubblePanel = line.bubble && page.panels.find(p => p.id === line.bubble!.panel);
  const last = index === story.pages.length - 1;
  const onStage = { playing: aloud ? pause : advance, paused: resume, waiting: advance, done: replay }[status];
  const hint = { playing: aloud ? t.pause : t.goOn, paused: t.goOn, waiting: t.goOn, done: t.repeatPage }[status];

  return (
    <View style={styles.screen}>
      <View style={styles.rail}>
        <IconButton icon="home" label={t.backToShelf} onPress={onClose} />
        <IconButton icon={aloud ? 'voice' : 'read'} label={aloud ? t.voiceReads : t.iRead} onPress={() => onAloud(!aloud)} />
        <IconButton icon="mic" label={t.recordLine} strong={recorded} onPress={() => { hold(beat); setStudio(true); }} />
        <LanguageButton among={story.languages} />
        <IconButton icon={status === 'playing' && aloud ? 'pause' : status === 'done' ? 'replay' : 'play'} label={hint} onPress={onStage} />
        <IconButton icon="back" label={t.previousPage} disabled={index === 0} onPress={() => onSelect(index - 1)} />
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
          {line.bubble && bubblePanel && <Bubble key={beat} bubble={line.bubble} panel={bubblePanel} text={text} scale={scale} />}
          <View style={[styles.caption, { left: 24 * scale, right: 24 * scale, height: 134 * scale }]} accessibilityLiveRegion="polite">
            {line.bubble
              ? <Text allowFontScaling={false} style={{ fontFamily: fonts.title, fontSize: 46 * scale, color: palette.inkSoft }}>{inLanguage(character.name, language)}</Text>
              : <Text allowFontScaling={false} style={{ fontFamily: fonts.read, fontSize: 40 * scale, lineHeight: 56 * scale, color: palette.ink, textAlign: 'center' }}>{text}</Text>}
          </View>
          {status === 'paused' && (
            <View style={styles.veil}>
              <View style={styles.bigPlay}><Icon name="play" size={48} color={palette.ink} /></View>
            </View>
          )}
        </Animated.View>
      </Pressable>

      <View style={styles.rail}>
        <Thread titles={story.pages.map(p => inLanguage(p.title, language))} label={t.page} current={index} onSelect={onSelect} />
        <IconButton
          icon={last ? 'home' : 'next'} label={last ? t.finish : t.nextPage} strong={status === 'done'}
          onPress={() => (last ? onClose() : onSelect(index + 1))}
        />
      </View>
      {studio && (
        <VoiceStudio story={story} page={page} beat={beat} language={language} recordings={recordings} onBeat={hold} onClose={closeStudio} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rail: { width: RAIL, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  caption: { position: 'absolute', bottom: 0, alignItems: 'center', justifyContent: 'center' },
  veil: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(35,24,56,0.35)' },
  bigPlay: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.thread, paddingLeft: 6 },
});
