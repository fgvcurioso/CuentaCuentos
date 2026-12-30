import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { EVERY_LANGUAGE, lineId } from '../core/recordings';
import { inLanguage } from '../core/text';
import type { Page, Story } from '../core/types';
import { playFile } from '../player/recorded';
import type { Recordings } from '../shelf/useRecordings';
import { Icon, IconButton } from './IconButton';
import { useLanguage } from './language';
import { fonts, palette } from './theme';

const LONGEST_SECONDS = 30;
const SHORTEST_MS = 300;

/** Speech needs one channel. The meter makes the button answer to the voice. */
const QUALITY = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000, isMeteringEnabled: true };

type Step = 'ready' | 'recording' | 'review' | 'denied' | 'failed';

interface Props {
  story: Story;
  page: Page;
  beat: number;
  language: string;
  recordings: Recordings;
  onBeat: (beat: number) => void;
  /** `changed` is true when the line has a new voice. */
  onClose: (changed: boolean) => void;
}

/** Where a line gets a voice of the family. */
export function VoiceStudio({ story, page, beat, language, recordings, onBeat, onClose }: Props) {
  const { t } = useLanguage();
  const line = page.beats[beat]!;
  const id = lineId(story, page, line);
  const existing = recordings.find(id, language);
  const [step, setStep] = useState<Step>('ready');
  const [take, setTake] = useState<string | null>(null);
  const [everywhere, setEverywhere] = useState(false);
  const [listening, setListening] = useState(false);
  const recorder = useAudioRecorder(QUALITY);
  const { metering, durationMillis } = useAudioRecorderState(recorder, 100);
  const quiet = useRef<() => void>(() => {});
  const busy = useRef(false);

  const hush = useCallback(() => { quiet.current(); quiet.current = () => {}; setListening(false); }, []);
  useEffect(() => () => quiet.current(), []);

  const listen = useCallback((uri: string) => {
    quiet.current();
    setListening(true);
    quiet.current = playFile(uri, () => setListening(false), () => { setListening(false); setStep('failed'); });
  }, []);

  /** Ignores a second tap while the first one is still being handled. */
  const once = async (work: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try { await work(); } catch (e) {
      console.warn('Recording failed', e);
      setStep('failed');
    } finally { busy.current = false; }
  };

  const start = () => once(async () => {
    hush();
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) { setStep('denied'); return; }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    setTake(null);
    setStep('recording');
  });

  const stop = useCallback(() => once(async () => {
    const length = recorder.getStatus().durationMillis;
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (!recorder.uri) { setStep('failed'); return; }
    if (length < SHORTEST_MS) { setStep('ready'); return; }
    setTake(recorder.uri);
    setStep('review');
    listen(recorder.uri);
  }), [recorder, listen]);

  useEffect(() => { if (step === 'recording' && durationMillis >= LONGEST_SECONDS * 1000) void stop(); }, [step, durationMillis, stop]);

  const keep = () => once(async () => {
    if (!take) return;
    hush();
    await recordings.save(id, everywhere ? EVERY_LANGUAGE : language, take);
    onClose(true);
  });

  const remove = () => once(async () => {
    if (!existing) return;
    hush();
    await recordings.remove(existing);
    onClose(true);
  });

  const close = () => once(async () => {
    hush();
    if (step === 'recording') {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    }
    onClose(false);
  });

  const go = (to: number) => {
    hush();
    setTake(null);
    setStep('ready');
    setEverywhere(false);
    onBeat(to);
  };

  const recording = step === 'recording';
  // The meter goes from about -60 (silence) to 0 decibels.
  const loud = recording ? Math.min(1, Math.max(0, ((metering ?? -60) + 50) / 50)) : 0;
  const message = {
    ready: existing ? t.hasVoice : t.tapToRecord,
    recording: t.tapToStop(Math.max(0, LONGEST_SECONDS - Math.floor(durationMillis / 1000))),
    review: t.keepQuestion,
    denied: t.micDenied,
    failed: t.recordFailed,
  }[step];

  return (
    <Modal transparent animationType="fade" onRequestClose={close} supportedOrientations={['landscape']} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.veil}>
        <View style={styles.card}>
          <View style={styles.words}>
            <View style={styles.row}>
              <IconButton icon="back" label={t.previousLine} size={44} disabled={beat === 0 || recording} onPress={() => go(beat - 1)} />
              <Text style={styles.count}>{t.lineOf(beat + 1, page.beats.length)}</Text>
              <IconButton icon="next" label={t.nextLine} size={44} disabled={beat === page.beats.length - 1 || recording} onPress={() => go(beat + 1)} />
            </View>
            <Text style={styles.speaker}>{inLanguage(story.voices[line.speaker]!.name, language)}</Text>
            <Text style={styles.text} numberOfLines={6} adjustsFontSizeToFit>{inLanguage(line.text, language)}</Text>
          </View>

          <View style={styles.controls}>
            <View style={styles.meter}>
              <View style={[styles.glow, { transform: [{ scale: 1 + loud * 0.4 }], opacity: recording ? 0.35 : 0 }]} />
              <Pressable
                accessibilityRole="button" accessibilityLabel={recording ? t.stopRecording : t.record} onPress={recording ? stop : start}
                style={({ pressed }) => [styles.record, pressed && { opacity: 0.75 }]}
              >
                {recording ? <View style={styles.square} /> : <Icon name={step === 'review' ? 'replay' : 'mic'} size={40} color="#FFFFFF" />}
              </Pressable>
            </View>
            <Text style={styles.message} accessibilityLiveRegion="polite">{message}</Text>

            {step === 'denied' && <Choice label={t.openSettings} strong onPress={() => void Linking.openSettings()} />}

            {step === 'review' && take && (
              <>
                <View style={styles.row} accessibilityRole="radiogroup">
                  <Choice radio label={t.onlyHere} on={!everywhere} onPress={() => setEverywhere(false)} />
                  <Choice radio label={t.everyLanguage} on={everywhere} onPress={() => setEverywhere(true)} />
                </View>
                <View style={styles.row}>
                  <Choice label={listening ? t.stopListening : t.listen} onPress={() => (listening ? hush() : listen(take))} />
                  <Choice label={t.keep} strong onPress={keep} />
                </View>
              </>
            )}
            {step === 'ready' && existing && (
              <View style={styles.row}>
                <Choice label={listening ? t.stopListening : t.listen} onPress={() => (listening ? hush() : listen(existing.uri))} />
                <Choice label={t.removeVoice} onPress={remove} />
              </View>
            )}
          </View>

          <View style={styles.close}><IconButton icon="close" label={t.close} size={40} onPress={close} /></View>
        </View>
      </View>
    </Modal>
  );
}

