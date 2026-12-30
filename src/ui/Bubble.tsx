import { useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { STAGE, type Bubble as BubbleData, type Panel } from '../core/types';
import { nativeDriver } from '../player/native';
import { fonts, palette } from './theme';

const TAIL = 44;

/** A comic speech bubble. It may stick out of its panel. */
export function Bubble({ bubble, panel, text, scale: s }: { bubble: BubbleData; panel: Panel; text: string; scale: number }) {
  const grow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(grow, { toValue: 1, friction: 6, tension: 90, useNativeDriver: nativeDriver }).start();
  }, [grow]);
  const tipX = panel.rect[0] + bubble.x;
  const tipY = panel.rect[1] + bubble.y;
  const left = tipX - bubble.width / 2 + (bubble.shift ?? 0);
  return (
    <Animated.View pointerEvents="none" style={{
      position: 'absolute', left: left * s, bottom: (STAGE.height - tipY) * s, width: bubble.width * s,
      opacity: grow, transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
    }}>
      <View style={{
        backgroundColor: '#FFFFFF', borderColor: palette.ink, borderWidth: 6 * s, borderRadius: 44 * s,
        paddingHorizontal: 26 * s, paddingVertical: 14 * s, marginBottom: (TAIL - 6) * s,
      }}>
        <Text allowFontScaling={false} style={{ fontFamily: fonts.readBold, fontSize: 36 * s, lineHeight: 47 * s, color: palette.ink, textAlign: 'center' }}>{text}</Text>
      </View>
      <View style={{ position: 'absolute', bottom: 0, left: (tipX - left - 30) * s }}>
        <Svg width={60 * s} height={(TAIL + 6) * s} viewBox="0 0 60 50">
          <Path d="M8 3 L30 47 L52 3" fill="#FFFFFF" stroke={palette.ink} strokeWidth={6} strokeLinejoin="round" />
          <Path d="M8 2 H52" stroke="#FFFFFF" strokeWidth={8} />
        </Svg>
      </View>
    </Animated.View>
  );
}
