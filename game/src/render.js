// Everything the player sees: the nebula backdrop, the entities, the HUD (score at
// the top, wave at the left, lives at the right) and the title, pause and game-over
// screens. All drawing is vector shapes on one canvas — no image assets at all.
import { FIELD, PALETTE, FONT, LIVES } from './config.js';
import {
  KIND_ROCK_BIG, KIND_ROCK_SMALL, KIND_DRONE, KIND_CORE, KIND_VOLATILE, KIND_POWERUP,
} from './entities.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth || FIELD.width;
    const height = canvas.clientHeight || FIELD.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  }

  function drawBackground(state) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Two soft nebula blobs, drawn as radial gradients.
    const nebula = (x, y, r, color) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    nebula(240, 150, 420, 'rgba(88, 60, 180, 0.35)');
    nebula(1050, 480, 460, 'rgba(16, 90, 140, 0.32)');
    nebula(900, 120, 260, 'rgba(180, 60, 110, 0.18)');
    for (const star of state.stars) {
      const y = (star.y + state.time * star.speed) % FIELD.height;
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.5 + star.twinkle));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#cfe4ff';
      ctx.fillRect(star.x, y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawShip(ship, time) {
    if (ship.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) return;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.tilt * 0.22);
    // Engine flame, flickering.
    const flame = 14 + Math.sin(time * 40) * 5 + ship.thrust * 8;
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.moveTo(-7, 20);
    ctx.lineTo(0, 20 + flame);
    ctx.lineTo(7, 20);
    ctx.closePath();
    ctx.fill();
    // Hull: a swept salvage skiff.
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(20, 12);
    ctx.lineTo(28, 20);
    ctx.lineTo(10, 20);
    ctx.lineTo(0, 12);
    ctx.lineTo(-10, 20);
    ctx.lineTo(-28, 20);
    ctx.lineTo(-20, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.shipTrim;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(8, 4);
    ctx.lineTo(-8, 4);
    ctx.closePath();
    ctx.fill();
    // Cockpit.
    ctx.fillStyle = '#0b2a4a';
    ctx.beginPath();
    ctx.arc(0, -6, 6, 0, Math.PI * 2);
    ctx.fill();
    // Salvage claw.
    ctx.strokeStyle = PALETTE.shipTrim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, 20);
    ctx.lineTo(-18, 28);
    ctx.moveTo(14, 20);
    ctx.lineTo(18, 28);
    ctx.stroke();
    // Shield ring while a shield is up.
    if (ship.shieldUntil > time) {
      ctx.strokeStyle = 'rgba(125, 180, 255, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 40, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRock(rock) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.angle);
    ctx.fillStyle = rock.kind === KIND_ROCK_BIG ? PALETTE.rock : PALETTE.rockDark;
    ctx.beginPath();
    for (let i = 0; i < 9; i += 1) {
      const angle = (i / 9) * Math.PI * 2;
      const r = rock.radius * rock.bumps[i];
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 220, 170, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Craters.
    ctx.fillStyle = 'rgba(60, 40, 22, 0.55)';
    ctx.beginPath();
    ctx.arc(-rock.radius * 0.3, -rock.radius * 0.2, rock.radius * 0.28, 0, Math.PI * 2);
    ctx.arc(rock.radius * 0.35, rock.radius * 0.3, rock.radius * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDrone(drone, time) {
    ctx.save();
    ctx.translate(drone.x, drone.y);
    const blink = 0.6 + 0.4 * Math.sin(time * 8);
    ctx.fillStyle = PALETTE.drone;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(16, 0);
    ctx.lineTo(0, 18);
    ctx.lineTo(-16, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `rgba(255, 240, 240, ${blink})`;
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.drone;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawCore(core, time) {
    const volatile = core.kind === KIND_VOLATILE;
    const pulse = 1 + 0.18 * Math.sin(time * 6 + core.x);
    const fading = core.age > core.lifetime - 2 ? (Math.floor(time * 8) % 2 === 0 ? 0.35 : 1) : 1;
    ctx.save();
    ctx.translate(core.x, core.y);
    ctx.scale(pulse, pulse);
    ctx.globalAlpha = fading;
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = volatile ? PALETTE.volatile : PALETTE.core;
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 14;
    ctx.fillRect(-8, -8, 16, 16);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawPowerup(power, time) {
    const colors = { spread: '#7dff9a', shield: '#7db4ff', magnet: '#e08cff' };
    const letters = { spread: 'S', shield: 'H', magnet: 'M' };
    const bob = Math.sin(time * 4 + power.x) * 3;
    ctx.save();
    ctx.translate(power.x, power.y + bob);
    ctx.fillStyle = colors[power.power];
    ctx.shadowColor = colors[power.power];
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a1024';
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letters[power.power], 0, 1);
    ctx.restore();
  }

  function drawHud(state, screen) {
    // Top bar: wave left, score centre, lives right.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 56);
    ctx.fillStyle = PALETTE.text;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(`WAVE ${state.wave}`, 20, 30);
    ctx.textAlign = 'center';
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(`${state.score}`, FIELD.width / 2, 30);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('SCORE', FIELD.width / 2, 52);
    // Lives as little ships in the top-right corner.
    ctx.textAlign = 'right';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('LIVES', FIELD.width - 20 - state.lives * 34, 30);
    for (let i = 0; i < state.lives; i += 1) {
      const x = FIELD.width - 30 - i * 34;
      ctx.fillStyle = PALETTE.ship;
      ctx.beginPath();
      ctx.moveTo(x, 18);
      ctx.lineTo(x + 10, 38);
      ctx.lineTo(x, 32);
      ctx.lineTo(x - 10, 38);
      ctx.closePath();
      ctx.fill();
    }
    // Combo meter under the score.
    if (state.combo > 1 && screen === SCREEN_PLAY) {
      const width = 120 * (state.comboTimer / 4);
      ctx.fillStyle = 'rgba(255, 217, 74, 0.25)';
      ctx.fillRect(FIELD.width / 2 - 60, 62, 120, 8);
      ctx.fillStyle = PALETTE.core;
      ctx.fillRect(FIELD.width / 2 - 60, 62, Math.max(0, width), 8);
      ctx.textAlign = 'center';
      ctx.font = `bold 18px ${FONT}`;
      ctx.fillStyle = PALETTE.core;
      ctx.fillText(`COMBO x${state.combo}`, FIELD.width / 2, 88);
    }
    // Active power-up timers, bottom-left.
    const ship = state.ship;
    const active = [];
    if (ship.spreadUntil > state.time) active.push(`SPREAD ${Math.ceil(ship.spreadUntil - state.time)}s`);
    if (ship.magnetUntil > state.time) active.push(`MAGNET ${Math.ceil(ship.magnetUntil - state.time)}s`);
    if (ship.shieldUntil > state.time) active.push('SHIELD');
    if (active.length > 0) {
      ctx.textAlign = 'left';
      ctx.font = `bold 16px ${FONT}`;
      ctx.fillStyle = '#7dff9a';
      ctx.fillText(active.join('   '), 20, FIELD.height - 18);
    }
    // Wave breather banner.
    if (state.breather > 0 && screen === SCREEN_PLAY) {
      ctx.textAlign = 'center';
      ctx.font = `bold 44px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(`WAVE ${state.wave} CLEAR`, FIELD.width / 2, FIELD.height / 2 - 30);
      ctx.font = `22px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`Next wave in ${Math.ceil(state.breather)}…`, FIELD.width / 2, FIELD.height / 2 + 12);
    }
  }

  function drawOverlayPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(4, 8, 20, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = `bold 72px ${FONT}`;
    ctx.fillText(title, FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `24px ${FONT}`;
    lines.forEach((line, i) => {
      ctx.fillText(line, FIELD.width / 2, 320 + i * 40);
    });
  }

  function draw(state, screen, best) {
    fit();
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake * 24, (Math.random() - 0.5) * state.shake * 24);
    }
    drawBackground(state);
    for (const bullet of state.bullets) {
      if (!bullet.active) continue;
      ctx.fillStyle = PALETTE.bullet;
      ctx.shadowColor = PALETTE.bullet;
      ctx.shadowBlur = 8;
      ctx.fillRect(bullet.x - 2, bullet.y - 10, 4, 20);
      ctx.shadowBlur = 0;
    }
    for (const core of state.cores) if (core.active) drawCore(core, state.time);
    for (const power of state.powerups) if (power.active) drawPowerup(power, state.time);
    for (const rock of state.rocks) if (rock.active) drawRock(rock);
    for (const drone of state.drones) if (drone.active) drawDrone(drone, state.time);
    if (screen !== SCREEN_OVER) drawShip(state.ship, state.time);
    for (const particle of state.particles) {
      if (!particle.active) continue;
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
    }
    ctx.globalAlpha = 1;
    for (const popup of state.popups) {
      if (!popup.active) continue;
      ctx.globalAlpha = Math.max(0, popup.life / popup.maxLife);
      ctx.fillStyle = popup.color;
      ctx.font = `bold 20px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(popup.text, popup.x, popup.y);
    }
    ctx.globalAlpha = 1;
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255, 80, 80, ${state.flash * 0.5})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (screen !== SCREEN_TITLE) drawHud(state, screen);
    if (screen === SCREEN_TITLE) {
      drawOverlayPanel('NOVA SALVAGE', [
        'Blast the rocks. Grab the cores. Mind the volatiles.',
        'Arrows / A D to fly — or hold the mouse. Fire is automatic.',
        'Volatile cores pay 5x… and call in two fast rocks.',
        `BEST ${best}`,
        'PRESS ENTER OR CLICK TO LAUNCH',
      ], '#5df2ff');
    } else if (screen === SCREEN_PAUSED) {
      drawOverlayPanel('PAUSED', ['Press P to keep flying.', `SCORE ${state.score}`], PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      drawOverlayPanel('GAME OVER', [
        `FINAL SCORE  ${state.score}`,
        `WAVE REACHED  ${state.wave}      CORES SALVAGED  ${state.coresCollected}`,
        `BEST  ${best}`,
        'PRESS ENTER OR CLICK TO FLY AGAIN',
      ], '#ff5d5d');
    }
    ctx.restore();
  }

  return { draw };
}
