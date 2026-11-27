// The game's rules and state, with no drawing and no browser in it: the turkey's
// jump and duck, the scrolling farm, the farmer closing in, obstacles, the farm
// dog, haystack hiding, pickups, stages from farmyard to kitchen, score,
// distance, lives and the escape. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.
//
// v2 changes: the farm dog (barn on), paired flying knives and tighter gaps in
// the kitchen, a faster speed curve, and hiding — while the turkey is tucked in
// a haystack the chase pauses, the farmer searches, and slipping out after he
// gives up pays a sneak bonus while leaving early gets his burst.
import {
  DOG, DOG_POOL, ESCAPE_METRES, FARMER, FIELD, HIDE, KITCHEN, LIVES, OB,
  OBSTACLES, PICKUPS, POOL_SIZE, PX_PER_METRE, SPEED, STAGES, TURKEY,
} from './config.js';
import { createHide } from './hide.js';

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_CAUGHT = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_STAGE = 16;
export const EVENT_HIDE = 32;
export const EVENT_SNEAK = 64;
export const EVENT_SPOTTED = 128;
export const EVENT_BARK = 256;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** The obstacle kinds the run has reached, by distance in metres. */
function availableKinds(distanceM) {
  const kinds = [];
  for (const kind of Object.values(OB)) {
    if (OBSTACLES[kind].from <= distanceM) kinds.push(kind);
  }
  return kinds;
}

