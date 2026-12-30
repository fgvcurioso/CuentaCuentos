import { useEffect, useMemo, useState } from 'react';
import { Animated, BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { compilePage } from '../core/compile';
import { inLanguage, storyLanguage } from '../core/text';
import type { Book } from '../core/types';
import { LoopClocks } from '../player/loops';
import { PanelView } from '../player/PanelView';
import { SceneProvider } from '../player/scene';
import { loadVoices, pickVoice } from '../player/voice';
import type { ShelfBook, useShelf } from '../shelf/useShelf';
import { Dialog } from './Dialog';
import { IconButton } from './IconButton';
import { useLanguage } from './language';
import { LanguageButton } from './LanguageButton';
import { fonts, palette } from './theme';

interface Props { shelf: ReturnType<typeof useShelf>; width: number; height: number; onOpen: (book: Book) => void }

/** The covers, all alive. */
export function Shelf({ shelf, width, height, onOpen }: Props) {
  const { language, t } = useLanguage();
  const [voiceless, setVoiceless] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<ShelfBook | null>(null);

  useEffect(() => {
    let mounted = true;
    void loadVoices().then(voices => { if (mounted) setVoiceless(voices.length > 0 && !pickVoice(voices, language)); });
    return () => { mounted = false; };
  }, [language]);

  const add = async () => {
    const result = await shelf.add();
    if (result !== 'cancelled') setNotice(t[result]);
  };
  const share = (book: Book) => {
    shelf.share(book).catch(e => {
      console.warn('Could not share', e);
      setNotice(t.shareFailed);
    });
  };
  const titleOf = (book: Book) => inLanguage(book.story.title, language);

  // Two covers should show there is more to the side; one can be larger.
  const roomy = shelf.books.length === 1 ? 0.72 : 0.56;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.bar}>
        <Text accessibilityRole="header" style={styles.brand}>CuentaCuentos</Text>
        <LanguageButton />
        <IconButton icon="plus" label={t.addStory} onPress={add} strong />
        {Platform.OS === 'android' && <IconButton icon="exit" label={t.exit} onPress={() => BackHandler.exitApp()} />}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {shelf.books.map(book => (
          <Cover
            key={book.story.id} book={book} maxWidth={width * roomy} maxHeight={Math.max(130, height - 176)} onPress={() => onOpen(book)}
            onShare={() => share(book)} onRemove={book.builtIn ? undefined : () => setLeaving(book)}
          />
        ))}
      </ScrollView>
      {voiceless && <Text style={styles.note}>{t.noVoice}</Text>}
      {notice && <Dialog message={notice} onDismiss={() => setNotice(null)} choices={[{ label: t.ok, strong: true, onPress: () => setNotice(null) }]} />}
      {leaving && (
        <Dialog
          message={t.removeQuestion(titleOf(leaving))} onDismiss={() => setLeaving(null)}
          choices={[
            { label: t.remove, onPress: () => { void shelf.remove(leaving.story.id); setLeaving(null); } },
            { label: t.cancel, strong: true, onPress: () => setLeaving(null) },
          ]}
        />
      )}
    </View>
  );
}

interface CoverProps { book: ShelfBook; maxWidth: number; maxHeight: number; onPress: () => void; onShare: () => void; onRemove?: () => void }

function Cover({ book, maxWidth, maxHeight, onPress, onShare, onRemove }: CoverProps) {
  const { language: wanted, t } = useLanguage();
  const { story, art } = book;
  const language = storyLanguage(story.languages, wanted);
  const title = inLanguage(story.title, language);
  const subtitle = inLanguage(story.subtitle, language);
  const [, , w, h] = story.cover.rect;
  const scale = Math.min(maxWidth / w, maxHeight / h);
  const [loops] = useState(() => new LoopClocks());
  const [clock] = useState(() => new Animated.Value(0));
  useEffect(() => { loops.start(); return () => loops.stop(); }, [loops]);
  const scene = useMemo(() => {
    const { tracks } = compilePage({ id: 'cover', title: '', panels: [story.cover], beats: [] }, art);
    return { library: art, tracks, clock, loops, language, scale };
  }, [story, art, clock, loops, language, scale]);
  return (
    <View style={{ width: w * scale }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${subtitle}`} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
        <View style={{ height: h * scale }}>
          <SceneProvider value={scene}><PanelView panel={{ ...story.cover, rect: [0, 0, w, h] }} /></SceneProvider>
        </View>
      </Pressable>
      <View style={styles.label}>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={styles.title}>{title}</Text>
          <Text numberOfLines={1} style={styles.subtitle}>{subtitle}</Text>
        </View>
        <IconButton icon="share" label={`${t.share}: ${title}`} size={44} onPress={onShare} />
        {onRemove && <IconButton icon="trash" label={`${t.remove}: ${title}`} size={44} onPress={onRemove} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 12 },
  brand: { flex: 1, fontFamily: fonts.title, fontSize: 34, color: palette.thread },
  row: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 28, paddingHorizontal: 28 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  title: { fontFamily: fonts.title, fontSize: 28, lineHeight: 36, color: palette.onNight },
  subtitle: { fontFamily: fonts.read, fontSize: 16, lineHeight: 24, color: '#CFC3DC' },
  note: { fontFamily: fonts.read, fontSize: 14, lineHeight: 20, color: palette.onNight, textAlign: 'center', paddingBottom: 10, paddingHorizontal: 28 },
});
