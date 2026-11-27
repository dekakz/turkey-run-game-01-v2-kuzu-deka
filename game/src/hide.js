// Hiding in the tall haystacks, and the farmer's answer to it: he walks up,
// searches, and either gives up or catches the turkey slipping out too soon.
// One job only: the hide state machine. The world owns the haystacks and the
// farmer's gap; this module decides when the turkey is hidden, when the farmer
// is searching, and when he spots an early exit.
//
// Modes:
//   idle      — no hide in progress.
//   hidden    — the turkey just dove in; the farmer walks up to the haystack.
//   searching — the farmer paces in front of the haystack, looking ("?").
//   spotted   — the turkey left while the farmer was looking: he bursts forward.
//
// While hidden or searching the world holds still (the chase pauses): hiding
// trades distance for safety. Slipping out after the search ends is free and
// pays a sneak bonus; slipping out during the search gets the farmer's burst.

import { FARMER, HIDE, OB } from './config.js';

export const HIDE_IDLE = 'idle';
export const HIDE_HIDDEN = 'hidden';
export const HIDE_SEARCHING = 'searching';
export const HIDE_SPOTTED = 'spotted';

export function createHide() {
  const state = {
    mode: HIDE_IDLE,
    timer: 0,
    stack: null,
    burst: 0,
  };

  function reset() {
    state.mode = HIDE_IDLE;
    state.timer = 0;
    state.stack = null;
    state.burst = 0;
  }

  /** Whether the turkey is tucked inside a haystack right now. */
  function isHidden() {
    return state.mode === HIDE_HIDDEN || state.mode === HIDE_SEARCHING;
  }

  /** Whether the farmer is pacing and looking. */
  function isSearching() {
    return state.mode === HIDE_SEARCHING;
  }

  /** Whether the farmer is bursting forward after spotting the turkey. */
  function burstActive() {
    return state.burst > 0;
  }

  /**
   * Try to dive into a haystack. `stacks` is the world's obstacle pool; the
   * turkey must be on the ground, holding Down, with a fresh haystack's front
   * within reach ahead of it. Returns the haystack, or null.
   */
  function tryHide(turkey, stacks, duckHeld) {
    if (!duckHeld || !turkey.onGround || state.mode !== HIDE_IDLE) return null;
    const front = turkey.x + turkey.width;
    for (let index = 0; index < stacks.length; index += 1) {
      const item = stacks[index];
      if (!item.active || item.kind !== OB.HIDE_STACK || item.used) continue;
      const gap = item.x - front;
      if (gap >= -turkey.width && gap <= HIDE.reach) {
        state.mode = HIDE_HIDDEN;
        state.timer = 0;
        state.stack = item;
        return item;
      }
    }
    return null;
  }

  /**
   * Leave the haystack early (a jump while hidden). If the farmer is still
   * looking, he spots the turkey and bursts; if he already gave up, the exit
   * is clean. Returns 'spotted' or 'clean', or null when not hidden.
   */
  function leaveEarly() {
    if (!isHidden()) return null;
    const spotted = state.mode === HIDE_SEARCHING;
    const stack = state.stack;
    state.mode = HIDE_IDLE;
    state.stack = null;
    state.timer = 0;
    if (spotted) {
      state.burst = FARMER.spotTime;
      return 'spotted';
    }
    if (stack !== null) stack.used = true;
    return 'clean';
  }

  /**
   * Advance the hide clock by one step. Returns 'gave-up' when the farmer's
   * search ends and the turkey slips out free (with the sneak bonus), or null.
   * The world calls this every step and pauses the scroll while hidden.
   */
  function step(dt) {
    if (state.mode === HIDE_HIDDEN) {
      state.timer += dt;
      if (state.timer >= HIDE.approachTime) {
        state.mode = HIDE_SEARCHING;
        state.timer = 0;
      }
      return null;
    }
    if (state.mode === HIDE_SEARCHING) {
      state.timer += dt;
      if (state.timer >= HIDE.searchTime) {
        const stack = state.stack;
        if (stack !== null) stack.used = true;
        state.mode = HIDE_IDLE;
        state.stack = null;
        state.timer = 0;
        return 'gave-up';
      }
      return null;
    }
    if (state.burst > 0) state.burst = Math.max(0, state.burst - dt);
    return null;
  }

  return { state, reset, isHidden, isSearching, burstActive, tryHide, leaveEarly, step };
}
