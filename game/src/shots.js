// The screenshot scenes behind ?shot=title|play|chaos|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot, so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { FIELD, STEP, SHIP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 6;
const PLAY_SECONDS = 13;
const CHAOS_SECONDS = 150;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
/** How far ahead, in seconds, the autopilot checks each way it could move. */
const HORIZON_PLAY = 0.8;
const HORIZON_CHAOS = 0.6;
const HORIZON_END = 0.22;
const DIRECTIONS = [0, -1, 1];
/** Extra room, each side, it keeps between the ship and a rock. */
const MARGIN = 14;

/** Seconds until moving in `direction` runs the ship into a rock or drone; Infinity when it never does. */
function timeToHit(state, direction, horizon) {
  const ship = state.ship;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - ship.width / 2, Math.max(ship.width / 2, ship.x + direction * SHIP.speed * t));
    for (const rock of state.rocks) {
      if (!rock.active) continue;
      const y = rock.y + rock.vy * t;
      if (Math.abs(y - ship.y) < rock.radius + 26 && Math.abs(rock.x - x) < rock.radius + 30 + MARGIN) return t;
    }
    for (const drone of state.drones) {
      if (!drone.active) continue;
      const y = drone.y + drone.vy * t;
      if (Math.abs(y - ship.y) < 46 && Math.abs(drone.x - x) < 50) return t;
    }
  }
  return Infinity;
}

/** Of the safe ways to move, the one toward the lowest core (or the centre); else the one hit last. */
function autopilot(state, horizon) {
  const ship = state.ship;
  let core = null;
  for (const item of state.cores) {
    if (item.active && (core === null || item.y > core.y)) core = item;
  }
  const target = core === null ? FIELD.width / 2 : core.x;
  const wanted = target > ship.x + 10 ? 1 : target < ship.x - 10 ? -1 : 0;
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (const direction of DIRECTIONS) {
    if (bestTime === Infinity) break;
    const time = timeToHit(state, direction, horizon);
    if (time > bestTime) {
      bestTime = time;
      best = direction;
    }
  }
  return best;
}

/** The chaos scene's pilot: it chases cores greedily and dodges only at the last
 *  moment, so rocks pile up on screen the way they do for a real player. */
function greedyPilot(state) {
  const ship = state.ship;
  let core = null;
  for (const item of state.cores) {
    if (item.active && (core === null || item.y > core.y)) core = item;
  }
  const target = core === null ? FIELD.width / 2 : core.x;
  const wanted = target > ship.x + 10 ? 1 : target < ship.x - 10 ? -1 : 0;
  // Dodge only when a hit is imminent.
  let best = wanted;
  let bestTime = timeToHit(state, wanted, 0.35);
  if (bestTime !== Infinity) {
    for (const direction of DIRECTIONS) {
      const time = timeToHit(state, direction, 0.35);
      if (time > bestTime) {
        bestTime = time;
        best = direction;
      }
    }
  }
  return best;
}

/** The end scene's pilot: it chases the nearest rock instead of dodging it, so the
 *  game over arrives the way a reckless player earns it. */
function recklessPilot(state) {
  const ship = state.ship;
  let target = null;
  let bestDist = Infinity;
  for (const rock of state.rocks) {
    if (!rock.active) continue;
    const dist = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (dist < bestDist) { bestDist = dist; target = rock; }
  }
  for (const drone of state.drones) {
    if (!drone.active) continue;
    const dist = Math.hypot(drone.x - ship.x, drone.y - ship.y);
    if (dist < bestDist) { bestDist = dist; target = drone; }
  }
  if (!target) return 0;
  return target.x > ship.x + 8 ? 1 : target.x < ship.x - 8 ? -1 : 0;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. title: the attract mode behind the title screen. play: a mid-game
 * frame. chaos: a later wave, full of rocks, cores and a power-up on screen. end:
 * a reckless pilot, caught out once the rocks speed up.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'title') {
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) world.step(STEP, 0, null, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const seconds = name === 'chaos' ? CHAOS_SECONDS : name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'chaos' ? HORIZON_CHAOS : HORIZON_PLAY;
  let over = false;
  for (let i = 0; i < seconds / STEP; i += 1) {
    const move = name === 'end' ? recklessPilot(world.state)
      : name === 'chaos' ? greedyPilot(world.state)
      : autopilot(world.state, horizon);
    if (world.step(STEP, move, null, false) & EVENT_OVER) {
      over = true;
      break;
    }
    // Chaos stops at the busiest moment it finds, not at a guessed second: a
    // later wave, mid-spawn, with the field full.
    if (name === 'chaos' && world.state.wave >= 3 && world.state.breather <= 0
      && world.state.rocks.length + world.state.drones.length >= 8) break;
  }
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
