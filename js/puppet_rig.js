// 60 FPS Shadow-Puppet (2D Cutout Skeletal) Rig Engine — 100% Canvas2D & OFFLINE_SAFE
window.QF = window.QF || {};

QF.PuppetRig = (() => {
  const PART_NAMES = [
    'head_friendly', 'head_strict', 'torso',
    'strat_guitar', 'poetry_book', 'beatbox_mic',
    'upper_arm_r', 'forearm_r', 'upper_arm_l', 'forearm_l',
    'thigh_r', 'shin_r', 'thigh_l', 'shin_l'
  ];

  // Normalized skeleton rig definitions (1.0 = total standing height H)
  const RIGS = {
    mrrene: {
      basePath: 'assets/puppets/mrrene/',
      scaleBoost: 1.04,
      parts: {
        head_friendly: { w: 0.162, h: 0.248, px: 0.45, py: 0.84 },
        head_strict:   { w: 0.162, h: 0.248, px: 0.45, py: 0.84 },
        torso:         { w: 0.248, h: 0.352, px: 0.47, py: 0.88 },
        upper_arm_r:   { w: 0.068, h: 0.194, px: 0.50, py: 0.14 },
        forearm_r:     { w: 0.072, h: 0.210, px: 0.46, py: 0.11 },
        upper_arm_l:   { w: 0.066, h: 0.194, px: 0.50, py: 0.14 },
        forearm_l:     { w: 0.064, h: 0.205, px: 0.48, py: 0.11 },
        thigh_r:       { w: 0.088, h: 0.242, px: 0.50, py: 0.14 },
        shin_r:        { w: 0.130, h: 0.274, px: 0.34, py: 0.11 },
        thigh_l:       { w: 0.088, h: 0.242, px: 0.50, py: 0.14 },
        shin_l:        { w: 0.130, h: 0.268, px: 0.34, py: 0.11 },
        strat_guitar:  { w: 0.455, h: 0.156, px: 0.34, py: 0.54 },
        poetry_book:   { w: 0.155, h: 0.105, px: 0.50, py: 0.52 },
        beatbox_mic:   { w: 0.102, h: 0.105, px: 0.34, py: 0.68 }
      },
      // Bone lengths & parent attach coordinates (fractions of H)
      anchors: {
        hipR:      { x: -0.040, y: -0.015 },
        hipL:      { x:  0.046, y: -0.018 },
        thighLen:  0.175,
        shinLenR:  0.228,
        shinLenL:  0.222,
        neck:      { x:  0.004, y: -0.288 }, // lifts chin cleanly clear of shirt collar opening
        shoulderR: { x: -0.072, y: -0.232 },
        shoulderL: { x:  0.078, y: -0.236 },
        upperLen:  0.134,
        handOff:   0.158
      }
    }
  };

  const imgCache = {};
  const rigReadyMap = {};

  function preloadRig(fighterId) {
    const def = RIGS[fighterId];
    if (!def) return;
    if (!imgCache[fighterId]) {
      imgCache[fighterId] = {};
      for (const name of PART_NAMES) {
        const img = new Image();
        img.src = def.basePath + name + '.png';
        imgCache[fighterId][name] = img;
      }
    }
  }

  function hasRig(fighterId) {
    return Boolean(RIGS[fighterId]);
  }

  function isReady(fighterId) {
    const def = RIGS[fighterId];
    if (!def) return false;
    preloadRig(fighterId);
    if (rigReadyMap[fighterId]) return true;
    const map = imgCache[fighterId];
    for (const name of PART_NAMES) {
      const im = map[name];
      if (!im || !im.complete || im.naturalWidth <= 0) return false;
    }
    rigReadyMap[fighterId] = true;
    return true;
  }

  function shouldUseRig(fighterId, pose, isAwakened, skinId) {
    if (skinId || isAwakened) return false;
    if (pose === 'super' || pose === 'awakened') return false;
    return hasRig(fighterId) && isReady(fighterId);
  }

  // Evaluate crisp, musical 60 FPS keyframed angles (radians) per battle state
  function evalClip(clip, t) {
    const b = Math.sin(t * 3.4);
    const b2 = Math.sin(t * 6.8);

    if (clip === 'attack') {
      const strum = Math.sin(t * 19.0);
      return {
        strict: 1,
        torsoAng: 0.15 + Math.sin(t * 9.0) * 0.04,
        headAng: -0.07 + Math.sin(t * 9.0) * 0.03,
        thighLAng: -0.44, shinLAng: 0.36,
        thighRAng: 0.42,  shinRAng: 0.10,
        armLAng: -0.48,   foreLAng: -0.82,
        armRAng: -0.42 + strum * 0.18, foreRAng: -0.78 + strum * 0.48,
        guitarX: 0.046,   guitarY: -0.116, guitarAng: -0.32 + strum * 0.05,
        bookMode: 'orbit', bookX: 0.255, bookY: -0.305 + Math.sin(t * 7.5) * 0.04, bookAng: 0.16,
        micOn: 0, auraKind: 'attack'
      };
    }

    if (clip === 'dash') {
      const run = Math.sin(t * 16.0);
      return {
        strict: 1,
        torsoAng: 0.24,
        headAng: -0.10,
        thighLAng: -0.46 + run * 0.24, shinLAng: 0.44 - run * 0.18,
        thighRAng:  0.38 - run * 0.24, shinRAng: 0.22 + run * 0.18,
        armLAng: -0.42, foreLAng: -0.78,
        armRAng:  0.34, foreRAng: -0.72,
        guitarX: 0.035, guitarY: -0.108, guitarAng: -0.42,
        bookMode: 'orbit', bookX: -0.20, bookY: -0.26, bookAng: -0.12,
        micOn: 0, auraKind: ''
      };
    }

    if (clip === 'skill') {
      const roar = Math.sin(t * 14.0);
      return {
        strict: 1,
        torsoAng: 0.13 + roar * 0.025,
        headAng: -0.08 + roar * 0.03,
        thighLAng: -0.34, shinLAng: 0.30,
        thighRAng:  0.28, shinRAng: 0.12,
        armLAng: -0.40,   foreLAng: -0.78,
        armRAng: -0.82 + roar * 0.04, foreRAng: -1.12 + roar * 0.06,
        guitarX: 0.028,   guitarY: -0.102, guitarAng: -0.48,
        bookMode: 'orbit', bookX: -0.22, bookY: -0.30 + Math.sin(t * 4.5) * 0.02, bookAng: -0.10,
        micOn: 1, auraKind: 'skill'
      };
    }

    if (clip === 'guard') {
      const gPulse = Math.sin(t * 5.0);
      return {
        strict: 1,
        torsoAng: -0.04,
        headAng: 0.05,
        thighLAng: -0.26, shinLAng: 0.28,
        thighRAng:  0.24, shinRAng: 0.12,
        armLAng: -0.55,   foreLAng: -0.42,
        armRAng: -0.76,   foreRAng: -0.96 + gPulse * 0.03,
        guitarX: 0.005,   guitarY: -0.082, guitarAng: -0.56,
        bookMode: 'handR', bookX: 0.02, bookY: -0.01, bookAng: 0.14,
        micOn: 0, auraKind: 'guard'
      };
    }

    if (clip === 'hit') {
      const jolt = Math.sin(t * 22.0) * 0.05;
      return {
        strict: 1,
        torsoAng: -0.24 + jolt,
        headAng: -0.22 - jolt,
        thighLAng: -0.12, shinLAng: 0.26,
        thighRAng:  0.26, shinRAng: 0.22,
        armLAng: -0.45,   foreLAng: -0.68,
        armRAng:  0.12,   foreRAng: -1.05,
        guitarX: 0.01,    guitarY: -0.105, guitarAng: -0.62,
        bookMode: 'orbit', bookX: 0.22, bookY: -0.20, bookAng: 0.45,
        micOn: 0, auraKind: ''
      };
    }

    if (clip === 'victory') {
      const cheer = Math.sin(t * 4.8);
      return {
        strict: 0,
        torsoAng: -0.03 + cheer * 0.02,
        headAng:  0.02 + cheer * 0.025,
        thighLAng: -0.18, shinLAng: 0.16,
        thighRAng:  0.16, shinRAng: 0.06,
        armLAng: -0.54,   foreLAng: -0.58,
        armRAng: -1.05 + cheer * 0.07, foreRAng: -0.82 + cheer * 0.06,
        guitarX: 0.022,   guitarY: -0.10, guitarAng: -0.46 + cheer * 0.03,
        bookMode: 'handR', bookX: 0.01, bookY: -0.02, bookAng: 0.08,
        micOn: 0, auraKind: 'victory'
      };
    }

    // Default: living 'idle' rock-sensei stance (knees flex smoothly while shoes stay locked on floor)
    const crouch = (b2 + 1) * 0.5; // 0..1 bounce rhythm
    return {
      strict: 0,
      torsoAng: 0.02 + b * 0.025,
      headAng: -0.01 - b * 0.022,
      thighLAng: -0.21 - crouch * 0.055, shinLAng: 0.20 + crouch * 0.095,
      thighRAng:  0.18 + crouch * 0.045, shinRAng: 0.06 + crouch * 0.055,
      armLAng: -0.38 + b * 0.03, foreLAng: -0.92 - b * 0.04,
      armRAng: -0.18 + b2 * 0.04, foreRAng: -0.82 + b2 * 0.08,
      guitarX: 0.040, guitarY: -0.118 + crouch * 0.004, guitarAng: -0.42 + b * 0.025,
      bookMode: 'orbit', bookX: 0.25, bookY: -0.305 + Math.sin(t * 2.9) * 0.022, bookAng: 0.08 + b * 0.05,
      micOn: 0, auraKind: ''
    };
  }

  function resolveClipName(pose, actor) {
    if (actor && actor.state === 'dash') return 'dash';
    if (pose === 'attack' || pose === 'skill' || pose === 'guard' || pose === 'hit' || pose === 'victory') {
      return pose;
    }
    return 'idle';
  }

  function stepBlendState(stateObj, target, dt) {
    const k = Math.min(1, 1 - Math.exp(-Math.max(0.004, dt) * 14));
    const keys = [
      'torsoAng', 'headAng',
      'thighLAng', 'shinLAng', 'thighRAng', 'shinRAng',
      'armLAng', 'foreLAng', 'armRAng', 'foreRAng',
      'guitarX', 'guitarY', 'guitarAng',
      'bookX', 'bookY', 'bookAng', 'micOn'
    ];
    if (!stateObj.curr) {
      stateObj.curr = { ...target };
      return stateObj.curr;
    }
    for (const key of keys) {
      stateObj.curr[key] += (target[key] - stateObj.curr[key]) * k;
    }
    stateObj.curr.strict = target.strict;
    stateObj.curr.bookMode = target.bookMode;
    stateObj.curr.auraKind = target.auraKind;
    return stateObj.curr;
  }

  function drawPart(ctx, map, specs, partName, H) {
    const img = map[partName];
    const sp = specs[partName];
    if (!img || !sp || !img.complete || img.naturalWidth <= 0) return;
    const w = sp.w * H;
    const h = sp.h * H;
    ctx.drawImage(img, -sp.px * w, -sp.py * h, w, h);
  }

  function drawRigEffects(ctx, p, neckPos, handRPos, H, time) {
    if (p.auraKind === 'skill') {
      ctx.save();
      ctx.translate(neckPos.x + 0.095 * H, neckPos.y - 0.055 * H);
      for (let i = 0; i < 3; i++) {
        const phase = (time * 3.1 + i * 0.33) % 1;
        ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - phase) * 0.88})`;
        ctx.lineWidth = Math.max(1.8, (1 - phase) * 4.0);
        ctx.beginPath();
        ctx.arc(0, 0, (0.04 + phase * 0.24) * H, -0.58, 0.58);
        ctx.stroke();
      }
      ctx.restore();
    } else if (p.auraKind === 'attack') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.82)';
      ctx.lineWidth = Math.max(3, H * 0.016);
      ctx.beginPath();
      ctx.arc(0.08 * H, -0.14 * H, 0.27 * H, -1.05, 0.72);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.75)';
      ctx.lineWidth = Math.max(1.5, H * 0.007);
      ctx.beginPath();
      ctx.arc(0.09 * H, -0.14 * H, 0.25 * H, -0.95, 0.62);
      ctx.stroke();
      ctx.restore();
    } else if (p.auraKind === 'guard') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.88)';
      ctx.fillStyle = 'rgba(37, 99, 235, 0.16)';
      ctx.lineWidth = Math.max(2.5, H * 0.011);
      ctx.beginPath();
      ctx.arc(handRPos.x + 0.04 * H, handRPos.y, 0.14 * H, -1.1, 1.1);
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }
  }

  function draw(ctx, fighterId, actor, opts) {
    const def = RIGS[fighterId];
    if (!def || !isReady(fighterId)) return false;
    const map = imgCache[fighterId];
    const specs = def.parts;
    const anc = def.anchors;
    const H = (opts.height || 300) * (def.scaleBoost || 1);
    const facing = opts.facing === -1 ? -1 : 1;
    const time = opts.time || 0;
    const dt = opts.dt || 0.016;
    const clipName = resolveClipName(opts.pose || 'idle', actor);

    const holder = actor || opts;
    if (!holder._puppetBlend) holder._puppetBlend = {};
    const target = evalClip(clipName, time);
    const p = stepBlendState(holder._puppetBlend, target, dt);

    // 2-bone analytical grounding: solve pelvisY so the lowest shoe sole stays locked on floorY
    const footLy = anc.hipL.y + anc.thighLen * Math.cos(p.thighLAng) + anc.shinLenL * Math.cos(p.thighLAng + p.shinLAng);
    const footRy = anc.hipR.y + anc.thighLen * Math.cos(p.thighRAng) + anc.shinLenR * Math.cos(p.thighRAng + p.shinRAng);
    const lowestRel = Math.max(footLy, footRy);
    const pelvisY = opts.y - lowestRel * H;

    // Precompute hand & neck coordinates in pelvis-local space for props/VFX
    const neckWorld = {
      x: (Math.cos(p.torsoAng) * anc.neck.x - Math.sin(p.torsoAng) * anc.neck.y) * H,
      y: (Math.sin(p.torsoAng) * anc.neck.x + Math.cos(p.torsoAng) * anc.neck.y) * H
    };
    const shRWorld = {
      x: (Math.cos(p.torsoAng) * anc.shoulderR.x - Math.sin(p.torsoAng) * anc.shoulderR.y) * H,
      y: (Math.sin(p.torsoAng) * anc.shoulderR.x + Math.cos(p.torsoAng) * anc.shoulderR.y) * H
    };
    const a1 = p.torsoAng + p.armRAng;
    const a2 = a1 + p.foreRAng;
    const handRWorld = {
      x: shRWorld.x - Math.sin(a1) * anc.upperLen * H - Math.sin(a2) * anc.handOff * H,
      y: shRWorld.y + Math.cos(a1) * anc.upperLen * H + Math.cos(a2) * anc.handOff * H
    };

    ctx.save();
    ctx.translate(opts.x, pelvisY);
    if (opts.rot) ctx.rotate(opts.rot);
    ctx.scale(facing, 1);

    if (opts.shadowColor) {
      ctx.shadowColor = opts.shadowColor;
      ctx.shadowBlur = opts.shadowBlur || 16;
    }

    // 1. Back (Left) Leg -> Back (Left) Arm
    ctx.save();
    ctx.translate(anc.hipL.x * H, anc.hipL.y * H);
    ctx.rotate(p.thighLAng);
    drawPart(ctx, map, specs, 'thigh_l', H);
    ctx.translate(0, anc.thighLen * H);
    ctx.rotate(p.shinLAng);
    drawPart(ctx, map, specs, 'shin_l', H);
    ctx.restore();

    ctx.save();
    ctx.rotate(p.torsoAng);
    ctx.translate(anc.shoulderL.x * H, anc.shoulderL.y * H);
    ctx.rotate(p.armLAng);
    drawPart(ctx, map, specs, 'upper_arm_l', H);
    ctx.translate(0, anc.upperLen * H);
    ctx.rotate(p.foreLAng);
    drawPart(ctx, map, specs, 'forearm_l', H);
    ctx.restore();

    // 2. Front (Right) Leg
    ctx.save();
    ctx.translate(anc.hipR.x * H, anc.hipR.y * H);
    ctx.rotate(p.thighRAng);
    drawPart(ctx, map, specs, 'thigh_r', H);
    ctx.translate(0, anc.thighLen * H);
    ctx.rotate(p.shinRAng);
    drawPart(ctx, map, specs, 'shin_r', H);
    ctx.restore();

    // 3. Head (inserted behind shirt collar) + Torso + Stratocaster
    ctx.save();
    ctx.rotate(p.torsoAng);
    ctx.save();
    ctx.translate(anc.neck.x * H, anc.neck.y * H);
    ctx.rotate(p.headAng);
    drawPart(ctx, map, specs, p.strict ? 'head_strict' : 'head_friendly', H);
    ctx.restore();

    drawPart(ctx, map, specs, 'torso', H);

    ctx.save();
    ctx.translate(p.guitarX * H, p.guitarY * H);
    ctx.rotate(p.guitarAng);
    drawPart(ctx, map, specs, 'strat_guitar', H);
    ctx.restore();

    // 4. Front (Right) Arm + Prop (Beatbox Mic in skill / Book in guard & victory)
    ctx.save();
    ctx.translate(anc.shoulderR.x * H, anc.shoulderR.y * H);
    ctx.rotate(p.armRAng);
    drawPart(ctx, map, specs, 'upper_arm_r', H);
    ctx.translate(0, anc.upperLen * H);
    ctx.rotate(p.foreRAng);
    drawPart(ctx, map, specs, 'forearm_r', H);

    if (p.micOn > 0.35) {
      ctx.save();
      ctx.translate(0.032 * H, anc.handOff * H);
      ctx.rotate(1.42);
      ctx.globalAlpha = Math.min(1, p.micOn);
      drawPart(ctx, map, specs, 'beatbox_mic', H);
      ctx.restore();
    }
    if (p.bookMode === 'handR') {
      ctx.save();
      ctx.translate(p.bookX * H, (anc.handOff + p.bookY) * H);
      ctx.rotate(p.bookAng - p.torsoAng - p.armRAng - p.foreRAng);
      drawPart(ctx, map, specs, 'poetry_book', H);
      ctx.restore();
    }
    ctx.restore();
    ctx.restore(); // end torso space

    // 5. Floating Orbiting Poetry Book (idle / attack / skill / hit)
    if (p.bookMode === 'orbit') {
      ctx.save();
      ctx.translate(p.bookX * H, p.bookY * H);
      ctx.rotate(p.bookAng);
      drawPart(ctx, map, specs, 'poetry_book', H);
      ctx.restore();
    }

    // 6. Real-time Sonic / Slash / Guard Canvas VFX
    drawRigEffects(ctx, p, neckWorld, handRWorld, H, time);

    ctx.restore();
    return true;
  }

  // Live Home Hub Showcase State
  const hubState = {
    fighterId: '',
    pose: 'idle',
    dimmed: false,
    _puppetBlend: null
  };

  function setHubPreview(fighterId, pose = 'idle', dimmed = false) {
    if (hasRig(fighterId)) {
      preloadRig(fighterId);
      hubState.fighterId = fighterId;
      hubState.pose = pose || 'idle';
      hubState.dimmed = Boolean(dimmed);
    } else {
      hubState.fighterId = '';
    }
  }

  function renderHubPreview(time, dt) {
    if (!hubState.fighterId) return;
    const canvas = document.getElementById('hubHeroPuppetCanvas');
    if (!canvas || canvas.style.display === 'none') return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(240, Math.round(rect.width || 380));
    const ch = Math.max(280, Math.round(rect.height || 440));
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    if (hubState.dimmed) {
      ctx.filter = 'brightness(0.84) saturate(0.82)';
    } else {
      ctx.filter = 'none';
    }

    if (!isReady(hubState.fighterId)) {
      const fb = document.getElementById('hubHeroImg');
      if (fb && fb.complete && fb.naturalWidth > 0) {
        const sc = Math.min(cw / fb.naturalWidth, (ch * 0.88) / fb.naturalHeight);
        const dw = fb.naturalWidth * sc;
        const dh = fb.naturalHeight * sc;
        ctx.drawImage(fb, (cw - dw) * 0.5, ch * 0.94 - dh, dw, dh);
      }
      ctx.filter = 'none';
      return;
    }

    const actorStub = {
      state: hubState.pose === 'victory' ? 'victory' : 'idle',
      _puppetBlend: hubState._puppetBlend || (hubState._puppetBlend = {})
    };
    draw(ctx, hubState.fighterId, actorStub, {
      x: cw * 0.48,
      y: ch * 0.94,
      height: ch * 0.86,
      facing: 1,
      pose: hubState.pose,
      time,
      dt,
      shadowColor: '#38bdf8',
      shadowBlur: 18
    });
    ctx.filter = 'none';
  }

  return {
    preloadRig,
    hasRig,
    isReady,
    shouldUseRig,
    draw,
    setHubPreview,
    renderHubPreview
  };
})();
