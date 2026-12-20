// Visual effects engine: signature invention props, comic speech bubbles, particles, slashes, cut-in
window.QF = window.QF || {};

QF.Effects = (() => {
  const particles = [];
  const slashes = [];
  const rings = [];
  const projectiles = [];
  const inventions = [];
  const quotes = [];
  const popups = [];
  const groundCracks = [];
  const impactStars = [];
  const domainWaves = [];

  const cam = {
    shake: 0,
    kickX: 0,
    kickY: 0,
    zoom: 1,
    targetZoom: 1,
    focusX: 0,
    targetFocusX: 0,
    dimAlpha: 0,
    targetDim: 0,
    flashAlpha: 0,
    flashColor: '#ffffff',
    hitStop: 0,
    timeScale: 1,
    slowMoTimer: 0,
    speedLines: 0,
    speedColor: '#ffffff'
  };

  let cutin = null;
  let koStamp = null;

  function clear() {
    particles.length = 0;
    slashes.length = 0;
    rings.length = 0;
    projectiles.length = 0;
    inventions.length = 0;
    quotes.length = 0;
    popups.length = 0;
    groundCracks.length = 0;
    impactStars.length = 0;
    domainWaves.length = 0;
    cutin = null;
    koStamp = null;
    cam.shake = 0;
    cam.kickX = 0;
    cam.kickY = 0;
    cam.zoom = 1;
    cam.targetZoom = 1;
    cam.focusX = 0;
    cam.targetFocusX = 0;
    cam.dimAlpha = 0;
    cam.targetDim = 0;
    cam.flashAlpha = 0;
    cam.hitStop = 0;
    cam.timeScale = 1;
    cam.slowMoTimer = 0;
    cam.speedLines = 0;
  }

  function spawnBurst(x, y, color, accent, count = 24, speed = 520, kind = 'spark') {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.25 + Math.random() * 0.95);
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 5 + Math.random() * 9,
        life: 0,
        maxLife: 0.32 + Math.random() * 0.42,
        color: i % 3 === 0 ? accent : color,
        kind,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        gravity: 640
      });
    }
  }

  function getArena(h) {
    if (QF.Renderer && QF.Renderer.getArenaMetrics) {
      return QF.Renderer.getArenaMetrics();
    }
    const vh = h || 720;
    return { arenaTop: vh * 0.54, floorY: vh * 0.97, availableH: vh * 0.43 };
  }

  function spawnAmbient(w, h, stageId, dt) {
    if (particles.length > 260 || Math.random() > dt * 16) return;
    const m = getArena(h);
    if (stageId === 'dojo') {
      if (Math.random() < 0.45) {
        // Drifting autumn maple petals across lower battle arena
        particles.push({
          x: -20 + Math.random() * (w * 0.85),
          y: m.arenaTop + Math.random() * (m.availableH * 0.36),
          vx: 38 + Math.random() * 48,
          vy: 28 + Math.random() * 34,
          size: 5 + Math.random() * 4,
          life: 0,
          maxLife: 2.2 + Math.random() * 1.2,
          color: Math.random() < 0.55 ? '#ff5a1c' : '#fbbf24',
          kind: 'petal',
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 4,
          gravity: 0
        });
      } else {
        particles.push({
          x: Math.random() * w,
          y: h * 0.96 + Math.random() * 12,
          vx: (Math.random() - 0.5) * 35,
          vy: -45 - Math.random() * 55,
          size: 2.5 + Math.random() * 3,
          life: 0,
          maxLife: 1.6 + Math.random() * 1.1,
          color: '#ffaa44',
          kind: 'glow',
          rot: 0, vrot: 0, gravity: 0
        });
      }
    } else if (stageId === 'orbital') {
      particles.push({
        x: Math.random() * w,
        y: m.arenaTop + Math.random() * (m.availableH * 0.85),
        vx: -20 - Math.random() * 40,
        vy: (Math.random() - 0.5) * 12,
        size: 1.5 + Math.random() * 2.5,
        life: 0,
        maxLife: 2.2,
        color: Math.random() < 0.5 ? '#ffffff' : '#7dd3fc',
        kind: 'glow',
        rot: 0, vrot: 0, gravity: 0
      });
    } else {
      particles.push({
        x: Math.random() * w,
        y: h * 0.96,
        vx: (Math.random() - 0.5) * 24,
        vy: -60 - Math.random() * 90,
        size: 2.5 + Math.random() * 3.5,
        life: 0,
        maxLife: 1.4 + Math.random() * 1.2,
        color: Math.random() < 0.5 ? '#3af0ff' : '#ff4dd2',
        kind: 'glow',
        rot: 0, vrot: 0, gravity: 0
      });
    }
  }

  function spawnSlash(x, y, angle, radius, color, accent) {
    slashes.push({ x, y, angle, radius, color, accent, life: 0, maxLife: 0.24 });
  }

  function spawnRing(x, y, color, maxR = 190, width = 10) {
    rings.push({ x, y, color, maxR, width, life: 0, maxLife: 0.36 });
  }

  function spawnQuoteBubble(x, y, text, color = '#ffd23f', side = -1) {
    if (side >= 0) {
      for (let i = quotes.length - 1; i >= 0; i--) {
        if (quotes[i].side === side) quotes.splice(i, 1);
      }
    }
    quotes.push({
      x, y, text, color, side,
      life: 0,
      maxLife: 1.5
    });
    if (quotes.length > 2) quotes.shift();
  }

  function spawnInventionEffect(opts) {
    inventions.push({
      kind: opts.kind, // 'starlink' | 'spacex' | 'tesla_arc' | 'wardenclyffe' | 'relativity' | 'blackhole' | 'retina' | 'spotlight' | 'punchcards'
      fromX: opts.fromX,
      fromY: opts.fromY,
      toX: opts.toX,
      toY: opts.toY,
      color: opts.color,
      accent: opts.accent,
      life: 0,
      maxLife: opts.duration || 0.72,
      hitFired: false,
      hitAt: opts.hitAt || 0.26,
      onHit: opts.onHit
    });
  }

  function spawnPopup(x, y, text, color = '#ffd23f', scale = 1) {
    popups.push({
      x, y,
      vy: -120 * scale,
      text, color, scale,
      life: 0,
      maxLife: 1.0
    });
  }

  function spawnChakraOrbs(fromX, fromY, toX, toY, color, accent, count = 8) {
    for (let i = 0; i < count; i++) {
      const ang = (i / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
      const spd = 120 + Math.random() * 140;
      particles.push({
        x: fromX + (Math.random() - 0.5) * 32,
        y: fromY + (Math.random() - 0.5) * 18,
        vx: Math.cos(ang) * spd * 0.45,
        vy: Math.sin(ang) * spd * 0.45,
        targetX: toX,
        targetY: toY,
        homing: 7.5 + Math.random() * 4.5,
        size: 7 + Math.random() * 6,
        life: 0,
        maxLife: 0.46 + Math.random() * 0.18,
        color: i % 2 === 0 ? accent : color,
        kind: 'orb',
        rot: 0,
        vrot: 0,
        gravity: 0
      });
    }
  }

  function spawnSkillAura(x, y, color, glow) {
    // Rising lower-arena chakra light pillar (stays below upper exercise panels)
    const m = getArena();
    const pillarH = Math.min(210, m.availableH * 0.85);
    particles.push({
      x,
      y,
      vx: 0,
      vy: -40,
      size: 64,
      pillarH,
      life: 0,
      maxLife: 0.62,
      color: glow || color,
      kind: 'pillar',
      rot: 0,
      vrot: 0,
      gravity: 0
    });
    spawnRing(x, y - 30, glow || color, Math.min(185, m.availableH * 0.65), 10);
    spawnRing(x, y - 30, '#ffffff', Math.min(135, m.availableH * 0.48), 6);
    for (let i = 0; i < 20; i++) {
      particles.push({
        x: x + (Math.random() - 0.5) * 90,
        y: y - Math.random() * 35,
        vx: (Math.random() - 0.5) * 75,
        vy: -160 - Math.random() * 200,
        size: 6 + Math.random() * 7,
        life: 0,
        maxLife: 0.48 + Math.random() * 0.25,
        color: i % 3 === 0 ? '#ffffff' : (glow || color),
        kind: 'star',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
        gravity: -40
      });
    }
  }

  function spawnCelebrationBurst(x, y, color, accent) {
    spawnRing(x, y, '#ffd23f', 210, 10);
    const palette = ['#ffd23f', '#ffffff', accent || '#38bdf8', color];
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = 220 + Math.random() * 360;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        size: 8 + Math.random() * 7,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
        color: palette[i % palette.length],
        kind: i % 2 === 0 ? 'star' : 'confetti',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        gravity: 340
      });
    }
  }

  function spawnStreakEmber(x, y, color, accent) {
    if (particles.length > 280) return;
    particles.push({
      x: x + (Math.random() - 0.5) * 120,
      y: y - Math.random() * 25,
      vx: (Math.random() - 0.5) * 32,
      vy: -75 - Math.random() * 85,
      size: 5 + Math.random() * 5,
      life: 0,
      maxLife: 0.55 + Math.random() * 0.35,
      color: Math.random() < 0.5 ? '#ffd23f' : (accent || color),
      kind: 'glow',
      rot: 0,
      vrot: 0,
      gravity: -35
    });
  }

  function spawnMissPuff(x, y) {
    for (let i = 0; i < 7; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      particles.push({
        x: x + (Math.random() - 0.5) * 65,
        y: y - 10 - Math.random() * 35,
        vx: side * (35 + Math.random() * 80),
        vy: -35 - Math.random() * 65,
        size: 14 + Math.random() * 14,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.25,
        color: i % 2 === 0 ? '#cbd5e1' : '#94a3b8',
        kind: 'smoke',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 4,
        gravity: -15
      });
    }
  }

  function spawnFloorDust(x, floorY, dir = 1, color = '#e2e8f0', count = 7) {
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.15) * (95 + Math.random() * 90);
      particles.push({
        x: x + (Math.random() - 0.5) * 26,
        y: (floorY || 500) - 4 - Math.random() * 14,
        vx: dir * spread,
        vy: -20 - Math.random() * 55,
        size: 10 + Math.random() * 12,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.18,
        color: i % 2 === 0 ? color : '#cbd5e1',
        kind: 'smoke',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 5,
        gravity: -12
      });
    }
  }

  function spawnConfetti(w, h, count = 68) {
    const colors = ['#ffd23f', '#00e5ff', '#ff5a1c', '#4ade80', '#ec4899', '#a855f7', '#ffffff'];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * w,
        y: -15 - Math.random() * (h * 0.35),
        vx: (Math.random() - 0.5) * 140,
        vy: 110 + Math.random() * 180,
        size: 8 + Math.random() * 7,
        life: 0,
        maxLife: 2.2 + Math.random() * 1.4,
        color: colors[i % colors.length],
        kind: i % 5 === 0 ? 'star' : 'confetti',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
        gravity: 75
      });
    }
  }

  function spawnDomainWave(x, y, color, glow) {
    const m = getArena();
    domainWaves.push({
      x,
      y: y || m.hitY,
      maxR: Math.max(m.w || 1280, m.availableH * 2.2),
      color: color || '#ff4a1c',
      glow: glow || '#ffd23f',
      life: 0,
      maxLife: 0.72
    });
  }

  function spawnSkirmishClash(x, y, colA = '#00e5ff', colB = '#ffd23f') {
    spawnRing(x, y, '#ffffff', 120, 6);
    spawnRing(x, y, colA, 155, 5);
    spawnSlash(x, y, -0.55 + (Math.random() - 0.5) * 0.3, 88, colA, '#ffffff');
    spawnSlash(x, y, 0.55 + (Math.random() - 0.5) * 0.3, 88, colB, '#ffffff');
    spawnBurst(x, y, colA, colB, 16, 460, 'spark');
    spawnBurst(x, y, '#ffffff', colB, 5, 340, 'star');
  }

  function triggerSceneJump(color = '#00e5ff') {
    const m = getArena();
    const cx = (m.w || 1280) * 0.5;
    const cy = m.hitY || (m.floorY - 90);
    cam.speedLines = Math.max(cam.speedLines, 0.58);
    cam.speedColor = color;
    cam.flashAlpha = Math.max(cam.flashAlpha, 0.22);
    cam.flashColor = color;
    cam.targetZoom = Math.max(cam.targetZoom, 1.07);
    spawnDomainWave(cx, cy, color, '#ffffff');
    spawnRing(cx, cy, color, 260, 10);
    spawnBurst(cx, cy, color, '#ffd23f', 24, 620, 'star');
  }

  function triggerHitImpact(x, y, dir, fighter, power = 'light', opts = {}) {
    const m = getArena();
    const isSuper = power === 'super';
    const isCrit = power === 'crit' || Boolean(opts.isCrit) || Boolean(opts.isAwakened);
    const isHeavy = power === 'heavy' || isCrit || isSuper;

    cam.shake = Math.max(cam.shake, isSuper ? 34 : isCrit ? 25 : isHeavy ? 19 : 11);
    const kickMag = isSuper ? 26 : isCrit ? 18 : isHeavy ? 12 : 6;
    cam.kickX = Math.max(-34, Math.min(34, (cam.kickX || 0) + (dir || 1) * kickMag));
    cam.kickY = Math.max(-16, Math.min(16, (cam.kickY || 0) - (isSuper ? 10 : isHeavy ? 5 : 2)));
    cam.hitStop = Math.max(cam.hitStop, isSuper ? 0.145 : isCrit ? 0.105 : isHeavy ? 0.08 : 0.045);
    cam.flashAlpha = Math.max(cam.flashAlpha, isSuper ? 0.56 : isCrit ? 0.36 : isHeavy ? 0.24 : 0.12);
    cam.flashColor = isSuper || isCrit ? fighter.accent : '#ffffff';
    cam.targetZoom = Math.max(cam.targetZoom, isSuper ? 1.15 : isCrit ? 1.10 : isHeavy ? 1.07 : 1.03);
    cam.speedLines = Math.max(cam.speedLines, isSuper ? 0.75 : isCrit ? 0.48 : isHeavy ? 0.30 : 0.14);
    cam.speedColor = fighter.glow;

    impactStars.push({
      x,
      y,
      radius: isSuper ? 145 : isCrit ? 112 : isHeavy ? 92 : 64,
      points: 12,
      color: fighter.glow || '#ffd23f',
      accent: '#ffffff',
      rot: Math.random() * Math.PI,
      life: 0,
      maxLife: isSuper ? 0.28 : 0.20
    });

    spawnRing(x, y, fighter.glow, isSuper ? 310 : isCrit ? 240 : isHeavy ? 200 : 135, isSuper ? 16 : 10);
    spawnRing(x, y, '#ffffff', isSuper ? 235 : isHeavy ? 145 : 95, isSuper ? 10 : 6);
    if (isHeavy) spawnRing(x, y, fighter.color, isSuper ? 360 : 250, 7);

    const ang = dir > 0 ? -0.35 + (Math.random() - 0.5) * 0.5 : Math.PI + 0.35 + (Math.random() - 0.5) * 0.5;
    spawnSlash(x, y, ang, isSuper ? 200 : isCrit ? 155 : isHeavy ? 135 : 96, fighter.color, fighter.accent);
    spawnSlash(x, y, ang + 0.85, isSuper ? 175 : isHeavy ? 115 : 76, fighter.accent, '#ffffff');

    spawnBurst(x, y, fighter.color, fighter.accent, isSuper ? 56 : isCrit ? 38 : isHeavy ? 30 : 20, isSuper ? 860 : 580, 'spark');
    spawnBurst(x, y, fighter.glow, '#ffffff', isSuper ? 18 : isHeavy ? 10 : 5, isSuper ? 640 : 420, 'star');

    if (isHeavy) {
      const branches = [];
      const count = isSuper ? 7 : isCrit ? 5 : 4;
      for (let b = 0; b < count; b++) {
        const baseAng = (b / Math.max(1, count - 1) - 0.5) * 2.2;
        const len = (isSuper ? 120 : 80) * (0.65 + Math.random() * 0.5);
        branches.push({
          dx1: Math.sin(baseAng) * len * 0.5,
          dy1: Math.cos(baseAng) * 14 * (b % 2 === 0 ? 1 : -1),
          dx2: Math.sin(baseAng + (Math.random() - 0.5) * 0.4) * len,
          dy2: (Math.random() - 0.5) * 26
        });
      }
      groundCracks.push({
        x,
        y: (m.floorY || y + 40) - 2,
        color: fighter.glow || '#ffd23f',
        accent: fighter.color || '#ff4a1c',
        branches,
        life: 0,
        maxLife: isSuper ? 0.72 : 0.48
      });
    }

    if (isHeavy) {
      const wedgeCount = isSuper ? 14 : 9;
      for (let i = 0; i < wedgeCount; i++) {
        const wAng = (i / wedgeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const spd = (isSuper ? 720 : 520) * (0.7 + Math.random() * 0.5);
        particles.push({
          x, y,
          vx: Math.cos(wAng) * spd,
          vy: Math.sin(wAng) * spd,
          size: isSuper ? 28 : 20,
          life: 0,
          maxLife: 0.24 + Math.random() * 0.12,
          color: i % 2 === 0 ? '#070912' : fighter.accent,
          kind: 'wedge',
          rot: wAng,
          vrot: 0,
          gravity: 0
        });
      }
    }
  }

  function spawnTransformBurst(x, y, color, glow) {
    const m = getArena();
    const maxR = Math.min(260, m.availableH * 0.92);
    impactStars.push({
      x,
      y: y - 48,
      radius: maxR * 0.9,
      points: 12,
      color: glow || '#ffd23f',
      accent: '#ffffff',
      rot: Math.random() * Math.PI,
      life: 0,
      maxLife: 0.34
    });
    spawnRing(x, y - 35, glow || '#ffd23f', maxR, 14);
    spawnRing(x, y - 35, '#ffffff', maxR * 0.72, 9);
    spawnRing(x, y - 35, color || '#00e5ff', maxR * 0.48, 7);
    spawnSkillAura(x, y, color, glow);
    spawnBurst(x, y - 40, glow || color, '#ffffff', 36, 620, 'star');
    cam.shake = Math.max(cam.shake, 16);
    cam.flashAlpha = Math.max(cam.flashAlpha, 0.34);
    cam.flashColor = glow || '#ffd23f';
  }

  function triggerSuperCutin(side, fighter, spriteImg) {
    cutin = {
      side,
      fighter,
      spriteImg,
      eyebrow: 'SECRET TECHNIQUE // ULTIMATE',
      title: fighter.superName,
      subtitle: fighter.skillCallout || fighter.quote || '',
      life: 0,
      maxLife: 0.92
    };
    cam.dimAlpha = 0.72;
    cam.targetDim = 0.68;
    cam.targetZoom = 1.12;
    cam.speedLines = 0.85;
    cam.speedColor = fighter.glow;
  }

  function triggerAwakenCutin(side, fighter, spriteImg) {
    const aw = fighter.awaken || {};
    cutin = {
      side,
      fighter,
      spriteImg,
      isAwaken: true,
      eyebrow: aw.type === 'domain' ? 'DOMAIN EXPANSION // REALM UNLEASHED' : 'ARMOR OVERDRIVE // FULL TRANSFORMATION',
      title: aw.name || fighter.superName,
      subtitle: aw.callout || fighter.quote || '',
      life: 0,
      maxLife: 1.05
    };
    cam.dimAlpha = 0.78;
    cam.targetDim = 0.72;
    cam.targetZoom = 1.14;
    cam.speedLines = 0.95;
    cam.speedColor = aw.glow || fighter.glow;
  }

  function triggerKO(x, y, color, finisherId = 'fin_classic') {
    cam.slowMoTimer = 0.95;
    cam.timeScale = 0.24;
    cam.shake = 30;
    cam.flashAlpha = 0.68;
    cam.flashColor = '#ffffff';
    cam.targetZoom = 1.16;
    cam.targetFocusX = x;
    spawnRing(x, y, '#ff3333', 340, 16);
    spawnRing(x, y, '#ffd23f', 240, 10);
    spawnBurst(x, y, color, '#ffffff', 52, 820, 'spark');
    const items = (window.QF && window.QF.PROGRESSION && window.QF.PROGRESSION.SHOP_ITEMS) || [];
    const fin = items.find(it => it.id === finisherId && it.kind === 'finisher');
    if (fin && fin.id !== 'fin_classic' && fin.banner) {
      koStamp = {
        id: fin.id,
        banner: fin.banner,
        icon: fin.icon || '💥',
        color: fin.color || color || '#ffd23f',
        life: 0,
        maxLife: 1.65
      };
      spawnBurst(x, y, fin.color || '#ffd23f', '#ffffff', 36, 760, 'star');
    }
  }

  function update(rawDt, arenaW, arenaH, stageId) {
    if (cam.hitStop > 0) {
      cam.hitStop -= rawDt;
      cam.shake *= Math.pow(0.05, rawDt);
      cam.flashAlpha = Math.max(0, cam.flashAlpha - rawDt * 2.5);
      return 0;
    }

    if (cam.slowMoTimer > 0) {
      cam.slowMoTimer -= rawDt;
      if (cam.slowMoTimer <= 0) {
        cam.timeScale = 1;
        cam.targetZoom = 1;
        cam.targetFocusX = 0;
      }
    }

    const dt = rawDt * cam.timeScale;

    cam.shake *= Math.pow(0.002, rawDt);
    if (cam.shake < 0.2) cam.shake = 0;
    cam.kickX = (cam.kickX || 0) * Math.pow(0.0012, rawDt);
    cam.kickY = (cam.kickY || 0) * Math.pow(0.0012, rawDt);
    if (Math.abs(cam.kickX) < 0.15) cam.kickX = 0;
    if (Math.abs(cam.kickY) < 0.15) cam.kickY = 0;
    cam.zoom += (cam.targetZoom - cam.zoom) * Math.min(1, rawDt * 8);
    cam.focusX += (cam.targetFocusX - cam.focusX) * Math.min(1, rawDt * 7);
    cam.dimAlpha += (cam.targetDim - cam.dimAlpha) * Math.min(1, rawDt * 8);
    cam.flashAlpha = Math.max(0, cam.flashAlpha - rawDt * 2.4);
    cam.speedLines = Math.max(0, cam.speedLines - rawDt);

    if (cutin) {
      cutin.life += rawDt;
      if (cutin.life >= cutin.maxLife) {
        cutin = null;
        cam.targetDim = 0;
        if (cam.slowMoTimer <= 0) {
          cam.targetZoom = 1;
          cam.targetFocusX = 0;
        }
      }
    } else if (cam.slowMoTimer <= 0 && cam.targetZoom > 1.001) {
      cam.targetZoom += (1 - cam.targetZoom) * Math.min(1, rawDt * 7);
    }

    if (koStamp) {
      koStamp.life += rawDt;
      if (koStamp.life >= koStamp.maxLife) koStamp = null;
    }

    spawnAmbient(arenaW, arenaH, stageId, dt);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) { particles.splice(i, 1); continue; }
      if (p.homing) {
        const dx = p.targetX - p.x;
        const dy = p.targetY - p.y;
        p.vx += dx * p.homing * dt;
        p.vy += dy * p.homing * dt;
        p.vx *= Math.pow(0.2, dt);
        p.vy *= Math.pow(0.2, dt);
      } else {
        p.vy += p.gravity * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }

    for (let i = slashes.length - 1; i >= 0; i--) {
      slashes[i].life += dt;
      if (slashes[i].life >= slashes[i].maxLife) slashes.splice(i, 1);
    }

    for (let i = rings.length - 1; i >= 0; i--) {
      rings[i].life += dt;
      if (rings[i].life >= rings[i].maxLife) rings.splice(i, 1);
    }

    for (let i = groundCracks.length - 1; i >= 0; i--) {
      groundCracks[i].life += dt;
      if (groundCracks[i].life >= groundCracks[i].maxLife) groundCracks.splice(i, 1);
    }

    for (let i = impactStars.length - 1; i >= 0; i--) {
      impactStars[i].life += dt;
      if (impactStars[i].life >= impactStars[i].maxLife) impactStars.splice(i, 1);
    }

    for (let i = domainWaves.length - 1; i >= 0; i--) {
      domainWaves[i].life += dt;
      if (domainWaves[i].life >= domainWaves[i].maxLife) domainWaves.splice(i, 1);
    }

    for (let i = inventions.length - 1; i >= 0; i--) {
      const inv = inventions[i];
      inv.life += dt;
      const t = inv.life / inv.maxLife;
      if (!inv.hitFired && t >= inv.hitAt) {
        inv.hitFired = true;
        if (inv.onHit) inv.onHit();
      }
      if (inv.life >= inv.maxLife) inventions.splice(i, 1);
    }

    for (let i = quotes.length - 1; i >= 0; i--) {
      quotes[i].life += rawDt;
      if (quotes[i].life >= quotes[i].maxLife) quotes.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pp = popups[i];
      pp.life += rawDt;
      pp.y += pp.vy * rawDt;
      pp.vy *= Math.pow(0.15, rawDt);
      if (pp.life >= pp.maxLife) popups.splice(i, 1);
    }

    return dt;
  }

  function drawLightningBolt(ctx, x1, y1, x2, y2, color, width = 5) {
    const segs = 7;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    for (let i = 1; i < segs; i++) {
      const k = i / segs;
      const jx = (Math.random() - 0.5) * 34;
      const jy = (Math.random() - 0.5) * 34;
      ctx.lineTo(x1 + (x2 - x1) * k + jx, y1 + (y2 - y1) * k + jy);
    }
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.5, width * 0.42);
    ctx.stroke();
    ctx.restore();
  }

  function renderInventions(ctx, w, h) {
    const m = getArena(h);
    const arenaTopY = m.arenaTop + 4;
    const arenaBotY = m.floorY - 4;
    for (const inv of inventions) {
      const t = Math.min(1, inv.life / inv.maxLife);
      const alpha = t > 0.78 ? 1 - (t - 0.78) / 0.22 : 1;
      ctx.save();
      ctx.globalAlpha = alpha;

      if (inv.kind === 'starlink') {
        const satX = inv.toX;
        const satY = arenaTopY + 26;
        ctx.fillStyle = '#0ea5e9';
        ctx.strokeStyle = '#0c1022';
        ctx.lineWidth = 2.5;
        ctx.fillRect(satX - 42, satY - 7, 28, 14);
        ctx.strokeRect(satX - 42, satY - 7, 28, 14);
        ctx.fillRect(satX + 14, satY - 7, 28, 14);
        ctx.strokeRect(satX + 14, satY - 7, 28, 14);
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(satX, satY, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (t > 0.16) {
          const beamW = 34 * Math.sin(Math.min(1, (t - 0.16) / 0.62) * Math.PI);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(56, 214, 255, 0.72)';
          ctx.shadowColor = '#38d6ff';
          ctx.shadowBlur = 28;
          ctx.fillRect(satX - beamW * 0.9, satY + 12, beamW * 1.8, arenaBotY - satY);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(satX - beamW * 0.34, satY + 12, beamW * 0.68, arenaBotY - satY);
          ctx.restore();
        }
      } else if (inv.kind === 'spacex') {
        const startY = arenaTopY;
        const dropT = Math.min(1, t / inv.hitAt);
        const ry = startY + (inv.toY - startY) * (dropT * dropT);
        const rx = inv.toX;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#ff6b1a';
        ctx.shadowColor = '#ff4a1c';
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.moveTo(rx - 22, ry - 48);
        ctx.lineTo(rx + 22, ry - 48);
        ctx.lineTo(rx, ry - 128 - Math.random() * 28);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#0c1022';
        ctx.lineWidth = 3;
        [-22, 0, 22].forEach((ox, idx) => {
          const bh = idx === 1 ? 82 : 60;
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(rx + ox - 8, ry - bh, 16, bh);
          ctx.strokeRect(rx + ox - 8, ry - bh, 16, bh);
          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.moveTo(rx + ox - 8, ry);
          ctx.lineTo(rx + ox + 8, ry);
          ctx.lineTo(rx + ox, ry + 18);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });
      } else if (inv.kind === 'tesla_arc') {
        drawLightningBolt(ctx, inv.fromX, inv.fromY, inv.toX, inv.toY, '#00f0ff', 7);
        drawLightningBolt(ctx, inv.fromX, inv.fromY - 12, inv.toX, inv.toY + 14, '#70f3ff', 4);
      } else if (inv.kind === 'wardenclyffe') {
        // Wardenclyffe Tower silhouette + multiple storm bolts
        const tx = inv.fromX;
        const floor = h * 0.96;
        ctx.strokeStyle = '#00d9ff';
        ctx.fillStyle = '#1e293b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(tx - 26, floor);
        ctx.lineTo(tx - 8, floor - 140);
        ctx.lineTo(tx + 8, floor - 140);
        ctx.lineTo(tx + 26, floor);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#70f3ff';
        ctx.beginPath();
        ctx.arc(tx, floor - 152, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawLightningBolt(ctx, tx, floor - 152, inv.toX, inv.toY - 25, '#00f0ff', 8);
        drawLightningBolt(ctx, inv.toX + (Math.random() - 0.5) * 50, 0, inv.toX, inv.toY, '#a5f3fc', 6);
      } else if (inv.kind === 'relativity') {
        const px = inv.fromX + (inv.toX - inv.fromX) * Math.min(1, t / inv.hitAt);
        const py = inv.fromY + (inv.toY - inv.fromY) * Math.min(1, t / inv.hitAt);
        ctx.translate(px, py);
        ctx.rotate(t * 9);
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 40, 14, 0.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, 40, 14, -0.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.rotate(-t * 9);
        ctx.font = '900 28px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#0c1022';
        ctx.strokeText('E=mc²', 0, 0);
        ctx.fillStyle = '#fff9d6';
        ctx.fillText('E=mc²', 0, 0);
      } else if (inv.kind === 'blackhole') {
        const bx = inv.toX;
        const by = inv.toY - 20;
        const r = 56 * Math.sin(Math.min(1, t * 1.1) * Math.PI);
        ctx.translate(bx, by);
        ctx.rotate(t * 7);
        ctx.strokeStyle = '#2dd4bf';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.9, r * 0.55, 0.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#f0abfc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.5, r * 0.42, -0.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#04010c';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(8, r * 0.72), 0, Math.PI * 2);
        ctx.fill();
      } else if (inv.kind === 'retina' || inv.kind === 'spotlight') {
        if (inv.kind === 'spotlight') {
          const topY = arenaTopY + 4;
          const botY = arenaBotY;
          const bw = 96;
          const grad = ctx.createLinearGradient(inv.toX, topY, inv.toX, botY);
          grad.addColorStop(0, 'rgba(224,242,254,0.88)');
          grad.addColorStop(1, 'rgba(56,189,248,0.16)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(inv.toX - 24, topY);
          ctx.lineTo(inv.toX + 24, topY);
          ctx.lineTo(inv.toX + bw, botY);
          ctx.lineTo(inv.toX - bw, botY);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(103, 232, 249, 0.85)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(inv.toX, botY - 8, bw * (0.65 + 0.35 * Math.sin(t * 9)), 14, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const px = inv.fromX + (inv.toX - inv.fromX) * Math.min(1, t / inv.hitAt);
          ctx.translate(px, inv.toY);
          ctx.rotate(t * 8);
          ctx.fillStyle = 'rgba(155, 224, 255, 0.85)';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.fillRect(-26, -16, 52, 32);
          ctx.strokeRect(-26, -16, 52, 32);
        }
      } else if (inv.kind === 'quill') {
        const k = Math.min(1, t / inv.hitAt);
        const px = inv.fromX + (inv.toX - inv.fromX) * k;
        const py = inv.fromY + (inv.toY - inv.fromY) * k - Math.sin(k * Math.PI) * 34;
        const dir = inv.toX >= inv.fromX ? 1 : -1;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const trail = ctx.createLinearGradient(px - dir * 110, py, px, py);
        trail.addColorStop(0, 'rgba(168, 85, 247, 0)');
        trail.addColorStop(1, 'rgba(254, 240, 138, 0.8)');
        ctx.strokeStyle = trail;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(px - dir * 110, py);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.restore();
        ctx.translate(px, py);
        ctx.scale(dir, 1);
        ctx.rotate(t * 2.5 - 0.35);
        ctx.shadowColor = '#ffd23f';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#7e22ce';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-44, 14);
        ctx.quadraticCurveTo(-8, -28, 38, -8);
        ctx.quadraticCurveTo(6, 18, -44, 14);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-48, 16);
        ctx.lineTo(44, -9);
        ctx.stroke();
      } else if (inv.kind === 'stage_super') {
        const topY = arenaTopY;
        const botY = arenaBotY;
        const bw = 128;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createLinearGradient(inv.toX, topY, inv.toX, botY);
        grad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
        grad.addColorStop(0.65, 'rgba(168, 85, 247, 0.58)');
        grad.addColorStop(1, 'rgba(190, 18, 60, 0.16)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(inv.toX - 30, topY);
        ctx.lineTo(inv.toX + 30, topY);
        ctx.lineTo(inv.toX + bw, botY);
        ctx.lineTo(inv.toX - bw, botY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        for (let q = 0; q < 6; q++) {
          const ang = t * 10 + q * 1.05;
          const ox = Math.cos(ang) * 56;
          const oy = Math.sin(ang) * 30 - 24;
          ctx.save();
          ctx.translate(inv.toX + ox, inv.toY + oy);
          ctx.rotate(ang + 0.7);
          ctx.shadowColor = '#ffd23f';
          ctx.shadowBlur = 12;
          ctx.fillStyle = '#fef08a';
          ctx.strokeStyle = '#6b21a8';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.ellipse(0, 0, 26, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (inv.kind === 'music') {
        const k = Math.min(1, t / inv.hitAt);
        const px = inv.fromX + (inv.toX - inv.fromX) * k;
        const py = inv.fromY + (inv.toY - inv.fromY) * k;
        const dir = inv.toX >= inv.fromX ? 1 : -1;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let wv = 0; wv < 4; wv++) {
          ctx.strokeStyle = wv % 2 === 0 ? '#ec4899' : '#ffd23f';
          ctx.shadowColor = wv % 2 === 0 ? '#ec4899' : '#ffd23f';
          ctx.shadowBlur = 14;
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(px - wv * dir * 16, py, 22 + wv * 11, dir > 0 ? -0.95 : Math.PI - 0.95, dir > 0 ? 0.95 : Math.PI + 0.95);
          ctx.stroke();
        }
        ctx.restore();
        ctx.font = '900 34px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#0c1022';
        ['♫', '★', '♪'].forEach((sym, idx) => {
          const sx = px - dir * idx * 24;
          const sy = py + (idx === 0 ? -20 : idx === 1 ? 16 : -4);
          ctx.strokeText(sym, sx, sy);
          ctx.fillStyle = idx === 0 ? '#fde047' : idx === 1 ? '#f472b6' : '#38bdf8';
          ctx.fillText(sym, sx, sy);
        });
      } else if (inv.kind === 'encore_super') {
        const topY = arenaTopY;
        const botY = arenaBotY;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        [-64, 0, 64].forEach((offset, idx) => {
          const g = ctx.createLinearGradient(inv.toX + offset, topY, inv.toX, botY);
          g.addColorStop(0, idx === 0 ? 'rgba(236, 72, 153, 0.9)' : idx === 1 ? 'rgba(56, 189, 248, 0.78)' : 'rgba(253, 224, 71, 0.9)');
          g.addColorStop(1, 'rgba(255, 255, 255, 0.10)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(inv.toX + offset - 20, topY);
          ctx.lineTo(inv.toX + offset + 20, topY);
          ctx.lineTo(inv.toX + 118, botY);
          ctx.lineTo(inv.toX - 118, botY);
          ctx.closePath();
          ctx.fill();
        });
        ctx.restore();
        ctx.font = '900 36px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#0c1022';
        for (let s = 0; s < 6; s++) {
          const ang = t * 9 + s * 1.05;
          const sx = inv.toX + Math.cos(ang) * 62;
          const sy = inv.toY - 22 + Math.sin(ang) * 36;
          const sym = s % 2 === 0 ? '★' : '♫';
          ctx.strokeText(sym, sx, sy);
          ctx.fillStyle = s % 2 === 0 ? '#fde047' : '#f472b6';
          ctx.fillText(sym, sx, sy);
        }
      } else if (inv.kind === 'gpu_chips') {
        const k = Math.min(1, t / inv.hitAt);
        for (let c = 0; c < 3; c++) {
          const kk = Math.max(0, Math.min(1, k * 1.15 - c * 0.12));
          const px = inv.fromX + (inv.toX - inv.fromX) * kk;
          const py = inv.fromY + (inv.toY - inv.fromY) * kk + (c - 1) * 26;
          if (kk > 0.05 && kk < 0.98) {
            drawLightningBolt(ctx, inv.fromX, inv.fromY, px, py, '#a3e635', 3);
          }
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(t * 11 + c * 0.8);
          ctx.shadowColor = '#84cc16';
          ctx.shadowBlur = 18;
          ctx.fillStyle = '#0f2907';
          ctx.strokeStyle = '#a3e635';
          ctx.lineWidth = 3;
          ctx.fillRect(-20, -20, 40, 40);
          ctx.strokeRect(-20, -20, 40, 40);
          ctx.fillStyle = '#84cc16';
          ctx.fillRect(-8, -8, 16, 16);
          ctx.strokeStyle = '#ecfccb';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-20, -10); ctx.lineTo(-8, -10);
          ctx.moveTo(8, 10); ctx.lineTo(20, 10);
          ctx.moveTo(-10, 8); ctx.lineTo(-10, 20);
          ctx.moveTo(10, -20); ctx.lineTo(10, -8);
          ctx.stroke();
          ctx.restore();
        }
      } else if (inv.kind === 'raytrace_super') {
        const gx = inv.toX;
        const topY = arenaTopY;
        const botY = arenaBotY;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#84cc16';
        ctx.shadowColor = '#a3e635';
        ctx.shadowBlur = 22;
        ctx.lineWidth = 3;
        for (let r = -2; r <= 2; r++) {
          ctx.beginPath();
          ctx.moveTo(gx + r * 58, topY);
          ctx.lineTo(gx + r * 14, botY);
          ctx.stroke();
        }
        for (let b = 0; b < 4; b++) {
          const by = topY + ((b * 85 + t * 420) % Math.max(40, botY - topY));
          ctx.strokeStyle = b % 2 === 0 ? '#ecfccb' : '#76b900';
          ctx.lineWidth = 4;
          ctx.strokeRect(gx - 85, by - 14, 170, 28);
        }
        ctx.fillStyle = 'rgba(163, 230, 53, 0.45)';
        ctx.fillRect(gx - 42, topY, 84, botY - topY);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(gx - 12, topY, 24, botY - topY);
        ctx.restore();
      } else if (inv.kind === 'moon_slash') {
        const k = Math.min(1, t / inv.hitAt);
        const px = inv.fromX + (inv.toX - inv.fromX) * k;
        const py = inv.fromY + (inv.toY - inv.fromY) * k;
        const dir = inv.toX >= inv.fromX ? 1 : -1;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(px, py);
        ctx.scale(dir, 1);
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 26;
        [-18, 0, 18].forEach((oy, idx) => {
          ctx.fillStyle = idx === 1 ? '#ffffff' : '#bae6fd';
          ctx.beginPath();
          ctx.arc(idx * 6, oy, 54 - idx * 4, -1.2, 1.2);
          ctx.arc(-16 + idx * 6, oy, 44 - idx * 4, 1.1, -1.1, true);
          ctx.closePath();
          ctx.fill();
        });
        ctx.restore();
      } else if (inv.kind === 'waterfall_super') {
        const mx = inv.toX;
        const my = arenaTopY + 34;
        const botY = arenaBotY;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(224, 242, 254, 0.94)';
        ctx.shadowColor = '#7dd3fc';
        ctx.shadowBlur = 36;
        ctx.beginPath();
        ctx.arc(mx, my, 42, 0, Math.PI * 2);
        ctx.fill();
        for (let s = 0; s < 11; s++) {
          const sx = mx + (s - 5) * 20;
          const sy = my + ((t * 740 + s * 52) % Math.max(40, botY - my + 20));
          ctx.save();
          ctx.translate(sx, sy);
          ctx.fillStyle = s % 2 === 0 ? '#e0f2fe' : '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(0, 30);
          ctx.lineTo(6, -16);
          ctx.lineTo(0, -28);
          ctx.lineTo(-6, -16);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      } else if (inv.kind === 'theses_scrolls') {
        const k = Math.min(1, t / inv.hitAt);
        for (let c = 0; c < 4; c++) {
          const kk = Math.max(0, Math.min(1, k * 1.2 - c * 0.1));
          const px = inv.fromX + (inv.toX - inv.fromX) * kk;
          const py = inv.fromY + (inv.toY - inv.fromY) * kk + Math.sin(c * 1.7 + t * 10) * 22;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(t * 9 + c);
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 12;
          ctx.fillStyle = '#fef3c7';
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 2.5;
          ctx.fillRect(-20, -13, 40, 26);
          ctx.strokeRect(-20, -13, 40, 26);
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.arc(8, 2, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (inv.kind === 'reformation_super') {
        const px = inv.toX;
        const topY = arenaTopY;
        const botY = arenaBotY;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createLinearGradient(px, topY, px, botY);
        grad.addColorStop(0, 'rgba(254, 243, 199, 0.96)');
        grad.addColorStop(0.7, 'rgba(245, 158, 11, 0.62)');
        grad.addColorStop(1, 'rgba(245, 158, 11, 0.12)');
        ctx.fillStyle = grad;
        ctx.fillRect(px - 74, topY, 148, botY - topY);
        ctx.restore();
        const dropK = Math.min(1, t / inv.hitAt);
        const hy = topY + (inv.toY - 10 - topY) * (dropK * dropK);
        ctx.save();
        ctx.translate(px, hy);
        ctx.rotate(-0.4 + dropK * 0.5);
        ctx.shadowColor = '#ffd23f';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#92400e';
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 3;
        ctx.fillRect(-6, -40, 12, 65);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-34, -56, 68, 30);
        ctx.strokeRect(-34, -56, 68, 30);
        ctx.restore();
      } else if (inv.kind === 'victory_wave') {
        const k = Math.min(1, t / inv.hitAt);
        const px = inv.fromX + (inv.toX - inv.fromX) * k;
        const py = inv.fromY + (inv.toY - inv.fromY) * k;
        const dir = inv.toX >= inv.fromX ? 1 : -1;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(px, py);
        ctx.scale(dir, 1);
        ctx.shadowColor = '#fbbf24';
        ctx.shadowBlur = 24;
        for (let v = 0; v < 3; v++) {
          ctx.strokeStyle = v === 0 ? '#dc2626' : v === 1 ? '#fde047' : '#ffffff';
          ctx.lineWidth = v === 0 ? 16 : v === 1 ? 8 : 3;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(-28 - v * 10, -46);
          ctx.lineTo(26 - v * 10, 0);
          ctx.lineTo(-28 - v * 10, 46);
          ctx.stroke();
        }
        ctx.restore();
      } else if (inv.kind === 'finest_hour_super') {
        const tx = inv.toX;
        const ty = inv.toY;
        const topY = arenaTopY;
        const botY = arenaBotY;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        [-180, 180].forEach((ox, idx) => {
          const grad = ctx.createLinearGradient(tx + ox, botY, tx, topY);
          grad.addColorStop(0, 'rgba(254, 240, 138, 0.82)');
          grad.addColorStop(1, 'rgba(220, 38, 38, 0.16)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(tx + ox - 32, botY);
          ctx.lineTo(tx + ox + 32, botY);
          ctx.lineTo(tx + (idx === 0 ? 78 : -78), topY);
          ctx.lineTo(tx + (idx === 0 ? -48 : 48), topY);
          ctx.closePath();
          ctx.fill();
        });
        ctx.restore();
        ctx.save();
        ctx.translate(tx, ty - 28);
        ctx.shadowColor = '#ffd23f';
        ctx.shadowBlur = 28;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-42, -52);
        ctx.lineTo(0, 44);
        ctx.lineTo(42, -52);
        ctx.stroke();
        ctx.restore();
      } else if (inv.kind === 'punchcards') {
        const k = Math.min(1, t / inv.hitAt);
        for (let c = 0; c < 4; c++) {
          const kk = Math.max(0, Math.min(1, k * 1.2 - c * 0.1));
          const px = inv.fromX + (inv.toX - inv.fromX) * kk;
          const py = inv.fromY + (inv.toY - inv.fromY) * kk + Math.sin(c * 2 + t * 12) * 18;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(t * 10 + c);
          ctx.fillStyle = c % 2 === 0 ? '#ffd166' : '#ff4d94';
          ctx.strokeStyle = '#0c1022';
          ctx.lineWidth = 2.5;
          ctx.fillRect(-18, -11, 36, 22);
          ctx.strokeRect(-18, -11, 36, 22);
          ctx.fillStyle = '#0c1022';
          ctx.font = 'bold 11px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(c % 2 === 0 ? '0101' : '1010', 0, 4);
          ctx.restore();
        }
      } else if (inv.kind === 'dragon_strike') {
        const k = Math.min(1, t / inv.hitAt);
        const dir = inv.toX >= inv.fromX ? 1 : -1;
        const px = inv.fromX + (inv.toX - inv.fromX) * k;
        const py = inv.fromY + (inv.toY - inv.fromY) * k;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const trail = ctx.createLinearGradient(px - dir * 130, py, px, py);
        trail.addColorStop(0, 'rgba(234, 179, 8, 0)');
        trail.addColorStop(0.6, 'rgba(251, 146, 60, 0.72)');
        trail.addColorStop(1, 'rgba(254, 240, 138, 0.96)');
        ctx.strokeStyle = trail;
        ctx.lineWidth = 18;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px - dir * 130, py);
        ctx.lineTo(px, py);
        ctx.stroke();
        // Martial chi shock rings
        for (let r = 0; r < 2; r++) {
          ctx.strokeStyle = r === 0 ? 'rgba(254, 240, 138, 0.85)' : 'rgba(249, 115, 22, 0.7)';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.ellipse(px - dir * (16 + r * 26), py, 10, 26 + r * 8, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        ctx.translate(px, py);
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#ca8a04';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (inv.kind === 'dragon_super') {
        const k = Math.min(1, t / inv.hitAt);
        const dir = inv.toX >= inv.fromX ? 1 : -1;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let seg = 11; seg >= 0; seg--) {
          const sk = Math.max(0, k - seg * 0.045);
          const sx = inv.fromX + (inv.toX - inv.fromX) * sk;
          const sy = inv.fromY + (inv.toY - inv.fromY) * sk + Math.sin(sk * 11 - seg * 0.7) * 34;
          const rad = seg === 0 ? 30 : Math.max(10, 26 - seg * 1.4);
          const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, rad * 1.4);
          grad.addColorStop(0, '#fffbeb');
          grad.addColorStop(0.5, '#facc15');
          grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(sx, sy, rad * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        const hx = inv.fromX + (inv.toX - inv.fromX) * k;
        const hy = inv.fromY + (inv.toY - inv.fromY) * k + Math.sin(k * 11) * 34;
        ctx.translate(hx, hy);
        ctx.scale(dir, 1);
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(32, -2);
        ctx.lineTo(4, -22);
        ctx.lineTo(-20, -14);
        ctx.lineTo(-14, 14);
        ctx.lineTo(18, 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (inv.kind === 'symphony_wave') {
        const k = Math.min(1, t / inv.hitAt);
        const px = inv.fromX + (inv.toX - inv.fromX) * k;
        const py = inv.fromY + (inv.toY - inv.fromY) * k;
        const dir = inv.toX >= inv.fromX ? 1 : -1;
        ctx.strokeStyle = 'rgba(129, 140, 248, 0.78)';
        ctx.lineWidth = 2;
        for (let sLine = -2; sLine <= 2; sLine++) {
          ctx.beginPath();
          ctx.moveTo(inv.fromX, py + sLine * 8);
          ctx.quadraticCurveTo((inv.fromX + px) * 0.5, py + sLine * 8 + Math.sin(t * 14 + sLine) * 14, px, py + sLine * 8);
          ctx.stroke();
        }
        for (let n = 0; n < 3; n++) {
          const nk = Math.max(0, k - n * 0.12);
          const nx = inv.fromX + (inv.toX - inv.fromX) * nk;
          const ny = py + Math.sin(nk * 10 + n) * 18;
          ctx.fillStyle = n === 0 ? '#fde047' : '#a5b4fc';
          ctx.font = 'bold 28px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText(n % 2 === 0 ? '♫' : '♪', nx - dir * n * 10, ny);
        }
      } else if (inv.kind === 'symphony_super') {
        const bx = inv.toX;
        const by = inv.toY;
        const cloudY = arenaTopY + 26;
        ctx.fillStyle = 'rgba(49, 46, 129, 0.9)';
        ctx.beginPath();
        ctx.ellipse(bx, cloudY, 76, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        drawLightningBolt(ctx, bx - 18, cloudY + 12, bx + 4, by, '#fde047', 7);
        drawLightningBolt(ctx, bx + 20, cloudY + 14, bx - 8, by + 10, '#818cf8', 5);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
        ctx.lineWidth = 4;
        const ringR = 26 + ((t * 180) % 90);
        ctx.beginPath();
        ctx.ellipse(bx, by + 18, ringR * 1.4, ringR * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = 'bold 30px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fef08a';
        for (let n = 0; n < 4; n++) {
          const ang = t * 5 + (n * Math.PI) / 2;
          ctx.fillText(n % 2 === 0 ? '🎼' : '♫', bx + Math.cos(ang) * 58, by + Math.sin(ang) * 34);
        }
      } else if (inv.kind === 'gale_fan') {
        const k = Math.min(1, t / inv.hitAt);
        const px = inv.fromX + (inv.toX - inv.fromX) * k;
        const py = inv.fromY + (inv.toY - inv.fromY) * k - Math.sin(k * Math.PI) * 28;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.72)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(px, py, 34, t * 12, t * 12 + Math.PI * 1.35);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(153, 246, 228, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px, py, 22, -t * 14, -t * 14 + Math.PI * 1.1);
        ctx.stroke();
        ctx.restore();
        ctx.translate(px, py);
        ctx.rotate(t * 11);
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#0f766e';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, 18);
        ctx.arc(0, 18, 32, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (inv.kind === 'eastwind_super') {
        const bx = inv.toX;
        const by = inv.toY;
        const topY = arenaTopY + 10;
        const botY = arenaBotY;
        // Spinning Eight-Trigram ground seal
        ctx.save();
        ctx.translate(bx, botY - 12);
        ctx.scale(1, 0.36);
        ctx.rotate(t * 4);
        ctx.strokeStyle = '#5eead4';
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const x = Math.cos(a) * 78;
          const y = Math.sin(a) * 78;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
        // Emerald-crimson tempest pillar
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const swirl = ctx.createLinearGradient(bx - 55, botY, bx + 55, topY);
        swirl.addColorStop(0, 'rgba(45, 212, 191, 0.82)');
        swirl.addColorStop(0.55, 'rgba(251, 146, 60, 0.72)');
        swirl.addColorStop(1, 'rgba(254, 240, 138, 0.25)');
        ctx.fillStyle = swirl;
        for (let ring = 0; ring < 6; ring++) {
          const ry = botY - 14 - (ring / 5) * (botY - topY - 24);
          const rw = 26 + ring * 9;
          ctx.beginPath();
          ctx.ellipse(bx + Math.sin(t * 14 + ring) * 14, ry, rw, 13, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (inv.kind === 'slipper_toss') {
        const k = Math.min(1, t / inv.hitAt);
        const px = inv.fromX + (inv.toX - inv.fromX) * k;
        const py = inv.fromY + (inv.toY - inv.fromY) * k - Math.sin(k * Math.PI) * 38;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.72)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(inv.fromX, inv.fromY);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.restore();
        ctx.translate(px, py);
        ctx.rotate(t * 18);
        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-10, -13, 12, 26);
      } else if (inv.kind === 'emotional_super') {
        const bx = inv.toX;
        const by = inv.toY;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const boom = 38 + Math.sin(Math.min(1, t * 1.4) * Math.PI) * 58;
        const burst = ctx.createRadialGradient(bx, by, 8, bx, by, boom * 1.3);
        burst.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
        burst.addColorStop(0.5, 'rgba(239, 68, 68, 0.8)');
        burst.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = burst;
        ctx.beginPath();
        ctx.arc(bx, by, boom * 1.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.translate(bx, by - 12);
        ctx.rotate(-0.12 + Math.sin(t * 28) * 0.06);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 5;
        ctx.fillRect(-48, -32, 96, 64);
        ctx.strokeRect(-48, -32, 96, 64);
        ctx.font = '900 32px Impact, Arial Black, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#dc2626';
        ctx.fillText('A+ ONLY!', 0, -2);
      } else if (inv.kind === 'wand_sparkle') {
        const k = Math.min(1, t / inv.hitAt);
        const px = inv.fromX + (inv.toX - inv.fromX) * k;
        const py = inv.fromY + (inv.toY - inv.fromY) * k - Math.sin(k * Math.PI) * 26;
        const dir = inv.toX >= inv.fromX ? 1 : -1;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const trailGrad = ctx.createLinearGradient(inv.fromX, inv.fromY, px, py);
        trailGrad.addColorStop(0, 'rgba(244, 114, 182, 0)');
        trailGrad.addColorStop(0.65, 'rgba(236, 72, 153, 0.72)');
        trailGrad.addColorStop(1, 'rgba(253, 224, 71, 0.95)');
        ctx.strokeStyle = trailGrad;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(inv.fromX, inv.fromY);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.restore();
        for (let f = 0; f < 3; f++) {
          const fk = Math.max(0, k - f * 0.11);
          const fx = inv.fromX + (inv.toX - inv.fromX) * fk;
          const fy = inv.fromY + (inv.toY - inv.fromY) * fk + Math.sin(t * 14 + f * 2.1) * 14;
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(t * 6 + f);
          ctx.fillStyle = f % 2 === 0 ? '#ffffff' : '#fbcfe8';
          ctx.beginPath();
          ctx.ellipse(0, 0, 10, 3.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.translate(px, py);
        ctx.rotate(t * 8 * dir);
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#ec4899';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let s = 0; s < 8; s++) {
          const r = s % 2 === 0 ? 22 : 8;
          const a = (s / 8) * Math.PI * 2;
          if (s === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
      } else if (inv.kind === 'wand_super') {
        const bx = inv.toX;
        const by = inv.toY;
        const topY = arenaTopY;
        const botY = arenaBotY;
        ctx.save();
        ctx.translate(bx, botY - 12);
        ctx.scale(1, 0.36);
        ctx.rotate(t * 3.8);
        ctx.strokeStyle = 'rgba(244, 114, 182, 0.92)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 74, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let p = 0; p <= 5; p++) {
          const a = (p * 4 * Math.PI) / 5 - Math.PI / 2;
          const sx = Math.cos(a) * 66;
          const sy = Math.sin(a) * 66;
          if (p === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const beamW = 54 + Math.sin(t * 20) * 10;
        const bg = ctx.createLinearGradient(bx - beamW, 0, bx + beamW, 0);
        bg.addColorStop(0, 'rgba(236, 72, 153, 0)');
        bg.addColorStop(0.35, 'rgba(244, 114, 182, 0.72)');
        bg.addColorStop(0.5, 'rgba(255, 250, 220, 0.95)');
        bg.addColorStop(0.65, 'rgba(244, 114, 182, 0.72)');
        bg.addColorStop(1, 'rgba(236, 72, 153, 0)');
        ctx.fillStyle = bg;
        ctx.fillRect(bx - beamW, topY, beamW * 2, botY - topY);
        ctx.restore();
        for (let n = 0; n < 6; n++) {
          const a = t * 5 + (n * Math.PI) / 3;
          const fx = bx + Math.cos(a) * 58;
          const fy = by + Math.sin(a) * 32 - Math.abs(Math.sin(t * 4 + n)) * 28;
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(a + 0.5);
          ctx.fillStyle = n % 2 === 0 ? '#ffffff' : '#fde047';
          ctx.beginPath();
          ctx.ellipse(0, 0, 12, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (inv.kind === 'petal_slash' || inv.kind === 'magnolia_super') {
        const k = Math.min(1, t / inv.hitAt);
        const px = inv.fromX + (inv.toX - inv.fromX) * k;
        const py = inv.fromY + (inv.toY - inv.fromY) * k;
        const dir = inv.toX >= inv.fromX ? 1 : -1;
        const isSup = inv.kind === 'magnolia_super';
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(px, py);
        ctx.scale(dir, 1);
        ctx.shadowColor = '#fda4af';
        ctx.shadowBlur = isSup ? 28 : 16;
        ctx.strokeStyle = isSup ? '#fde047' : '#e11d48';
        ctx.lineWidth = isSup ? 14 : 9;
        ctx.beginPath();
        ctx.arc(-8, 0, isSup ? 54 : 36, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(-14, 0, isSup ? 42 : 26, -Math.PI * 0.35, Math.PI * 0.35);
        ctx.stroke();
        ctx.restore();
      } else if (inv.kind === 'holy_lance' || inv.kind === 'divine_lance_super') {
        const k = Math.min(1, t / inv.hitAt);
        const px = inv.fromX + (inv.toX - inv.fromX) * k;
        const py = inv.fromY + (inv.toY - inv.fromY) * k;
        const dir = inv.toX >= inv.fromX ? 1 : -1;
        const isSup = inv.kind === 'divine_lance_super';
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(px, py);
        ctx.scale(dir, 1);
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = isSup ? 28 : 16;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(isSup ? 44 : 28, 0);
        ctx.lineTo(-28, isSup ? -16 : -10);
        ctx.lineTo(-16, 0);
        ctx.lineTo(-28, isSup ? 16 : 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (inv.kind === 'radium_beam' || inv.kind === 'nova_super') {
        const k = Math.min(1, t / inv.hitAt);
        const px = inv.fromX + (inv.toX - inv.fromX) * k;
        const py = inv.fromY + (inv.toY - inv.fromY) * k;
        const isSup = inv.kind === 'nova_super';
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#67e8f9';
        ctx.shadowColor = '#06b6d4';
        ctx.shadowBlur = isSup ? 26 : 14;
        ctx.lineWidth = isSup ? 18 : 10;
        ctx.beginPath();
        ctx.moveTo(inv.fromX, inv.fromY);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, isSup ? 20 : 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (inv.kind === 'neon_beat' || inv.kind === 'venom_super') {
        const k = Math.min(1, t / inv.hitAt);
        const px = inv.fromX + (inv.toX - inv.fromX) * k;
        const py = inv.fromY + (inv.toY - inv.fromY) * k;
        const isSup = inv.kind === 'venom_super';
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(px, py);
        ctx.rotate(t * 10);
        ctx.shadowColor = '#f472b6';
        ctx.shadowBlur = isSup ? 28 : 16;
        ctx.strokeStyle = '#ec4899';
        ctx.lineWidth = isSup ? 8 : 5;
        ctx.strokeRect(isSup ? -24 : -14, isSup ? -24 : -14, isSup ? 48 : 28, isSup ? 48 : 28);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, isSup ? 30 : 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (inv.kind === 'speed_comet' || inv.kind === 'speed_siuuu') {
        const k = Math.min(1, t / inv.hitAt);
        const px = inv.fromX + (inv.toX - inv.fromX) * k;
        const py = inv.fromY + (inv.toY - inv.fromY) * k - Math.sin(k * Math.PI) * (inv.kind === 'speed_siuuu' ? 48 : 20);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = inv.kind === 'speed_siuuu' ? 14 : 8;
        ctx.beginPath();
        ctx.moveTo(inv.fromX, inv.fromY);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.restore();
        const rad = inv.kind === 'speed_siuuu' ? 24 : 16;
        ctx.translate(px, py);
        ctx.rotate(t * 22);
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (inv.kind === 'beast_cash' || inv.kind === 'beast_vault_drop') {
        const k = Math.min(1, t / inv.hitAt);
        const isSuper = inv.kind === 'beast_vault_drop';
        const px = isSuper ? inv.toX : inv.fromX + (inv.toX - inv.fromX) * k;
        const py = isSuper ? (inv.toY - 140 + 140 * Math.min(1, k * 1.15)) : inv.fromY;
        ctx.translate(px, py);
        ctx.fillStyle = isSuper ? '#0284c7' : '#eab308';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3.5;
        const wBox = isSuper ? 68 : 40;
        const hBox = isSuper ? 48 : 28;
        ctx.fillRect(-wBox * 0.5, -hBox * 0.5, wBox, hBox);
        ctx.strokeRect(-wBox * 0.5, -hBox * 0.5, wBox, hBox);
        ctx.font = `900 ${isSuper ? 22 : 16}px Impact, Arial Black, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff';
        ctx.fillText(isSuper ? '$1M' : '$', 0, 1);
      } else if (inv.kind === 'boss_beam' || inv.kind === 'boss_quake') {
        const bx = inv.toX;
        const by = inv.toY;
        const vfxId = inv.kind === 'boss_beam' ? 'lightning_strike' : 'mega_explosion';
        if (QF.AnimeVFX && QF.AnimeVFX.isReady(vfxId)) {
          QF.AnimeVFX.drawFrame(ctx, vfxId, Math.min(7, Math.floor(t * 8)), bx, by, inv.kind === 'boss_beam' ? 220 : 280, inv.kind === 'boss_beam' ? 320 : 280, {
            color: vfxId === 'lightning_strike' ? (inv.color || '#ef4444') : null,
            alpha: 0.96,
            doubleHot: true
          });
        } else {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const rad = 42 + Math.sin(Math.min(1, t * 1.5) * Math.PI) * 65;
          const g = ctx.createRadialGradient(bx, by, 6, bx, by, rad * 1.4);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.4, inv.accent || '#fde047');
          g.addColorStop(0.75, inv.color || '#ef4444');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(bx, by, rad * 1.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }

  function renderQuotes(ctx, w, h) {
    const m = getArena(h);
    for (const q of quotes) {
      const t = q.life / q.maxLife;
      const alpha = t < 0.12 ? t / 0.12 : t > 0.78 ? (1 - t) / 0.22 : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '900 18px "Trebuchet MS", Arial, sans-serif';
      const padX = 14;
      const textW = ctx.measureText(q.text).width;
      const bw = Math.min(w * 0.42, textW + padX * 2);
      const bh = 34;
      const bx = Math.max(10, Math.min(w - bw - 10, q.x - bw * 0.5));
      const by = Math.max(m.arenaTop + 6, q.y - bh);
      const ptrX = Math.max(bx + 16, Math.min(bx + bw - 16, q.x));

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0c1022';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 11);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(ptrX - 7, by + bh - 2);
      ctx.lineTo(ptrX + 7, by + bh - 2);
      ctx.lineTo(ptrX, by + bh + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(ptrX - 6, by + bh - 4, 12, 5);

      ctx.fillStyle = '#0c1022';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(q.text, bx + bw * 0.5, by + bh * 0.5 + 1, bw - padX * 1.4);
      ctx.restore();
    }
  }

  function renderWorldEffects(ctx, w, h) {
    const m = getArena(h);
    if (cam.speedLines > 0) {
      const alpha = Math.min(0.65, cam.speedLines * 1.4);
      ctx.save();
      ctx.strokeStyle = cam.speedColor;
      ctx.globalAlpha = alpha;
      for (let i = 0; i < 28; i++) {
        const y = m.arenaTop + ((i * 73 + performance.now() * 0.7) % Math.max(60, m.availableH));
        const x = ((i * 211 + performance.now() * 3.8) % (w + 400)) - 200;
        ctx.lineWidth = 1.5 + (i % 4);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 220 + (i % 3) * 90, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const dw of domainWaves) {
      const t = dw.life / dw.maxLife;
      const rad = 24 + dw.maxR * (1 - Math.pow(1 - t, 2.2));
      if (QF.AnimeVFX && QF.AnimeVFX.isReady('dramatic_ko')) {
        QF.AnimeVFX.drawFrame(ctx, 'dramatic_ko', Math.min(7, Math.floor(t * 8)), dw.x, dw.y, rad * 2.2, rad * 2.2, {
          color: dw.glow || dw.color || '#fde047',
          alpha: (1 - t) * 0.92,
          doubleHot: true
        });
        continue;
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - t) * 0.75;
      ctx.strokeStyle = dw.glow;
      ctx.shadowColor = dw.color;
      ctx.shadowBlur = 24;
      ctx.lineWidth = Math.max(2, 16 * (1 - t));
      ctx.beginPath();
      ctx.arc(dw.x, dw.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, 5 * (1 - t));
      ctx.beginPath();
      ctx.arc(dw.x, dw.y, rad * 0.88, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const gc of groundCracks) {
      const t = gc.life / gc.maxLife;
      const alpha = t < 0.15 ? 1 : 1 - (t - 0.15) / 0.85;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = gc.color;
      ctx.shadowColor = gc.accent;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3.5 * (1 - t * 0.5);
      ctx.lineCap = 'round';
      for (const b of gc.branches) {
        ctx.beginPath();
        ctx.moveTo(gc.x, gc.y);
        ctx.lineTo(gc.x + b.dx1, gc.y + b.dy1);
        ctx.lineTo(gc.x + b.dx2, gc.y + b.dy2);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const st of impactStars) {
      const t = st.life / st.maxLife;
      const scale = t < 0.25 ? 0.65 + (t / 0.25) * 0.55 : 1.2 - (t - 0.25) * 0.55;
      const flareSize = st.radius * 2.5 * scale;
      if (QF.AnimeVFX && QF.AnimeVFX.isReady('hit_spark')) {
        QF.AnimeVFX.drawFrame(ctx, 'hit_spark', Math.min(7, Math.floor(t * 8)), st.x, st.y, flareSize * 1.15, flareSize * 1.15, {
          color: st.color || '#fde047',
          rot: st.rot,
          alpha: 1 - t * 0.55,
          doubleHot: true
        });
        continue;
      }
      const frameIdx = Math.min(4, Math.floor(t * 5));
      if (QF.Renderer && QF.Renderer.drawVfxFrame && QF.Renderer.drawVfxFrame(ctx, 'hit_impact_flare', frameIdx, st.x, st.y, flareSize, flareSize, st.rot, 1 - t * 0.85, true)) {
        continue;
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1 - t;
      ctx.translate(st.x, st.y);
      ctx.rotate(st.rot);
      ctx.scale(scale, scale);
      ctx.fillStyle = st.color;
      ctx.beginPath();
      const spikes = st.points * 2;
      for (let i = 0; i < spikes; i++) {
        const rad = i % 2 === 0 ? st.radius : st.radius * 0.22;
        const a = (i / spikes) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    renderInventions(ctx, w, h);

    for (const r of rings) {
      const t = r.life / r.maxLife;
      const rad = 18 + (r.maxR - 18) * (1 - Math.pow(1 - t, 3));
      if (QF.AnimeVFX && QF.AnimeVFX.isReady('parry_guard')) {
        QF.AnimeVFX.drawFrame(ctx, 'parry_guard', Math.min(7, Math.floor(t * 8)), r.x, r.y, rad * 2.1, rad * 2.1, {
          color: r.color || '#38bdf8',
          alpha: (1 - t) * 0.92,
          doubleHot: true
        });
        continue;
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = r.color;
      ctx.shadowColor = r.color;
      ctx.shadowBlur = 12;
      ctx.lineWidth = Math.max(1, r.width * (1 - t));
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const s of slashes) {
      const t = s.life / s.maxLife;
      const drawW = s.radius * (1.85 + t * 0.6);
      const drawH = s.radius * 0.92;
      if (QF.AnimeVFX && QF.AnimeVFX.isReady('slash_arc')) {
        QF.AnimeVFX.drawFrame(ctx, 'slash_arc', Math.min(7, Math.floor(t * 8)), s.x, s.y, drawW * 1.25, drawW * 1.25, {
          color: s.color || '#38bdf8',
          rot: s.angle,
          alpha: 1 - t * 0.35,
          doubleHot: true
        });
        continue;
      }
      if (QF.Renderer && QF.Renderer.drawVfxFrame && QF.Renderer.drawVfxFrame(ctx, 'slash_energy_wave', 0, s.x, s.y, drawW, drawH, s.angle, 1 - t * t, true)) {
        continue;
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.globalAlpha = 1 - t * t;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, s.radius * (0.65 + t * 0.55), s.radius * 0.17 * (1 - t * 0.7), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const p of particles) {
      const t = p.life / p.maxLife;
      const a = 1 - t;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.kind === 'glow') {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (1 - t * 0.4), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'orb') {
        const r = Math.max(1.5, p.size * (1 - t * 0.35));
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'pillar') {
        const halfW = p.size * (0.65 + (1 - t) * 0.45);
        const ph = p.pillarH || 200;
        const grad = ctx.createLinearGradient(0, 0, 0, -ph);
        grad.addColorStop(0, p.color);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = (1 - t) * 0.46;
        ctx.fillStyle = grad;
        ctx.fillRect(-halfW, -ph, halfW * 2, ph);
        ctx.globalAlpha = (1 - t) * 0.65;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-halfW * 0.25, -ph * 0.85, halfW * 0.5, ph * 0.85);
      } else if (p.kind === 'star') {
        const r = Math.max(2, p.size * (1 - t * 0.4));
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const rad = k % 2 === 0 ? r : r * 0.42;
          const ang = (k / 8) * Math.PI * 2;
          if (k === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        }
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'confetti') {
        const cw = p.size;
        const ch = p.size * 0.52 * (0.35 + Math.abs(Math.cos(p.rot * 2)) * 0.65);
        ctx.fillRect(-cw * 0.5, -ch * 0.5, cw, ch);
      } else if (p.kind === 'smoke') {
        ctx.globalAlpha = a * 0.55;
        const sr = p.size * (0.75 + t * 0.7);
        ctx.beginPath();
        ctx.arc(0, 0, sr, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'petal') {
        const s = p.size;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(s * 0.9, -s * 0.2, 0, s);
        ctx.quadraticCurveTo(-s * 0.9, -s * 0.2, 0, -s);
        ctx.fill();
      } else if (p.kind === 'wedge') {
        const s = p.size * (1 - t * 0.4);
        ctx.beginPath();
        ctx.moveTo(-s * 1.4, -s * 0.25);
        ctx.lineTo(s * 1.8, 0);
        ctx.lineTo(-s * 1.4, s * 0.25);
        ctx.closePath();
        ctx.fill();
      } else {
        const s = p.size * (1 - t * 0.5);
        ctx.beginPath();
        ctx.moveTo(-s * 1.6, 0);
        ctx.lineTo(0, -s * 0.45);
        ctx.lineTo(s * 1.6, 0);
        ctx.lineTo(0, s * 0.45);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    renderQuotes(ctx, w, h);

    for (const pp of popups) {
      const t = pp.life / pp.maxLife;
      const popScale = pp.scale * (t < 0.14 ? 0.7 + (t / 0.14) * 0.55 : 1.0);
      ctx.save();
      ctx.font = '900 38px Impact, "Arial Black", sans-serif';
      const halfW = ctx.measureText(pp.text).width * 0.5 * popScale + 14;
      const px = Math.max(halfW, Math.min(w - halfW, pp.x));
      ctx.translate(px, pp.y);
      ctx.scale(popScale, popScale);
      ctx.globalAlpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#070914';
      ctx.shadowColor = pp.color;
      ctx.shadowBlur = 14;
      ctx.strokeText(pp.text, 0, 0);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, 0, 0);
      ctx.restore();
    }
  }

  function renderOverlayEffects(ctx, w, h) {
    if (cutin) {
      const m = getArena(h);
      const t = cutin.life / cutin.maxLife;
      const slide = t < 0.16 ? t / 0.16 : t > 0.82 ? (1 - t) / 0.18 : 1;
      const bandH = Math.min(h * 0.25, m.availableH * 0.68);
      const bandY = Math.max(m.arenaTop + 8, Math.min(m.floorY - bandH - 8, m.arenaTop + (m.availableH - bandH) * 0.35));
      ctx.save();
      ctx.globalAlpha = Math.min(1, slide * 1.35);
      ctx.beginPath();
      ctx.moveTo(0, bandY + 20);
      ctx.lineTo(w, bandY - 20);
      ctx.lineTo(w, bandY + bandH - 20);
      ctx.lineTo(0, bandY + bandH + 20);
      ctx.closePath();
      ctx.clip();

      // Deep Sumi-Ink Secret Technique background band
      const grad = ctx.createLinearGradient(0, bandY, w, bandY + bandH);
      grad.addColorStop(0, '#040610');
      grad.addColorStop(0.32, '#0c1226');
      grad.addColorStop(0.65, cutin.fighter.color);
      grad.addColorStop(1, '#040610');
      ctx.fillStyle = grad;
      ctx.fillRect(0, bandY - 28, w, bandH + 56);

      // Giant translucent kanji seal watermark
      ctx.save();
      ctx.font = `900 ${Math.round(bandH * 1.35)}px Impact, "PingFang TC", sans-serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cutin.fighter.seal || 'VS', w * 0.54, bandY + bandH * 0.5);
      ctx.restore();

      // Animated diagonal manga speedlines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = 3;
      for (let i = -4; i < 22; i++) {
        const sx = ((i * 105 + performance.now() * 2.1) % (w + 300)) - 150;
        ctx.beginPath();
        ctx.moveTo(sx, bandY - 28);
        ctx.lineTo(sx + 100, bandY + bandH + 28);
        ctx.stroke();
      }

      // Eye-locked dynamic portrait framing (zero cropped heads or knee focus)
      if (cutin.spriteImg) {
        const img = cutin.spriteImg;
        const natW = img.naturalWidth || 400;
        const natH = img.naturalHeight || 500;
        const aspect = natW / natH;
        const drawH = bandH * 2.55;
        const drawW = drawH * aspect;
        const px = cutin.side === 0 ? w * 0.21 * slide : w - w * 0.21 * slide;
        const rawFaceY = (cutin.isAwaken && cutin.fighter.awakenFaceY)
          ? parseFloat(cutin.fighter.awakenFaceY)
          : (parseFloat(cutin.fighter.faceY) || 12);
        const facePct = Math.max(6, Math.min(42, rawFaceY));
        const eyeAnchorY = bandY + bandH * 0.44 - drawH * (facePct / 100) - drawH * 0.05;
        ctx.save();
        ctx.translate(px, eyeAnchorY);
        if (cutin.side === 1) ctx.scale(-1, 1);
        ctx.shadowColor = cutin.fighter.glow || '#ffd23f';
        ctx.shadowBlur = 24;
        ctx.drawImage(img, -drawW * 0.5, 0, drawW, drawH);
        ctx.restore();
      }

      // SECRET TECHNIQUE eyebrow + super move title + fighter callout line
      const alignRight = cutin.side === 0;
      ctx.textAlign = alignRight ? 'right' : 'left';
      ctx.textBaseline = 'middle';
      const tx = alignRight ? w * 0.94 - (1 - slide) * 180 : w * 0.06 + (1 - slide) * 180;
      const ty = bandY + bandH * 0.48;

      ctx.font = `900 ${Math.round(Math.min(18, h * 0.024))}px "Arial Black", "PingFang TC", sans-serif`;
      ctx.fillStyle = '#ffd23f';
      ctx.fillText(cutin.eyebrow || 'SECRET TECHNIQUE // ULTIMATE', tx, ty - Math.min(36, h * 0.046));

      ctx.font = `900 ${Math.round(Math.min(50, h * 0.054))}px Impact, "Arial Black", sans-serif`;
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#070812';
      ctx.strokeText(cutin.title || cutin.fighter.superName, tx, ty + 4);
      ctx.fillStyle = '#fff9d6';
      ctx.fillText(cutin.title || cutin.fighter.superName, tx, ty + 4);

      if (cutin.subtitle) {
        ctx.font = `800 italic ${Math.round(Math.min(16, h * 0.021))}px "Trebuchet MS", sans-serif`;
        ctx.fillStyle = cutin.fighter.accent || '#bae6fd';
        ctx.fillText(`"${cutin.subtitle}"`, tx, ty + Math.min(38, h * 0.048));
      }

      // Anime initial impact flash sweep on cut-in onset
      if (t < 0.10) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(1 - t / 0.10) * 0.55})`;
        ctx.fillRect(0, bandY - 28, w, bandH + 56);
      }
      ctx.restore();

      // Crimson-gold glowing slash borders
      ctx.save();
      ctx.globalAlpha = Math.min(1, slide);
      ctx.strokeStyle = '#ffd23f';
      ctx.shadowColor = '#ff4a1c';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, bandY + 20); ctx.lineTo(w, bandY - 20);
      ctx.moveTo(0, bandY + bandH + 20); ctx.lineTo(w, bandY + bandH - 20);
      ctx.stroke();
      ctx.restore();
    }

    if (koStamp) {
      const kt = koStamp.life / koStamp.maxLife;
      const slam = kt < 0.14 ? (kt / 0.14) : kt > 0.78 ? Math.max(0, (1 - kt) / 0.22) : 1;
      const scale = kt < 0.14 ? (1.45 - 0.45 * (kt / 0.14)) : 1;
      const cy = h * 0.34;
      const bandH = Math.min(98, h * 0.145);
      const bw = Math.min(w * 0.88, 720);
      ctx.save();
      ctx.globalAlpha = Math.min(1, slam * 1.25);
      ctx.translate(w * 0.5, cy);
      ctx.rotate(koStamp.id === 'fin_emotional' ? -0.08 : -0.035);
      ctx.scale(scale, scale);

      // Handcrafted backdrop per finisher signature
      if (koStamp.id === 'fin_emotional') {
        ctx.save();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
        ctx.lineWidth = 3.5;
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + 0.12;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * 90, Math.sin(ang) * 40);
          ctx.lineTo(Math.cos(ang) * (bw * 0.58), Math.sin(ang) * 140);
          ctx.stroke();
        }
        ctx.restore();
      } else if (koStamp.id === 'fin_aplus') {
        ctx.save();
        ctx.rotate(-0.18);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(-bw * 0.38, -bandH * 0.48, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.font = '900 26px Impact, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('A+', -bw * 0.38, -bandH * 0.48);
        ctx.restore();
      } else if (koStamp.id === 'fin_bigbrain') {
        ctx.save();
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.72)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.ellipse(0, 0, bw * 0.52, bandH * 0.95, kt * 2.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 6; i++) {
          const a = kt * 4.5 + (i * Math.PI) / 3;
          ctx.fillStyle = i % 2 === 0 ? '#e9d5ff' : '#38bdf8';
          ctx.beginPath();
          ctx.arc(Math.cos(a) * bw * 0.48, Math.sin(a) * bandH * 0.86, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (koStamp.id === 'fin_legend') {
        ctx.save();
        const lg = ctx.createRadialGradient(0, 0, 20, 0, 0, bw * 0.56);
        lg.addColorStop(0, 'rgba(250, 204, 21, 0.55)');
        lg.addColorStop(0.6, 'rgba(249, 115, 22, 0.24)');
        lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.ellipse(0, 0, bw * 0.56, bandH * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = 'rgba(6, 9, 22, 0.94)';
      ctx.strokeStyle = koStamp.color || '#ffd23f';
      ctx.lineWidth = 4;
      ctx.shadowColor = koStamp.color || '#ffd23f';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.roundRect(-bw * 0.5, -bandH * 0.5, bw, bandH, 14);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.round(Math.min(44, w * 0.055))}px Impact, "Arial Black", sans-serif`;
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#050711';
      const txt = `${koStamp.icon} ${koStamp.banner} ${koStamp.icon}`;
      ctx.strokeText(txt, 0, 2);
      ctx.fillStyle = koStamp.color || '#fde047';
      ctx.fillText(txt, 0, 2);
      ctx.restore();
    }

    if (cam.flashAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = cam.flashAlpha;
      ctx.fillStyle = cam.flashColor;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  return {
    cam,
    clear,
    spawnBurst,
    spawnSlash,
    spawnRing,
    spawnQuoteBubble,
    spawnInventionEffect,
    spawnPopup,
    spawnChakraOrbs,
    spawnSkillAura,
    spawnCelebrationBurst,
    spawnStreakEmber,
    spawnMissPuff,
    spawnFloorDust,
    spawnConfetti,
    spawnTransformBurst,
    spawnDomainWave,
    spawnSkirmishClash,
    triggerSceneJump,
    triggerHitImpact,
    triggerSuperCutin,
    triggerAwakenCutin,
    triggerKO,
    update,
    renderWorldEffects,
    renderOverlayEffects
  };
})();
