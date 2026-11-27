// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between six screens: title, play, paused, caught and escaped
// (plus the title's scrolling backdrop). Sounds fire on the events the world reports,
// and the folk loop plays while a run is going.
//
// ?seed=N fixes the run. ?shot=start|play|hide|escaped (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_BARK, EVENT_CAUGHT, EVENT_ESCAPED, EVENT_HIDE,
  EVENT_HIT, EVENT_PICKUP, EVENT_SNEAK, EVENT_SPOTTED, EVENT_STAGE,
} from './world.js';
import { ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import {
  createRenderer, SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
} from './render.js';
import { createSound } from './sound.js';
import { createMusic } from './music.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();
const music = createMusic(sound);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false, world.dogDrawX);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let muted = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sound.gobble();
    music.start();
    announce('Running. Jump the fences, duck the knives, hide in the haystacks, reach the forest.');
  }

  function endGame(escaped) {
    screen = escaped ? SCREEN_ESCAPED : SCREEN_CAUGHT;
    music.stop();
    const distance = Math.floor(world.state.distanceM);
    if (distance > best) {
      best = distance;
      saveBest(best);
    }
    if (escaped) sound.escaped();
    else sound.caught();
    announce(escaped
      ? `Escaped! Score ${world.state.score}. Best ${best} metres.`
      : `Caught for dinner at ${distance} metres. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions(actions) {
    if (actions & ACTION_MUTE) {
      muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_JUMP && (screen === SCREEN_TITLE || screen === SCREEN_CAUGHT || screen === SCREEN_ESCAPED)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      music.stop();
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_JUMP) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      music.start();
      announce('Running.');
    }
  }

  /** One fixed step. `jump` is a one-shot press, taken once per frame by the caller. */
  function step(jump) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { jump: false, duck: false }, true);
      return;
    }
    const events = world.step(STEP, { jump, duck: input.ducking() }, false);
    if (events & EVENT_PICKUP) sound.pickup();
    if (events & EVENT_HIT) {
      sound.hit();
      if (world.state.lives === 1) sound.spotted();
      announce(world.state.lives === 1 ? 'Hit. The farmer is right behind you!' : `Hit. ${world.state.lives} feathers left.`);
    }
    if (events & EVENT_HIDE) {
      sound.hide();
      announce('Hidden in the haystack. Wait him out...');
    }
    if (events & EVENT_SNEAK) {
      sound.sneak();
      announce('He gave up. Sneaky!');
    }
    if (events & EVENT_SPOTTED) {
      sound.spotted();
      announce('Spotted! Run!');
    }
    if (events & EVENT_BARK) sound.bark();
    if (events & EVENT_STAGE) announce(`Now in the ${['farmyard', 'cornfield', 'barn', 'kitchen'][world.state.stage]}.`);
    if (events & EVENT_ESCAPED) endGame(true);
    else if (events & EVENT_CAUGHT) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // Take the frame's one-shot presses once: handleActions may start the game,
    // and the first step of the frame spends the jump.
    const actions = input.takeActions();
    handleActions(actions);
    let jump = (actions & ACTION_JUMP) !== 0;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(jump);
        jump = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    if (screen === SCREEN_PLAY) music.tick();
    renderer.draw(world.state, screen, best, muted, world.dogDrawX);
  }

  // Leaving the tab pauses a running game rather than letting the farmer catch up unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      music.stop();
      announce('Paused.');
    }
  });

  announce("Gobble's Great Escape. Press Space or click to run.");
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
