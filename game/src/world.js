// The simulation: one world, stepped in fixed 1/60 s slices. It owns the ship, the
// rocks, drones, cores, bullets, particles and popups, the wave schedule, the score
// and the combo — and reports what happened as event bits so the shell can react
// (sound, announcements) without reading the world's internals.
import {
  FIELD, STEP, SHIP, LIVES, ROCK, DRONE, CORE, POWERUP, WAVE, COMBO, POOL,
} from './config.js';
import {
  KIND_ROCK_BIG, KIND_ROCK_SMALL, KIND_DRONE, KIND_CORE, KIND_VOLATILE, KIND_POWERUP,
  makeShip, makeBullet, makeRock, makeSplitRock, makeDrone, makeCore, makePowerup,
  makePopup, burst,
} from './entities.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE = 4;
export const EVENT_CORE = 8;

export function createWorld(rng, audio) {
  const state = {
    ship: makeShip(),
    bullets: [],
    rocks: [],
    drones: [],
    cores: [],
    powerups: [],
    particles: [],
    popups: [],
    score: 0,
    lives: LIVES,
    wave: 1,
    combo: 1,
    comboTimer: 0,
    coresCollected: 0,
    rocksDestroyed: 0,
    time: 0,
    /** Rocks still to spawn in this wave; 0 means the wave is draining. */
    toSpawn: 0,
    spawnTimer: 0,
    droneTimer: 0,
    breather: 0,
    shake: 0,
    flash: 0,
    /** Stars for the parallax backdrop, fixed per world. */
    stars: Array.from({ length: 110 }, () => ({
      x: rng.range(0, FIELD.width),
      y: rng.range(0, FIELD.height),
      size: rng.range(1, 2.6),
      speed: rng.range(12, 60),
      twinkle: rng.range(0, Math.PI * 2),
    })),
  };

  function reset() {
    state.ship = makeShip();
    state.bullets.length = 0;
    state.rocks.length = 0;
    state.drones.length = 0;
    state.cores.length = 0;
    state.powerups.length = 0;
    state.particles.length = 0;
    state.popups.length = 0;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 1;
    state.comboTimer = 0;
    state.coresCollected = 0;
    state.rocksDestroyed = 0;
    state.time = 0;
    state.toSpawn = WAVE.rocksPerWave;
    state.spawnTimer = 0.4;
    state.droneTimer = 3;
    state.breather = 0;
    state.shake = 0;
    state.flash = 0;
  }

  function addScore(points, x, y, label) {
    state.score += points;
    if (x !== undefined) {
      state.popups.push(makePopup(x, y, `+${points}`, label || '#ffd94a'));
      if (state.popups.length > POOL.popups) state.popups.shift();
    }
  }

  function collectCore(core) {
    const volatile = core.kind === KIND_VOLATILE;
    const base = volatile ? CORE.volatilePoints : CORE.points;
    const points = base * state.combo;
    addScore(points, core.x, core.y, volatile ? '#ff7a3c' : '#ffd94a');
    state.coresCollected += 1;
    state.combo = Math.min(COMBO.max, state.combo + 1);
    state.comboTimer = COMBO.window;
    if (volatile) {
      audio.volatile();
      burst(state.particles, core.x, core.y, rng, 14, '#ff7a3c', 1);
      for (let i = 0; i < 2; i += 1) state.rocks.push(makeRock(rng, state.wave, true));
    } else {
      audio.pickup(state.combo);
    }
  }

  function applyPowerup(power, x, y) {
    const ship = state.ship;
    if (power === 'spread') ship.spreadUntil = state.time + POWERUP.spreadSeconds;
    if (power === 'shield') ship.shieldUntil = state.time + 999;
    if (power === 'magnet') ship.magnetUntil = state.time + POWERUP.magnetSeconds;
    addScore(50, x, y, '#7dff9a');
    state.popups.push(makePopup(x, y - 24, power.toUpperCase() + '!', '#7dff9a'));
    audio.powerup();
  }

  function destroyRock(rock) {
    rock.active = false;
    state.rocksDestroyed += 1;
    const big = rock.kind === KIND_ROCK_BIG;
    addScore(big ? ROCK.bigPoints : ROCK.smallPoints, rock.x, rock.y);
    burst(state.particles, rock.x, rock.y, rng, big ? 18 : 10, '#d8a06a', big ? 1.4 : 1);
    audio.explosion(big);
    if (big) {
      state.rocks.push(makeSplitRock(rock, rng, -1));
      state.rocks.push(makeSplitRock(rock, rng, 1));
    }
    const roll = rng.next();
    if (roll < 0.62) {
      state.cores.push(makeCore(rock.x, rock.y, rng, roll < 0.62 * CORE.volatileChance));
      if (state.cores.length > POOL.cores) state.cores.shift();
    } else if (roll < 0.72) {
      state.powerups.push(makePowerup(rock.x, rock.y, rng));
    }
  }

  function destroyDrone(drone) {
    drone.active = false;
    addScore(DRONE.points, drone.x, drone.y, '#ff5d7a');
    burst(state.particles, drone.x, drone.y, rng, 20, '#ff5d7a', 1.2);
    audio.explosion(false);
    state.cores.push(makeCore(drone.x, drone.y, rng, false));
  }

  function hitShip() {
    const ship = state.ship;
    if (ship.invulnerable > 0 || state.lives <= 0) return 0;
    if (ship.shieldUntil > state.time) {
      ship.shieldUntil = 0;
      ship.invulnerable = 1.2;
      burst(state.particles, ship.x, ship.y, rng, 16, '#7db4ff', 1);
      state.popups.push(makePopup(ship.x, ship.y - 40, 'SHIELD DOWN', '#7db4ff'));
      audio.hit();
      return EVENT_HIT;
    }
    state.lives -= 1;
    state.combo = 1;
    state.comboTimer = 0;
    state.shake = 0.5;
    state.flash = 0.35;
    burst(state.particles, ship.x, ship.y, rng, 26, '#5df2ff', 1.6);
    audio.hit();
    if (state.lives <= 0) return EVENT_HIT | EVENT_OVER;
    ship.invulnerable = SHIP.invulnerable;
    return EVENT_HIT;
  }

  function fire() {
    const ship = state.ship;
    ship.fireCooldown = SHIP.fireInterval;
    const spread = ship.spreadUntil > state.time;
    const offsets = spread ? [-9, 0, 9] : [0];
    for (const dx of offsets) {
      const angle = (dx / 9) * 0.22;
      state.bullets.push(makeBullet(ship.x + dx, ship.y - 26, Math.sin(angle) * SHIP.bulletSpeed));
    }
    if (state.bullets.length > POOL.bullets) state.bullets.splice(0, state.bullets.length - POOL.bullets);
    audio.shoot();
  }

  function stepShip(dt, move, mouseTarget) {
    const ship = state.ship;
    if (mouseTarget !== null && mouseTarget !== undefined) {
      const target = Math.max(ship.width / 2, Math.min(FIELD.width - ship.width / 2, mouseTarget));
      const diff = target - ship.x;
      ship.vx = Math.max(-SHIP.speed, Math.min(SHIP.speed, diff * 14));
    } else {
      ship.vx = move * SHIP.speed;
    }
    ship.x = Math.max(ship.width / 2, Math.min(FIELD.width - ship.width / 2, ship.x + ship.vx * dt));
    ship.tilt = ship.vx / SHIP.speed;
    ship.thrust = Math.abs(ship.vx) > 40 ? 1 : 0;
    if (ship.invulnerable > 0) ship.invulnerable -= dt;
    ship.fireCooldown -= dt;
    if (ship.fireCooldown <= 0) fire();
  }

  function stepSpawns(dt) {
    if (state.breather > 0) {
      state.breather -= dt;
      if (state.breather <= 0) {
        state.wave += 1;
        state.toSpawn = WAVE.rocksPerWave + (state.wave - 1) * WAVE.rocksPerWaveStep;
        state.spawnTimer = 0.4;
        state.droneTimer = 2;
      }
      return;
    }
    if (state.toSpawn > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        state.rocks.push(makeRock(rng, state.wave, false));
        if (state.rocks.length > POOL.rocks) state.rocks.shift();
        state.toSpawn -= 1;
        const interval = Math.max(ROCK.minInterval, ROCK.interval * Math.pow(ROCK.intervalScale, state.wave - 1));
        state.spawnTimer = interval * rng.range(0.6, 1.4);
      }
    }
    if (state.wave >= WAVE.droneFromWave) {
      state.droneTimer -= dt;
      if (state.droneTimer <= 0) {
        state.drones.push(makeDrone(rng, state.wave));
        if (state.drones.length > POOL.drones) state.drones.shift();
        state.droneTimer = DRONE.interval * rng.range(0.8, 1.3);
      }
    }
  }

  function stepEntities(dt) {
    const ship = state.ship;
    for (const bullet of state.bullets) {
      if (!bullet.active) continue;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      if (bullet.y < -20 || bullet.x < -20 || bullet.x > FIELD.width + 20) bullet.active = false;
    }
    for (const rock of state.rocks) {
      if (!rock.active) continue;
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.grace > 0) rock.grace -= dt;
      if (rock.x < rock.radius) { rock.x = rock.radius; rock.vx = Math.abs(rock.vx); }
      if (rock.x > FIELD.width - rock.radius) { rock.x = FIELD.width - rock.radius; rock.vx = -Math.abs(rock.vx); }
      if (rock.y > FIELD.height + 60) rock.active = false;
    }
    for (const drone of state.drones) {
      if (!drone.active) continue;
      const dx = ship.x - drone.x;
      drone.vx = Math.max(-220, Math.min(220, dx * 1.6));
      drone.x += drone.vx * dt;
      drone.y += drone.vy * dt;
      if (drone.y > FIELD.height + 40) drone.active = false;
    }
    for (const core of state.cores) {
      if (!core.active) continue;
      core.age += dt;
      if (ship.magnetUntil > state.time) {
        const dx = ship.x - core.x;
        const dy = ship.y - core.y;
        const dist = Math.hypot(dx, dy) || 1;
        core.vx += (dx / dist) * 900 * dt;
        core.vy += (dy / dist) * 900 * dt;
      }
      core.x += core.vx * dt;
      core.y += core.vy * dt;
      if (core.age > core.lifetime || core.y > FIELD.height + 30) core.active = false;
    }
    for (const power of state.powerups) {
      if (!power.active) continue;
      power.age += dt;
      power.y += power.vy * dt;
      if (power.age > power.lifetime || power.y > FIELD.height + 30) power.active = false;
    }
    for (const particle of state.particles) {
      if (!particle.active) continue;
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.98;
      particle.vy *= 0.98;
      if (particle.life <= 0) particle.active = false;
    }
    for (const popup of state.popups) {
      if (!popup.active) continue;
      popup.life -= dt;
      popup.y -= 34 * dt;
      if (popup.life <= 0) popup.active = false;
    }
  }

  function collide() {
    let events = 0;
    const ship = state.ship;
    const shipR = 24;
    for (const bullet of state.bullets) {
      if (!bullet.active) continue;
      for (const rock of state.rocks) {
        if (!rock.active) continue;
        if (Math.hypot(bullet.x - rock.x, bullet.y - rock.y) < rock.radius + bullet.radius) {
          bullet.active = false;
          destroyRock(rock);
          break;
        }
      }
      if (!bullet.active) continue;
      for (const drone of state.drones) {
        if (!drone.active) continue;
        if (Math.hypot(bullet.x - drone.x, bullet.y - drone.y) < drone.radius + bullet.radius) {
          bullet.active = false;
          destroyDrone(drone);
          break;
        }
      }
    }
    for (const rock of state.rocks) {
      if (!rock.active || rock.grace > 0) continue;
      if (Math.hypot(ship.x - rock.x, ship.y - rock.y) < rock.radius + shipR - 8) {
        destroyRock(rock);
        events |= hitShip();
        if (state.lives <= 0) return events;
      }
    }
    for (const drone of state.drones) {
      if (!drone.active) continue;
      if (Math.hypot(ship.x - drone.x, ship.y - drone.y) < drone.radius + shipR - 6) {
        destroyDrone(drone);
        events |= hitShip();
        if (state.lives <= 0) return events;
      }
    }
    for (const core of state.cores) {
      if (!core.active) continue;
      if (Math.hypot(ship.x - core.x, ship.y - core.y) < core.radius + shipR + 6) {
        core.active = false;
        collectCore(core);
        events |= EVENT_CORE;
      }
    }
    for (const power of state.powerups) {
      if (!power.active) continue;
      if (Math.hypot(ship.x - power.x, ship.y - power.y) < power.radius + shipR + 6) {
        power.active = false;
        applyPowerup(power.power, power.x, power.y);
        events |= EVENT_CORE;
      }
    }
    return events;
  }

  function step(dt, move, mouseTarget, attract) {
    state.time += dt;
    if (state.shake > 0) state.shake -= dt;
    if (state.flash > 0) state.flash -= dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }
    if (attract) {
      // The title screen plays itself: the ship drifts and shoots on its own.
      stepShip(dt, Math.sin(state.time * 0.5) * 0.7, null);
      stepSpawns(dt);
      stepEntities(dt);
      collide();
      state.bullets = state.bullets.filter((e) => e.active);
      state.rocks = state.rocks.filter((e) => e.active);
      state.drones = state.drones.filter((e) => e.active);
      state.cores = state.cores.filter((e) => e.active);
      state.powerups = state.powerups.filter((e) => e.active);
      state.particles = state.particles.filter((e) => e.active);
      state.popups = state.popups.filter((e) => e.active);
      state.lives = LIVES;
      return 0;
    }
    stepShip(dt, move, mouseTarget);
    stepSpawns(dt);
    stepEntities(dt);
    let events = collide();
    // Drop spent entities so the wave-clear check below reads the live ones.
    state.bullets = state.bullets.filter((e) => e.active);
    state.rocks = state.rocks.filter((e) => e.active);
    state.drones = state.drones.filter((e) => e.active);
    state.cores = state.cores.filter((e) => e.active);
    state.powerups = state.powerups.filter((e) => e.active);
    state.particles = state.particles.filter((e) => e.active);
    state.popups = state.popups.filter((e) => e.active);
    if (state.toSpawn === 0 && state.rocks.length === 0 && state.drones.length === 0 && state.breather <= 0) {
      const bonus = 100 * state.wave;
      state.score += bonus;
      state.popups.push(makePopup(FIELD.width / 2, 116, `WAVE ${state.wave} CLEAR  +${bonus}`, '#7dff9a'));
      state.breather = WAVE.breather;
      audio.waveClear();
      events |= EVENT_WAVE;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}

// Re-exported so the shell can step the world without importing config itself.
export { STEP };
