import { Pressable } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { palette } from './theme';

const icons = {
  home: 'M4 11 L12 4 L20 11 M6 10 V20 H18 V10',
  play: 'M8 5 L19 12 L8 19 Z',
  pause: 'M8 5 V19 M16 5 V19',
  next: 'M9 5 L16 12 L9 19',
  back: 'M15 5 L8 12 L15 19',
  replay: 'M5 12 A7 7 0 1 0 8 6.3 M8 2.5 V7 H12.5',
  voice: 'M4 10 V14 H8 L13 18 V6 L8 10 Z M16.5 9 Q18.5 12 16.5 15 M19 6.5 Q22.5 12 19 17.5',
  mic: 'M12 3 A3 3 0 0 1 15 6 V11 A3 3 0 0 1 9 11 V6 A3 3 0 0 1 12 3 Z M5.5 11 A6.5 6.5 0 0 0 18.5 11 M12 17.5 V21 M8.5 21 H15.5',
  close: 'M6 6 L18 18 M18 6 L6 18',
  exit: 'M13 4 H5 V20 H13 M10 12 H20 M16 8 L20 12 L16 16',
  plus: 'M12 5 V19 M5 12 H19',
  share: 'M12 15 V3 M7.5 7 L12 3 L16.5 7 M5 12 V20 H19 V12',
  trash: 'M4 7 H20 M9 7 V4 H15 V7 M6 7 L7 20 H17 L18 7',
  read: 'M12 7 Q8 4 3 5 V18 Q8 17 12 20 Q16 17 21 18 V5 Q16 4 12 7 V20',
};
export type IconName = keyof typeof icons;

export function Icon({ name, size = 28, color = palette.onNight }: { name: IconName; size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={icons[name]} fill={name === 'play' ? color : 'none'} stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

interface Props { icon: IconName; label: string; onPress: () => void; disabled?: boolean; strong?: boolean; size?: number }

export function IconButton({ icon, label, onPress, disabled, strong, size = 52 }: Props) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }}
      disabled={disabled} onPress={onPress} hitSlop={4}
      style={({ pressed }) => ({
        width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center',
        backgroundColor: strong ? palette.thread : palette.nightRaised,
        opacity: disabled ? 0.3 : pressed ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={size * 0.54} color={strong ? palette.ink : palette.onNight} />
    </Pressable>
  );
}
