// NOVA SALVAGE — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  width: 56,
  height: 44,
  speed: 620,
  /** Seconds of flashing invulnerability after a hit. */
  invulnerable: 2.0,
  /** Seconds between shots. */
  fireInterval: 0.16,
  bulletSpeed: 780,
};

export const LIVES = 3;

/** Asteroids: big ones split into two small ones when shot. */
export const ROCK = {
  bigRadius: 34,
  smallRadius: 17,
  /** Base fall speed, plus this per wave. */
  speed: 110,
  speedPerWave: 16,
  speedJitter: 70,
  /** Seconds between spawns at wave 1; shrinks each wave. */
  interval: 0.9,
  intervalScale: 0.9,
  minInterval: 0.28,
  /** Points for destroying one. */
  bigPoints: 25,
  smallPoints: 40,
};

/** Seeker drones appear from wave 3: they drift toward the ship and are worth more. */
export const DRONE = {
  radius: 20,
  speed: 150,
  speedPerWave: 10,
  interval: 2.4,
  points: 100,
};

/** Salvage cores: the pickups. A core is worth its points times the combo multiplier. */
export const CORE = {
  radius: 13,
  fallSpeed: 130,
  points: 10,
  /** A volatile core pays 5x but calls in two fast rocks when collected. */
  volatilePoints: 50,
  volatileChance: 0.22,
  /** Seconds a core may sit before it fades out. */
  lifetime: 9,
};

/** Power-ups dropped by destroyed rocks. */
export const POWERUP = {
  radius: 16,
  fallSpeed: 110,
  /** Seconds a power-up lasts once collected. */
  spreadSeconds: 12,
  magnetSeconds: 10,
};

/** How many rocks a wave must spawn before it can clear. */
export const WAVE = {
  rocksPerWave: 14,
  rocksPerWaveStep: 4,
  /** Seconds between waves, showing the wave banner. */
  breather: 3,
  droneFromWave: 3,
};

/** Combo: each core collected within this window of the last raises the multiplier. */
export const COMBO = { window: 4, max: 8 };

/** Pool caps so the world never grows without bound. */
export const POOL = { rocks: 48, bullets: 64, cores: 40, particles: 240, popups: 24, drones: 12 };

export const PALETTE = {
  backdrop: '#070a18',
  nebulaA: '#1b1040',
  nebulaB: '#0a2a4a',
  ship: '#5df2ff',
  shipTrim: '#ffb347',
  rock: '#b08968',
  rockDark: '#6e5138',
  drone: '#ff5d7a',
  core: '#ffd94a',
  volatile: '#ff7a3c',
  bullet: '#aefcff',
  spread: '#7dff9a',
  shield: '#7db4ff',
  magnet: '#e08cff',
  text: '#eef4ff',
  muted: '#93a0bd',
  danger: '#ff5d5d',
  panel: 'rgba(10, 16, 36, 0.72)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'nova-salvage.best';
