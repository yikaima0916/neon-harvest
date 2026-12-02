export const WIDTH = 960;
export const HEIGHT = 540;
export const STEP = 1 / 60;
export const TAU = Math.PI * 2;
export const ARENA = { left: 32, right: 928, top: 100, bottom: 500 };
export const ORBITS = {
  x: 692, y: 354, angle: -0.33,
  radii: Array.from({ length: 14 }, (_, i) => [63 + i * 22, 30 + i * 12]),
};
export const GOLDEN_ORBIT = {
  ring: 4, first: 27, period: 30, duration: 8, warning: 3,
  killScore: 100, killCharge: 4, emberScore: 25, emberCharge: 3,
};
export const PLAYER = {
  speed: 272, radius: 8, lives: 3, maxLives: 5, invulnerable: 2,
  fireInterval: 0.127, shotSpeed: 690, shotRadius: 3,
};

export const COLORS = {
  void: '#090a1d', paper: '#effaff', muted: '#a2acc8', cyan: '#6affed',
  gold: '#ffce62', pink: '#ff4daa', orange: '#ff944a', violet: '#ae86ff', red: '#ff546c',
};

export const ENEMIES = {
  drifter: { color: COLORS.pink, radius: 14, speed: 76, hp: 1, score: 100, drops: 2 },
  darter: { color: COLORS.orange, radius: 14, speed: 100, burst: 335, hp: 1, score: 175, drops: 3 },
  spinner: { color: COLORS.violet, radius: 17, speed: 105, hp: 2, score: 250, drops: 3, orbSpeed: 145 },
  sovereign: { color: '#c6a2ff', radius: 25, speed: 100, hp: 2, shield: 3, score: 1000, drops: 22, orbSpeed: 150 },
  splitter: { color: COLORS.red, radius: 18, speed: 83, hp: 2, score: 325, drops: 4 },
  shard: { color: COLORS.red, radius: 8, speed: 180, hp: 1, score: 75, drops: 1 },
};

export const SCORING = {
  comboSeconds: 3, comboPerLevel: 2, maxCombo: 8, emberLife: 4.1, emberScore: 40,
  emberAttract: 68, emberCollect: 26, graze: 25, grazeMargin: 15,
  novaPerEmber: 4, fullNova: 100, hitStop: 0.03,
};

export const WAVES = {
  breather: 1.65, firstBanner: 1.05, arrival: 0.44,
  firstGroup: 2, firstSpawnDistance: 300, firstSpawnInterval: 0.8,
  bonusInterval: 5, sovereignWave: 5, speedGrowth: 0.073, maxSpeedScale: 1.75,
};

export function waveBudget(wave) {
  return 8 + wave * 5 + Math.floor(wave / 5) * 3;
}
