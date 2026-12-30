import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts, palette } from './theme';

export interface Choice { label: string; onPress: () => void; strong?: boolean }

export function Dialog({ message, choices, onDismiss }: { message: string; choices: Choice[]; onDismiss: () => void }) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onDismiss} supportedOrientations={['landscape']} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.veil}>
        <View style={styles.card} accessibilityRole="alert">
          <Text style={styles.message}>{message}</Text>
          <View style={styles.choices}>
            {choices.map(c => (
              <Pressable
                key={c.label} accessibilityRole="button" onPress={c.onPress}
                style={({ pressed }) => [styles.choice, c.strong && { backgroundColor: palette.thread, borderColor: palette.thread }, pressed && { opacity: 0.7 }]}
              >
                <Text style={styles.label}>{c.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  veil: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(20,12,34,0.7)' },
  card: { maxWidth: 460, borderRadius: 18, padding: 24, gap: 20, backgroundColor: palette.paper },
  message: { fontFamily: fonts.read, fontSize: 19, lineHeight: 28, color: palette.ink },
  choices: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 12 },
  choice: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 20, borderRadius: 24, borderWidth: 2, borderColor: palette.pencil },
  label: { fontFamily: fonts.readBold, fontSize: 17, color: palette.ink },
});
