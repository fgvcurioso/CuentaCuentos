import { Andika_400Regular } from '@expo-google-fonts/andika/400Regular';
import { Andika_700Bold } from '@expo-google-fonts/andika/700Bold';
import { LondrinaSolid_400Regular } from '@expo-google-fonts/londrina-solid/400Regular';
import { useFonts } from 'expo-font';
import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Book } from './core/types';
import { useShelf } from './shelf/useShelf';
import { LanguageProvider } from './ui/language';
import { Reader } from './ui/Reader';
import { Shelf } from './ui/Shelf';
import { palette } from './ui/theme';

export default function App() {
  const [loaded, error] = useFonts({ Andika_400Regular, Andika_700Bold, LondrinaSolid_400Regular });
  return (
    <SafeAreaProvider style={{ backgroundColor: palette.night }}>
      <StatusBar hidden />
      <NavigationBar hidden />
      {(loaded || error) && <LanguageProvider><Screens /></LanguageProvider>}
    </SafeAreaProvider>
  );
}

function Screens() {
  const window = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const shelf = useShelf();
  const [open, setOpen] = useState<Book | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const width = window.width - inset.left - inset.right;
  const height = window.height - inset.top - inset.bottom;
  return (
    <View style={{ flex: 1, paddingLeft: inset.left, paddingRight: inset.right, paddingTop: inset.top, paddingBottom: inset.bottom }}>
      {open ? <Reader book={open} width={width} height={height} onClose={close} /> : <Shelf shelf={shelf} width={width} height={height} onOpen={setOpen} />}
    </View>
  );
}