export function createWorld(random) {
  const turkey = {
    x: TURKEY.x, y: FIELD.groundY - TURKEY.height, width: TURKEY.width,
    height: TURKEY.height, vy: 0, onGround: true, ducking: false,
    invulnerable: 0, runPhase: 0,
  };
  const obstacles = [];
  const pickups = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    obstacles.push({ active: false, kind: OB.FENCE, x: 0, y: 0, width: 0, height: 0, passed: false, spin: 0, used: false });
    pickups.push({ active: false, kind: 'corn', x: 0, y: 0, size: 0, bob: 0 });
  }
  const dogs = [];
  for (let index = 0; index < DOG_POOL; index += 1) {
    dogs.push({ active: false, x: 0, y: 0, width: DOG.width, height: DOG.height, phase: 0, barked: false });
  }
  const hide = createHide();
  const state = {
    turkey, obstacles, dogs, pickups, hide: hide.state,
    speed: SPEED.start, distancePx: 0, distanceM: 0,
    score: 0, lives: LIVES, stage: 0, farmerGap: FARMER.gapFull, clean: 0,
    spawnPx: 520, dogPx: 4000, pickupStreak: 0, hides: 0,
  };

  function reset() {
    turkey.y = FIELD.groundY - TURKEY.height;
    turkey.height = TURKEY.height;
    turkey.vy = 0;
    turkey.onGround = true;
    turkey.ducking = false;
    turkey.invulnerable = 0;
    turkey.runPhase = 0;
    for (const item of obstacles) { item.active = false; item.used = false; }
    for (const item of pickups) item.active = false;
    for (const item of dogs) { item.active = false; item.barked = false; }
    hide.reset();
    state.speed = SPEED.start;
    state.distancePx = 0;
    state.distanceM = 0;
    state.score = 0;
    state.lives = LIVES;
    state.stage = 0;
    state.farmerGap = FARMER.gapFull;
    state.clean = 0;
    state.spawnPx = 520;
    state.dogPx = 4000;
    state.pickupStreak = 0;
    state.hides = 0;
  }

  function freeObstacle() {
    for (let index = 0; index < obstacles.length; index += 1) {
      if (!obstacles[index].active) return obstacles[index];
    }
    return null;
  }

  function freePickup() {
    for (let index = 0; index < pickups.length; index += 1) {
      if (!pickups[index].active) return pickups[index];
    }
    return null;
  }

  function freeDog() {
    for (let index = 0; index < dogs.length; index += 1) {
      if (!dogs[index].active) return dogs[index];
    }
    return null;
  }

  /** Flying knives come at head height: a standing turkey is hit, a ducking one is safe. */
  function placeObstacle(item, kind, x) {
    const spec = OBSTACLES[kind];
    item.active = true;
    item.kind = kind;
    item.width = spec.width;
    item.height = spec.height;
    item.x = x;
    item.passed = false;
    item.spin = random() * Math.PI * 2;
    item.used = false;
    item.y = kind === OB.KNIFE_FLY ? FIELD.groundY - 58 : FIELD.groundY - spec.height;
  }

  function spawnPickup(kind, x, y) {
    const item = freePickup();
    if (item === null) return;
    item.active = true;
    item.kind = kind;
    item.size = PICKUPS[kind === 'corn' ? 'CORN' : kind === 'pie' ? 'PIE' : 'FEATHER'].size;
    item.x = x;
    item.y = y;
    item.bob = random() * Math.PI * 2;
  }

  /** One obstacle (sometimes a pair, two separate jumps), plus a pickup riding the jump arc over it. */
  function spawnObstacle() {
    const kinds = availableKinds(state.distanceM);
    let kind = kinds[Math.floor(random() * kinds.length)];
    // Haystacks are a resource, not the usual danger: half the time, roll again.
    if (kind === OB.HIDE_STACK && random() < 0.5) {
      const others = kinds.filter((entry) => entry !== OB.HIDE_STACK);
      kind = others[Math.floor(random() * others.length)];
    }
    const first = freeObstacle();
    if (first === null) return;
    const x = FIELD.width + 40;
    placeObstacle(first, kind, x);
    // A second low obstacle far enough behind the first to land between them and
    // jump again; never two ovens, never a second haystack. The spawn gap below
    // is measured from this one.
    let pairSpacing = 0;
    if (kind !== OB.OVEN && kind !== OB.KNIFE_FLY && kind !== OB.HIDE_STACK && random() < 0.3) {
      const second = freeObstacle();
      if (second !== null) {
        const jumpKinds = [OB.FENCE, OB.HAY, OB.PUMPKIN, OB.KNIFE_GROUND];
        pairSpacing = 420 + random() * 60;
        placeObstacle(second, jumpKinds[Math.floor(random() * jumpKinds.length)], x + pairSpacing);
      }
    }
    // In the kitchen the knives sometimes fly in pairs, staggered.
    if (kind === OB.KNIFE_FLY && state.distanceM >= 1700 && random() < KITCHEN.pairChance) {
      const second = freeObstacle();
      if (second !== null) {
        pairSpacing = KITCHEN.pairSpacing;
        placeObstacle(second, OB.KNIFE_FLY, x + pairSpacing);
      }
    }
    // Corn rides the arc over the obstacle; a pie waits on the ground after it.
    if (random() < 0.55) {
      spawnPickup('corn', x + 10, FIELD.groundY - 150);
      spawnPickup('corn', x + 44, FIELD.groundY - 168);
      spawnPickup('corn', x + 78, FIELD.groundY - 150);
    } else if (random() < 0.3) {
      spawnPickup('pie', x + 190, FIELD.groundY - PICKUPS.PIE.size);
    } else if (random() < 0.08) {
      spawnPickup('feather', x + 120, FIELD.groundY - 190);
    }
    // The next obstacle never arrives before the turkey has landed from this jump
    // and had room to jump again: the gap grows with speed, past one jump's travel,
    // and is measured from the last obstacle spawned (the pair's second, if any).
    // In the kitchen the gaps shrink a little: the late game is a gauntlet.
    const jumpTravel = state.speed * 0.84;
    let gap = pairSpacing + jumpTravel + 130 + random() * 260;
    if (state.distanceM >= 1700) gap *= KITCHEN.gapFactor;
    state.spawnPx = gap;
  }

  /** One farm dog, patrolling a stretch of ground ahead. */
  function spawnDog() {
    const dog = freeDog();
    if (dog === null) return null;
    dog.active = true;
    dog.x = FIELD.width + 60;
    dog.y = FIELD.groundY - DOG.height;
    dog.phase = random() * Math.PI * 2;
    dog.barked = false;
    return dog;
  }

  function dogDrawX(dog) {
    return dog.x + Math.sin(dog.phase) * DOG.patrol;
  }

  /**
   * One fixed step. `controls` is { jump, duck }: jump is a one-shot press, duck is held.
   * With `harmless` set (the title screen's backdrop) the farm scrolls but nothing touches
   * the turkey and nothing scores.
   */
  function step(dt, controls, harmless) {
    let events = 0;

    // While the turkey is tucked in a haystack the chase pauses: the farmer walks
    // up and searches, and nothing else moves. The only way out is to wait him
    // out (free, with a sneak bonus) or burst out early (he spots you).
    if (hide.isHidden()) {
      if (controls.jump) {
        const result = hide.leaveEarly();
        if (result === 'spotted') {
          state.farmerGap = FARMER.spotGap;
          events |= EVENT_SPOTTED;
        }
      } else {
        const result = hide.step(dt);
        if (result === 'gave-up') {
          state.farmerGap = FARMER.gapFull;
          state.score += HIDE.sneakBonus;
          state.hides += 1;
          events |= EVENT_SNEAK;
        } else {
          // The farmer eases right up to the haystack while he searches.
          state.farmerGap += (10 - state.farmerGap) * Math.min(1, dt * 4);
        }
        return events;
      }
    }
    if (hide.burstActive()) hide.step(dt);

    state.speed = Math.min(SPEED.max, SPEED.start + state.distanceM * SPEED.perMetre);
    state.distancePx += state.speed * dt;
    state.distanceM = state.distancePx / PX_PER_METRE;
    state.clean += state.speed * dt / PX_PER_METRE;

    const stage = STAGES.reduce((found, entry, index) => (state.distanceM >= entry.from ? index : found), 0);
    if (stage !== state.stage) {
      state.stage = stage;
      events |= EVENT_STAGE;
    }

    // The turkey: jump, gravity, landing, and ducking (ground only).
    if (controls.jump && turkey.onGround) {
      turkey.vy = TURKEY.jumpVelocity;
      turkey.onGround = false;
    }
    turkey.ducking = controls.duck && turkey.onGround;
    turkey.height = turkey.ducking ? TURKEY.duckHeight : TURKEY.height;
    if (!turkey.onGround) {
      turkey.vy += TURKEY.gravity * dt;
      turkey.y += turkey.vy * dt;
      if (turkey.y + turkey.height >= FIELD.groundY) {
        turkey.y = FIELD.groundY - turkey.height;
        turkey.vy = 0;
        turkey.onGround = true;
      }
    } else {
      turkey.y = FIELD.groundY - turkey.height;
    }
    turkey.runPhase += dt * (turkey.onGround ? state.speed / 28 : 0);
    if (turkey.invulnerable > 0) turkey.invulnerable = Math.max(0, turkey.invulnerable - dt);

    // Holding Down near a fresh haystack dives into it instead of ducking.
    if (controls.duck && !harmless) {
      const stack = hide.tryHide(turkey, obstacles, true);
      if (stack !== null) events |= EVENT_HIDE;
    }

    // The farmer eases toward his gap for the lives left; a clean run pushes him back.
    // A spotted burst holds him at the turkey's heels until it runs out.
    const gapTarget = hide.burstActive()
      ? FARMER.spotGap
      : 30 + state.lives * FARMER.gapPerLife + Math.min(35, state.clean * 0.08);
    state.farmerGap += (gapTarget - state.farmerGap) * Math.min(1, dt * 3);

    state.spawnPx -= state.speed * dt;
    if (state.spawnPx <= 0) spawnObstacle();

    // The farm dog, barn stage on: one at a time, a few hundred metres apart.
    state.dogPx -= state.speed * dt;
    if (state.dogPx <= 0 && state.stage >= 2) {
      let anyDog = false;
      for (const item of dogs) if (item.active) anyDog = true;
      if (!anyDog) spawnDog();
      state.dogPx = 5000 + random() * 5000;
    }

    for (let index = 0; index < obstacles.length; index += 1) {
      const item = obstacles[index];
      if (!item.active) continue;
      const drift = item.kind === OB.KNIFE_FLY ? 150 : 0;
      item.x -= (state.speed + drift) * dt;
      item.spin += dt * 9;
      if (item.x + item.width < -20) {
        item.active = false;
        continue;
      }
      if (!item.passed && item.x + item.width < turkey.x) {
        item.passed = true;
        if (!harmless) state.score += 5;
      }
      if (harmless || !overlaps(item, turkey)) continue;
      if (turkey.invulnerable === 0) {
        item.active = false;
        state.lives -= 1;
        state.clean = 0;
        turkey.invulnerable = TURKEY.invulnerable;
        events |= EVENT_HIT;
        if (state.lives === 0) {
          events |= EVENT_CAUGHT;
          return events;
        }
      }
    }

    for (let index = 0; index < dogs.length; index += 1) {
      const dog = dogs[index];
      if (!dog.active) continue;
      dog.x -= state.speed * dt;
      dog.phase += dt * (DOG.patrolSpeed / DOG.patrol);
      const drawX = dogDrawX(dog);
      if (drawX + dog.width < -20) {
        dog.active = false;
        continue;
      }
      if (!dog.barked && drawX < FIELD.width) {
        dog.barked = true;
        if (!harmless) events |= EVENT_BARK;
      }
      if (harmless) continue;
      const box = { x: drawX, y: dog.y, width: dog.width, height: dog.height };
      if (!overlaps(box, turkey)) continue;
      if (turkey.invulnerable === 0) {
        state.lives -= 1;
        state.clean = 0;
        turkey.invulnerable = TURKEY.invulnerable;
        events |= EVENT_HIT;
        if (state.lives === 0) {
          events |= EVENT_CAUGHT;
          return events;
        }
      }
    }

    for (let index = 0; index < pickups.length; index += 1) {
      const item = pickups[index];
      if (!item.active) continue;
      item.x -= state.speed * dt;
      item.bob += dt * 4;
      if (item.x + item.size < -20) {
        item.active = false;
        continue;
      }
      if (harmless) continue;
      const box = { x: item.x, y: item.y, width: item.size, height: item.size };
      if (overlaps(box, turkey)) {
        item.active = false;
        state.score += PICKUPS[item.kind === 'corn' ? 'CORN' : item.kind === 'pie' ? 'PIE' : 'FEATHER'].points;
        events |= EVENT_PICKUP;
      }
    }

    if (!harmless) state.score = Math.max(state.score, Math.floor(state.distanceM));
    if (state.distanceM >= ESCAPE_METRES) events |= EVENT_ESCAPED;
    return events;
  }

  reset();
  return { state, reset, step, dogDrawX };
}
