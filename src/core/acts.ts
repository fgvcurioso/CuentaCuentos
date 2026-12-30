import type { Ease, Move } from './types';

/** One change of one property. `osc` swings around the current value and returns to it. */
export interface Step {
  target: string;
  prop: 'x' | 'y' | 'rotate' | 'scale' | 'opacity' | 'reveal' | 'face';
  at: number;
  for: number;
  ease: Ease;
  to?: number;
  by?: number;
  osc?: { amount: number; cycles: number };
}

export interface ActContext {
  target: string;
  at: number;
  duration: number;
  move: Move;
  hasPart(part: string): boolean;
}

export type Act = (c: ActContext) => Step[];

const travel = (c: ActContext, ease: Ease): Step[] => {
  const base = { target: c.target, at: c.at, for: c.duration, ease };
  const out: Step[] = [];
  if (c.move.x !== undefined) out.push({ ...base, prop: 'x', to: c.move.x });
  if (c.move.dx !== undefined) out.push({ ...base, prop: 'x', by: c.move.dx });
  if (c.move.y !== undefined) out.push({ ...base, prop: 'y', to: c.move.y });
  if (c.move.dy !== undefined) out.push({ ...base, prop: 'y', by: c.move.dy });
  return out;
};

const swing = (c: ActContext, part: string, amount: number, cycles: number): Step[] =>
  c.hasPart(part)
    ? [{ target: `${c.target}.${part}`, prop: 'rotate', at: c.at, for: c.duration, ease: 'linear', osc: { amount, cycles } }]
    : [];

const stride = (stepSeconds: number, legs: number): Act => c => {
  const cycles = Math.max(1, Math.round(c.duration / stepSeconds));
  return [
    ...travel(c, 'linear'),
    ...swing(c, 'legF', legs, cycles),
    ...swing(c, 'legB', -legs, cycles),
    ...swing(c, 'armB', legs * 0.6, cycles),
    ...swing(c, 'body', 2, cycles),
    { target: c.target, prop: 'rotate', at: c.at, for: c.duration, ease: 'linear', osc: { amount: 1.5, cycles } },
  ];
};

const key = (c: ActContext, target: string, prop: Step['prop'], frames: [from: number, to: number, value: number, ease?: Ease][]): Step[] =>
  frames.map(([from, to, by, ease = 'inOut']) => ({
    target, prop, at: c.at + from * c.duration, for: (to - from) * c.duration, ease, by,
  }));

/**
 * Ready-made actions that stories use by name. To add one, add an entry:
 * nothing else in the app changes. Parts a drawing lacks are skipped.
 */
export const acts: Record<string, Act> = {
  walk: stride(0.8, 24),
  run: stride(0.42, 36),

  jump: c => {
    const h = c.move.amount ?? 120;
    const { y: _y, dy: _dy, ...flat } = c.move;
    return [
      ...travel({ ...c, move: flat }, 'linear'),
      ...key(c, c.target, 'y', [[0, 0.5, -h, 'out'], [0.5, 1, h, 'in']]),
    ];
  },

  shake: c => [{
    target: c.target, prop: 'rotate', at: c.at, for: c.duration, ease: 'linear',
    osc: { amount: c.move.amount ?? 4, cycles: Math.max(1, Math.round(c.duration / 0.18)) },
  }],

  quake: c => [{
    target: c.target, prop: 'y', at: c.at, for: c.duration, ease: 'linear',
    osc: { amount: c.move.amount ?? 14, cycles: Math.max(1, Math.round(c.duration / 0.12)) },
  }],

  nod: c => swing(c, 'head', c.move.amount ?? 7, Math.max(1, Math.round(c.duration / 0.6))),

  wave: c => c.hasPart('armF') ? [
    ...key(c, `${c.target}.armF`, 'rotate', [[0, 0.2, -145], [0.8, 1, 145]]),
    { target: `${c.target}.armF`, prop: 'rotate', at: c.at + 0.2 * c.duration, for: 0.6 * c.duration, ease: 'linear', osc: { amount: 16, cycles: Math.max(1, Math.round(c.duration / 0.7)) } },
  ] : [],

  slash: c => c.hasPart('armF') ? [
    ...key(c, `${c.target}.armF`, 'rotate', [[0, 0.4, -75, 'out'], [0.4, 0.6, 105, 'in'], [0.6, 1, -30]]),
    ...key(c, c.target, 'x', [[0.4, 0.6, c.move.dx ?? 30, 'in'], [0.6, 1, -(c.move.dx ?? 30)]]),
  ] : [],

  fall: c => [
    ...key(c, c.target, 'rotate', [[0, 0.7, c.move.amount ?? -88, 'in']]),
    ...key(c, c.target, 'y', [[0.7, 0.85, -22, 'out'], [0.85, 1, 22, 'in']]),
  ],

  /** Appears with a small bounce. Give the element `scale: 0`. */
  pop: c => [{ target: c.target, prop: 'scale', at: c.at, for: c.duration, ease: 'back', to: c.move.scale ?? 1 }],

  vanish: c => [{ target: c.target, prop: 'opacity', at: c.at, for: c.duration, ease: 'linear', to: 0 }],
};
