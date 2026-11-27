// The screenshot scenes behind ?shot=start|play|hide|escaped. Each one plays the
// real rules forward from a fresh world, steered by a simple autopilot (jump the
// ground obstacles and the dog in time, duck under the flying knives, dive into
// a haystack when a jump would be too late), so the frame is what a real run
// looks like and the same seed always gives the same frame.
//
// The cover is the kitchen: the turkey mid-jump over the glowing oven, a flying
// knife in the air, the farmer close behind. The hide scene catches the farmer
// searching a haystack with a "?" over his hat while the turkey's tail feather
// sticks out of the top.
import { HIDE, OB, STEP } from './config.js';
import { EVENT_CAUGHT, EVENT_ESCAPED } from './world.js';
import {
  SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PLAY, SCREEN_TITLE,
} from './render.js';

const START_SECONDS = 5;
const STEP_LIMIT = 60 * 180;

/** Is this obstacle a ground threat the turkey must jump (or jump the dog)? */
function isGroundThreat(item) {
  return item.kind !== OB.KNIFE_FLY;
}

/**
 * The autopilot: look at the nearest threat ahead. A flying knife means duck
 * while it is close; a ground obstacle or the dog means jump once it is inside
 * the jump window (a quarter of a second of travel away). A jump that would be
 * too late, with a fresh haystack in reach, means dive in and hide instead.
 * It never jumps while airborne, and while hidden it waits the farmer out.
 */
export function autopilot(state, world) {
  const turkey = state.turkey;
  const hide = state.hide;
  if (hide.mode === 'hidden' || hide.mode === 'searching') {
    return { jump: false, duck: false };
  }
  const front = turkey.x + turkey.width;
  let nearest = null;
  let nearestGap = Infinity;
  let nearestDog = null;
  let nearestDogGap = Infinity;
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const item = state.obstacles[index];
    if (!item.active) continue;
    const gap = item.x - front;
    // An obstacle is fully past only when its back edge clears the turkey's
    // back edge, not merely its front: a knife still over the turkey must
    // keep the turkey ducking until it is truly gone.
    if (gap < -(item.width + turkey.width)) continue;
    if (gap < nearestGap) {
      nearestGap = gap;
      nearest = item;
    }
  }
  for (let index = 0; index < state.dogs.length; index += 1) {
    const dog = state.dogs[index];
    if (!dog.active) continue;
    const drawX = world.dogDrawX(dog);
    const gap = drawX - front;
    if (gap < -(dog.width + turkey.width)) continue;
    if (gap < nearestDogGap) {
      nearestDogGap = gap;
      nearestDog = dog;
    }
  }
  // A fresh haystack in reach, with a jump that would be too late: hide.
  if (turkey.onGround && nearest !== null && isGroundThreat(nearest)
    && nearestGap >= 0 && nearestGap < state.speed * 0.15) {
    for (let index = 0; index < state.obstacles.length; index += 1) {
      const item = state.obstacles[index];
      if (!item.active || item.kind !== OB.HIDE_STACK || item.used) continue;
      const stackGap = item.x - front;
      if (stackGap >= -turkey.width && stackGap <= HIDE.reach) {
        return { jump: false, duck: true };
      }
    }
  }
  // The nearest threat decides: the dog is jumped like a ground obstacle.
  let threat = nearest;
  let threatGap = nearestGap;
  if (nearestDog !== null && nearestDogGap < threatGap) {
    threat = nearestDog;
    threatGap = nearestDogGap;
  }
  if (threat === null) return { jump: false, duck: false };
  if (threat.kind === OB.KNIFE_FLY) {
    return { jump: false, duck: threatGap < 320 };
  }
  const jump = turkey.onGround && threatGap > 0 && threatGap < state.speed * 0.2;
  return { jump, duck: false };
}

/** Run the world forward until `stop` says so; returns the events seen. */
function playUntil(world, stop) {
  let events = 0;
  for (let index = 0; index < STEP_LIMIT; index += 1) {
    events = world.step(STEP, autopilot(world.state, world), false);
    if (stop(world.state, events)) break;
    if (events & EVENT_CAUGHT) break;
    if (events & EVENT_ESCAPED) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play, hide or escaped; any other name
 * is start) and return the screen to draw over it and the best distance to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'hide' && name !== 'escaped') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { jump: false, duck: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // The cover: the kitchen, with the glowing oven on screen, the farmer
    // close behind with his knife and the turkey running. The oven is the
    // kitchen's signature; a flying knife or the dog joins the frame when one
    // is passing.
    playUntil(world, (state) => {
      if (state.distanceM < 1750) return false;
      const front = state.turkey.x + state.turkey.width;
      for (const item of state.obstacles) {
        if (!item.active) continue;
        const gap = item.x - front;
        if (item.kind === OB.OVEN && gap >= 100 && gap <= 500) return true;
      }
      return false;
    });
    return { screen: SCREEN_PLAY, best: Math.floor(world.state.distanceM) };
  }
  if (name === 'hide') {
    // The hide: drive with a hide-seeking override — hold Down whenever a fresh
    // haystack is in reach — and stop once the farmer is pacing in front of
    // the haystack, "?" over his hat.
    let events = 0;
    for (let index = 0; index < STEP_LIMIT; index += 1) {
      const state = world.state;
      const front = state.turkey.x + state.turkey.width;
      let controls = autopilot(state, world);
      if (state.hide.mode === 'idle' && state.turkey.onGround) {
        let stackNear = false;
        for (const item of state.obstacles) {
          if (!item.active) continue;
          const gap = item.x - front;
          if (item.kind === OB.HIDE_STACK && !item.used && gap >= -state.turkey.width && gap <= HIDE.reach + 60) stackNear = true;
        }
        if (stackNear) controls = { jump: false, duck: true };
      }
      events = world.step(STEP, controls, false);
      if (state.hide.mode === 'searching') break;
      if (events & EVENT_CAUGHT) break;
      if (events & EVENT_ESCAPED) break;
    }
    return { screen: SCREEN_PLAY, best: Math.floor(world.state.distanceM) };
  }
  const events = playUntil(world, (state, ev) => (ev & EVENT_ESCAPED) !== 0 || (ev & EVENT_CAUGHT) !== 0);
  const escaped = (events & EVENT_ESCAPED) !== 0;
  return { screen: escaped ? SCREEN_ESCAPED : SCREEN_CAUGHT, best: Math.floor(world.state.distanceM) };
}
