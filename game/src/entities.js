// Entity factories: every moving thing in the game is a plain object made here,
// so the world can spawn, update and draw each kind in one place.
import { FIELD, ROCK, DRONE, CORE, POWERUP } from './config.js';

export const KIND_ROCK_BIG = 'rock-big';
export const KIND_ROCK_SMALL = 'rock-small';
export const KIND_DRONE = 'drone';
export const KIND_CORE = 'core';
export const KIND_VOLATILE = 'volatile';
export const KIND_POWERUP = 'powerup';

export function makeShip() {
  return {
    x: FIELD.width / 2,
    y: FIELD.height - 84,
    vx: 0,
    width: 56,
    height: 44,
    invulnerable: 0,
    fireCooldown: 0,
    spreadUntil: 0,
    shieldUntil: 0,
    magnetUntil: 0,
    tilt: 0,
    thrust: 0,
  };
}

export function makeBullet(x, y, vx) {
  return { x, y, vx, vy: -780, radius: 4, active: true };
}

export function makeRock(rng, wave, fast) {
  const big = rng.next() < 0.62;
  const speed = (ROCK.speed + wave * ROCK.speedPerWave + rng.range(0, ROCK.speedJitter)) * (fast ? 1.7 : 1);
  return {
    kind: big ? KIND_ROCK_BIG : KIND_ROCK_SMALL,
    x: rng.range(40, FIELD.width - 40),
    y: -50,
    vx: rng.range(-40, 40),
    vy: speed,
    radius: big ? ROCK.bigRadius : ROCK.smallRadius,
    spin: rng.range(-1.6, 1.6),
    angle: rng.range(0, Math.PI * 2),
    /** Seconds a fresh rock cannot hit the ship (covers split rocks). */
    grace: 0,
    bumps: Array.from({ length: 9 }, () => rng.range(0.78, 1.18)),
    active: true,
  };
}

export function makeSplitRock(parent, rng, side) {
  return {
    kind: KIND_ROCK_SMALL,
    x: parent.x,
    y: parent.y,
    vx: side * rng.range(60, 160),
    vy: parent.vy * 0.9,
    radius: ROCK.smallRadius,
    spin: rng.range(-2.4, 2.4),
    angle: rng.range(0, Math.PI * 2),
    grace: 0.6,
    bumps: Array.from({ length: 9 }, () => rng.range(0.78, 1.18)),
    active: true,
  };
}

export function makeDrone(rng, wave) {
  const fromLeft = rng.next() < 0.5;
  return {
    kind: KIND_DRONE,
    x: fromLeft ? -30 : FIELD.width + 30,
    y: rng.range(60, 240),
    vx: 0,
    vy: DRONE.speed + wave * DRONE.speedPerWave,
    radius: DRONE.radius,
    spin: 0,
    angle: 0,
    bumps: [],
    active: true,
  };
}

export function makeCore(x, y, rng, volatile) {
  return {
    kind: volatile ? KIND_VOLATILE : KIND_CORE,
    x,
    y,
    vx: rng.range(-30, 30),
    vy: CORE.fallSpeed,
    radius: CORE.radius,
    age: 0,
    lifetime: CORE.lifetime,
    active: true,
  };
}

export function makePowerup(x, y, rng) {
  return {
    kind: KIND_POWERUP,
    x,
    y,
    vx: 0,
    vy: POWERUP.fallSpeed,
    radius: POWERUP.radius,
    /** spread, shield or magnet, rolled at spawn. */
    power: rng.pick(['spread', 'shield', 'magnet']),
    age: 0,
    lifetime: CORE.lifetime,
    active: true,
  };
}

export function makeParticle(x, y, vx, vy, life, size, color) {
  return { x, y, vx, vy, life, maxLife: life, size, color, active: true };
}

export function makePopup(x, y, text, color) {
  return { x, y, text, color, life: 1.1, maxLife: 1.1, active: true };
}

/** A burst of sparks at (x, y); count and spread scale with the blast. */
export function burst(particles, x, y, rng, count, color, power) {
  for (let i = 0; i < count; i += 1) {
    const angle = rng.range(0, Math.PI * 2);
    const speed = rng.range(40, 260) * power;
    particles.push(makeParticle(
      x, y,
      Math.cos(angle) * speed, Math.sin(angle) * speed,
      rng.range(0.35, 0.9), rng.range(2, 5), color,
    ));
  }
}
