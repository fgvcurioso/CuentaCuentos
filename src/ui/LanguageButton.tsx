import { Pressable, Text } from 'react-native';
import { LANGUAGES, useLanguage } from './language';
import { fonts, palette } from './theme';

/** Goes to the next language with each tap. `among` limits it to the languages of a story. */
export function LanguageButton({ among = LANGUAGES }: { among?: readonly string[] }) {
  const { language, choose, t } = useLanguage();
  const options = LANGUAGES.filter(l => among.includes(l));
  if (options.length < 2) return null;
  const next = options[(options.indexOf(language) + 1) % options.length]!;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${t.languageName}. ${t.changeLanguage}`} onPress={() => choose(next)} hitSlop={4}
      style={({ pressed }) => ({
        width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center',
        backgroundColor: palette.nightRaised, opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text allowFontScaling={false} style={{ fontFamily: fonts.title, fontSize: 24, color: palette.onNight }}>{language.toUpperCase()}</Text>
    </Pressable>
  );
}
