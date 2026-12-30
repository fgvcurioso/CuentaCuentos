import { Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { paint } from '../core/art';
import { library } from '../generated/content';
import { palette } from './theme';

const BALL = 34;

/** The thread of the story: a knot for each page, and the ball of yarn on the page that is open. */
export function Thread({ titles, label, current, onSelect }: { titles: string[]; label: (page: number, title: string) => string; current: number; onSelect: (page: number) => void }) {
  return (
    <View style={{ flex: 1, alignSelf: 'stretch', maxHeight: titles.length * 52, marginVertical: 8 }}>
      <View style={{ position: 'absolute', top: 0, bottom: `${100 - ((current + 0.5) / titles.length) * 100}%`, left: '50%', marginLeft: -2, width: 4, borderRadius: 2, backgroundColor: palette.thread }} />
      {titles.map((title, i) => (
        <Pressable
          key={i} onPress={() => onSelect(i)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
          accessibilityRole="button" accessibilityLabel={label(i + 1, title)} accessibilityState={{ selected: i === current }}
        >
          {i === current
            ? <SvgXml xml={paint(library.ovillo!.parts[0]!.xml, library.ovillo!.colors)} width={BALL} height={BALL} />
            : <View style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 3, borderColor: palette.thread, backgroundColor: i < current ? palette.thread : palette.night }} />}
        </Pressable>
      ))}
    </View>
  );
}
