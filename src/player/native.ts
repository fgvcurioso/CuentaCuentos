import { Platform } from 'react-native';

/** On a phone the animations run outside JavaScript, so they stay smooth while the app is busy. */
export const nativeDriver = Platform.OS !== 'web';
