import { useEffect, useMemo, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { compilePage } from '../core/compile';
import type { Story } from '../core/types';
import { library, stories } from '../generated/content';
import { LoopClocks } from '../player/loops';
import { PanelView } from '../player/PanelView';
import { SceneProvider } from '../player/scene';
import { loadVoices, pickVoice } from '../player/voice';
import { fonts, palette } from './theme';

/** The covers, all alive. */
export function Shelf({ height, onOpen }: { height: number; onOpen: (story: Story) => void }) {
  const [silent, setSilent] = useState(false);
  useEffect(() => {
    let mounted = true;
    void loadVoices().then(voices => {
      if (mounted) setSilent(voices.length > 0 && stories.some(s => !pickVoice(voices, s.languages)));
    });
    return () => { mounted = false; };
  }, []);
  return (
    <View style={{ flex: 1 }}>
      <Text accessibilityRole="header" style={styles.brand}>CuentaCuentos</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {stories.map(s => <Cover key={s.id} story={s} height={Math.max(160, height - 170)} onPress={() => onOpen(s)} />)}
      </ScrollView>
      {silent && (
        <Text style={styles.note}>
          Este teléfono no tiene una voz en español. Puedes instalarla en Ajustes, en la sección de texto a voz.
        </Text>
      )}
    </View>
  );
}

function Cover({ story, height, onPress }: { story: Story; height: number; onPress: () => void }) {
  const [, , w, h] = story.cover.rect;
  const scale = height / h;
  const [loops] = useState(() => new LoopClocks());
  const [clock] = useState(() => new Animated.Value(0));
  useEffect(() => { loops.start(); return () => loops.stop(); }, [loops]);
  const scene = useMemo(() => {
    const { tracks } = compilePage({ id: 'cover', title: '', panels: [story.cover], beats: [] }, library);
    return { library, tracks, clock, loops, scale };
  }, [story, clock, loops, scale]);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${story.title}. ${story.subtitle}`} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      <View style={{ width: w * scale, height }}>
        <SceneProvider value={scene}><PanelView panel={story.cover} /></SceneProvider>
      </View>
      <Text style={styles.title}>{story.title}</Text>
      <Text style={styles.subtitle}>{story.subtitle}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  brand: { fontFamily: fonts.title, fontSize: 34, color: palette.thread, textAlign: 'center', marginTop: 10 },
  row: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 28, paddingHorizontal: 28 },
  title: { fontFamily: fonts.title, fontSize: 30, lineHeight: 38, color: palette.onNight, marginTop: 8 },
  subtitle: { fontFamily: fonts.read, fontSize: 16, lineHeight: 24, color: '#CFC3DC' },
  note: { fontFamily: fonts.read, fontSize: 14, lineHeight: 20, color: palette.onNight, textAlign: 'center', paddingBottom: 10, paddingHorizontal: 28 },
});
