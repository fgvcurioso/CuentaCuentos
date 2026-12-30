import { Animated, Easing } from 'react-native';
import type { Loop } from '../core/types';
import { nativeDriver } from './native';

/** One repeating clock per period, shared by everything that moves at that pace. */
export class LoopClocks {
  private clocks = new Map<number, Animated.Value>();
  private running: Animated.CompositeAnimation[] = [];

  get(period: number): Animated.Value {
    let clock = this.clocks.get(period);
    if (!clock) this.clocks.set(period, (clock = new Animated.Value(0)));
    return clock;
  }

  start() {
    this.running = [...this.clocks].map(([period, clock]) =>
      Animated.loop(Animated.timing(clock, {
        toValue: 1, duration: period * 1000, easing: Easing.linear, useNativeDriver: nativeDriver, isInteraction: false,
      })));
    this.running.forEach(a => a.start());
  }

  stop() {
    this.running.forEach(a => a.stop());
    this.running = [];
  }
}

const SAMPLES = 16;

export function loopFrames(loop: Loop): { input: number[]; output: number[] } {
  const rest = loop.prop === 'scaleY' || loop.prop === 'opacity' ? 1 : 0;
  const phase = loop.phase ?? 0;
  if (loop.wave === 'blink') {
    const middle = Math.min(0.96, Math.max(0.04, phase));
    return { input: [0, middle - 0.02, middle, middle + 0.02, 1], output: [rest, rest, rest - loop.amount, rest, rest] };
  }
  const input = Array.from({ length: SAMPLES + 1 }, (_, i) => i / SAMPLES);
  return { input, output: input.map(t => rest + loop.amount * Math.sin(2 * Math.PI * (t + phase))) };
}
