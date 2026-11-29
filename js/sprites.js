// ============================================================================
// sprites.js — procedural character & creature sprites (cached frames)
// All characters are drawn facing RIGHT; the renderer mirrors for left.
// view: 'f' = 3/4 front (facing down-right), 'b' = 3/4 back (facing up-right)
// ============================================================================
'use strict';

const Sprites = (() => {
  const OUT = '#170e22';
  const cache = new Map();
  const CW = 40, CH = 48, AX = 20, AY = 44; // humanoid frame canvas + feet anchor

  const DEFAULT_LOOK = {
    species: 'human', skin: '#f2c49b', hair: '#6a3a1e', hairStyle: 'short', eyes: '#1a1022',
    top: '#3a6ad0', topTrim: '#ffd34a', arms: null, legs: '#5a4030', boots: '#3a2418', gloves: null,
    helm: null, helmCol: '#9aa0b8', helmTrim: '#ffd34a', cape: null, apron: null, hat: null, hatCol: '#c42a2a',
    beard: null, plate: false, belt: '#4a2a14', paint: false, size: 1,
  };

  function normLook(look) {
    if (look._n) return look._n;
    const n = Object.assign({}, DEFAULT_LOOK, look);
    delete n._n; delete n._key;
    look._n = n;
    look._key = JSON.stringify(n);
    return n;
  }

  // ------------------------------------------------------------ humanoid
  // anim: 'idle' | 'walk' | 'atk' | 'hurt' | 'dash' | 'dead' | 'cast' | 'sit'
  function drawHumanoid(ctx, L, view, anim, frame) {
    const ox = AX, oy = AY;
    const R = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(ox + x, oy + y, w, h); };
    const gob = L.species === 'goblin';
    const back = view === 'b';
    const skinD = U.shade(L.skin, -0.25), skinL = U.shade(L.skin, 0.15);
    const topD = U.shade(L.top, -0.3), topL = U.shade(L.top, 0.2);
    const armCol = L.arms || L.top, armD = U.shade(armCol, -0.3);
    const legD = U.shade(L.legs, -0.3);
    const hairD = U.shade(L.hair, -0.3), hairL = U.shade(L.hair, 0.2);

    if (anim === 'dead') {
      // lying down
      R(-8, -4, 16, 4, L.top); R(-8, -4, 16, 1, topL); R(5, -6, 6, 6, L.skin); R(5, -6, 6, 2, L.hair);
      R(-12, -3, 4, 3, L.legs); R(8, -4, 1, 1, '#1a1022');
      return;
    }

    let bob = 0, legA = 0, legB = 0, liftA = 0, liftB = 0, armA = 0, armB = 0, lean = 0;
    if (anim === 'walk') {
      const f = frame % 4;
      bob = f % 2 === 1 ? -1 : 0;
      if (f === 1) { legA = -1; legB = 1; liftB = 1; armA = 1; armB = -1; }
      if (f === 3) { legA = 1; legB = -1; liftA = 1; armA = -1; armB = 1; }
    } else if (anim === 'idle') {
      bob = frame % 2 === 1 ? 0 : 0;
      if (frame % 2 === 1) { armA = 0; }
    } else if (anim === 'dash') { lean = 1; legA = -2; legB = 2; liftA = 1; }
    else if (anim === 'hurt') { lean = -1; }
    else if (anim === 'atk') { lean = frame === 0 ? -1 : 1; legA = -1; legB = 1; }
    else if (anim === 'sit') { bob = 3; }

    const legH = gob ? 4 : 6;
    const torsoH = gob ? 5 : 7;
    const torsoW = gob ? 6 : 7;
    const headW = gob ? 9 : 8, headH = gob ? 8 : 8;
    const tx0 = gob ? -3 : -3;
    const torsoTop = -legH - torsoH + bob;
    const headTop = torsoTop - headH + (gob ? 1 : 0);
    const breath = anim === 'idle' && frame % 2 === 1 ? 1 : 0;

    // cape behind (front view)
    if (L.cape && !back) {
      const capeD = U.shade(L.cape, -0.3);
      R(tx0 - 2 + lean, torsoTop + 1, 2, torsoH + legH - 2, capeD);
      R(tx0 - 1 + lean, torsoTop + torsoH, 2, 3, capeD);
    }
    // legs
    if (anim !== 'sit') {
      const lx = gob ? -2 : -2;
      R(lx + legA + (back ? 1 : 0), -legH + 0 - liftA, 2, legH - 1, back ? L.legs : legD);
      R(lx + legA + (back ? 1 : 0), -2 - liftA, 2, 2, L.boots);
      R(lx + 3 + legB, -legH - liftB, 2, legH - 1, back ? legD : L.legs);
      R(lx + 3 + legB, -2 - liftB, 3, 2, L.boots);
      R(lx + 3 + legB + 2, -2 - liftB, 1, 1, U.shade(L.boots, 0.25));
    } else {
      R(-2, -legH + 3, 6, 2, L.legs); R(3, -3, 2, 3, L.boots);
    }
    // back arm (far side)
    const armTop = torsoTop + 1;
    if (!back && anim === 'cheer') R(tx0 - 1 + lean, armTop - 4, 1, 4, armD), R(tx0 - 1 + lean, armTop - 5, 1, 1, L.gloves || skinD);
    else if (!back) R(tx0 - 1 + lean, armTop + armB + breath, 1, torsoH - 2, armD), R(tx0 - 1 + lean, armTop + torsoH - 2 + armB + breath, 1, 1, L.gloves || skinD);
    // torso
    const tx = tx0 + lean;
    R(tx, torsoTop + breath, torsoW, torsoH - breath, L.top);
    R(tx, torsoTop + breath, torsoW, 1, topL);
    R(tx + torsoW - 1, torsoTop + breath, 1, torsoH - breath, topD);
    if (!back) {
      R(tx + 1, torsoTop + breath, 1, torsoH - breath, topL);
      if (L.topTrim) { R(tx + 2, torsoTop + breath, 3, 1, L.topTrim); }
      if (L.plate) { R(tx + 2, torsoTop + 2 + breath, 2, 2, topL); R(tx - 1, torsoTop + breath, 2, 2, topL); R(tx + torsoW - 1, torsoTop + breath, 2, 2, L.top); }
    } else {
      R(tx + 1, torsoTop + 1 + breath, torsoW - 2, 1, topD);
      if (L.plate) { R(tx - 1, torsoTop + breath, 2, 2, topL); R(tx + torsoW - 1, torsoTop + breath, 2, 2, topL); }
    }
    if (L.hollow) {
      R(tx + 1, torsoTop + 2 + breath, 1, 2, '#c43ac4'); R(tx + 2, torsoTop + 3 + breath, 1, 1, '#ff6ae0'); R(tx + torsoW - 3, torsoTop + 1 + breath, 1, 3, '#c43ac4');
    }
    if (L.bones && !L.plate) {
      const ribD = U.shade(L.top, -0.45);
      for (let r = 1; r < torsoH - 1; r += 2) R(tx + 1, torsoTop + r + breath, torsoW - 2, 1, ribD);
      R(tx + Math.floor(torsoW / 2), torsoTop + breath, 1, torsoH - 1, U.shade(L.top, 0.15));
    }
    // belt
    R(tx, -legH - 1 + bob, torsoW, 1, L.belt);
    if (!back) R(tx + 3, -legH - 1 + bob, 1, 1, '#ffd34a');
    // apron
    if (L.apron && !back) { R(tx + 1, torsoTop + 2 + breath, torsoW - 1, torsoH - 2, L.apron); R(tx + 1, -legH - 1 + bob, torsoW - 1, 3, L.apron); R(tx + 1, -legH + 2 + bob, torsoW - 1, 1, U.shade(L.apron, -0.2)); }
    // cape on back
    if (L.cape && back) {
      const capeD = U.shade(L.cape, -0.25);
      R(tx - 1, torsoTop + breath, torsoW + 2, torsoH + legH - 2, L.cape);
      R(tx - 1, torsoTop + torsoH + legH - 3, torsoW + 2, 1, capeD);
      R(tx + torsoW, torsoTop + breath, 1, torsoH + legH - 2, capeD);
    }
    // front arm
    const fax = tx + torsoW;
    if (anim === 'cheer') {
      R(fax, armTop - 4, 1 + (gob ? 0 : 1), 4, back ? armD : armCol);
      R(fax, armTop - 5, 2, 1, L.gloves || L.skin);
    } else if (anim !== 'atk') {
      R(fax, armTop + armA + breath, 1 + (gob ? 0 : 1), torsoH - 2, back ? armD : armCol);
      R(fax, armTop + torsoH - 2 + armA + breath, 2, 1, L.gloves || L.skin);
    } else {
      // arm extended forward/up
      if (frame === 0) { R(fax - 1, armTop - 2, 2, 3, armCol); R(fax - 1, armTop - 3, 2, 1, L.gloves || L.skin); }
      else { R(fax, armTop + 1, 3, 2, armCol); R(fax + 3, armTop + 1, 1, 2, L.gloves || L.skin); }
    }
    if (back && anim === 'cheer') { R(tx0 - 1 + lean, armTop - 4, 1, 4, armCol); R(tx0 - 1 + lean, armTop - 5, 1, 1, L.gloves || L.skin); }
    else if (back) { R(tx0 - 1 + lean, armTop + armB + breath, 1, torsoH - 2, armCol); R(tx0 - 1 + lean, armTop + torsoH - 2 + armB + breath, 1, 1, L.gloves || L.skin); }

    // head
    const hx = (gob ? -4 : -4) + lean, hy = headTop + breath * 0;
    if (gob) {
      // ears
      const earC = L.skin, earD = skinD;
      if (!back) {
        R(hx - 3, hy + 2, 3, 1, earD); R(hx - 4, hy + 1, 2, 1, earD); R(hx - 5, hy, 1, 1, earD);
        R(hx + headW, hy + 2, 3, 2, earC); R(hx + headW + 2, hy + 1, 2, 1, earC); R(hx + headW + 3, hy, 1, 1, earC); R(hx + headW, hy + 3, 2, 1, earD);
      } else {
        R(hx - 3, hy + 2, 3, 2, earC); R(hx - 4, hy + 1, 2, 1, earC); R(hx - 5, hy, 1, 1, earC);
        R(hx + headW, hy + 2, 3, 2, earC); R(hx + headW + 2, hy + 1, 2, 1, earC); R(hx + headW + 3, hy, 1, 1, earC);
      }
    }
    R(hx + 1, hy, headW - 2, headH, L.skin);
    R(hx, hy + 1, headW, headH - 2, L.skin);
    R(hx + headW - 1, hy + 1, 1, headH - 2, skinD);
    R(hx + 1, hy + headH - 1, headW - 2, 1, skinD);
    if (!back && L.bones) {
      // skull: dark sockets with glowing pupils, nasal hole, teeth
      R(hx + 3, hy + 3, 2, 2, '#1a1022'); R(hx + 6, hy + 3, 2, 2, '#1a1022');
      R(hx + 3, hy + 4, 1, 1, L.eyes); R(hx + 6, hy + 4, 1, 1, L.eyes);
      R(hx + 5, hy + 5, 1, 1, '#3a2a3a');
      R(hx + 3, hy + 6, 5, 1, '#3a2a3a'); R(hx + 4, hy + 6, 1, 1, '#fffbe8'); R(hx + 6, hy + 6, 1, 1, '#fffbe8');
      R(hx + 2, hy + 1, 2, 1, '#fffbe8');
    } else if (!back) {
      // face
      if (gob) {
        R(hx + 4, hy + 3, 2, 2, L.eyes === '#1a1022' ? '#ffe066' : L.eyes); R(hx + 5, hy + 4, 1, 1, '#1a1022');
        R(hx + 7, hy + 3, 1, 2, '#ffe066'); R(hx + 7, hy + 4, 1, 1, '#1a1022');
        R(hx + headW, hy + 4, 2, 2, L.skin); R(hx + headW + 1, hy + 5, 1, 1, skinD); // nose
        R(hx + 4, hy + 6, 3, 1, '#3a1010'); R(hx + 5, hy + 6, 1, 1, '#ffffff');
        if (L.paint) { R(hx + 3, hy + 3, 5, 1, '#d02a2a'); R(hx + 2, hy + 5, 2, 1, '#d02a2a'); }
      } else {
        R(hx + 4, hy + 4, 1, 2, L.eyes); R(hx + 6, hy + 4, 1, 2, L.eyes);
        R(hx + 4, hy + 4, 1, 1, '#ffffff');
        R(hx + 3, hy + 6, 1, 1, U.shade(L.skin, -0.12));
        R(hx + 7, hy + 6, 1, 1, '#e88a8a');
      }
      // hair
      if (L.hairStyle === 'mohawk') {
        R(hx + 3, hy - 3, 3, 4, L.hair); R(hx + 4, hy - 5, 1, 2, L.hair); R(hx + 2, hy - 4, 1, 2, L.hair); R(hx + 6, hy - 4, 1, 2, L.hair); R(hx + 3, hy - 3, 1, 3, hairL);
      } else if (L.hairStyle !== 'bald') {
        R(hx, hy - 1, headW, 3, L.hair); R(hx + 1, hy - 2, headW - 2, 1, L.hair);
        R(hx, hy, 3, gob ? 3 : 5, L.hair); R(hx + 1, hy - 1, 3, 1, hairL);
        if (L.hairStyle === 'long') { R(hx - 1, hy + 1, 3, headH + 2, L.hair); R(hx - 1, hy + headH, 3, 1, hairD); }
        if (L.hairStyle === 'bun') { R(hx - 1, hy - 3, 4, 3, L.hair); R(hx, hy - 3, 2, 1, hairL); }
        if (L.hairStyle === 'spiky') { R(hx + 1, hy - 3, 1, 2, L.hair); R(hx + 4, hy - 4, 1, 3, L.hair); R(hx + 7, hy - 3, 1, 2, L.hair); }
      } else { R(hx + 2, hy, 3, 1, skinL); }
      if (L.beard) { R(hx + 3, hy + 5, headW - 3, 3, L.beard); R(hx + 4, hy + 8, headW - 5, 1, L.beard); R(hx + 4, hy + 6, 3, 1, '#3a1a10'); }
    } else {
      if (L.hairStyle === 'mohawk') { R(hx + 3, hy - 3, 3, headH, L.hair); R(hx + 4, hy - 5, 1, 2, L.hair); }
      else if (L.hairStyle !== 'bald') {
        R(hx, hy - 1, headW, headH - 1, L.hair); R(hx + 1, hy - 2, headW - 2, 1, L.hair); R(hx + 1, hy - 1, headW - 3, 2, hairL);
        R(hx + headW - 1, hy, 1, headH - 2, hairD);
        if (L.hairStyle === 'long') R(hx, hy + headH - 2, headW, 4, L.hair);
        if (L.hairStyle === 'bun') R(hx + 2, hy - 4, 4, 3, L.hair);
        if (L.hairStyle === 'spiky') { R(hx + 1, hy - 3, 1, 2, L.hair); R(hx + 4, hy - 4, 1, 3, L.hair); R(hx + 7, hy - 3, 1, 2, L.hair); }
      }
    }
    // headwear
    const hc = L.helmCol, hcD = U.shade(hc, -0.3), hcL = U.shade(hc, 0.3);
    switch (L.helm) {
      case 'cap': R(hx, hy - 2, headW, 3, hc); R(hx + 1, hy - 3, headW - 2, 1, hc); R(hx + 1, hy - 2, 3, 1, hcL); if (!back) R(hx + headW - 1, hy + 1, 3, 1, hcD); break;
      case 'hood': R(hx - 1, hy - 2, headW + 1, 4, hc); R(hx - 1, hy + 2, 3, headH - 1, hc); R(hx, hy - 3, headW - 1, 1, hc); R(hx, hy - 2, 4, 1, hcL); if (back) R(hx - 1, hy - 2, headW + 1, headH + 1, hc), R(hx + 2, hy + headH - 2, 4, 3, hcD); else R(hx + headW - 1, hy - 1, 1, headH, hcD); break;
      case 'helm': if (L.hollow && !back) { R(hx - 1, hy - 2, headW + 2, 5, hc); R(hx - 1, hy + 2, 2, headH - 2, hc); R(hx + headW - 1, hy + 2, 2, headH - 3, hcD); R(hx, hy - 3, headW, 1, hc); R(hx + 3, hy + 3, headW - 3, 1, '#1a1022'); R(hx + 4, hy + 3, 1, 1, '#ff6ae0'); R(hx + 6, hy + 3, 1, 1, '#ff6ae0'); R(hx + 2, hy + 2, headW - 1, 1, hcD); if (L.helmTrim) R(hx + 3, hy - 4, 2, 2, L.helmTrim); break; }
        R(hx - 1, hy - 2, headW + 2, 5, hc); R(hx - 1, hy + 2, 2, headH - 2, hc); R(hx + headW - 1, hy + 2, 2, headH - 3, hcD); R(hx, hy - 3, headW, 1, hc); R(hx + 1, hy - 2, 3, 1, hcL); if (!back) { R(hx + 3, hy + 3, headW - 3, 1, '#1a1022'); R(hx + 2, hy + 2, headW - 1, 1, hcD); } else R(hx - 1, hy - 2, headW + 2, headH + 1, hc), R(hx, hy - 1, 3, headH - 2, hcL); if (L.helmTrim) R(hx + 3, hy - 4, 2, 2, L.helmTrim); break;
      case 'horned': R(hx - 1, hy - 2, headW + 2, 4, hc); R(hx, hy - 3, headW, 1, hc); R(hx - 3, hy - 4, 2, 3, '#f0e8d4'); R(hx - 4, hy - 6, 2, 2, '#f0e8d4'); R(hx + headW + 1, hy - 4, 2, 3, '#f0e8d4'); R(hx + headW + 2, hy - 6, 2, 2, '#f0e8d4'); R(hx + 1, hy - 2, 3, 1, hcL); break;
      case 'crown': R(hx + 1, hy - 3, headW - 2, 2, '#ffd34a'); R(hx + 1, hy - 5, 1, 2, '#ffd34a'); R(hx + 4, hy - 5, 1, 2, '#ffd34a'); R(hx + headW - 2, hy - 5, 1, 2, '#ffd34a'); R(hx + 4, hy - 3, 1, 1, '#e8403a'); break;
      case 'wizard': R(hx - 2, hy - 1, headW + 4, 2, hc); R(hx, hy - 4, headW, 3, hc); R(hx + 2, hy - 7, headW - 4, 3, hc); R(hx + 3, hy - 10, 2, 3, hc); R(hx + 4, hy - 12, 2, 2, hc); R(hx, hy - 2, headW, 1, L.helmTrim || '#ffd34a'); R(hx + 1, hy - 4, 2, 3, hcL); break;
      case 'goggles': R(hx, hy - 2, headW, 3, hc); R(hx + 1, hy - 3, headW - 2, 1, hc); if (!back) { R(hx + 3, hy, 2, 2, '#ffb02a'); R(hx + 6, hy, 2, 2, '#ffb02a'); R(hx + 3, hy, 1, 1, '#fff4c0'); } R(hx + 2, hy - 5, 1, 3, '#c8c8d8'); break;
    }
    switch (L.hat) {
      case 'chef': R(hx, hy - 2, headW, 2, '#ffffff'); R(hx - 1, hy - 7, headW + 2, 5, '#ffffff'); R(hx, hy - 8, headW, 1, '#ffffff'); R(hx + headW - 1, hy - 7, 2, 5, '#d8d8e8'); R(hx, hy - 6, 2, 3, '#ffffff'); break;
      case 'bandana': R(hx, hy - 2, headW, 3, L.hatCol); R(hx + 1, hy - 3, headW - 2, 1, L.hatCol); R(hx + 1, hy - 2, 3, 1, U.shade(L.hatCol, 0.25)); R(hx - 2, hy, 2, 2, L.hatCol); R(hx - 3, hy + 1, 1, 2, U.shade(L.hatCol, -0.2)); if (!back) { R(hx + 3, hy - 1, 1, 1, '#ffffff'); R(hx + 6, hy - 2, 1, 1, '#ffffff'); } break;
      case 'straw': R(hx - 3, hy - 1, headW + 6, 2, '#e0b844'); R(hx, hy - 4, headW, 3, '#e0b844'); R(hx + 1, hy - 4, 3, 1, '#f4d86a'); R(hx, hy - 2, headW, 1, '#c42a2a'); break;
      case 'hood': R(hx - 1, hy - 2, headW + 1, 4, L.hatCol); R(hx - 1, hy + 2, 3, headH - 1, L.hatCol); R(hx, hy - 3, headW - 1, 1, L.hatCol); if (back) R(hx - 1, hy - 2, headW + 1, headH + 1, L.hatCol); break;
      case 'veil': R(hx - 1, hy - 2, headW + 2, 3, L.hatCol); R(hx - 1, hy + 1, 2, headH + 3, L.hatCol); if (back) R(hx - 1, hy - 2, headW + 2, headH + 4, L.hatCol); R(hx, hy - 2, headW, 1, '#ffffff'); break;
      case 'cowboy': R(hx - 3, hy, headW + 6, 1, U.shade(L.hatCol, -0.25)); R(hx - 3, hy - 1, headW + 6, 1, L.hatCol); R(hx - 4, hy - 2, 2, 1, L.hatCol); R(hx + headW + 2, hy - 2, 2, 1, L.hatCol); R(hx, hy - 5, headW, 4, L.hatCol); R(hx + 1, hy - 6, headW - 2, 1, L.hatCol); R(hx + 3, hy - 6, 2, 1, U.shade(L.hatCol, -0.3)); R(hx + 1, hy - 5, 2, 3, U.shade(L.hatCol, 0.2)); R(hx, hy - 2, headW, 1, L.hatBand || '#c42a2a'); break;
      case 'turban': R(hx - 1, hy - 4, headW + 2, 5, L.hatCol); R(hx, hy - 5, headW, 1, L.hatCol); R(hx, hy - 3, headW, 1, U.shade(L.hatCol, 0.25)); R(hx + 1, hy - 1, headW - 1, 1, U.shade(L.hatCol, -0.25)); if (!back) { R(hx + 3, hy - 3, 2, 2, L.hatGem || '#3ae0ff'); R(hx + 4, hy - 7, 1, 3, '#ffe066'); } break;
      case 'feather': R(hx, hy - 2, headW, 3, L.hatCol); R(hx - 2, hy, headW + 4, 1, L.hatCol); R(hx - 1, hy - 6, 1, 4, '#e8403a'); R(hx - 2, hy - 7, 1, 2, '#ff8a6a'); break;
    }
  }

  function humanoid(look, view, anim, frame) {
    const L = normLook(look);
    const key = 'h|' + look._key + '|' + view + '|' + anim + '|' + frame;
    let c = cache.get(key);
    if (c) return c;
    const raw = Px.canvas(CW, CH);
    drawHumanoid(raw.ctx, L, view, anim, frame);
    c = Px.outlined(raw, OUT);
    c.ax = AX + 1; c.ay = AY + 1;
    cache.set(key, c);
    return c;
  }
  // hand position (relative to feet, unmirrored) for weapon attachment
  function handPos(look, view, anim, frame) {
    const L = normLook(look);
    const gob = L.species === 'goblin';
    const torsoH = gob ? 5 : 7, legH = gob ? 4 : 6;
    const torsoTop = -legH - torsoH;
    if (anim === 'atk') return frame === 0 ? { x: 4, y: torsoTop - 3 } : { x: 7, y: torsoTop + 2 };
    return { x: gob ? 4 : 5, y: torsoTop + torsoH - 2 };
  }

  // -------------------------------------------------------------- slime
  function slime(pal, sq, frame, big) {
    const s = big ? 1.8 : 1;
    const key = 'sl|' + pal[1] + '|' + sq + '|' + frame + '|' + s;
    let c = cache.get(key);
    if (c) return c;
    const W = Math.ceil(26 * s), Hh = Math.ceil(24 * s);
    const raw = Px.canvas(W, Hh), ctx = raw.ctx;
    const sx = 1 + sq * 0.25, sy = 1 - sq * 0.25;
    const rx = 7.5 * s * sx, ry = 6 * s * sy;
    const cx = W / 2, by = Hh - 2;
    const cy = by - ry;
    Px.ellipse(ctx, cx, cy, rx, ry, pal[0]);
    Px.ellipse(ctx, cx - 0.5, cy - 0.7, rx - 1, ry - 1, pal[1]);
    Px.ellipse(ctx, cx - rx * 0.35, cy - ry * 0.35, rx * 0.35, ry * 0.3, pal[2]);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(cx - rx * 0.5), Math.round(cy - ry * 0.55), Math.ceil(2 * s), Math.ceil(1 * s));
    // core
    if (pal[3]) Px.ellipse(ctx, cx + 1, cy + 1, 1.6 * s, 1.4 * s, pal[3]);
    // eyes
    const ey = Math.round(cy - ry * 0.1);
    const blink = frame === 3;
    ctx.fillStyle = '#1a1022';
    ctx.fillRect(Math.round(cx + rx * 0.05), ey, Math.ceil(s), blink ? 1 : Math.ceil(2 * s));
    ctx.fillRect(Math.round(cx + rx * 0.45), ey, Math.ceil(s), blink ? 1 : Math.ceil(2 * s));
    c = Px.outlined(raw, OUT);
    c.ax = W / 2 + 1; c.ay = by + 1;
    cache.set(key, c);
    return c;
  }

  // -------------------------------------------------------------- wolf
  function wolf(pal, view, anim, frame) {
    const key = 'wf|' + pal[1] + '|' + view + '|' + anim + '|' + frame;
    let c = cache.get(key);
    if (c) return c;
    const raw = Px.canvas(34, 26), ctx = raw.ctx;
    const R = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    const back = view === 'b';
    const f = anim === 'walk' ? frame % 4 : anim === 'atk' ? 1 : 0;
    const by = 23;
    const leap = anim === 'atk' ? -3 : 0;
    const bodyY = by - 10 + leap + (f % 2 ? -1 : 0);
    // legs
    const legOff = [[0, 0, 0, 0], [2, -2, -1, 1], [0, 0, 0, 0], [-2, 2, 1, -1]][f];
    const lc = pal[0];
    R(8 + legOff[0], bodyY + 6, 2, by - bodyY - 6, lc); R(11 + legOff[1], bodyY + 6, 2, by - bodyY - 6, pal[1]);
    R(19 + legOff[2], bodyY + 6, 2, by - bodyY - 6, lc); R(22 + legOff[3], bodyY + 6, 2, by - bodyY - 6, pal[1]);
    // tail
    R(3, bodyY - 1, 4, 2, pal[1]); R(1, bodyY - 3, 3, 2, pal[1]); R(1, bodyY - 3, 2, 1, pal[3]);
    // body
    R(6, bodyY, 20, 7, pal[1]); R(7, bodyY - 1, 17, 1, pal[1]);
    R(6, bodyY, 20, 2, pal[2]); R(6, bodyY + 5, 20, 2, pal[0]);
    R(18, bodyY + 4, 6, 3, pal[3]); // chest fluff
    // head
    if (!back) {
      R(22, bodyY - 5, 8, 7, pal[1]); R(22, bodyY - 5, 8, 2, pal[2]);
      R(29, bodyY - 2, 4, 3, pal[1]); R(32, bodyY - 2, 1, 1, '#1a1022'); // snout + nose
      R(22, bodyY - 8, 2, 3, pal[1]); R(26, bodyY - 8, 2, 3, pal[1]); R(23, bodyY - 7, 1, 2, pal[3]);
      R(26, bodyY - 3, 2, 1, pal[4] || '#ffe066');
      if (anim === 'atk') { R(29, bodyY + 1, 4, 2, '#3a0a10'); R(30, bodyY + 1, 1, 1, '#ffffff'); R(32, bodyY + 1, 1, 1, '#ffffff'); }
    } else {
      R(22, bodyY - 6, 7, 6, pal[1]); R(22, bodyY - 6, 7, 2, pal[2]);
      R(22, bodyY - 9, 2, 3, pal[1]); R(27, bodyY - 9, 2, 3, pal[1]);
    }
    c = Px.outlined(raw, OUT);
    c.ax = 17; c.ay = by + 1;
    cache.set(key, c);
    return c;
  }

  // -------------------------------------------------------------- bat
  function bat(pal, frame) {
    const key = 'bat|' + pal[1] + '|' + frame;
    let c = cache.get(key);
    if (c) return c;
    const raw = Px.canvas(26, 16), ctx = raw.ctx;
    const R = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    const up = frame % 3;
    R(11, 6, 4, 5, pal[1]); R(11, 4, 1, 2, pal[1]); R(14, 4, 1, 2, pal[1]);
    R(12, 7, 1, 1, '#ff3a3a'); R(14, 7, 1, 1, '#ff3a3a');
    if (up === 0) { R(4, 2, 7, 2, pal[0]); R(15, 2, 7, 2, pal[0]); R(2, 1, 3, 2, pal[0]); R(21, 1, 3, 2, pal[0]); R(6, 4, 5, 2, pal[2]); R(15, 4, 5, 2, pal[2]); }
    else if (up === 1) { R(3, 6, 8, 2, pal[0]); R(15, 6, 8, 2, pal[0]); R(5, 8, 6, 1, pal[2]); R(15, 8, 6, 1, pal[2]); }
    else { R(5, 9, 6, 2, pal[0]); R(15, 9, 6, 2, pal[0]); R(3, 11, 3, 2, pal[0]); R(20, 11, 3, 2, pal[0]); }
    c = Px.outlined(raw, OUT);
    c.ax = 14; c.ay = 15;
    cache.set(key, c);
    return c;
  }

  // ---------------------------------------------------------- shroomling
  function shroom(pal, anim, frame) {
    const key = 'sh|' + pal[1] + '|' + anim + '|' + frame;
    let c = cache.get(key);
    if (c) return c;
    const raw = Px.canvas(22, 24), ctx = raw.ctx;
    const R = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    const f = frame % 4;
    const bob = anim === 'walk' && f % 2 ? -1 : 0;
    const squ = anim === 'atk' ? 2 : 0;
    // feet
    R(7 + (f === 1 ? -1 : 0), 20, 3, 2, '#c8b89a'); R(12 + (f === 3 ? 1 : 0), 20, 3, 2, '#c8b89a');
    // stem body
    R(7, 12 + bob, 8, 8, '#f0e4cc'); R(13, 12 + bob, 2, 8, '#c8b89a'); R(7, 12 + bob, 1, 8, '#ffffff');
    R(11, 15 + bob, 1, 2, '#1a1022'); R(13, 15 + bob, 1, 2, '#1a1022');
    // cap
    Px.ellipse(ctx, 11, 10 + bob + squ, 10 + squ, 6 - squ * 0.5, pal[0]);
    Px.ellipse(ctx, 10.5, 9 + bob + squ, 9 + squ, 5 - squ * 0.5, pal[1]);
    Px.ellipse(ctx, 8, 7 + bob + squ, 4, 2, pal[2]);
    R(6, 8 + bob + squ, 2, 2, '#ffffff'); R(12, 6 + bob + squ, 2, 2, '#ffffff'); R(15, 9 + bob + squ, 2, 1, '#ffffff');
    c = Px.outlined(raw, OUT);
    c.ax = 12; c.ay = 23;
    cache.set(key, c);
    return c;
  }

  // ---------------------------------------------------------- boss goblin
  function bigGoblin(view, anim, frame, enraged, variant) {
    const key = 'bg|' + view + '|' + anim + '|' + frame + '|' + (enraged ? 1 : 0) + '|' + (variant || '');
    const glad = variant === 'gladiator';
    let c = cache.get(key);
    if (c) return c;
    const raw = Px.canvas(56, 64), ctx = raw.ctx;
    const R = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    const back = view === 'b';
    const skin = glad ? (enraged ? '#b0703a' : '#8a6a3a') : enraged ? '#a8a23a' : '#6a9a3a', skinD = glad ? '#5a4220' : '#4a6a2a', skinL = glad ? '#aa8a4a' : '#8ab84a';
    const by = 61;
    let bob = 0, la = 0, lb = 0;
    if (anim === 'walk') { const f = frame % 4; bob = f % 2 ? -1 : 0; if (f === 1) { la = -2; lb = 2; } if (f === 3) { la = 2; lb = -2; } }
    if (anim === 'atk' && frame === 0) bob = -2;
    if (anim === 'atk' && frame === 1) bob = 2;
    // legs
    R(18 + la, by - 12, 6, 10, skinD); R(30 + lb, by - 12, 6, 10, skin);
    R(17 + la, by - 3, 8, 3, '#3a2414'); R(29 + lb, by - 3, 9, 3, '#3a2414');
    // loincloth
    R(17, by - 16 + bob, 20, 6, '#6a2a1a'); R(22, by - 10 + bob, 8, 4, '#8a3a24');
    // belly + torso
    R(14, by - 34 + bob, 26, 19, skin); R(14, by - 34 + bob, 26, 3, skinL); R(36, by - 34 + bob, 4, 19, skinD);
    if (!back) { Px.ellipse(ctx, 28, by - 22 + bob, 9, 7, skinL); R(16, by - 30 + bob, 22, 2, '#3a2414'); R(26, by - 30 + bob, 3, 2, '#c8c8d8'); }
    // shoulder pauldrons (bone + iron)
    R(10, by - 36 + bob, 9, 6, '#5a5470'); R(10, by - 36 + bob, 9, 2, '#8a84a8'); R(12, by - 39 + bob, 2, 3, '#f0e8d4');
    R(35, by - 36 + bob, 9, 6, '#4a4460'); R(35, by - 36 + bob, 9, 2, '#7a7498'); R(41, by - 39 + bob, 2, 3, '#f0e8d4');
    // arms
    if (anim === 'atk' && frame === 0) { R(40, by - 46 + bob, 6, 14, skin); R(40, by - 48 + bob, 6, 3, skinD); }
    else { R(40, by - 32 + bob, 6, 14, skin); R(40, by - 19 + bob, 6, 4, skinD); }
    R(9, by - 30 + bob, 6, 14, skinD); R(9, by - 17 + bob, 6, 3, skinD);
    // head
    const hy = by - 50 + bob;
    R(17, hy, 20, 16, skin); R(16, hy + 2, 22, 12, skin); R(17, hy, 20, 3, skinL); R(36, hy + 2, 2, 12, skinD);
    // ears
    R(8, hy + 4, 8, 3, skin); R(5, hy + 2, 4, 3, skin); R(3, hy, 3, 2, skin);
    R(38, hy + 4, 8, 3, skin); R(45, hy + 2, 4, 3, skin); R(48, hy, 3, 2, skin);
    if (!back) {
      R(24, hy + 6, 4, 3, enraged ? '#ff3a3a' : '#ffe066'); R(31, hy + 6, 4, 3, enraged ? '#ff3a3a' : '#ffe066'); R(26, hy + 7, 2, 2, '#1a1022'); R(33, hy + 7, 2, 2, '#1a1022');
      R(22, hy + 5, 15, 1, '#d02a2a'); R(23, hy + 10, 4, 1, '#d02a2a');
      R(36, hy + 9, 5, 4, skin); R(39, hy + 11, 2, 2, skinD); // nose
      R(24, hy + 13, 12, 3, '#3a1010'); R(25, hy + 13, 2, 3, '#f0e8d4'); R(32, hy + 13, 2, 3, '#f0e8d4'); // tusks
    }
    if (glad) {
      // gladiator kit: gold chest strap, bracers, a crested gold helm and a red cape
      if (!back) { R(15, by - 33 + bob, 3, 18, '#c49a2a'); R(17, by - 31 + bob, 22, 2, '#c49a2a'); R(26, by - 26 + bob, 5, 4, '#ffd34a'); R(27, by - 25 + bob, 3, 2, '#c42a2a'); }
      else { R(13, by - 36 + bob, 28, 26, '#8a1a1a'); R(13, by - 36 + bob, 28, 3, '#b42a2a'); R(36, by - 36 + bob, 5, 26, '#6a1010'); }
      R(9, by - 20 + bob, 6, 3, '#c49a2a'); R(40, by - 22 + bob, 6, 3, '#ffd34a');
      R(10, by - 36 + bob, 9, 6, '#c49a2a'); R(10, by - 36 + bob, 9, 2, '#ffd34a'); R(35, by - 36 + bob, 9, 6, '#a07a1a'); R(35, by - 36 + bob, 9, 2, '#e0b83a');
      R(16, hy - 4, 22, 7, '#c49a2a'); R(18, hy - 6, 18, 2, '#ffd34a'); R(16, hy - 1, 22, 2, '#8a6a1a');
      for (let k = 0; k < 9; k++) R(20 + k * 2, hy - 10 - Math.round(Math.sin(k / 8 * Math.PI) * 4), 2, 5 + Math.round(Math.sin(k / 8 * Math.PI) * 4), k % 2 ? '#c42a2a' : '#e83a3a');
      if (!back) { R(22, hy - 2, 10, 2, '#1a1022'); R(26, hy - 4, 2, 6, '#ffd34a'); }
      c = Px.outlined(raw, OUT);
      c.ax = 28; c.ay = by + 1;
      cache.set(key, c);
      return c;
    }
    // skull helm with horns
    R(16, hy - 4, 22, 7, '#f0e8d4'); R(18, hy - 6, 18, 2, '#f0e8d4'); R(16, hy - 1, 22, 2, '#c8bea8');
    R(10, hy - 8, 6, 3, '#e8dcc0'); R(7, hy - 12, 4, 4, '#e8dcc0'); R(6, hy - 15, 3, 3, '#ffffff');
    R(38, hy - 8, 6, 3, '#e8dcc0'); R(43, hy - 12, 4, 4, '#e8dcc0'); R(45, hy - 15, 3, 3, '#ffffff');
    if (!back) { R(21, hy - 3, 3, 3, '#1a1022'); R(30, hy - 3, 3, 3, '#1a1022'); }
    c = Px.outlined(raw, OUT);
    c.ax = 28; c.ay = by + 1;
    cache.set(key, c);
    return c;
  }
  // boss cleaver hand position relative to feet
  function bigGoblinHand(anim, frame) {
    if (anim === 'atk' && frame === 0) return { x: 15, y: -46 };
    return { x: 15, y: -20 };
  }

  // ------------------------------------------------------------- ashen road creatures
  const mk = (key, w, h, ax, ay, fn) => {
    let c = cache.get(key);
    if (c) return c;
    const raw = Px.canvas(w, h);
    fn(raw.ctx, (x, y, ww, hh, col) => { raw.ctx.fillStyle = col; raw.ctx.fillRect(x, y, ww, hh); });
    c = Px.outlined(raw, OUT); c.ax = ax + 1; c.ay = ay + 1;
    cache.set(key, c);
    return c;
  };
  function imp(frame) {
    return mk('imp|' + frame, 24, 22, 12, 21, (ctx, R) => {
      const up = frame % 3;
      // wings
      const wing = up === 0 ? [[9, 11], [1, 3], [3, 9], [6, 12]] : up === 1 ? [[9, 11], [0, 9], [3, 12], [7, 13]] : [[9, 12], [1, 16], [5, 15], [8, 14]];
      Px.fillPoly(ctx, wing, '#4a1010'); Px.fillPoly(ctx, wing.map(([x, y]) => [24 - x, y]), '#5a1414');
      Px.fillPoly(ctx, [wing[0], wing[1], [wing[0][0] - 2, wing[0][1] + 1]], '#8a2020');
      // tail
      R(7, 17, 2, 1, '#7a1414'); R(5, 18, 2, 1, '#7a1414'); R(3, 17, 2, 2, '#c42a2a');
      // body + head
      Px.ellipse(ctx, 12, 14, 4, 4.5, '#7a1414'); Px.ellipse(ctx, 11.5, 13.5, 3.2, 3.6, '#c42a2a'); R(10, 12, 2, 2, '#ff5a4a');
      Px.ellipse(ctx, 12, 8, 3.6, 3.2, '#c42a2a'); R(10, 6, 2, 1, '#ff6a5a');
      R(8, 3, 2, 3, '#2a1a1a'); R(7, 2, 1, 2, '#2a1a1a'); R(14, 3, 2, 3, '#2a1a1a'); R(16, 2, 1, 2, '#2a1a1a');
      R(10, 8, 1, 1, '#ffe066'); R(13, 8, 1, 1, '#ffe066'); R(11, 10, 3, 1, '#3a0a0a'); R(12, 10, 1, 1, '#ffffff');
      R(9, 18, 1, 3, '#7a1414'); R(14, 18, 1, 3, '#7a1414');
    });
  }
  function golem(anim, frame) {
    return mk('golem|' + anim + '|' + frame, 48, 54, 24, 52, (ctx, R) => {
      const st = ['#241e2a', '#3a3242', '#544a5c', '#6e6476'];
      const f = anim === 'walk' ? frame % 4 : 0;
      const la = [0, -2, 0, 2][f], lb = -la, bob = f % 2 ? -1 : 0;
      // legs
      R(14 + la, 40, 8, 12, st[1]); R(14 + la, 40, 3, 12, st[2]); R(27 + lb, 40, 8, 12, st[1]); R(27 + lb, 40, 3, 12, st[2]);
      R(16 + la, 45, 4, 1, '#ff6a1a'); R(29 + lb, 44, 3, 1, '#ff6a1a');
      // torso
      Px.ellipse(ctx, 24, 28 + bob, 15, 13, st[1]); Px.ellipse(ctx, 22, 26 + bob, 12, 10, st[2]); Px.ellipse(ctx, 19, 22 + bob, 6, 4, st[3]);
      // lava core and cracks
      Px.ellipse(ctx, 25, 29 + bob, 4, 3.5, '#ff6a1a'); Px.ellipse(ctx, 25, 29 + bob, 2.4, 2, '#ffc04a'); R(24, 28 + bob, 2, 1, '#fff4c0');
      for (const [x0, y0, dx, dy, n] of [[25, 29, -1, -1, 7], [25, 29, 1, 1, 6], [25, 29, 1, -1.2, 6], [25, 29, -1.2, 0.8, 7]]) { let x = x0, y = y0 + bob; for (let k = 0; k < n; k++) { x += dx; y += dy + (k % 2 ? 0.3 : -0.3); R(Math.round(x), Math.round(y), 1, 1, k < 3 ? '#ffb02a' : '#e04a14'); } }
      // head
      R(19, 10 + bob, 10, 8, st[1]); R(19, 10 + bob, 10, 2, st[3]); R(28, 10 + bob, 1, 8, st[0]);
      R(21, 13 + bob, 2, 2, '#ffc04a'); R(25, 13 + bob, 2, 2, '#ffc04a');
      // arms
      const raise = anim === 'atk' && frame === 0, slam = anim === 'atk' && frame === 1;
      for (const [sx, side] of [[6, -1], [36, 1]]) {
        Px.ellipse(ctx, sx + 3, 20 + bob, 6, 5, st[2]);
        if (raise) { R(sx + (side < 0 ? 4 : -2), 2, 6, 16, st[1]); Px.ellipse(ctx, sx + (side < 0 ? 7 : 1), 2, 5, 4, st[2]); }
        else if (slam) { R(sx + (side < 0 ? 2 : 0), 24, 7, 18, st[1]); Px.ellipse(ctx, sx + (side < 0 ? 5 : 3), 44, 6, 4, st[2]); }
        else { R(sx, 22 + bob, 7, 16, st[1]); R(sx, 22 + bob, 2, 16, st[2]); Px.ellipse(ctx, sx + 3, 39 + bob, 5, 4, st[2]); R(sx + 2, 30 + bob, 2, 1, '#ff6a1a'); }
      }
    });
  }
  // pale moth drawn to light; frame = wingbeat
  function moth(frame) {
    return mk('moth|' + frame, 30, 24, 15, 22, (ctx, R) => {
      const f = frame % 3;
      const up = [[-11, -7], [-12, -2], [-10, 3]][f];
      const wing = (sx) => {
        const pts = [[15, 12], [15 + sx * 3, 12 + up[1] * 0.4 - 6], [15 + sx * -up[0], 12 + up[1]], [15 + sx * (-up[0] - 2), 14 + up[1] * 0.5], [15 + sx * 4, 15]];
        Px.fillPoly(ctx, pts, '#8a8494'); Px.fillPoly(ctx, pts.map(([x, y]) => [15 + (x - 15) * 0.75, 12 + (y - 12) * 0.75]), '#c8c4d0');
        const ex = 15 + sx * (-up[0] * 0.55), ey = 12 + up[1] * 0.55; R(Math.round(ex) - 1, Math.round(ey) - 1, 3, 2, '#3a3448'); R(Math.round(ex), Math.round(ey) - 1, 1, 1, '#ffe8a0');
      };
      wing(-1); wing(1);
      // lower wings
      Px.fillPoly(ctx, [[15, 15], [10, 20], [13, 21], [15, 18]], '#a8a4b4'); Px.fillPoly(ctx, [[15, 15], [20, 20], [17, 21], [15, 18]], '#9894a4');
      // fuzzy body + antennae
      Px.ellipse(ctx, 15, 15, 2.2, 5, '#6a6474'); R(14, 11, 2, 7, '#d8d4e0'); R(14, 9, 2, 2, '#e8e4f0');
      R(13, 6, 1, 3, '#5a5464'); R(17, 6, 1, 3, '#5a5464'); R(12, 5, 1, 1, '#5a5464'); R(18, 5, 1, 1, '#5a5464');
      R(14, 10, 1, 1, '#1a1022'); R(16, 10, 1, 1, '#1a1022');
    });
  }
  function scorpion(frame, strike) {
    return mk('scorp|' + frame + (strike ? 's' : ''), 34, 26, 17, 22, (ctx, R) => {
      const pal = ['#4a1a10', '#7a3018', '#b0502a', '#e0844a', '#ffc08a'];
      const f = frame % 2;
      // legs
      for (let k = 0; k < 4; k++) { const x = 10 + k * 4, o = (f ? 1 : -1) * (k % 2 ? 1 : -1); R(x + o, 18, 1, 3, pal[0]); R(x - 1 + o, 21, 1, 1, pal[0]); R(x + 2 - o, 18, 1, 3, pal[1]); R(x + 3 - o, 21, 1, 1, pal[1]); }
      // claws
      R(4, 14, 5, 3, pal[1]); R(2, 12, 4, 3, pal[2]); R(1, 11, 2, 2, pal[3]); R(4, 11, 2, 1, pal[3]);
      R(25, 15, 5, 3, pal[1]); R(28, 13, 4, 3, pal[2]); R(31, 12, 2, 2, pal[3]); R(29, 12, 2, 1, pal[3]);
      // body segments
      Px.ellipse(ctx, 17, 16, 8, 4, pal[1]); Px.ellipse(ctx, 16, 15, 6.5, 3, pal[2]); R(12, 14, 6, 1, pal[3]);
      R(10, 15, 1, 1, '#1a0e10'); R(13, 14, 1, 1, '#1a0e10');
      // tail arching over the back
      const tail = strike ? [[22, 14], [24, 10], [25, 6], [23, 3], [20, 2], [17, 3]] : [[22, 14], [25, 11], [27, 7], [26, 3], [23, 1], [20, 2]];
      tail.forEach(([x, y], k) => { Px.ellipse(ctx, x, y, 2.4 - k * 0.15, 2, pal[k % 2 ? 1 : 2]); R(x - 1, y - 1, 1, 1, pal[3]); });
      const [sx, sy] = tail[tail.length - 1];
      R(sx - 3, sy + 1, 2, 2, '#e8dcc0'); R(sx - 4, sy + 3, 1, 1, '#7ae04a');
    });
  }
  function beetle(frame, charging) {
    return mk('beetle|' + frame + (charging ? 'c' : ''), 30, 20, 15, 18, (ctx, R) => {
      const f = frame % 2;
      // legs
      for (let k = 0; k < 3; k++) { const x = 9 + k * 5; R(x + (f ? 1 : -1) * (k % 2 ? 1 : -1), 13, 1, 4, '#1a0e10'); R(x + 1 + (f ? -1 : 1) * (k % 2 ? 1 : -1), 14, 1, 4, '#2a1612'); }
      // shell
      Px.ellipse(ctx, 14, 10, 10, 6.5, '#3a0e0a'); Px.ellipse(ctx, 13.5, 9.2, 9, 5.5, '#7a1c10'); Px.ellipse(ctx, 11, 7, 5, 2.5, '#a83018');
      R(5, 10, 18, 1, charging ? '#ffe066' : '#ff7a2a'); R(8, 9, 12, 1, charging ? '#ffb02a' : '#c44a14');
      // head + horn
      Px.ellipse(ctx, 24, 11, 3.5, 3, '#2a0e0a'); R(25, 10, 1, 1, '#ffe066');
      R(26, 7, 2, 2, '#e0d0b0'); R(27, 5, 2, 2, '#e0d0b0'); R(28, 4, 1, 1, '#ffffff');
    });
  }
  function worm(k, mouth) {
    const q = Math.max(0, Math.min(6, Math.round(k * 6)));
    return mk('worm|' + q + '|' + mouth, 28, 44, 14, 42, (ctx, R) => {
      // glowing crack ring
      Px.ellipse(ctx, 14, 39, 11, 4.5, '#2a1414'); Px.ellipseRing(ctx, 14, 39, 11, 4.5, 2, '#ff6a1a'); Px.ellipse(ctx, 14, 39, 7, 2.6, '#140808');
      if (q === 0) { R(10, 38, 8, 1, '#ffb02a'); return; }
      const h = q * 5;
      for (let i = 0; i < q; i++) {
        const y = 38 - i * 5, wob = Math.round(Math.sin(i * 1.3) * 1);
        Px.ellipse(ctx, 14 + wob, y, 5.5 - i * 0.2, 3.2, i % 2 ? '#7a1c10' : '#a83018');
        R(10 + wob, y - 2, 8, 1, '#c44a14');
        R(13 + wob, y - 1, 2, 1, '#ff7a2a');
      }
      // head
      const hy = 38 - h;
      Px.ellipse(ctx, 14, hy, 6, 5, '#7a1c10'); Px.ellipse(ctx, 13.5, hy - 1, 4.6, 3.6, '#a83018');
      R(11, hy - 2, 1, 1, '#ffe066'); R(16, hy - 2, 1, 1, '#ffe066');
      if (mouth) { Px.ellipse(ctx, 14, hy + 2, 3.5, 2.5, '#1a0606'); R(11, hy + 1, 1, 1, '#ffffff'); R(13, hy + 1, 1, 1, '#ffffff'); R(15, hy + 1, 1, 1, '#ffffff'); R(17, hy + 1, 1, 1, '#ffffff'); Px.ellipse(ctx, 14, hy + 2.5, 1.5, 1, '#ff6a1a'); }
      else R(11, hy + 2, 6, 1, '#1a0606');
    });
  }
  function wraith(frame, atk) {
    return mk('wraith|' + frame + '|' + (atk ? 1 : 0), 28, 36, 14, 34, (ctx, R) => {
      const f = frame % 2;
      // robe body tapering into tattered hem
      Px.fillPoly(ctx, [[9, 10], [19, 10], [22, 30], [6, 30]], '#2a2630');
      Px.fillPoly(ctx, [[10, 10], [14, 10], [13, 30], [7, 30]], '#3e3846');
      for (let k = 0; k < 5; k++) { const x = 6 + k * 3.5 + (f ? 1 : 0); Px.fillPoly(ctx, [[x, 30], [x + 3, 30], [x + 1.5, 33 + (k % 2) * 2]], k % 2 ? '#2a2630' : '#3e3846'); }
      // hood
      Px.ellipse(ctx, 14, 9, 6, 6.5, '#1e1a24'); Px.ellipse(ctx, 13, 8, 4.6, 5, '#2e2a36'); Px.ellipse(ctx, 15, 10, 3.6, 3.6, '#08060c');
      R(13, 9, 1, 1, '#ff9a2a'); R(16, 9, 1, 1, '#ff9a2a'); R(13, 10, 1, 1, '#ffd04a');
      // claws
      if (atk) { R(19, 4, 2, 8, '#2a2630'); R(20, 1, 1, 4, '#d8d0e0'); R(22, 2, 1, 4, '#d8d0e0'); R(18, 2, 1, 3, '#d8d0e0'); }
      else { R(20, 14 + f, 2, 9, '#2a2630'); R(21, 23 + f, 1, 4, '#d8d0e0'); R(23, 22 + f, 1, 4, '#d8d0e0'); R(5, 15, 2, 8, '#2a2630'); R(5, 23, 1, 3, '#d8d0e0'); }
    });
  }
  function herald(view, anim, frame, enraged) {
    return mk('herald|' + view + anim + frame + (enraged ? 1 : 0), 60, 74, 30, 72, (ctx, R) => {
      const back = view === 'b';
      const pl = enraged ? ['#2a0e14', '#4a1620', '#6a2430'] : ['#1a1424', '#2c2238', '#443a54'];
      const by = 71;
      let bob = 0, la = 0, lb = 0;
      if (anim === 'walk') { const f = frame % 4; bob = f % 2 ? -1 : 0; if (f === 1) { la = -2; lb = 2; } if (f === 3) { la = 2; lb = -2; } }
      if (anim === 'atk' && frame === 0) bob = -2;
      // cape
      Px.fillPoly(ctx, [[16, by - 46 + bob], [44, by - 46 + bob], [48, by - 4], [12, by - 4]], back ? '#6a0e14' : '#3a080c');
      // legs
      R(20 + la, by - 18, 7, 16, pl[1]); R(33 + lb, by - 18, 7, 16, pl[2]); R(19 + la, by - 4, 9, 4, pl[0]); R(32 + lb, by - 4, 9, 4, pl[0]);
      // torso
      R(17, by - 44 + bob, 26, 26, pl[1]); R(17, by - 44 + bob, 26, 3, pl[2]); R(39, by - 44 + bob, 4, 26, pl[0]);
      if (!back) { R(26, by - 38 + bob, 8, 10, pl[2]); R(29, by - 36 + bob, 2, 6, '#ff6ae0'); R(21, by - 30 + bob, 1, 4, '#c43ac4'); R(36, by - 40 + bob, 1, 5, '#c43ac4'); }
      R(17, by - 20 + bob, 26, 3, '#120c18'); R(28, by - 20 + bob, 4, 3, '#c49a2a');
      // pauldrons
      Px.ellipse(ctx, 15, by - 42 + bob, 7, 5, pl[2]); Px.ellipse(ctx, 45, by - 42 + bob, 7, 5, pl[1]);
      R(10, by - 47 + bob, 2, 4, '#8a7a9a'); R(48, by - 47 + bob, 2, 4, '#8a7a9a');
      // arms
      if (anim === 'atk' && frame === 0) { R(43, by - 60 + bob, 7, 18, pl[1]); } else { R(43, by - 40 + bob, 7, 18, pl[1]); R(43, by - 24 + bob, 7, 4, pl[0]); }
      R(10, by - 40 + bob, 7, 18, pl[0]);
      // helm
      const hy = by - 60 + bob;
      R(22, hy, 16, 16, pl[1]); R(21, hy + 3, 18, 10, pl[1]); R(22, hy, 16, 3, pl[2]); R(36, hy + 2, 2, 12, pl[0]);
      if (!back) { R(24, hy + 7, 13, 2, '#08040c'); R(26, hy + 7, 2, 2, enraged ? '#ffe066' : '#ff6ae0'); R(32, hy + 7, 2, 2, enraged ? '#ffe066' : '#ff6ae0'); R(29, hy + 10, 2, 5, '#08040c'); }
      // crown of embers
      for (let k = 0; k < 5; k++) { const x = 22 + k * 3.6; const h = 4 + (k % 2 ? 5 : 2) + (k === 2 ? 4 : 0); R(Math.round(x), hy - h, 2, h, '#2a1a1a'); R(Math.round(x), hy - h - 2, 2, 2, '#ff7a2a'); R(Math.round(x), hy - h - 3, 1, 1, '#ffe066'); }
    });
  }

  // ------------------------------------------------------------- critters
  function chicken(frame, view) {
    const key = 'ck|' + frame + view;
    let c = cache.get(key);
    if (c) return c;
    const raw = Px.canvas(12, 12), ctx = raw.ctx;
    const R = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    const peck = frame === 2;
    R(2, 4, 6, 5, '#f4ecd8'); R(2, 4, 6, 1, '#ffffff'); R(1, 3, 2, 3, '#e0d8c8');
    if (peck) { R(7, 6, 3, 3, '#f4ecd8'); R(10, 8, 1, 1, '#ffb02a'); R(8, 5, 1, 1, '#e8403a'); }
    else { R(7, 1, 3, 4, '#f4ecd8'); R(10, 3, 1, 1, '#ffb02a'); R(8, 0, 2, 1, '#e8403a'); R(9, 2, 1, 1, '#1a1022'); }
    R(4, 9, 1, 2, '#ffb02a'); R(6, 9, 1, 2, '#ffb02a');
    if (frame === 1) R(4, 9, 1, 1, '#f4ecd8');
    c = Px.outlined(raw, OUT); c.ax = 6; c.ay = 11; cache.set(key, c); return c;
  }
  function cat(frame, col) {
    const key = 'cat|' + frame + col;
    let c = cache.get(key);
    if (c) return c;
    const raw = Px.canvas(16, 12), ctx = raw.ctx;
    const R = (x, y, w, h, cl) => { ctx.fillStyle = cl; ctx.fillRect(x, y, w, h); };
    const d = U.shade(col, -0.3);
    R(3, 5, 8, 4, col); R(3, 5, 8, 1, U.shade(col, 0.2));
    R(10, 2, 5, 4, col); R(10, 1, 1, 1, col); R(14, 1, 1, 1, col); R(13, 3, 1, 1, '#1a1022'); R(11, 3, 1, 1, '#1a1022');
    const t = frame % 2;
    R(1, 3 + t, 2, 1, col); R(0, 2 + t, 1, 2, col);
    R(4, 9, 1, 2, d); R(9, 9, 1, 2, d); if (frame % 2) { R(5, 9, 1, 2, col); R(10, 9, 1, 2, col); }
    c = Px.outlined(raw, OUT); c.ax = 8; c.ay = 11; cache.set(key, c); return c;
  }
  function bird(frame, col) {
    const key = 'bd|' + frame + col;
    let c = cache.get(key);
    if (c) return c;
    const raw = Px.canvas(10, 8), ctx = raw.ctx;
    const R = (x, y, w, h, cl) => { ctx.fillStyle = cl; ctx.fillRect(x, y, w, h); };
    R(4, 3, 3, 2, col); R(7, 3, 1, 1, '#ffb02a');
    if (frame === 0) { R(1, 1, 3, 1, col); R(7, 1, 2, 1, col); R(3, 2, 1, 1, col); }
    else if (frame === 1) { R(1, 3, 3, 1, col); R(7, 3, 2, 1, col); }
    else { R(1, 5, 3, 1, col); R(7, 5, 2, 1, col); R(3, 4, 1, 1, col); }
    c = Px.outlined(raw, OUT); c.ax = 5; c.ay = 6; cache.set(key, c); return c;
  }

  // Draw a cached sprite with optional mirror, flash and alpha
  function blit(ctx, spr, sx, sy, flip, flash, alpha) {
    const img = flash ? Px.silhouette(spr, flash) : spr;
    if (alpha !== undefined && alpha < 1) ctx.globalAlpha = alpha;
    if (flip) {
      ctx.save();
      ctx.translate(Math.round(sx), 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, -spr.ax, Math.round(sy) - spr.ay);
      ctx.restore();
    } else {
      ctx.drawImage(img, Math.round(sx) - spr.ax, Math.round(sy) - spr.ay);
    }
    if (alpha !== undefined && alpha < 1) ctx.globalAlpha = 1;
  }

  return { humanoid, handPos, slime, wolf, bat, shroom, bigGoblin, bigGoblinHand, imp, golem, beetle, scorpion, moth, worm, wraith, herald, chicken, cat, bird, blit, normLook };
})();
