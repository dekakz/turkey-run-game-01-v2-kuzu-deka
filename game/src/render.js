// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Warm autumn art throughout: a dawn sky that deepens
// from farmyard to kitchen, a running turkey with a fanned tail, the farmer
// chasing with his carving knife (and searching the haystacks, "?" over his
// head, when the turkey hides), the farm dog, fences, hay, pumpkins, barrels,
// the glowing oven, flying knives, and a HUD with score, distance, feather
// lives and an escape progress bar. Canvas shapes and text only — no image files.
//
// v2: the tall haystacks you can hide in (a "HIDE ↓" hint floats over a fresh
// one), the dog, the farmer's search bubble, and bigger end screens — the
// caught screen looms the farmer over the oven's glow, the escaped screen
// rains golden feathers over the forest.
import {
  DOG, ESCAPE_METRES, FARMER, FIELD, FONT, LIVES, OB, PALETTE,
  PX_PER_METRE, STAGES, TURKEY,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_CAUGHT = 'caught';
export const SCREEN_ESCAPED = 'escaped';

/** A deterministic hash of a world slot, for decorations that never move. */
function slotHash(slot) {
  let value = (slot * 2654435761) >>> 0;
  value ^= value >>> 13;
  value = Math.imul(value, 0x5bd1e995) >>> 0;
  return ((value ^ (value >>> 15)) >>> 0) / 4294967296;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', baseline = 'alphabetic') {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function circle(x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function rect(x, y, width, height, color) {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
  }

  // ------------------------------------------------------------ scenery ----
  function drawSky(state) {
    const stage = STAGES[state.stage];
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, stage.sky[0]);
    gradient.addColorStop(1, stage.sky[1]);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Low autumn sun and three slow clouds.
    circle(1080, 110, 46, '#fff2c8');
    circle(1080, 110, 34, '#ffe9a0');
    const scroll = state.distancePx * 0.15;
    for (let index = 0; index < 3; index += 1) {
      const cx = (((index * 520 - scroll) % 1400) + 1400) % 1400 - 60;
      const cy = 70 + index * 46;
      context.fillStyle = 'rgba(255, 248, 230, 0.85)';
      context.beginPath();
      context.ellipse(cx, cy, 64, 20, 0, 0, Math.PI * 2);
      context.ellipse(cx + 44, cy + 6, 44, 16, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Far hills and the stage's silhouette: farmhouse, corn rows, barn, kitchen house.
    context.fillStyle = stage.far;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      context.lineTo(x, FIELD.groundY - 60 - 26 * Math.sin((x + state.distancePx * 0.3) * 0.004));
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    const far = state.distancePx * 0.35;
    context.fillStyle = stage.hill;
    if (state.stage === 0) {
      const hx = (((-far) % 1500) + 1500) % 1500 - 120;
      rect(hx, FIELD.groundY - 96, 150, 96, stage.hill);
      context.beginPath();
      context.moveTo(hx - 12, FIELD.groundY - 96);
      context.lineTo(hx + 75, FIELD.groundY - 140);
      context.lineTo(hx + 162, FIELD.groundY - 96);
      context.closePath();
      context.fill();
    } else if (state.stage === 1) {
      for (let index = 0; index < 9; index += 1) {
        const sx = (((index * 150 - far) % 1500) + 1500) % 1500 - 110;
        context.beginPath();
        context.moveTo(sx, FIELD.groundY);
        context.lineTo(sx + 8, FIELD.groundY - 110);
        context.lineTo(sx + 16, FIELD.groundY);
        context.closePath();
        context.fill();
      }
    } else if (state.stage === 2) {
      const bx = (((-far) % 1700) + 1700) % 1700 - 140;
      rect(bx, FIELD.groundY - 110, 190, 110, stage.hill);
      context.beginPath();
      context.moveTo(bx - 10, FIELD.groundY - 110);
      context.lineTo(bx + 95, FIELD.groundY - 158);
      context.lineTo(bx + 200, FIELD.groundY - 110);
      context.closePath();
      context.fill();
      rect(bx + 78, FIELD.groundY - 62, 34, 62, '#3a2410');
    } else {
      const kx = (((-far) % 1700) + 1700) % 1700 - 140;
      rect(kx, FIELD.groundY - 92, 170, 92, stage.hill);
      rect(kx + 128, FIELD.groundY - 140, 22, 48, stage.hill);
      context.fillStyle = 'rgba(120, 110, 100, 0.7)';
      context.beginPath();
      context.ellipse(kx + 139, FIELD.groundY - 158, 16, 10, 0, 0, Math.PI * 2);
      context.ellipse(kx + 152, FIELD.groundY - 172, 20, 12, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawGround(state) {
    rect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY, PALETTE.ground);
    rect(0, FIELD.groundY, FIELD.width, 10, PALETTE.groundTop);
    rect(0, FIELD.groundY - 6, FIELD.width, 6, PALETTE.grass);
    // Grass tufts and pebbles, fixed to the world so they scroll past.
    const startSlot = Math.floor(state.distancePx / 90);
    for (let slot = startSlot; slot < startSlot + 16; slot += 1) {
      const wx = slot * 90 - state.distancePx;
      if (wx < -20 || wx > FIELD.width + 20) continue;
      const hash = slotHash(slot);
      if (hash < 0.45) {
        context.strokeStyle = PALETTE.grass;
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(wx, FIELD.groundY);
        context.lineTo(wx - 4, FIELD.groundY - 12);
        context.moveTo(wx + 4, FIELD.groundY);
        context.lineTo(wx + 8, FIELD.groundY - 10);
        context.stroke();
      } else if (hash < 0.6) {
        circle(wx, FIELD.groundY + 34, 4, '#5a3410');
      } else if (hash < 0.72) {
        circle(wx, FIELD.groundY + 8, 12, '#e8a33c');
        context.fillStyle = '#6b3d20';
        context.fillRect(wx - 2, FIELD.groundY - 4, 4, 6);
      }
    }
  }

  // ------------------------------------------------------------ actors ----
  /** The turkey, drawn at (x, top) with this width and height. `phase` runs its legs. */
  function drawTurkeyAt(x, top, width, height, phase, ducking) {
    const cx = x + width / 2;
    const base = top + height;
    const scale = width / TURKEY.width;
    const legSwing = Math.sin(phase) * 10 * scale;
    // Legs: two, swinging while running; tucked while jumping (phase holds still).
    context.strokeStyle = PALETTE.leg;
    context.lineWidth = 5 * scale;
    context.beginPath();
    context.moveTo(cx - 8 * scale, base - 6 * scale);
    context.lineTo(cx - 8 * scale + legSwing, base + 2);
    context.moveTo(cx + 8 * scale, base - 6 * scale);
    context.lineTo(cx + 8 * scale - legSwing, base + 2);
    context.stroke();
    // Tail fan: five autumn feathers, swaying with the run.
    for (let index = 0; index < 5; index += 1) {
      const angle = -Math.PI / 2 + (index - 2) * 0.42 + Math.sin(phase * 0.7) * 0.05;
      const length = (ducking ? 26 : 44) * scale;
      const tx = cx + Math.cos(angle) * length;
      const ty = base - height * 0.55 + Math.sin(angle) * length;
      context.strokeStyle = PALETTE.tail[index];
      context.lineWidth = 11 * scale;
      context.beginPath();
      context.moveTo(cx, base - height * 0.55);
      context.lineTo(tx, ty);
      context.stroke();
      circle(tx, ty, 5 * scale, PALETTE.tail[index]);
    }
    // Body, wing and head.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(cx, base - height * 0.42, width * 0.36, height * 0.42, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(cx - 4 * scale, base - height * 0.4, width * 0.2, height * 0.26, -0.5, 0, Math.PI * 2);
    context.fill();
    circle(cx + width * 0.26, base - height * 0.78, 13 * scale, PALETTE.head);
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(cx + width * 0.26 + 8 * scale, base - height * 0.8);
    context.lineTo(cx + width * 0.26 + 24 * scale, base - height * 0.74);
    context.lineTo(cx + width * 0.26 + 8 * scale, base - height * 0.68);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.beginPath();
    context.ellipse(cx + width * 0.26 + 4 * scale, base - height * 0.62, 4 * scale, 7 * scale, 0, 0, Math.PI * 2);
    context.fill();
    circle(cx + width * 0.26 + 4 * scale, base - height * 0.82, 2.5 * scale, '#1a1a1a');
  }

  /** The farmer at (x, top) with this width and height, knife raised. `phase` runs his legs. */
  function drawFarmerAt(x, top, width, height, phase) {
    const scale = width / FARMER.width;
    const base = top + height;
    const bob = Math.abs(Math.sin(phase * 1.4)) * 6 * scale;
    const topY = top + bob;
    // Legs pumping.
    const swing = Math.sin(phase * 1.4) * 14 * scale;
    context.strokeStyle = PALETTE.farmerPants;
    context.lineWidth = 9 * scale;
    context.beginPath();
    context.moveTo(x + 28 * scale, base - 52 * scale);
    context.lineTo(x + 28 * scale + swing, base);
    context.moveTo(x + 46 * scale, base - 52 * scale);
    context.lineTo(x + 46 * scale - swing, base);
    context.stroke();
    // Overalls and red shirt.
    rect(x + 16 * scale, topY + 52 * scale, 44 * scale, 56 * scale, PALETTE.farmerPants);
    rect(x + 12 * scale, topY + 34 * scale, 52 * scale, 26 * scale, PALETTE.farmerShirt);
    // Raised arm with the carving knife, glinting.
    context.strokeStyle = PALETTE.farmerSkin;
    context.lineWidth = 8 * scale;
    context.beginPath();
    context.moveTo(x + 58 * scale, topY + 40 * scale);
    context.lineTo(x + 84 * scale, topY + 6 * scale);
    context.stroke();
    context.save();
    context.translate(x + 88 * scale, topY + 2 * scale);
    context.rotate(-0.7);
    rect(0, -6 * scale, 10 * scale, 26 * scale, PALETTE.knifeHandle);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(0, -6 * scale);
    context.lineTo(10 * scale, -6 * scale);
    context.lineTo(5 * scale, -44 * scale);
    context.closePath();
    context.fill();
    context.restore();
    // Head, straw hat, angry brows.
    circle(x + 38 * scale, topY + 20 * scale, 17 * scale, PALETTE.farmerSkin);
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(x + 38 * scale, topY + 8 * scale, 26 * scale, 7 * scale, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.ellipse(x + 38 * scale, topY + 2 * scale, 15 * scale, 9 * scale, 0, Math.PI, 0);
    context.fill();
    context.strokeStyle = '#1a1a1a';
    context.lineWidth = 3 * scale;
    context.beginPath();
    context.moveTo(x + 44 * scale, topY + 16 * scale);
    context.lineTo(x + 52 * scale, topY + 19 * scale);
    context.moveTo(x + 30 * scale, topY + 19 * scale);
    context.lineTo(x + 24 * scale, topY + 16 * scale);
    context.stroke();
    // The net on his back.
    context.strokeStyle = '#d8c8a0';
    context.lineWidth = 2 * scale;
    context.beginPath();
    context.arc(x + 12 * scale, topY + 58 * scale, 14 * scale, 0, Math.PI * 2);
    context.stroke();
  }

  /** The farmer, chasing from the left — or searching a haystack when the turkey hides. */
  function drawFarmer(state) {
    const hide = state.hide;
    if (hide.mode === 'hidden' || hide.mode === 'searching') {
      // He paces in front of the haystack, looking for the turkey.
      const stack = hide.stack;
      const pace = Math.sin(hide.timer * 4) * 26;
      const x = stack !== null ? stack.x - FARMER.width - 14 + pace : state.turkey.x - state.farmerGap - FARMER.width;
      drawFarmerAt(x, FIELD.groundY - FARMER.height, FARMER.width, FARMER.height, state.turkey.runPhase);
      if (hide.mode === 'searching') {
        // A "?" bubble over his hat: he knows the turkey is in there somewhere.
        const bx = x + FARMER.width / 2;
        const by = FIELD.groundY - FARMER.height - 34;
        circle(bx, by, 17, PALETTE.searchBubble);
        text('?', bx, by + 7, 24, '#241708', 'center');
      }
      return;
    }
    const gap = state.farmerGap;
    const x = state.turkey.x - gap - FARMER.width;
    drawFarmerAt(x, FIELD.groundY - FARMER.height, FARMER.width, FARMER.height, state.turkey.runPhase);
    if (state.hide.burst > 0) {
      // A "!" bubble: he spotted the turkey leaving the haystack.
      const bx = x + FARMER.width / 2;
      const by = FIELD.groundY - FARMER.height - 34;
      circle(bx, by, 17, PALETTE.danger);
      text('!', bx, by + 7, 24, '#fff3d6', 'center');
    }
  }

  /** The farm dog: brown, floppy ears, four legs running. */
  function drawDog(dog, drawX) {
    const x = drawX;
    const y = dog.y;
    const width = dog.width;
    const height = dog.height;
    const phase = dog.phase * 2;
    const swing = Math.sin(phase) * 8;
    // Legs.
    context.strokeStyle = PALETTE.dogDark;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x + 16, y + height - 14);
    context.lineTo(x + 16 + swing, y + height);
    context.moveTo(x + width - 16, y + height - 14);
    context.lineTo(x + width - 16 - swing, y + height);
    context.stroke();
    // Body and head.
    context.fillStyle = PALETTE.dogBody;
    context.beginPath();
    context.ellipse(x + width / 2, y + height / 2 + 4, width / 2, height / 2 - 4, 0, 0, Math.PI * 2);
    context.fill();
    circle(x + width - 8, y + 12, 13, PALETTE.dogBody);
    // Floppy ear and snout.
    context.fillStyle = PALETTE.dogEar;
    context.beginPath();
    context.ellipse(x + width - 14, y + 8, 6, 10, 0.4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.dogDark;
    context.beginPath();
    context.ellipse(x + width + 2, y + 16, 7, 5, 0, 0, Math.PI * 2);
    context.fill();
    circle(x + width - 4, y + 8, 2.5, '#1a1a1a');
    // Tail, wagging.
    context.strokeStyle = PALETTE.dogDark;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x + 4, y + 12);
    context.quadraticCurveTo(x - 8, y + 2 + Math.sin(phase * 1.5) * 5, x - 12, y - 6);
    context.stroke();
  }

  // ------------------------------------------------------------ obstacles ----
  function drawObstacle(item) {
    const { x, y, width, height, kind } = item;
    if (kind === OB.FENCE) {
      context.strokeStyle = '#8a5a24';
      context.lineWidth = 6;
      context.beginPath();
      context.moveTo(x, y + 8);
      context.lineTo(x + width, y + 8);
      context.moveTo(x, y + height - 8);
      context.lineTo(x + width, y + height - 8);
      context.stroke();
      rect(x + 4, y, 7, height, '#a06a2e');
      rect(x + width - 11, y, 7, height, '#a06a2e');
    } else if (kind === OB.HAY) {
      context.fillStyle = '#d8a83c';
      context.beginPath();
      context.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#a87e22';
      context.lineWidth = 3;
      for (let line = -1; line <= 1; line += 1) {
        context.beginPath();
        context.ellipse(x + width / 2, y + height / 2, width / 2 - 8, height / 2 - 6 + line * 4, 0, 0, Math.PI * 2);
        context.stroke();
      }
    } else if (kind === OB.HIDE_STACK) {
      // The tall haystack: jump it, or hold Down near it to hide inside.
      // A fresh one carries a "HIDE ↓" hint; a used one is a flattened pile.
      if (item.used) {
        context.fillStyle = PALETTE.haystackDark;
        context.beginPath();
        context.ellipse(x + width / 2, y + height - 8, width / 2, 10, 0, 0, Math.PI * 2);
        context.fill();
        return;
      }
      context.fillStyle = PALETTE.haystack;
      context.beginPath();
      context.moveTo(x, y + height);
      context.lineTo(x + 14, y + 22);
      context.lineTo(x + width / 2, y);
      context.lineTo(x + width - 14, y + 22);
      context.lineTo(x + width, y + height);
      context.closePath();
      context.fill();
      context.strokeStyle = PALETTE.haystackDark;
      context.lineWidth = 3;
      for (let line = 0; line < 3; line += 1) {
        context.beginPath();
        context.moveTo(x + 18 + line * 30, y + height - 8);
        context.lineTo(x + 26 + line * 30, y + 26);
        context.stroke();
      }
      text('HIDE ↓', x + width / 2, y - 12, 16, PALETTE.searchBubble, 'center');
    } else if (kind === OB.PUMPKIN) {
      context.fillStyle = '#e8762a';
      context.beginPath();
      context.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#b85a1a';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x + width / 2, y + 4);
      context.lineTo(x + width / 2, y + height - 4);
      context.stroke();
      rect(x + width / 2 - 3, y - 6, 6, 10, '#5d7a2a');
    } else if (kind === OB.BARREL) {
      context.fillStyle = '#7a4a26';
      context.beginPath();
      context.ellipse(x + width / 2, y + 6, width / 2, 10, 0, 0, Math.PI * 2);
      context.fill();
      rect(x + 2, y + 6, width - 4, height - 12, '#8a5a30');
      context.beginPath();
      context.ellipse(x + width / 2, y + height - 6, width / 2, 10, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#3a2410';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x, y + 18);
      context.lineTo(x + width, y + 18);
      context.moveTo(x, y + height - 18);
      context.lineTo(x + width, y + height - 18);
      context.stroke();
    } else if (kind === OB.OVEN) {
      rect(x, y, width, height, PALETTE.ovenBody);
      rect(x + 6, y + 6, width - 12, 26, '#1a1a1e');
      // Glowing oven door with fire inside.
      context.fillStyle = PALETTE.ovenGlow;
      context.beginPath();
      context.ellipse(x + width / 2, y + height - 34, 26, 20, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffd23c';
      context.beginPath();
      context.ellipse(x + width / 2, y + height - 30, 14, 11, 0, 0, Math.PI * 2);
      context.fill();
      rect(x + width - 18, y - 22, 12, 24, '#3a3a3e');
      context.fillStyle = 'rgba(120, 110, 100, 0.75)';
      context.beginPath();
      context.ellipse(x + width - 12, y - 34, 10, 7, 0, 0, Math.PI * 2);
      context.ellipse(x + width - 4, y - 46, 13, 9, 0, 0, Math.PI * 2);
      context.fill();
      text('HOT', x + width / 2, y + 24, 16, '#fff3d6', 'center');
    } else if (kind === OB.KNIFE_GROUND) {
      context.save();
      context.translate(x + width / 2, y + height);
      context.rotate(-0.5);
      rect(-5, -26, 10, 26, PALETTE.knifeHandle);
      context.fillStyle = PALETTE.knife;
      context.beginPath();
      context.moveTo(-7, -26);
      context.lineTo(7, -26);
      context.lineTo(0, -62);
      context.closePath();
      context.fill();
      context.restore();
    } else if (kind === OB.KNIFE_FLY) {
      context.save();
      context.translate(x + width / 2, y + height / 2);
      context.rotate(item.spin);
      rect(-5, -4, 22, 8, PALETTE.knifeHandle);
      context.fillStyle = PALETTE.knife;
      context.beginPath();
      context.moveTo(17, -7);
      context.lineTo(44, 0);
      context.lineTo(17, 7);
      context.closePath();
      context.fill();
      context.restore();
    }
  }

  function drawPickup(item) {
    const bobY = Math.sin(item.bob) * 4;
    const cx = item.x + item.size / 2;
    const cy = item.y + item.size / 2 + bobY;
    if (item.kind === 'corn') {
      context.fillStyle = PALETTE.corn;
      context.beginPath();
      context.ellipse(cx, cy, item.size / 3, item.size / 2, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#c89a1e';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(cx, cy - item.size / 2 + 4);
      context.lineTo(cx, cy + item.size / 2 - 4);
      context.stroke();
    } else if (item.kind === 'pie') {
      context.fillStyle = PALETTE.pie;
      context.beginPath();
      context.moveTo(cx - item.size / 2, cy + item.size / 3);
      context.lineTo(cx + item.size / 2, cy + item.size / 3);
      context.lineTo(cx, cy - item.size / 2);
      context.closePath();
      context.fill();
      context.fillStyle = '#f7e3b0';
      context.beginPath();
      context.ellipse(cx, cy + item.size / 3 - 2, item.size / 2 - 2, 5, 0, 0, Math.PI * 2);
      context.fill();
    } else {
      context.strokeStyle = PALETTE.feather;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(cx, cy + 10);
      context.quadraticCurveTo(cx + 10, cy - 6, cx, cy - 12);
      context.stroke();
      circle(cx, cy - 12, 3, PALETTE.feather);
    }
  }

  // ------------------------------------------------------------ HUD ----
  function drawHud(state, muted) {
    text(`SCORE ${state.score}`, 24, 34, 28, PALETTE.text);
    const stage = STAGES[state.stage];
    text(`${Math.floor(state.distanceM)}m  ·  ${stage.name}`, FIELD.width / 2, 34, 28, PALETTE.text, 'center');
    // Feather lives, right: filled gold feathers, dimmed when spent.
    text('LIVES', FIELD.width - 24 - LIVES * 30, 34, 28, PALETTE.text, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      const lx = FIELD.width - 24 - (LIVES - life) * 30 + 12;
      context.fillStyle = life < state.lives ? PALETTE.feather : '#5a4a30';
      context.beginPath();
      context.ellipse(lx + 4, 32, 5, 11, 0.4, 0, Math.PI * 2);
      context.fill();
    }
    // Escape progress: barn to forest, turkey marker ahead, farmer behind.
    const barY = 56;
    const barX0 = 60;
    const barX1 = FIELD.width - 60;
    context.strokeStyle = 'rgba(255, 243, 214, 0.6)';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(barX0, barY);
    context.lineTo(barX1, barY);
    context.stroke();
    // Barn at the start of the bar, pine forest at the end.
    rect(barX0 - 20, barY - 8, 14, 12, '#8a5a24');
    context.fillStyle = '#a0522d';
    context.beginPath();
    context.moveTo(barX0 - 22, barY - 8);
    context.lineTo(barX0 - 13, barY - 16);
    context.lineTo(barX0 - 4, barY - 8);
    context.closePath();
    context.fill();
    context.fillStyle = '#3d6b2a';
    context.beginPath();
    context.moveTo(barX1 + 6, barY - 16);
    context.lineTo(barX1 + 14, barY + 2);
    context.lineTo(barX1 - 2, barY + 2);
    context.closePath();
    context.fill();
    context.fillStyle = '#3d6b2a';
    context.beginPath();
    context.moveTo(barX1 + 6, barY - 22);
    context.lineTo(barX1 + 12, barY - 8);
    context.lineTo(barX1, barY - 8);
    context.closePath();
    context.fill();
    const progress = Math.min(1, state.distanceM / ESCAPE_METRES);
    const farmerProgress = Math.max(0, (state.distancePx - state.farmerGap) / (ESCAPE_METRES * PX_PER_METRE));
    circle(barX0 + farmerProgress * (barX1 - barX0), barY, 6, PALETTE.danger);
    circle(barX0 + progress * (barX1 - barX0), barY, 7, PALETTE.good);
    if (muted) text('MUTED (M)', FIELD.width - 24, 92, 18, PALETTE.muted, 'right');
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 130 + lines.length * 34 + 60;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 4;
    context.strokeRect(x, y, width, height);
    text(title, FIELD.width / 2, y + 64, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 118 + index * 34, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 24, PALETTE.corn, 'center');
  }

  /** Golden feathers raining over the forest on the escaped screen. */
  function drawConfetti() {
    for (let index = 0; index < 26; index += 1) {
      const hash = slotHash(index + 500);
      const x = 60 + hash * (FIELD.width - 120);
      const y = 40 + slotHash(index + 900) * 420;
      context.strokeStyle = index % 3 === 0 ? PALETTE.feather : '#e8a33c';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x, y);
      context.quadraticCurveTo(x + 10, y - 8, x, y - 16);
      context.stroke();
      circle(x, y - 16, 3, PALETTE.feather);
    }
  }

  /** Paint one frame: the farm, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, muted, dogDrawX) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawGround(state);
    for (const item of state.pickups) if (item.active) drawPickup(item);
    for (const item of state.obstacles) if (item.active) drawObstacle(item);
    for (const dog of state.dogs) {
      if (!dog.active) continue;
      drawDog(dog, dogDrawX(dog));
    }
    drawFarmer(state);
    const turkey = state.turkey;
    const hidden = state.hide.mode === 'hidden' || state.hide.mode === 'searching';
    // While hidden the turkey is inside the haystack: only a tail feather sticks out.
    if (hidden && state.hide.stack !== null) {
      const stack = state.hide.stack;
      const cx = stack.x + stack.width / 2;
      context.strokeStyle = PALETTE.tail[2];
      context.lineWidth = 9;
      context.beginPath();
      context.moveTo(cx, stack.y + 30);
      context.lineTo(cx - 6, stack.y + 2);
      context.stroke();
      circle(cx - 6, stack.y + 2, 4, PALETTE.tail[2]);
    } else if (turkey.invulnerable === 0 || Math.floor(turkey.invulnerable * 10) % 2 === 1) {
      // Blink while invulnerable after a hit: hidden on every other tenth of a second.
      drawTurkeyAt(turkey.x, turkey.y, turkey.width, turkey.height, turkey.runPhase, turkey.ducking);
    }
    if (screen === SCREEN_TITLE) {
      context.fillStyle = 'rgba(20, 12, 4, 0.35)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawTurkeyAt(FIELD.width / 2 - 70, 44, 140, 115, 1.2, false);
      drawPanel(
        "GOBBLE'S GREAT ESCAPE",
        ['The farmer wants dinner. You ARE the dinner.', 'Jump fences, hay, the oven. Duck the knives.', 'Hold ↓ by a tall haystack to hide — wait him out!', 'Dodge the farm dog. Grab corn and pie.', 'Reach the forest: 2500m.', 'Space / ↑ / click: jump · ↓: duck or hide · P: pause', `Best escape: ${best}m`],
        'Press Space or click to run for your life',
        PALETTE.panelEdge,
      );
      return;
    }
    drawHud(state, muted);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The farmer is catching his breath too.'], 'Press P to keep running');
    } else if (screen === SCREEN_CAUGHT) {
      // The farmer looms over the oven's glow behind the panel.
      context.fillStyle = 'rgba(20, 8, 2, 0.45)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawFarmerAt(96, FIELD.groundY - 260, 150, 240, 1.2);
      context.fillStyle = PALETTE.ovenGlow;
      context.beginPath();
      context.ellipse(1080, FIELD.groundY - 40, 90, 50, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffd23c';
      context.beginPath();
      context.ellipse(1080, FIELD.groundY - 34, 50, 28, 0, 0, Math.PI * 2);
      context.fill();
      drawPanel(
        'CAUGHT FOR DINNER',
        [`The farmer got you at ${Math.floor(state.distanceM)}m.`, `Score ${state.score}   ·   Best escape ${best}m   ·   Hides ${state.hides}`],
        'Press Space or click to run again',
        PALETTE.danger,
      );
    } else if (screen === SCREEN_ESCAPED) {
      // Forest green over the farm, golden feathers raining down.
      context.fillStyle = 'rgba(20, 60, 20, 0.4)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawConfetti();
      drawTurkeyAt(FIELD.width - 260, FIELD.groundY - 150, 130, 110, 1.2, false);
      drawPanel(
        'ESCAPED!',
        ['You made it to the forest. You are free!', `Score ${state.score}   ·   Best escape ${best}m   ·   Hides ${state.hides}`],
        'Press Space or click to run again',
        PALETTE.good,
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