function Choice({ label, onPress, strong, radio, on }: { label: string; onPress: () => void; strong?: boolean; radio?: boolean; on?: boolean }) {
  return (
    <Pressable
      accessibilityRole={radio ? 'radio' : 'button'} accessibilityState={radio ? { checked: !!on } : undefined} onPress={onPress}
      style={({ pressed }) => [
        styles.choice, strong && { backgroundColor: palette.thread, borderColor: palette.thread }, on && { backgroundColor: palette.ink, borderColor: palette.ink },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text style={[styles.choiceText, on && { color: palette.paper }]}>{label}</Text>
    </Pressable>
  );
}

const RED = '#D0402F';
const styles = StyleSheet.create({
  veil: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 12, backgroundColor: 'rgba(20,12,34,0.6)' },
  card: { flexDirection: 'row', width: '100%', maxWidth: 820, minHeight: 300, borderRadius: 20, backgroundColor: palette.paper, padding: 20, gap: 20 },
  words: { flex: 1, gap: 8, justifyContent: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10 },
  count: { fontFamily: fonts.read, fontSize: 16, color: palette.inkSoft, minWidth: 90, textAlign: 'center' },
  speaker: { fontFamily: fonts.title, fontSize: 30, color: palette.inkSoft, textAlign: 'center' },
  text: { fontFamily: fonts.readBold, fontSize: 24, lineHeight: 34, color: palette.ink, textAlign: 'center' },
  controls: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  meter: { width: 124, height: 116, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 88, height: 88, borderRadius: 44, backgroundColor: RED },
  record: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: RED },
  square: { width: 30, height: 30, borderRadius: 6, backgroundColor: '#FFFFFF' },
  message: { fontFamily: fonts.read, fontSize: 17, lineHeight: 25, color: palette.ink, textAlign: 'center' },
  choice: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 22, borderWidth: 2, borderColor: palette.pencil },
  choiceText: { fontFamily: fonts.readBold, fontSize: 16, color: palette.ink },
  close: { position: 'absolute', top: 10, right: 10 },
});
