// ============================================================================
// input.js — keyboard, mouse, gamepad and touch (virtual joystick + buttons)
// ============================================================================
'use strict';

const Input = (() => {
  const held = new Set();
  const pressedQ = new Set();
  const keys = new Set();
  const BIND = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    KeyJ: 'attack', Space: 'dash', KeyK: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'interact', Enter: 'interact',
    Digit1: 'potion', KeyH: 'potion', KeyQ: 'skill1', KeyR: 'skill2', KeyF: 'skill3',
    KeyI: 'inventory', Tab: 'inventory', KeyL: 'quests', KeyC: 'character', KeyM: 'map', Escape: 'pause', KeyP: 'pause',
  };
  const state = { mouse: { x: 0, y: 0, t: -99, inside: false }, touch: false, joy: { active: false, id: null, bx: 0, by: 0, x: 0, y: 0 }, gp: null };
  let canvas = null;

  function press(a) { if (!held.has(a)) pressedQ.add(a); held.add(a); }
  function release(a) { held.delete(a); }

  function init(cv) {
    canvas = cv;
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const a = BIND[e.code];
      if (a) { if (!e.repeat) press(a); keys.add(e.code); if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); }
      if (state.touch || Game.isTouch) { state.touch = false; Game.isTouch = false; document.body.classList.remove('touch'); }
    });
    window.addEventListener('keyup', (e) => {
      const a = BIND[e.code];
      keys.delete(e.code);
      if (a) {
        // only release if no other key bound to the same action is held
        const still = [...keys].some((k) => BIND[k] === a);
        if (!still) release(a);
      }
    });
    window.addEventListener('blur', () => { held.clear(); keys.clear(); });
    cv.addEventListener('mousemove', (e) => { updateMouse(e); });
    cv.addEventListener('mousedown', (e) => {
      updateMouse(e);
      state.touch = false;
      if (e.button === 0) press('attack');
      if (e.button === 2) press('dash');
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) release('attack'); if (e.button === 2) release('dash'); });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('mouseleave', () => { state.mouse.inside = false; });
    setupTouch();
  }
  function updateMouse(e) {
    const r = canvas.getBoundingClientRect();
    state.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    state.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    state.mouse.t = performance.now();
    state.mouse.inside = true;
  }

  // ----------------------------------------------------------------- touch
  function setupTouch() {
    const zone = document.getElementById('joyzone');
    const base = document.getElementById('joybase'), knob = document.getElementById('joyknob');
    const R = 46;
    const J = state.joy;
    const start = (t) => {
      J.active = true; J.id = t.identifier; J.bx = t.clientX; J.by = t.clientY; J.x = 0; J.y = 0;
      base.style.left = t.clientX + 'px'; base.style.top = t.clientY + 'px'; base.classList.add('on');
      knob.style.transform = 'translate(-50%,-50%)';
    };
    const move = (t) => {
      let dx = t.clientX - J.bx, dy = t.clientY - J.by;
      const d = Math.hypot(dx, dy);
      if (d > R) { // drag the base along
        J.bx += (dx / d) * (d - R); J.by += (dy / d) * (d - R);
        base.style.left = J.bx + 'px'; base.style.top = J.by + 'px';
        dx = t.clientX - J.bx; dy = t.clientY - J.by;
      }
      J.x = dx / R; J.y = dy / R;
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    };
    const end = () => { J.active = false; J.id = null; J.x = 0; J.y = 0; base.classList.remove('on'); };
    zone.addEventListener('touchstart', (e) => {
      e.preventDefault(); state.touch = true; Game.isTouch = true; document.body.classList.add('touch');
      if (J.active) return;
      start(e.changedTouches[0]);
    }, { passive: false });
    zone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) if (t.identifier === J.id) move(t);
    }, { passive: false });
    const endH = (e) => { for (const t of e.changedTouches) if (t.identifier === J.id) end(); };
    zone.addEventListener('touchend', endH); zone.addEventListener('touchcancel', endH);
    // action buttons
    document.querySelectorAll('[data-act]').forEach((btn) => {
      const a = btn.dataset.act;
      const down = (e) => { e.preventDefault(); e.stopPropagation(); state.touch = true; Game.isTouch = true; document.body.classList.add('touch'); press(a); btn.classList.add('down'); };
      const up = (e) => { e.preventDefault(); release(a); btn.classList.remove('down'); };
      btn.addEventListener('touchstart', down, { passive: false });
      btn.addEventListener('touchend', up, { passive: false });
      btn.addEventListener('touchcancel', up, { passive: false });
      btn.addEventListener('mousedown', (e) => { if (!state.touch) { press(a); btn.classList.add('down'); } });
      btn.addEventListener('mouseup', () => { release(a); btn.classList.remove('down'); });
      btn.addEventListener('mouseleave', () => { if (!state.touch) { release(a); btn.classList.remove('down'); } });
    });
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) { Game.isTouch = true; document.body.classList.add('touch'); }
  }

  // --------------------------------------------------------------- gamepad
  const GPMAP = { 0: 'attack', 1: 'dash', 2: 'interact', 3: 'potion', 4: 'skill1', 5: 'skill2', 7: 'skill3', 6: 'skill3', 9: 'pause', 8: 'inventory', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
  const gpPrev = {};
  function pollGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    for (const p of pads) if (p && p.connected) { gp = p; break; }
    state.gp = gp;
    if (!gp) return;
    for (const b in GPMAP) {
      const on = gp.buttons[b] && gp.buttons[b].pressed;
      const a = GPMAP[b];
      if (on && !gpPrev[b]) { press(a); state.touch = false; }
      if (!on && gpPrev[b]) release(a);
      gpPrev[b] = on;
    }
  }

  function moveVec() {
    let x = 0, y = 0;
    if (held.has('left')) x -= 1; if (held.has('right')) x += 1;
    if (held.has('up')) y -= 1; if (held.has('down')) y += 1;
    if (x || y) { const m = Math.hypot(x, y); return [x / m, y / m]; }
    if (state.joy.active) { const m = Math.hypot(state.joy.x, state.joy.y); if (m > 0.18) return m > 1 ? [state.joy.x / m, state.joy.y / m] : [state.joy.x, state.joy.y]; }
    if (state.gp) { const ax = state.gp.axes[0] || 0, ay = state.gp.axes[1] || 0; if (Math.hypot(ax, ay) > 0.22) return [ax, ay]; }
    return [0, 0];
  }
  function aimFromMouse() { return !state.touch && state.mouse.inside && performance.now() - state.mouse.t < 2500 && !state.gp; }
  function mouseWorldDir(p) {
    const cam = FX.cam;
    const px = isoX(p.x, p.y) - cam.x, py = isoY(p.x, p.y, p.gz + 10) - cam.y;
    const dx = state.mouse.x - px, dy = state.mouse.y - py;
    if (Math.hypot(dx, dy) < 4) return null;
    const w = screenToWorld(dx, dy);
    return Math.atan2(w[1], w[0]);
  }
  const consumed = new Set();
  function pressed(a) { if (pressedQ.has(a) && !consumed.has(a)) { consumed.add(a); return true; } return false; }
  function peek(a) { return pressedQ.has(a) && !consumed.has(a); }
  function endFrame() { pressedQ.clear(); consumed.clear(); }
  function clearAll() { held.clear(); pressedQ.clear(); keys.clear(); }

  return { init, state, moveVec, held: (a) => held.has(a), pressed, peek, endFrame, pollGamepad, aimFromMouse, mouseWorldDir, clearAll, press, release };
})();
