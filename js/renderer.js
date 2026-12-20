// 60fps Canvas arena renderer: 3 stages, transparent anime PNG poses, active shields/auras, hit-flash
window.QF = window.QF || {};

QF.Renderer = (() => {
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  const spriteCache = {};
  const stageCache = {};
  const stagePhaseCache = {};
  const vfxCache = {};
  const flashCanvas = document.createElement('canvas');
  const flashCtx = flashCanvas.getContext('2d');

  const VFX_SPEC = {
    ground_magic_ring:   { src: 'assets/vfx/ground_magic_ring.png',   frames: 1, fw: 512, fh: 512 },
    aura_flame_gold:     { src: 'assets/vfx/aura_flame_gold.png',     frames: 1, fw: 512, fh: 640 },
    aura_electric_cyan:  { src: 'assets/vfx/aura_electric_cyan.png',  frames: 1, fw: 512, fh: 640 },
    aura_domain_crimson: { src: 'assets/vfx/aura_domain_crimson.png', frames: 1, fw: 512, fh: 640 },
    shield_rune_ring:    { src: 'assets/vfx/shield_rune_ring.png',    frames: 1, fw: 512, fh: 512 },
    hit_impact_flare:    { src: 'assets/vfx/hit_impact_flare.png',    frames: 5, fw: 512, fh: 512 },
    slash_energy_wave:   { src: 'assets/vfx/slash_energy_wave.png',   frames: 1, fw: 512, fh: 256 },
    clash_rift_pillar:   { src: 'assets/vfx/clash_rift_pillar.png',   frames: 1, fw: 384, fh: 768 }
  };

  let activeBattleRef = null;
  let battleElapsedSec = 0;
  let lastStageTime = 0;

  let viewW = 1280;
  let viewH = 720;
  const arenaBounds = {
    targetTop: null,
    smoothTop: null,
    arenaBottom: null,
    arenaRight: null,
    p1Bottom: null,
    p2Bottom: null
  };

  function setArenaBounds(bounds = {}) {
    if (typeof bounds.arenaTop === 'number' && !Number.isNaN(bounds.arenaTop)) {
      arenaBounds.targetTop = bounds.arenaTop;
      if (arenaBounds.smoothTop === null || bounds.snap) {
        arenaBounds.smoothTop = bounds.arenaTop;
      }
    }
    if (bounds.arenaBottom === null || typeof bounds.arenaBottom === 'number') {
      arenaBounds.arenaBottom = bounds.arenaBottom;
    }
    if (bounds.arenaRight === null || typeof bounds.arenaRight === 'number') {
      arenaBounds.arenaRight = bounds.arenaRight;
    }
    if (typeof bounds.p1Bottom === 'number') arenaBounds.p1Bottom = bounds.p1Bottom;
    if (typeof bounds.p2Bottom === 'number') arenaBounds.p2Bottom = bounds.p2Bottom;
  }

  function getArenaMetrics() {
    const w = viewW;
    const h = viewH;
    const stageW = (typeof arenaBounds.arenaRight === 'number' && arenaBounds.arenaRight > 200)
      ? Math.min(w, arenaBounds.arenaRight)
      : w;
    const isLandscapeSplit = stageW < w;
    const isPhoneWindow = typeof arenaBounds.arenaBottom === 'number' && arenaBounds.arenaBottom > 0;
    const floorY = isLandscapeSplit
      ? Math.max(h * 0.65, Math.min(h * 0.96, arenaBounds.arenaBottom || h * 0.94))
      : isPhoneWindow
        ? Math.max(h * 0.24, Math.min(h * 0.96, arenaBounds.arenaBottom))
        : h * 0.97;
    const rawTop = arenaBounds.smoothTop !== null ? arenaBounds.smoothTop : (isPhoneWindow ? h * 0.12 : h * 0.54);
    const arenaTop = isLandscapeSplit
      ? Math.max(44, Math.min(floorY - 90, rawTop))
      : isPhoneWindow
        ? Math.max(40, Math.min(floorY - 76, rawTop))
        : Math.max(h * 0.34, Math.min(floorY - 90, rawTop));
    const availableH = Math.max(isLandscapeSplit ? 90 : 76, floorY - arenaTop);
    const spriteHeight = isLandscapeSplit
      ? Math.min(h * 0.46, stageW * 0.44, availableH * 0.88)
      : isPhoneWindow
        ? Math.min(h * 0.28, stageW * 0.42, availableH * 0.92)
        : Math.min(h * 0.44, w * 0.36, availableH * 0.94);
    const fighterHeadY = floorY - spriteHeight;
    const fighterMidY = floorY - spriteHeight * 0.52;
    const quoteY = Math.max(arenaTop + 24, fighterHeadY + 14);
    const popupY = Math.max(arenaTop + 32, fighterMidY - spriteHeight * 0.16);
    const hitY = fighterMidY;
    return {
      w,
      stageW,
      h,
      floorY,
      arenaTop,
      availableH,
      spriteHeight,
      fighterHeadY,
      fighterMidY,
      quoteY,
      popupY,
      hitY
    };
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (QF.Stage3D && QF.Stage3D.resize) QF.Stage3D.resize(viewW, viewH, dpr);
  }

  window.addEventListener('resize', resize);
  resize();

  function isImageReady(img) {
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }

  function loadImage(src) {
    if (!src) return null;
    if (spriteCache[src] && spriteCache[src]._failed) {
      delete spriteCache[src];
    }
    if (!spriteCache[src]) {
      const img = new Image();
      img._loaded = false;
      img._failed = false;
      img.onload = () => {
        img._loaded = true;
        img._failed = false;
      };
      img.onerror = () => {
        img._failed = true;
        delete spriteCache[src];
      };
      img.src = src;
      spriteCache[src] = img;
    }
    return spriteCache[src];
  }

  function preloadFighters(fighterIds, skinMap) {
    const poses = ['idle', 'attack', 'skill', 'hit', 'awakened', 'guard', 'super', 'victory'];
    const ids = Array.isArray(fighterIds) ? fighterIds : [];
    for (const id of ids) {
      const sid = (skinMap && skinMap[id]) || (QF.Characters.getEquippedSkinId ? QF.Characters.getEquippedSkinId(id) : '');
      for (const pose of poses) {
        const u = QF.Characters.getSpriteUrl(id, pose, pose === 'awakened', sid || '');
        if (u) loadImage(u);
      }
    }
  }

  // Lean boot: draw paths already lazy-load every sprite/world on first use, so nothing heavy is fetched up front.
  // Only the small VFX atlas is warmed once the browser is idle (skipped on Data Saver / 2G).
  function preloadAll() {
    const conn = (typeof navigator !== 'undefined' && navigator.connection) || null;
    const saveData = Boolean(conn && (conn.saveData || /(^|-)2g$/.test(String(conn.effectiveType || ''))));
    if (saveData) return;
    const warm = () => {
      for (const [key, spec] of Object.entries(VFX_SPEC)) {
        vfxCache[key] = loadImage(spec.src);
      }
    };
    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(warm, { timeout: 5000 });
    } else {
      setTimeout(warm, 2500);
    }
  }

  function preloadUrls(urls) {
    (Array.isArray(urls) ? urls : []).forEach(u => { if (u) loadImage(u); });
  }

  function preloadAllLegacyUnused() {
    const urls = new Set();
    for (const f of QF.FIGHTERS) {
      const u = QF.Characters.getSpriteUrl(f.id, 'idle', false);
      if (u) urls.add(u);
    }
    for (const url of urls) {
      loadImage(url);
    }
    if (Array.isArray(QF.BOSSES)) {
      for (const b of QF.BOSSES) {
        if (b && b.sprite) loadImage(b.sprite);
        if (b && b.sprites) {
          Object.values(b.sprites).forEach(su => { if (su) loadImage(su); });
        }
      }
    }
    for (const s of QF.STAGES) {
      if (s.bg) {
        stageCache[s.id] = loadImage(s.bg);
      }
      if (Array.isArray(s.phases)) {
        for (const pUrl of s.phases) {
          if (pUrl) stagePhaseCache[pUrl] = loadImage(pUrl);
        }
      }
    }
    ['assets/worlds/world_elon.webp', 'assets/worlds/world_brucelee.webp', 'assets/worlds/world_einstein.webp', 'assets/worlds/world_tense_rex.webp'].forEach(u => {
      stagePhaseCache[u] = loadImage(u);
    });
    for (const [key, spec] of Object.entries(VFX_SPEC)) {
      vfxCache[key] = loadImage(spec.src);
    }
    if (QF.PROGRESSION && Array.isArray(QF.PROGRESSION.SHOP_ITEMS)) {
      for (const item of QF.PROGRESSION.SHOP_ITEMS) {
        if (item && item.kind === 'pet' && item.sprites) {
          if (item.sprites.idle) loadImage(item.sprites.idle);
          if (item.sprites.cheer) loadImage(item.sprites.cheer);
        }
      }
    }
  }

  function drawVfxFrame(targetCtx, key, frameIdx, x, y, drawW, drawH, rot = 0, alpha = 1, additive = true) {
    const spec = VFX_SPEC[key];
    if (!spec) return false;
    const img = vfxCache[key] || loadImage(spec.src);
    if (!isImageReady(img)) return false;

    const frames = Math.max(1, spec.frames || 1);
    const idx = Math.max(0, Math.min(frames - 1, frameIdx | 0));
    const sw = spec.fw || (img.naturalWidth / frames);
    const sh = spec.fh || img.naturalHeight;
    const sx = idx * sw;

    targetCtx.save();
    if (additive) targetCtx.globalCompositeOperation = 'lighter';
    targetCtx.globalAlpha = Math.max(0, Math.min(1, alpha));
    targetCtx.translate(x, y);
    if (rot) targetCtx.rotate(rot);
    targetCtx.drawImage(img, sx, 0, sw, sh, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    targetCtx.restore();
    return true;
  }

  function getPoseImage(fighter, pose = 'idle', isAwakened = false, skinId = '') {
    const url = QF.Characters.getSpriteUrl(fighter.id, pose, isAwakened, skinId);
    const img = loadImage(url);
    if (isImageReady(img)) return img;
    const fallback = loadImage(QF.Characters.getSpriteUrl(fighter.id, 'idle', false, skinId));
    return isImageReady(fallback) ? fallback : null;
  }

  function drawCyberStage(w, h, floorY, t, inBattle, arenaTop) {
    const horizonY = inBattle ? Math.max(h * 0.50, Math.min(floorY - 70, (arenaTop || h * 0.54) + 28)) : floorY;
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#06071c');
    sky.addColorStop(0.55, '#171042');
    sky.addColorStop(1, '#3b155e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizonY + 4);

    const sunY = inBattle ? horizonY * 0.72 : horizonY * 0.46;
    const sunR = Math.min(w, h) * (inBattle ? 0.11 : 0.14);
    const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sunGrad.addColorStop(0, '#ff4fd8');
    sunGrad.addColorStop(0.55, '#ff9d2e');
    sunGrad.addColorStop(1, '#ffe869');
    ctx.save();
    ctx.fillStyle = sunGrad;
    ctx.shadowColor = '#ff4fd8';
    ctx.shadowBlur = 40;
    ctx.beginPath();
    ctx.arc(w * 0.5, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#0c0b24';
    const bWidths = [68, 52, 86, 44, 72, 95, 58, 76, 50, 88, 64, 80, 56, 74, 92, 60];
    let bx = -20;
    let idx = 0;
    while (bx < w + 40) {
      const bw = bWidths[idx % bWidths.length] * (w / 1280);
      const bh = (65 + ((idx * 53) % 130)) * (h / 720) * (inBattle ? 0.55 : 1);
      ctx.fillRect(bx, horizonY - bh, bw + 2, bh + 4);
      ctx.fillStyle = idx % 2 === 0 ? 'rgba(0, 235, 255, 0.35)' : 'rgba(255, 75, 210, 0.35)';
      for (let wy = horizonY - bh + 12; wy < horizonY - 12; wy += 16) {
        if ((wy + idx * 7) % 3 !== 0) ctx.fillRect(bx + bw * 0.2, wy, bw * 0.6, 4);
      }
      ctx.fillStyle = '#0c0b24';
      bx += bw - 2;
      idx++;
    }

    const floorGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    floorGrad.addColorStop(0, '#180c36');
    floorGrad.addColorStop(0.45, '#0d0924');
    floorGrad.addColorStop(1, '#050410');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    ctx.save();
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.38)';
    ctx.lineWidth = 2;
    const vanishX = w * 0.5;
    for (let i = -10; i <= 10; i++) {
      ctx.beginPath();
      ctx.moveTo(vanishX + i * (w * 0.045), horizonY);
      ctx.lineTo(vanishX + i * (w * 0.18), h);
      ctx.stroke();
    }
    const pulse = (t * 0.5) % 1;
    for (let r = 0; r < 6; r++) {
      const k = Math.pow((r + pulse) / 6, 1.8);
      const y = horizonY + k * (h - horizonY);
      ctx.globalAlpha = 0.2 + k * 0.45;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#00f0ff';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 16;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.stroke();
    ctx.restore();
  }

  function drawOrbitalStage(w, h, floorY, t, inBattle, arenaTop) {
    const horizonY = inBattle ? Math.max(h * 0.50, Math.min(floorY - 70, (arenaTop || h * 0.54) + 28)) : floorY;
    const space = ctx.createLinearGradient(0, 0, 0, horizonY);
    space.addColorStop(0, '#02040e');
    space.addColorStop(0.65, '#07142e');
    space.addColorStop(1, '#0d2b57');
    ctx.fillStyle = space;
    ctx.fillRect(0, 0, w, horizonY + 4);

    // Twinkling stars
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 65; i++) {
      const sx = ((i * 197) % w);
      const sy = inBattle ? (h * 0.54 + ((i * 113) % (h * 0.1))) : ((i * 113) % (horizonY * 0.8));
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * 2 + i));
      ctx.globalAlpha = twinkle;
      ctx.fillRect(sx, sy, (i % 3) + 1, (i % 3) + 1);
    }
    ctx.globalAlpha = 1;

    // Curved glowing Earth horizon
    ctx.save();
    const earthGrad = ctx.createRadialGradient(w * 0.5, horizonY + w * 0.68, w * 0.62, w * 0.5, horizonY + w * 0.68, w * 0.78);
    earthGrad.addColorStop(0, '#1d4ed8');
    earthGrad.addColorStop(0.8, '#38bdf8');
    earthGrad.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = earthGrad;
    ctx.beginPath();
    ctx.arc(w * 0.5, horizonY + w * 0.68, w * 0.76, Math.PI * 1.15, Math.PI * 1.85);
    ctx.fill();
    ctx.restore();

    // Metallic space deck floor
    const deck = ctx.createLinearGradient(0, horizonY, 0, h);
    deck.addColorStop(0, '#1e293b');
    deck.addColorStop(0.35, '#0f172a');
    deck.addColorStop(1, '#040814');
    ctx.fillStyle = deck;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.stroke();
  }

  function drawStageLayer(img, w, h, camX, t, inBattle, alpha = 1, driftDir = 1, worldCam = null) {
    if (!isImageReady(img) || alpha <= 0.005) return false;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const punch = worldCam ? (worldCam.camPunch || 0) : 0;
    const yaw = worldCam ? (worldCam.camYaw || 0) : 0;
    const shake = worldCam ? (worldCam.camShake || 0) : 0;
    const breathe = 1.045 + Math.sin(t * 0.25) * 0.015 + punch * 0.065;
    const scale = Math.max(w / iw, h / ih) * breathe;
    const dw = iw * scale;
    const dh = ih * scale;
    const sway = Math.sin(t * 0.18) * 14 * driftDir;
    const jitterX = shake > 0.01 ? (Math.random() - 0.5) * shake * 12 : 0;
    const jitterY = shake > 0.01 ? (Math.random() - 0.5) * shake * 8 : 0;
    const dx = (w - dw) * 0.5 - camX * 0.12 - yaw * 18 + sway + jitterX;
    const dy = (inBattle ? (h - dh) * 0.14 : (h - dh) * 0.44) + jitterY;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
    return true;
  }

  function drawStage(stage, w, h, floorY, camX, t, inBattle, arenaTop, battleState) {
    const phases = (Array.isArray(stage.phases) && stage.phases.length)
      ? stage.phases
      : (stage.bg ? [stage.bg] : []);

    let phaseProgress = t / 16;
    if (inBattle && battleState) {
      const roundBoost = Math.max(0, ((battleState.round || 1) - 1) * 0.65);
      const anyLowHp = Array.isArray(battleState.sides)
        && battleState.sides.some(s => s && s.hp <= s.maxHp * 0.35);
      const pinchBoost = anyLowHp ? 0.5 : 0;
      phaseProgress = (battleElapsedSec / 18) + roundBoost + pinchBoost;
    }

    const phaseCount = Math.max(1, phases.length);
    const idx0 = Math.floor(phaseProgress) % phaseCount;
    const idx1 = (idx0 + 1) % phaseCount;
    const frac = phaseProgress - Math.floor(phaseProgress);
    const fadeStart = 1 - (3.5 / 18); // ~3.5s smooth atmospheric crossfade
    const rawBlend = frac > fadeStart ? Math.max(0, Math.min(1, (frac - fadeStart) / (1 - fadeStart))) : 0;
    const blend = rawBlend * rawBlend * (3 - 2 * rawBlend);

    const worldSt = (QF.Stage3D && QF.Stage3D.getWorldState) ? QF.Stage3D.getWorldState() : null;
    const worldImg = worldSt && worldSt.img ? (stagePhaseCache[worldSt.img] || loadImage(worldSt.img)) : null;
    const prevWorldImg = worldSt && worldSt.prevImg ? (stagePhaseCache[worldSt.prevImg] || loadImage(worldSt.prevImg)) : null;
    // Classic stage phases are only needed when no painted world is assigned, so don't download them otherwise.
    const worldReady = Boolean(worldSt && worldSt.img);
    const classic0 = worldReady ? null : (phases[idx0] ? (stagePhaseCache[phases[idx0]] || loadImage(phases[idx0])) : stageCache[stage.id]);
    const classic1 = (worldReady || !phases[idx1]) ? null : (stagePhaseCache[phases[idx1]] || loadImage(phases[idx1]));

    let drewWorld = false;
    if (worldImg && isImageReady(worldImg)) {
      if (worldSt.blendT < 0.99 && prevWorldImg && prevWorldImg !== worldImg && isImageReady(prevWorldImg)) {
        drawStageLayer(prevWorldImg, w, h, camX, t, inBattle, 1, -1, worldSt);
        drewWorld = drawStageLayer(worldImg, w, h, camX, t, inBattle, worldSt.blendT, 1, worldSt);
      } else {
        drewWorld = drawStageLayer(worldImg, w, h, camX, t, inBattle, 1, 1, worldSt);
      }
    } else if (drawStageLayer(classic0, w, h, camX, t, inBattle, 1, 1, worldSt)) {
      drewWorld = true;
      if (blend > 0.01 && classic1 && classic1 !== classic0) {
        drawStageLayer(classic1, w, h, camX, t, inBattle, blend, -1, worldSt);
      }
    }

    if (drewWorld) {
      // Subtle living drifting atmospheric light beams
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beamCol = (worldSt && worldSt.glow) || (idx0 >= 1 ? 'rgba(96, 165, 250, 0.07)' : 'rgba(255, 210, 120, 0.075)');
      for (let i = 0; i < 3; i++) {
        const bx = w * (0.22 + i * 0.28) + Math.sin(t * 0.3 + i * 1.7) * 45;
        const beamH = inBattle ? (arenaTop || h * 0.54) : h * 0.78;
        const g = ctx.createLinearGradient(bx, 0, bx + 90, beamH);
        g.addColorStop(0, beamCol);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(bx - 35, 0);
        ctx.lineTo(bx + 45, 0);
        ctx.lineTo(bx + 185, beamH);
        ctx.lineTo(bx + 35, beamH);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Atmospheric lightning pulse & rain streaks for storm worlds/phases
      const isStormWorld = Boolean(worldSt && (worldSt.ambient === 'rain' || worldSt.ambient === 'lightning')) || idx0 >= 1 || blend > 0.45;
      if (isStormWorld) {
        const stormIntensity = (worldSt && (worldSt.ambient === 'rain' || worldSt.ambient === 'lightning')) ? 0.85 : (idx0 >= 1 ? 1 : blend);
        const pulse = Math.pow(Math.max(0, Math.sin(t * 2.3) * Math.sin(t * 7.9)), 12);
        if (pulse > 0.15) {
          ctx.save();
          ctx.fillStyle = `rgba(190, 225, 255, ${(pulse * 0.18 * stormIntensity).toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }
        ctx.save();
        ctx.strokeStyle = (worldSt && worldSt.ambient === 'lightning') || stage.id === 'cyber'
          ? `rgba(56, 214, 255, ${(0.18 * stormIntensity).toFixed(3)})`
          : `rgba(203, 213, 225, ${(0.14 * stormIntensity).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        const yMin = inBattle ? (arenaTop || h * 0.52) : 0;
        for (let r = 0; r < 22; r++) {
          const rx = ((r * 137 - t * 240) % (w + 120) + (w + 120)) % (w + 120) - 60;
          const ry = yMin + ((r * 89 + t * 720) % Math.max(80, h - yMin));
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 10, ry + 26);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (inBattle) {
        const scrimH = arenaTop || h * 0.54;
        const topScrim = ctx.createLinearGradient(0, 0, 0, scrimH);
        topScrim.addColorStop(0, 'rgba(5, 8, 18, 0.52)');
        topScrim.addColorStop(0.85, 'rgba(5, 8, 18, 0.36)');
        topScrim.addColorStop(1, 'rgba(5, 8, 18, 0)');
        ctx.fillStyle = topScrim;
        ctx.fillRect(0, 0, w, scrimH);

        const floorGlow = ctx.createLinearGradient(0, floorY - 70, 0, h);
        floorGlow.addColorStop(0, 'rgba(18, 10, 26, 0)');
        floorGlow.addColorStop(0.55, (worldSt && worldSt.glow) || 'rgba(56, 189, 248, 0.12)');
        floorGlow.addColorStop(1, 'rgba(6, 6, 16, 0.72)');
        ctx.fillStyle = floorGlow;
        ctx.fillRect(0, floorY - 70, w, h - floorY + 70);
      } else {
        const fade = ctx.createLinearGradient(0, floorY - 30, 0, h);
        fade.addColorStop(0, 'rgba(10, 6, 18, 0)');
        fade.addColorStop(0.25, 'rgba(10, 6, 18, 0.32)');
        fade.addColorStop(1, 'rgba(6, 6, 16, 0.84)');
        ctx.fillStyle = fade;
        ctx.fillRect(0, floorY - 30, w, h - floorY + 30);
      }
      return;
    }

    if (stage.id === 'orbital') {
      drawOrbitalStage(w, h, floorY, t, inBattle, arenaTop);
      return;
    }
    drawCyberStage(w, h, floorY, t, inBattle, arenaTop);
  }

  function drawSilhouetteFlash(img, w, h, alpha) {
    if (alpha <= 0.02) return;
    const iw = img.naturalWidth || 360;
    const ih = img.naturalHeight || 400;
    if (flashCanvas.width !== iw || flashCanvas.height !== ih) {
      flashCanvas.width = iw;
      flashCanvas.height = ih;
    }
    flashCtx.clearRect(0, 0, iw, ih);
    flashCtx.globalCompositeOperation = 'source-over';
    flashCtx.drawImage(img, 0, 0, iw, ih);
    flashCtx.globalCompositeOperation = 'source-atop';
    flashCtx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    flashCtx.fillRect(0, 0, iw, ih);
    ctx.drawImage(flashCanvas, -w * 0.5, -h, w, h);
  }

  function getSkinAccentColor(skinId) {
    if (!skinId || skinId === 'skin_classic') return '';
    const items = (QF.PROGRESSION && QF.PROGRESSION.SHOP_ITEMS) || [];
    const hit = items.find(it => it.id === skinId && it.kind === 'skin');
    return (hit && hit.color) || '';
  }

  function drawChakraGroundRing(sx, floorY, radius, fighter, meter, time, skinId) {
    const awakened = meter >= 100;
    const charged = meter >= 50;
    const skinColor = getSkinAccentColor(skinId);
    const ringImg = vfxCache.ground_magic_ring || loadImage(VFX_SPEC.ground_magic_ring.src);
    if (isImageReady(ringImg)) {
      const speed = awakened ? 2.4 : charged ? 1.3 : 0.45;
      const ringSize = radius * (awakened ? 3.2 : charged ? 2.75 : 2.35);
      const alpha = awakened ? 0.94 : charged ? 0.72 : 0.40;
      ctx.save();
      ctx.translate(sx, floorY + 4);
      ctx.scale(1, 0.27);
      if (skinColor) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = awakened ? 0.56 : 0.34;
        ctx.strokeStyle = skinColor;
        ctx.lineWidth = awakened ? 8 : 5;
        ctx.beginPath();
        ctx.arc(0, 0, ringSize * 0.44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      ctx.rotate(time * speed);
      ctx.drawImage(ringImg, -ringSize * 0.5, -ringSize * 0.5, ringSize, ringSize);
      if (charged) {
        ctx.rotate(-time * speed * 2.2);
        ctx.globalAlpha = awakened ? 0.65 : 0.38;
        ctx.drawImage(ringImg, -ringSize * 0.36, -ringSize * 0.36, ringSize * 0.72, ringSize * 0.72);
      }
      ctx.restore();
      return;
    }

    const baseColor = skinColor || (awakened ? '#ffd23f' : charged ? '#00e5ff' : fighter.glow);
    const alpha = awakened ? 0.92 : charged ? 0.68 : 0.34;
    const speed = awakened ? 2.8 : charged ? 1.4 : 0.55;
    ctx.save();
    ctx.translate(sx, floorY + 6);
    ctx.scale(1, 0.24);
    ctx.rotate(time * speed);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = awakened ? 6 : 4;
    ctx.setLineDash([22, 14]);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawMenuMotes(w, h, time) {
    ctx.save();
    for (let i = 0; i < 24; i++) {
      const mx = ((i * 173 + time * (14 + (i % 5) * 4)) % (w + 40)) - 20;
      const my = h - ((i * 97 + time * (26 + (i % 4) * 9)) % (h + 40));
      const alpha = 0.16 + 0.24 * Math.abs(Math.sin(time * 1.8 + i));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = i % 3 === 0 ? '#ffd23f' : '#00e5ff';
      ctx.beginPath();
      ctx.arc(mx, my, 1.8 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDomainBackdrop(kind, x0, x1, topY, floorY, w, h, time, sideIdx) {
    const availH = Math.max(90, floorY - topY);
    const dir = sideIdx === 0 ? 1 : -1;
    const cx = sideIdx === 0 ? w * 0.28 : w * 0.72;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, Math.max(0, topY - 8), Math.max(1, x1 - x0), h - Math.max(0, topY - 8) + 20);
    ctx.clip();

    if (kind === 'mecha_elon') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(7, 17, 46, 0.78)');
      grad.addColorStop(0.65, 'rgba(14, 34, 78, 0.72)');
      grad.addColorStop(1, 'rgba(255, 74, 28, 0.34)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);

      // Orbiting Starlink holo-rings
      ctx.strokeStyle = 'rgba(56, 214, 255, 0.48)';
      ctx.lineWidth = 2.5;
      for (let r = 0; r < 2; r++) {
        ctx.save();
        ctx.translate(cx, topY + availH * 0.38);
        ctx.rotate(time * (0.5 + r * 0.3) * dir + r);
        ctx.beginPath();
        ctx.ellipse(0, 0, availH * (0.58 + r * 0.24), availH * 0.16, 0.25, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      // Zooming crimson Roadster & booster light streaks
      for (let i = 0; i < 6; i++) {
        const sy = topY + availH * (0.2 + i * 0.13);
        const sx = ((i * 190 + time * 420 * dir) % (w + 200)) - 100;
        const streak = ctx.createLinearGradient(sx, sy, sx + 140 * dir, sy);
        streak.addColorStop(0, 'rgba(255, 74, 28, 0)');
        streak.addColorStop(0.5, i % 2 === 0 ? 'rgba(255, 74, 28, 0.65)' : 'rgba(56, 214, 255, 0.65)');
        streak.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.strokeStyle = streak;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 140 * dir, sy);
        ctx.stroke();
      }
    } else if (kind === 'domain_globe') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(42, 6, 22, 0.84)');
      grad.addColorStop(0.6, 'rgba(88, 14, 34, 0.72)');
      grad.addColorStop(1, 'rgba(20, 8, 12, 0.82)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);

      // Golden stage spotlights
      for (let i = -1; i <= 1; i++) {
        const tx = cx + i * w * 0.14 + Math.sin(time * 1.4 + i) * 24;
        const cone = ctx.createLinearGradient(tx, topY, cx, floorY);
        cone.addColorStop(0, 'rgba(255, 210, 63, 0.30)');
        cone.addColorStop(1, 'rgba(255, 210, 63, 0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(tx - 16, topY);
        ctx.lineTo(tx + 16, topY);
        ctx.lineTo(cx + i * 75 + 55, floorY);
        ctx.lineTo(cx + i * 75 - 55, floorY);
        ctx.closePath();
        ctx.fill();
      }
      // Draped crimson velvet curtains along side edges
      ctx.fillStyle = 'rgba(136, 19, 55, 0.78)';
      for (let k = 0; k < 4; k++) {
        const edgeX = sideIdx === 0 ? x0 + k * 22 : x1 - k * 22;
        ctx.beginPath();
        ctx.ellipse(edgeX, topY + availH * 0.28, 18, availH * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Drifting manuscript pages & glowing masks in Globe Theatre
      for (let m = 0; m < 6; m++) {
        const mx = w * (0.1 + m * 0.16) + Math.sin(time * 1.6 + m) * 28;
        const my = topY + ((time * 36 + m * 55) % Math.max(40, availH * 0.85));
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(Math.sin(time * 2 + m) * 0.4);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.42)';
        ctx.fillRect(-7, -9, 14, 18);
        ctx.restore();
      }
      // Silhouetted Globe Theatre balcony arches
      ctx.strokeStyle = 'rgba(255, 210, 63, 0.42)';
      ctx.lineWidth = 2.5;
      for (let a = 0; a < 5; a++) {
        const ax = w * (0.14 + a * 0.18);
        ctx.beginPath();
        ctx.arc(ax, topY + availH * 0.42, 34, Math.PI, 0);
        ctx.stroke();
      }
    } else if (kind === 'domain_eras') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(40, 8, 58, 0.80)');
      grad.addColorStop(0.55, 'rgba(112, 26, 98, 0.68)');
      grad.addColorStop(1, 'rgba(16, 8, 36, 0.80)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);

      // Sweeping Eras stadium laser beams
      const laserColors = ['rgba(236, 72, 153, 0.42)', 'rgba(253, 224, 71, 0.38)', 'rgba(56, 189, 248, 0.40)'];
      for (let i = 0; i < 6; i++) {
        const bx = w * (0.12 + i * 0.15);
        const ang = Math.sin(time * 2.1 + i * 1.1) * 0.45;
        ctx.strokeStyle = laserColors[i % laserColors.length];
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(bx, floorY);
        ctx.lineTo(bx + Math.sin(ang) * availH * 1.4, topY - 8);
        ctx.stroke();
      }
      // Waving fan lightsticks along lower arena edge
      for (let i = 0; i < 26; i++) {
        const lx = (i + 0.5) * (w / 26);
        const bob = Math.sin(time * 6 + i * 0.9) * 5;
        ctx.fillStyle = i % 3 === 0 ? '#f472b6' : i % 3 === 1 ? '#fde047' : '#38bdf8';
        ctx.globalAlpha = 0.58;
        ctx.beginPath();
        ctx.arc(lx, floorY - 12 + bob, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (kind === 'mecha_blackwell') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(3, 18, 12, 0.84)');
      grad.addColorStop(0.6, 'rgba(10, 42, 22, 0.72)');
      grad.addColorStop(1, 'rgba(118, 185, 0, 0.30)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);

      // Matrix raytracing floor grid
      ctx.strokeStyle = 'rgba(163, 230, 53, 0.38)';
      ctx.lineWidth = 1.5;
      const horizon = topY + availH * 0.32;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + i * w * 0.05, horizon);
        ctx.lineTo(w * 0.5 + i * w * 0.16, h);
        ctx.stroke();
      }
      for (let r = 0; r < 5; r++) {
        const y = horizon + ((r + ((time * 1.1) % 1)) / 5) * (h - horizon);
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x1, y);
        ctx.stroke();
      }
      // Floating holographic GPU wafers
      for (let i = 0; i < 4; i++) {
        const wx = cx + (i - 1.5) * 95;
        const wy = topY + availH * 0.28 + Math.sin(time * 2.5 + i) * 14;
        ctx.strokeStyle = 'rgba(190, 242, 100, 0.55)';
        ctx.fillStyle = 'rgba(118, 185, 0, 0.18)';
        ctx.fillRect(wx - 16, wy - 12, 32, 24);
        ctx.strokeRect(wx - 16, wy - 12, 32, 24);
      }
    } else if (kind === 'domain_moon') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(6, 18, 44, 0.84)');
      grad.addColorStop(0.65, 'rgba(14, 48, 92, 0.72)');
      grad.addColorStop(1, 'rgba(4, 14, 32, 0.84)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);

      // Luminous full Moon + cascading silver waterfall
      const moonR = Math.min(availH * 0.34, 96);
      const moonX = cx;
      const moonY = topY + availH * 0.32;
      const moonGrad = ctx.createRadialGradient(moonX, moonY, moonR * 0.15, moonX, moonY, moonR * 1.4);
      moonGrad.addColorStop(0, 'rgba(255, 255, 240, 0.88)');
      moonGrad.addColorStop(0.65, 'rgba(186, 230, 253, 0.42)');
      moonGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = moonGrad;
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonR * 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Waterfall streaks
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const fx = moonX - 45 + i * 18;
        const offset = (time * 180 + i * 35) % Math.max(40, availH * 0.7);
        ctx.beginPath();
        ctx.moveTo(fx, topY + offset * 0.5);
        ctx.lineTo(fx, topY + offset * 0.5 + 38);
        ctx.stroke();
      }
    } else if (kind === 'domain_cathedral') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(32, 18, 6, 0.84)');
      grad.addColorStop(0.6, 'rgba(78, 46, 12, 0.70)');
      grad.addColorStop(1, 'rgba(24, 14, 6, 0.82)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);

      // Stained-glass rose window + golden sunbeams
      const rx = cx;
      const ry = topY + availH * 0.34;
      const rr = Math.min(availH * 0.34, 88);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(rx, ry, rr, 0, Math.PI * 2);
      ctx.stroke();
      for (let s = 0; s < 8; s++) {
        const a = (s / 8) * Math.PI * 2 + time * 0.25;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + Math.cos(a) * rr, ry + Math.sin(a) * rr);
        ctx.stroke();
      }
      // Golden diagonal sunbeams
      for (let b = -1; b <= 1; b++) {
        const beam = ctx.createLinearGradient(rx + b * 60, topY, rx + b * 110, floorY);
        beam.addColorStop(0, 'rgba(253, 224, 71, 0.26)');
        beam.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(rx + b * 55 - 18, topY);
        ctx.lineTo(rx + b * 55 + 18, topY);
        ctx.lineTo(rx + b * 120 + 48, floorY);
        ctx.lineTo(rx + b * 120 - 48, floorY);
        ctx.closePath();
        ctx.fill();
      }
    } else if (kind === 'mecha_fortress') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(38, 10, 12, 0.84)');
      grad.addColorStop(0.6, 'rgba(84, 22, 18, 0.72)');
      grad.addColorStop(1, 'rgba(251, 191, 36, 0.26)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);

      // Sweeping sky searchlights
      for (let i = -1; i <= 1; i += 2) {
        const bx = cx + i * 110;
        const sway = Math.sin(time * 1.8 + i) * 75;
        const beam = ctx.createLinearGradient(bx, floorY, bx + sway, topY);
        beam.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
        beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(bx - 16, floorY);
        ctx.lineTo(bx + 16, floorY);
        ctx.lineTo(bx + sway + 54, topY);
        ctx.lineTo(bx + sway - 54, topY);
        ctx.closePath();
        ctx.fill();
      }
      // Giant golden V emblem behind fighter
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(cx - 56, topY + availH * 0.18);
      ctx.lineTo(cx, floorY - availH * 0.26);
      ctx.lineTo(cx + 56, topY + availH * 0.18);
      ctx.stroke();
    } else if (kind === 'domain_relativity') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(18, 8, 44, 0.88)');
      grad.addColorStop(0.6, 'rgba(67, 24, 138, 0.72)');
      grad.addColorStop(1, 'rgba(12, 6, 30, 0.86)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);
      const ry = topY + availH * 0.42;
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.42)';
      ctx.lineWidth = 2.5;
      for (let orb = 1; orb <= 3; orb++) {
        ctx.beginPath();
        ctx.ellipse(cx, ry, orb * 38, orb * 14, time * 0.6 * (orb % 2 ? 1 : -1), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(10, 4, 24, 0.78)';
      ctx.beginPath();
      ctx.arc(cx, ry, 24, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'mecha_dragon') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(44, 16, 4, 0.85)');
      grad.addColorStop(0.6, 'rgba(120, 53, 15, 0.70)');
      grad.addColorStop(1, 'rgba(28, 12, 4, 0.86)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);
      const ry = topY + availH * 0.46;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, ry, Math.min(availH * 0.38, 92), time * 0.9, time * 0.9 + Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.42)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, ry, Math.min(availH * 0.28, 66), -time * 1.1, -time * 1.1 + Math.PI * 1.3);
      ctx.stroke();
    } else if (kind === 'domain_symphony') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(17, 24, 68, 0.88)');
      grad.addColorStop(0.6, 'rgba(55, 48, 163, 0.70)');
      grad.addColorStop(1, 'rgba(15, 23, 56, 0.86)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.32)';
      ctx.lineWidth = 2;
      for (let st = 0; st < 5; st++) {
        const sy = topY + availH * 0.24 + st * 14;
        ctx.beginPath();
        ctx.moveTo(x0 + 8, sy);
        ctx.quadraticCurveTo(cx, sy + Math.sin(time * 3 + st) * 14, x1 - 8, sy);
        ctx.stroke();
      }
    } else if (kind === 'domain_keynote') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(4, 24, 44, 0.86)');
      grad.addColorStop(0.6, 'rgba(3, 105, 161, 0.68)');
      grad.addColorStop(1, 'rgba(4, 18, 36, 0.86)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);
      const beam = ctx.createLinearGradient(cx, topY, cx, floorY);
      beam.addColorStop(0, 'rgba(186, 230, 253, 0.34)');
      beam.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(cx - 26, topY);
      ctx.lineTo(cx + 26, topY);
      ctx.lineTo(cx + 108, floorY);
      ctx.lineTo(cx - 108, floorY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.4)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx - 62, topY + availH * 0.16, 124, availH * 0.38);
    } else if (kind === 'domain_trigram') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(4, 34, 34, 0.86)');
      grad.addColorStop(0.6, 'rgba(15, 118, 110, 0.68)');
      grad.addColorStop(1, 'rgba(4, 24, 26, 0.86)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);
      const ry = floorY - 18;
      ctx.save();
      ctx.translate(cx, ry);
      ctx.scale(1, 0.34);
      ctx.rotate(time * 0.65);
      ctx.strokeStyle = 'rgba(94, 234, 212, 0.55)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const px = Math.cos(a) * 105;
        const py = Math.sin(a) * 105;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    } else if (kind === 'domain_beast') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(4, 28, 52, 0.86)');
      grad.addColorStop(0.6, 'rgba(2, 132, 199, 0.68)');
      grad.addColorStop(1, 'rgba(6, 78, 59, 0.85)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);
      const ry = topY + availH * 0.45;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.48)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, ry, Math.min(availH * 0.38, 92), time * 0.7, time * 0.7 + Math.PI * 1.6);
      ctx.stroke();
    } else if (kind === 'domain_emotional' || kind === 'mecha_speed') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(54, 8, 10, 0.88)');
      grad.addColorStop(0.6, 'rgba(185, 28, 28, 0.68)');
      grad.addColorStop(1, 'rgba(38, 6, 8, 0.88)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);
      const ry = topY + availH * 0.44;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.36)';
      ctx.lineWidth = 3;
      for (let ray = 0; ray < 8; ray++) {
        const a = (ray / 8) * Math.PI * 2 + time * 0.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 32, ry + Math.sin(a) * 20);
        ctx.lineTo(cx + Math.cos(a) * 116, ry + Math.sin(a) * 72);
        ctx.stroke();
      }
    } else if (kind === 'domain_rene') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(7, 19, 54, 0.88)');
      grad.addColorStop(0.55, 'rgba(29, 78, 216, 0.66)');
      grad.addColorStop(1, 'rgba(9, 25, 68, 0.88)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);
      const ry = topY + availH * 0.44;
      for (let wIdx = 0; wIdx < 3; wIdx++) {
        const p = (time * 0.85 + wIdx * 0.33) % 1;
        ctx.strokeStyle = `rgba(96, 165, 250, ${(1 - p) * 0.55})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, ry, 28 + p * 98, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
      for (let b = 0; b < 4; b++) {
        const a = time * 1.1 + b * (Math.PI / 2);
        const bx = cx + Math.cos(a) * 74;
        const by = ry + Math.sin(a) * 38;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(a + 0.4);
        ctx.fillRect(-7, -9, 14, 18);
        ctx.restore();
      }
    } else if (kind === 'domain_bryan') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(24, 6, 36, 0.90)');
      grad.addColorStop(0.52, 'rgba(157, 23, 77, 0.68)');
      grad.addColorStop(1, 'rgba(15, 7, 28, 0.90)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.42)';
      ctx.lineWidth = 2.6;
      for (let tIdx = 0; tIdx < 5; tIdx++) {
        const tx = x0 + ((tIdx + 0.5) / 5) * (x1 - x0);
        ctx.beginPath();
        ctx.moveTo(tx, h);
        ctx.lineTo(tx + Math.sin(time * 8 + tIdx) * 18, topY + availH * 0.45);
        ctx.lineTo(tx - Math.cos(time * 10 + tIdx) * 14, topY);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(251, 207, 232, 0.58)';
      for (let p = 0; p < 6; p++) {
        const px = x0 + ((p * 89 + time * 42) % Math.max(40, x1 - x0));
        const py = topY + ((p * 53 + time * 26) % Math.max(40, availH));
        ctx.beginPath();
        ctx.ellipse(px, py, 5, 2.5, time * 2 + p, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'domain_mulan') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(56, 8, 22, 0.86)');
      grad.addColorStop(0.55, 'rgba(159, 18, 57, 0.62)');
      grad.addColorStop(1, 'rgba(24, 6, 12, 0.88)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);
      ctx.fillStyle = 'rgba(253, 164, 175, 0.72)';
      for (let p = 0; p < 12; p++) {
        const px = x0 + ((p * 97 + time * 72) % Math.max(40, x1 - x0));
        const py = topY + ((p * 61 + time * 38) % Math.max(40, availH));
        ctx.beginPath();
        ctx.ellipse(px, py, 6, 3, time * 2.4 + p, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'domain_joan') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(15, 36, 82, 0.84)');
      grad.addColorStop(0.55, 'rgba(37, 99, 235, 0.56)');
      grad.addColorStop(1, 'rgba(12, 20, 44, 0.88)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(254, 240, 138, 0.16)';
      for (let r = 0; r < 4; r++) {
        const rx = x0 + ((r + 0.35) / 4) * (x1 - x0);
        ctx.beginPath();
        ctx.moveTo(rx - 18, topY);
        ctx.lineTo(rx + 28, topY);
        ctx.lineTo(rx - 44, h);
        ctx.lineTo(rx - 96, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (kind === 'domain_curie') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(6, 32, 48, 0.86)');
      grad.addColorStop(0.55, 'rgba(8, 145, 178, 0.58)');
      grad.addColorStop(1, 'rgba(4, 18, 30, 0.88)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.42)';
      ctx.lineWidth = 2;
      const cx = (x0 + x1) * 0.5, cy = topY + availH * 0.48;
      for (let o = 0; o < 3; o++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(time * (o % 2 === 0 ? 0.8 : -0.7) + o * 1.05);
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.min(180, (x1 - x0) * 0.38), 44, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    } else if (kind === 'domain_lisa') {
      const grad = ctx.createLinearGradient(0, topY, 0, h);
      grad.addColorStop(0, 'rgba(38, 6, 36, 0.88)');
      grad.addColorStop(0.55, 'rgba(190, 24, 93, 0.62)');
      grad.addColorStop(1, 'rgba(16, 4, 24, 0.90)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, topY - 8, x1 - x0, h - topY + 20);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let l = 0; l < 5; l++) {
        const lx = x0 + ((l + 0.5) / 5) * (x1 - x0);
        ctx.strokeStyle = l % 2 === 0 ? 'rgba(244, 114, 182, 0.45)' : 'rgba(232, 121, 249, 0.40)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(lx, topY);
        ctx.lineTo(lx + Math.sin(time * 3 + l) * 90, h);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  function drawActiveDomains(battleState, m, time) {
    if (!battleState || !battleState.sides) return;
    const s0 = battleState.sides[0];
    const s1 = battleState.sides[1];
    const awk0 = s0 && s0.awakenTimer > 0 && s0.fighter.awaken;
    const awk1 = s1 && s1.awakenTimer > 0 && s1.fighter.awaken;
    if (!awk0 && !awk1) return;

    const { w, h, arenaTop, floorY } = m;
    if (awk0 && awk1) {
      const bal = battleState.domainClash ? battleState.domainClash.balance : 0.5;
      const splitX = w * Math.max(0.18, Math.min(0.82, bal));
      drawDomainBackdrop(s0.fighter.awaken.kind, 0, splitX, arenaTop, floorY, w, h, time, 0);
      drawDomainBackdrop(s1.fighter.awaken.kind, splitX, w, arenaTop, floorY, w, h, time, 1);

      // Crackling Domain Clash plasma rift pillar + colliding sparks
      const c0 = s0.fighter.awaken.glow || s0.fighter.color || '#00e5ff';
      const c1 = s1.fighter.awaken.glow || s1.fighter.color || '#ff4a1c';
      const riftH = Math.max(90, h - arenaTop + 16);
      const riftW = 135 + Math.sin(time * 24) * 18;
      if (!drawVfxFrame(ctx, 'clash_rift_pillar', 0, splitX, arenaTop + riftH * 0.48, riftW, riftH, Math.sin(time * 14) * 0.03, 0.95, true)) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(splitX, arenaTop);
        ctx.lineTo(splitX, h);
        ctx.stroke();
        ctx.restore();
      }

      // Colliding energy spark orbs along the clash line
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let s = 0; s < 10; s++) {
        const phase = (time * 2.2 + s * 0.1) % 1;
        const sy = arenaTop + 26 + ((s * 61) % Math.max(40, floorY - arenaTop - 40));
        const sx = splitX + Math.sin(time * 18 + s * 2.3) * (10 + phase * 36) * (s % 2 === 0 ? 1 : -1);
        ctx.globalAlpha = 1 - phase;
        ctx.fillStyle = s % 2 === 0 ? c0 : c1;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.2 * (1 - phase * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.save();
      ctx.font = '900 13px Impact, "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#070a18';
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 2;
      const pillW = 166;
      const pillH = 28;
      const pillX = Math.max(90, Math.min(w - 90, splitX));
      const pillY = arenaTop + 19;
      ctx.beginPath();
      ctx.roundRect(pillX - pillW * 0.5, pillY - pillH * 0.5, pillW, pillH, 99);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillText('⚡ DOMAIN CLASH ⚡', pillX, pillY - 2);

      // Tug-of-war balance indicator bar inside the crest
      const barW = 110;
      const barH = 4;
      const bx = pillX - barW * 0.5;
      const by = pillY + 7;
      ctx.fillStyle = c1;
      ctx.fillRect(bx, by, barW, barH);
      ctx.fillStyle = c0;
      ctx.fillRect(bx, by, barW * bal, barH);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx + barW * bal - 1.5, by - 1, 3, barH + 2);
      ctx.restore();
    } else if (awk0) {
      drawDomainBackdrop(s0.fighter.awaken.kind, 0, w, arenaTop, floorY, w, h, time, 0);
    } else if (awk1) {
      drawDomainBackdrop(s1.fighter.awaken.kind, 0, w, arenaTop, floorY, w, h, time, 1);
    }
  }

  function drawRaidBoss(boss, floorY, spriteHeight, maxWidth, time, availableH) {
    if (!boss || !boss.def) return;
    const def = boss.def;
    const isCharging = boss.stunTimer <= 0 && boss.attackTimer > 0 && boss.attackTimer <= 3.5;
    const chargeUrg = isCharging ? Math.min(1, (3.5 - boss.attackTimer) / 3.5) : 0;
    const recoilK = (boss.recoilTimer > 0) ? Math.min(1, boss.recoilTimer / 0.36) : 0;
    const lungeK = (boss.lungeTimer > 0) ? Math.min(1, boss.lungeTimer / 0.48) : 0;
    const desiredPose = (boss.hp <= 0 || boss.stunTimer > 0)
      ? 'ko'
      : (lungeK > 0 || isCharging)
        ? 'attack'
        : 'idle';
    if (!boss._curPose) {
      boss._curPose = desiredPose;
      boss._prevPose = desiredPose;
      boss._poseBlend = 1;
      boss._lastPoseTs = time;
    } else if (boss._curPose !== desiredPose) {
      boss._prevPose = boss._curPose;
      boss._curPose = desiredPose;
      boss._poseBlend = 0;
      boss._lastPoseTs = time;
    } else if (boss._poseBlend < 1) {
      const bdt = Math.max(0, Math.min(0.06, time - (boss._lastPoseTs || time)));
      boss._lastPoseTs = time;
      boss._poseBlend = Math.min(1, boss._poseBlend + bdt / 0.12);
    }
    const resolveBossImg = poseKey => {
      const sprites = def.sprites || {};
      const candidate = sprites[poseKey] || sprites.idle || def.sprite;
      const im = loadImage(candidate);
      return isImageReady(im) ? im : loadImage(def.sprite);
    };
    const img = resolveBossImg(boss._curPose);
    const prevImg = (boss._poseBlend < 1 && boss._prevPose && boss._prevPose !== boss._curPose)
      ? resolveBossImg(boss._prevPose)
      : null;
    const recoilDx = recoilK > 0 ? Math.sin(recoilK * Math.PI) * 28 : 0;
    const lungeDx = lungeK > 0 ? -Math.sin(lungeK * Math.PI) * 48 : 0;
    const chargeJitter = isCharging ? Math.sin(time * 34) * (1.8 + chargeUrg * 2.6) : 0;
    const sx = (boss.x || viewW * 0.75) + recoilDx + lungeDx + chargeJitter;
    const breathWave = boss.stunTimer > 0 ? 0 : (Math.sin(time * 2.7) * 0.015 + Math.sin(time * 5.4) * 0.006);
    const idleBob = boss.stunTimer > 0 ? 0 : Math.sin(time * 3.1) * 1.4;
    const sy = floorY + (boss.yOffset || 0) + idleBob - (recoilK > 0 ? Math.sin(recoilK * Math.PI) * 12 : 0);
    const bossH = Math.min(availableH * 0.98, spriteHeight * (def.isMinion ? 0.98 : 1.24));
    const gw = bossH * 0.42;
    const gh = bossH * 0.09;

    // Boss Threat Ground Crest + Telegraph Ring
    ctx.save();
    ctx.strokeStyle = isCharging
      ? `rgba(248, 113, 113, ${0.65 + Math.sin(time * 16) * 0.3})`
      : (boss.stunTimer > 0 ? 'rgba(250, 204, 21, 0.85)' : (def.glow || '#ef4444'));
    ctx.lineWidth = isCharging ? 4.4 : 3.2;
    ctx.beginPath();
    ctx.ellipse(sx, floorY, gw * (1 + chargeUrg * 0.12), gh * (1 + chargeUrg * 0.14), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(sx, floorY + 6, gw * 0.92, gh * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (isImageReady(img)) {
      const aspect = (img.naturalWidth || 500) / (img.naturalHeight || 500);
      let drawH = bossH;
      let drawW = drawH * aspect;
      if (drawW > maxWidth * 1.25) {
        drawW = maxWidth * 1.25;
        drawH = drawW / aspect;
      }
      if (isCharging) {
        drawVfxFrame(ctx, 'aura_domain_crimson', 0, sx, sy - drawH * 0.52, drawW * 1.15, drawH * 1.15, time * 2.2, 0.35 + chargeUrg * 0.4, true);
      }
      ctx.save();
      ctx.translate(sx, sy);
      ctx.shadowColor = isCharging ? '#ef4444' : (boss.stunTimer > 0 ? '#fde047' : (def.glow || '#ff4a1c'));
      ctx.shadowBlur = isCharging ? 30 : (boss.phase >= 2 ? 26 : 16);
      let rot = 0;
      if (boss.stunTimer > 0) rot = Math.sin(time * 18) * 0.03;
      else if (recoilK > 0) rot = recoilK * 0.15;
      else if (lungeK > 0) rot = -lungeK * 0.14;
      else if (isCharging) rot = 0.05 + Math.sin(time * 24) * 0.02;
      if (rot) ctx.rotate(rot);
      const bScaleX = (1 - breathWave * 0.45) + (recoilK > 0 ? -0.07 * recoilK : lungeK > 0 ? 0.08 * lungeK : 0);
      const bScaleY = (1 + breathWave) + (recoilK > 0 ? 0.06 * recoilK : lungeK > 0 ? -0.05 * lungeK : 0);
      if (bScaleX !== 1 || bScaleY !== 1) ctx.scale(bScaleX, bScaleY);
      const blendAlpha = boss._poseBlend < 1 ? (0.45 + 0.55 * boss._poseBlend) : 1;
      if (prevImg && isImageReady(prevImg)) {
        const pAsp = (prevImg.naturalWidth || 500) / (prevImg.naturalHeight || 500);
        let pH = bossH;
        let pW = pH * pAsp;
        if (pW > maxWidth * 1.25) { pW = maxWidth * 1.25; pH = pW / pAsp; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, 0.55 * (1 - boss._poseBlend));
        ctx.drawImage(prevImg, -pW * 0.5, -pH, pW, pH);
        ctx.restore();
      }
      if (blendAlpha < 0.99) {
        ctx.save();
        ctx.globalAlpha = blendAlpha;
        ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);
        ctx.restore();
      } else {
        ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);
      }
      if (boss.flash > 0) {
        drawSilhouetteFlash(img, drawW, drawH, Math.min(0.9, boss.flash));
      }
      ctx.restore();

      // Boss Barrier Hexes
      if (boss.shieldHits > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.fillStyle = 'rgba(14, 165, 233, 0.16)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(sx - drawW * 0.15, sy - drawH * 0.52, drawH * 0.44, Math.PI * 0.55, Math.PI * 1.45);
        ctx.stroke();
        ctx.fill();
        ctx.restore();
      }
      // Stun Stars overhead
      if (boss.stunTimer > 0) {
        ctx.save();
        const starY = Math.max(20, sy - drawH - 6);
        for (let k = 0; k < 3; k++) {
          const a = time * 4.5 + (k * Math.PI * 2) / 3;
          const kx = sx + Math.cos(a) * 34;
          const ky = starY + Math.sin(a) * 9;
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 16px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('★', kx, ky);
        }
        ctx.restore();
      }
    }
  }

  function drawFighter(actor, floorY, spriteHeight, maxWidth, time, sideState, availableH) {
    const fighter = actor.fighter;
    const facing = (actor.side === 0 || (activeBattleRef && activeBattleRef.isBossRaid)) ? 1 : -1;
    const rawPose = actor.pose || 'idle';
    const isGuarding = actor.state === 'idle' && ((actor.blockTimer && actor.blockTimer > 0) || (sideState && sideState.stance === 'guard'));
    const pose = actor.state === 'victory'
      ? 'victory'
      : actor.state === 'super'
        ? 'super'
        : isGuarding
          ? 'guard'
          : rawPose;

    const frameDt = actor._lastDrawTime ? Math.min(0.05, Math.max(0.004, time - actor._lastDrawTime)) : 0.016;
    actor._lastDrawTime = time;
    if (!actor._curPose) {
      actor._curPose = pose;
      actor._prevPose = pose;
      actor._poseBlend = 1;
    } else if (actor._curPose !== pose) {
      actor._prevPose = actor._curPose;
      actor._curPose = pose;
      actor._poseBlend = 0;
    } else if (actor._poseBlend < 1) {
      actor._poseBlend = Math.min(1, actor._poseBlend + frameDt * 9.5);
    }

    const skinId = (sideState && sideState.cosmeticSkin) || '';
    const img = getPoseImage(fighter, pose, Boolean(actor.awakened), skinId);

    // Grounded subtle battle poise (replaces rubbery PNG squash/stretch & wobble)
    const idlePoiseY = actor.state === 'idle' ? Math.sin(time * 2.8 + actor.side * 1.4) * 1.5 : 0;
    const hitStopShakeX = (actor.flash > 0.35 && QF.Effects.cam && QF.Effects.cam.hitStop > 0)
      ? Math.sin(performance.now() * 0.24) * 5.0
      : 0;
    const sx = actor.x + hitStopShakeX;
    const sy = floorY + actor.yOffset + idlePoiseY;

    if (actor.state !== 'ko') {
      const skinTint = getSkinAccentColor(skinId);
      drawChakraGroundRing(sx, floorY, spriteHeight * 0.36, fighter, sideState ? sideState.meter : 0, time, skinId);

      // Distinct Attribute ground crests + All-In Bet flame ring (zero banned assets)
      ctx.save();
      const arch = fighter.archetype || 'balance';
      const gw = spriteHeight * 0.34;
      const gh = spriteHeight * 0.085;
      if (arch === 'defense') {
        ctx.strokeStyle = skinTint || 'rgba(59, 130, 246, 0.78)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + time * 0.35;
          const px = sx + Math.cos(ang) * gw;
          const py = floorY + Math.sin(ang) * gh;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      } else if (arch === 'attack') {
        ctx.strokeStyle = skinTint || 'rgba(239, 68, 68, 0.84)';
        ctx.lineWidth = 2.6;
        for (let a = 0; a < 2; a++) {
          const base = time * 4.2 + a * Math.PI;
          ctx.beginPath();
          ctx.ellipse(sx, floorY, gw * 1.08, gh * 1.15, 0, base, base + 1.15);
          ctx.stroke();
        }
      } else if (arch === 'balance') {
        ctx.strokeStyle = skinTint || 'rgba(16, 185, 129, 0.78)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.ellipse(sx, floorY, gw * 1.04, gh * 1.08, 0, time * 0.8, time * 0.8 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.82)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(sx, floorY - gh * 1.15);
        ctx.lineTo(sx + gw * 1.08, floorY);
        ctx.lineTo(sx, floorY + gh * 1.15);
        ctx.lineTo(sx - gw * 1.08, floorY);
        ctx.closePath();
        ctx.stroke();
      }
      if (sideState && sideState.betActive) {
        const pulse = 0.65 + Math.sin(time * 12) * 0.28;
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(255, 120, 20, ${pulse})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(sx, floorY, gw * 1.24, gh * 1.32, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (sideState && sideState.stance === 'fury') {
        const fp = 0.6 + Math.sin(time * 10) * 0.28;
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(239, 68, 68, ${fp})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        for (let k = 0; k <= 12; k++) {
          const ang = (k / 12) * Math.PI * 2 + time * 2.4;
          const sp = k % 2 === 0 ? 1.32 : 1.06;
          const px = sx + Math.cos(ang) * gw * sp;
          const py = floorY + Math.sin(ang) * gh * sp;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      } else if (sideState && sideState.stance === 'guard') {
        const gp = 0.52 + Math.sin(time * 5) * 0.16;
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(96, 165, 250, ${gp})`;
        ctx.fillStyle = 'rgba(59, 130, 246, 0.12)';
        ctx.lineWidth = 3;
        const arcX = sx + actor.facing * spriteHeight * 0.24;
        const arcY = floorY - spriteHeight * 0.50;
        ctx.beginPath();
        ctx.arc(arcX, arcY, spriteHeight * 0.42, actor.facing > 0 ? -0.95 : Math.PI - 0.95, actor.facing > 0 ? 0.95 : Math.PI + 0.95);
        ctx.stroke();
        ctx.fill();
      }
      ctx.restore();
    }

    // Ground shadow
    const shadowScale = Math.max(0.45, 1 + actor.yOffset / 240);
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(sx, floorY + 6, spriteHeight * 0.34 * shadowScale, spriteHeight * 0.065 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (!img) return;

    const aspect = (img.naturalWidth || 360) / (img.naturalHeight || 400);
    const skinItem = (QF.Characters && QF.Characters.getSkinDef) ? QF.Characters.getSkinDef(skinId) : null;
    const awakenScale = actor.awakened ? 1.06 : 1.0;
    const archScale = fighter.archetype === 'defense' ? 1.04 : 1.0;
    const bodyScale = (QF.Characters && QF.Characters.getScaleMult) ? QF.Characters.getScaleMult(fighter.id, pose) : 1.0;
    let drawH = spriteHeight * bodyScale * ((pose === 'attack' || pose === 'super') ? 1.07 : (pose === 'skill' || pose === 'guard') ? 1.03 : 1.0) * awakenScale * archScale;
    if (availableH) drawH = Math.min(drawH, availableH * 1.12);
    let drawW = drawH * aspect;
    const maxWCap = maxWidth * 1.18;
    if (drawW > maxWCap) {
      drawW = maxWCap;
      drawH = drawW / aspect;
    }

    // Equipped Cosmetic Store Aura (non-blocking behind fighter)
    const cosAura = actor.state !== 'ko' && sideState && sideState.cosmeticAura;
    if (cosAura && cosAura !== 'aura_none') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (cosAura === 'aura_cyber') {
        const pulse = 0.5 + 0.35 * Math.sin(time * 9);
        ctx.strokeStyle = `rgba(0, 229, 255, ${pulse})`;
        ctx.lineWidth = 2.6;
        for (let e = 0; e < 3; e++) {
          const ang = time * 4 + (e * Math.PI * 2) / 3;
          const rx = sx + Math.cos(ang) * drawH * 0.28;
          const ry = sy - drawH * 0.45 + Math.sin(ang * 1.3) * drawH * 0.26;
          ctx.beginPath();
          ctx.moveTo(rx - 14, ry + 12);
          ctx.lineTo(rx + 2, ry - 4);
          ctx.lineTo(rx + 16, ry - 18);
          ctx.stroke();
        }
      } else if (cosAura === 'aura_flame') {
        drawVfxFrame(ctx, 'aura_flame_gold', 0, sx, sy - drawH * 0.5, drawH * 1.05, drawH * 1.25, Math.sin(time * 5) * 0.04, 0.52, true);
      } else if (cosAura === 'aura_sakura') {
        for (let k = 0; k < 6; k++) {
          const a = time * 2.2 + (k * Math.PI * 2) / 6;
          const px = sx + Math.cos(a) * drawH * 0.34;
          const py = sy - drawH * 0.16 - ((time * 28 + k * 24) % (drawH * 0.72));
          ctx.fillStyle = k % 2 === 0 ? 'rgba(244, 114, 182, 0.85)' : 'rgba(251, 207, 232, 0.9)';
          ctx.beginPath();
          ctx.ellipse(px, py, 5, 3, a, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (cosAura === 'aura_galaxy') {
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.72)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(sx, sy - drawH * 0.48, drawH * 0.44, drawH * 0.15, time * 1.4, 0, Math.PI * 2);
        ctx.stroke();
        for (let k = 0; k < 5; k++) {
          const a = time * 2.8 + (k * Math.PI * 2) / 5;
          ctx.fillStyle = '#e9d5ff';
          ctx.beginPath();
          ctx.arc(sx + Math.cos(a) * drawH * 0.38, sy - drawH * 0.48 + Math.sin(a) * drawH * 0.14, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (cosAura === 'aura_dragon') {
        drawVfxFrame(ctx, 'aura_flame_gold', 0, sx, sy - drawH * 0.52, drawH * 1.18, drawH * 1.4, Math.sin(time * 3.5) * 0.05, 0.65, true);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.82)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy - drawH * 0.5, drawH * 0.42, time * 2.5, time * 2.5 + Math.PI * 1.4);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Animated real VFX image auras (awakened, superReady, or charged meter >= 50)
    const meterVal = sideState ? (sideState.meter || 0) : 0;
    const showAura = actor.state !== 'ko' && (actor.awakened || actor.superReady || meterVal >= 50);
    if (showAura) {
      const auraKey = (fighter.id === 'elon' || fighter.id === 'jensen' || fighter.id === 'libai' || fighter.id === 'einstein' || fighter.id === 'stevejobs' || fighter.id === 'zhugeliang' || fighter.id === 'curie' || fighter.id === 'joan')
        ? 'aura_electric_cyan'
        : (fighter.id === 'shakespeare' || fighter.id === 'taylor' || fighter.id === 'stevenhe' || fighter.id === 'mrbryan' || fighter.id === 'mulan' || fighter.id === 'lisa')
          ? 'aura_domain_crimson'
          : 'aura_flame_gold';
      const intensity = actor.awakened ? 1.0 : actor.superReady ? 0.85 : 0.45;
      const pulse = 1 + Math.sin(time * (actor.awakened ? 11 : 7)) * 0.06;
      const auraW = drawH * 1.15 * pulse;
      const auraH = drawH * 1.38 * pulse;
      const ay = sy - drawH * 0.52;
      drawVfxFrame(ctx, auraKey, 0, sx, ay, auraW, auraH, Math.sin(time * 4) * 0.04, 0.72 * intensity, true);
      drawVfxFrame(ctx, auraKey, 0, sx, ay - 6, auraW * 0.84, auraH * 0.92, -Math.cos(time * 5.2) * 0.05, 0.48 * intensity, true);
    }

    // Hollow glowing rune shield ring & icy freeze pulse rendered BEHIND fighter (never occludes face/body)
    if (actor.state !== 'ko' && sideState) {
      if (sideState.shield > 0) {
        const ringSz = drawH * 1.15;
        drawVfxFrame(ctx, 'shield_rune_ring', 0, sx, sy - drawH * 0.50, ringSz, ringSz, time * 1.1, 0.55, true);
      }
      if (sideState.freezeTimer > 0) {
        const icePulse = 0.50 + Math.sin(time * 8) * 0.12;
        drawVfxFrame(ctx, 'ground_magic_ring', 0, sx, sy - drawH * 0.48, drawH * 0.98, drawH * 0.98, -time * 1.4, icePulse, true);
      }
    }

    // Awakened Overdrive character-specific animated overlays
    if (actor.awakened && actor.state !== 'ko') {
      if (fighter.id === 'libai') {
        // 6 animated orbiting luminous cyan-silver spirit swords
        const cx = sx;
        const cy = sy - drawH * 0.58;
        const rad = drawH * 0.46;
        for (let i = 0; i < 6; i++) {
          const ang = -Math.PI * 0.9 + (i / 5) * Math.PI * 0.8 + Math.sin(time * 2.6 + i) * 0.14;
          const bx = cx + Math.cos(ang) * rad;
          const by = cy + Math.sin(ang) * (rad * 0.72) + Math.sin(time * 4 + i * 1.1) * 5;
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(ang + Math.PI * 0.5 + (facing < 0 ? 0.15 : -0.15));
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 12;
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath();
          ctx.moveTo(0, -24);
          ctx.lineTo(4, -4);
          ctx.lineTo(0, 12);
          ctx.lineTo(-4, -4);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#ffd23f';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-7, 5);
          ctx.lineTo(7, 5);
          ctx.stroke();
          ctx.restore();
        }
      } else if (fighter.id === 'luther') {
        // Rotating golden stained-glass halo + 6 orbiting glowing 95-Theses parchment seals
        const hx = sx;
        const hy = sy - drawH * 0.56;
        const hr = drawH * 0.44;
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(time * 0.55);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, hr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const px = Math.cos(a) * hr;
          const py = Math.sin(a) * hr;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(-time * 0.55);
          ctx.fillStyle = '#fef3c7';
          ctx.strokeStyle = '#b45309';
          ctx.lineWidth = 1.8;
          ctx.fillRect(-7, -9, 14, 18);
          ctx.strokeRect(-7, -9, 14, 18);
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.arc(0, 4, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      } else if (fighter.id === 'mrbryan') {
        // Hunter x Hunter Adult Gon towering jet-black hair column piercing straight up off the top of the arena!
        const hairX = sx - facing * drawW * 0.03;
        const headTopY = sy - drawH * 0.94;
        const baseW = Math.max(22, drawW * 0.24);
        const topW = Math.max(10, baseW * 0.46);
        const pulseX = Math.sin(time * 19) * 1.6;
        ctx.save();
        const midY = Math.max(0, headTopY - 80);
        const hairGrad = ctx.createLinearGradient(hairX, headTopY, hairX, -24);
        hairGrad.addColorStop(0, 'rgba(9, 9, 14, 0.96)');
        hairGrad.addColorStop(0.55, 'rgba(15, 10, 24, 0.82)');
        hairGrad.addColorStop(1, 'rgba(24, 8, 30, 0.68)');
        ctx.fillStyle = hairGrad;
        ctx.strokeStyle = 'rgba(244, 114, 182, 0.78)';
        ctx.lineWidth = 2.4;
        ctx.shadowColor = '#ec4899';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(hairX - baseW * 0.55, headTopY);
        ctx.lineTo(hairX - baseW * 0.44, midY);
        ctx.lineTo(hairX - topW * 0.52 + pulseX, -24);
        ctx.lineTo(hairX + topW * 0.52 + pulseX, -24);
        ctx.lineTo(hairX + baseW * 0.44, midY);
        ctx.lineTo(hairX + baseW * 0.55, headTopY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(251, 207, 232, 0.78)';
        ctx.lineWidth = 2;
        for (let bolt = 0; bolt < 3; bolt++) {
          const offset = (bolt - 1) * (baseW * 0.34);
          ctx.beginPath();
          ctx.moveTo(hairX + offset, headTopY);
          const steps = 6;
          for (let st = 1; st <= steps; st++) {
            const k = st / steps;
            const yPos = headTopY * (1 - k) - 18 * k;
            const jit = Math.sin(time * 24 + st * 2.3 + bolt * 1.9) * (9 - k * 3);
            ctx.lineTo(hairX + offset * (1 - k * 0.45) + jit, yPos);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Afterimage ghosts
    if (actor.ghosts && actor.ghosts.length) {
      for (const g of actor.ghosts) {
        const gImg = getPoseImage(fighter, g.pose, Boolean(actor.awakened), skinId) || img;
        const gAspect = (gImg.naturalWidth || 360) / (gImg.naturalHeight || 400);
        const gScale = (QF.Characters && QF.Characters.getScaleMult) ? QF.Characters.getScaleMult(fighter.id, g.pose) : 1.0;
        const gh = spriteHeight * gScale;
        const gw = gh * gAspect;
        ctx.save();
        ctx.translate(g.x, floorY + g.y);
        ctx.rotate(g.rot);
        ctx.scale(facing, 1);
        ctx.globalAlpha = g.alpha * 0.42;
        ctx.filter = `drop-shadow(0 0 12px ${fighter.color})`;
        ctx.drawImage(gImg, -gw * 0.5, -gh, gw, gh);
        ctx.restore();
      }
    }

    // Super charged aura handled via animated VFX sprite aura above

    // Victory soft radial aura (no rectangular edges)
    if (actor.state === 'victory') {
      ctx.save();
      const aurY = sy - drawH * 0.5;
      const radGrad = ctx.createRadialGradient(sx, aurY, 10, sx, aurY, drawH * 0.72);
      radGrad.addColorStop(0, fighter.accent + 'aa');
      radGrad.addColorStop(0.55, fighter.glow + '44');
      radGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = radGrad;
      ctx.beginPath();
      ctx.arc(sx, aurY, drawH * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const blend = actor._poseBlend !== undefined ? actor._poseBlend : 1;
    const prevImg = (blend < 0.98 && actor._prevPose && actor._prevPose !== pose)
      ? getPoseImage(fighter, actor._prevPose, Boolean(actor.awakened), skinId)
      : null;

    // Outgoing pose motion-crossfade trail (eliminates discrete frame snap)
    if (prevImg) {
      const pAspect = (prevImg.naturalWidth || 360) / (prevImg.naturalHeight || 400);
      const pScale = (QF.Characters && QF.Characters.getScaleMult) ? QF.Characters.getScaleMult(fighter.id, actor._prevPose) : 1.0;
      const pH = spriteHeight * pScale;
      const pW = pH * pAspect;
      ctx.save();
      ctx.translate(sx - facing * 10 * (1 - blend), sy);
      ctx.scale(facing, 1);
      ctx.globalAlpha = (1 - blend) * 0.45;
      ctx.drawImage(prevImg, -pW * 0.5, -pH, pW, pH);
      ctx.restore();
    }

    const totalSkew = actor.skewX || 0;
    const arrivalPop = blend < 1 ? (1 + (1 - blend) * 0.032) : 1;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(actor.rot || 0);
    if (totalSkew) ctx.transform(1, 0, -totalSkew, 1, 0, 0);
    const stretchY = (1 + (actor.scaleYOffset || 0)) * arrivalPop;
    const stretchX = (1 + (actor.scaleXOffset || 0)) * arrivalPop;
    ctx.scale(facing * stretchX, stretchY);

    if (actor.state === 'attack' || actor.state === 'super' || actor.state === 'victory' || actor.state === 'skill' || actor.awakened || (sideState && sideState.shield > 0) || skinItem) {
      ctx.shadowColor = (skinItem && skinItem.color) ? skinItem.color : fighter.glow;
      ctx.shadowBlur = (actor.state === 'super' || actor.awakened) ? 26 : (sideState && sideState.shield > 0 ? 18 : 16);
    }
    if (blend < 1 && prevImg) ctx.globalAlpha = Math.min(1, 0.35 + blend * 0.65);
    ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);

    // Kinetic slash-smear highlight on high-velocity dash / super frames
    if ((actor.state === 'attack' || actor.state === 'super') && actor.animPhase === 'dash' && actor.animTimer < 0.28) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.24;
      ctx.drawImage(img, -drawW * 0.5 + 14, -drawH, drawW, drawH);
      ctx.restore();
    }

    if (actor.flash > 0 || actor.transformTimer > 0) {
      const flashAlpha = Math.max(actor.flash, actor.transformTimer > 0 ? Math.min(0.85, actor.transformTimer) : 0);
      drawSilhouetteFlash(img, drawW, drawH, Math.min(0.9, flashAlpha));
    }
    ctx.restore();

    // Floating Battle Companion Pet (handcrafted per-pet physics, charge props & gimmick VFX)
    const petId = actor.state !== 'ko' && sideState && sideState.cosmeticPet;
    if (petId && petId !== 'pet_none') {
      drawCompanionPet(ctx, petId, sx, floorY, drawH, facing, time, sideState, actor.state);
    }

    // Wrong answer guard flash
    if (actor.blockTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, actor.blockTimer * 2.2) * 0.85;
      ctx.strokeStyle = '#ff6060';
      ctx.fillStyle = 'rgba(255, 60, 80, 0.22)';
      ctx.lineWidth = 6;
      const arcX = sx + facing * drawW * 0.28;
      const arcY = sy - drawH * 0.5;
      ctx.beginPath();
      ctx.arc(arcX, arcY, drawH * 0.42, facing > 0 ? -1.1 : Math.PI - 1.1, facing > 0 ? 1.1 : Math.PI + 1.1);
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPetGimmickProps(c, petId, px, py, drawH, facing, time, charge, rewindReady, actionKind, actionK, petCol, img, petW, petH) {
    const rad = Math.max(28, drawH * 0.22);
    if (petId === 'pet_drone') {
      // Sweeping cyan radar cone + thruster glow + 3 scan charge pips
      c.save();
      c.translate(px, py);
      const scanAngle = Math.sin(time * 2.6) * 0.42;
      const coneLen = drawH * 0.46;
      const g = c.createLinearGradient(0, 6, 0, coneLen);
      g.addColorStop(0, 'rgba(0, 229, 255, 0.36)');
      g.addColorStop(1, 'rgba(0, 229, 255, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, 6);
      c.lineTo(Math.sin(scanAngle - 0.34) * coneLen, coneLen);
      c.lineTo(Math.sin(scanAngle + 0.34) * coneLen, coneLen);
      c.closePath();
      c.fill();
      if (actionKind === 'scan' && actionK > 0) {
        c.rotate(time * 6.5);
        c.strokeStyle = 'rgba(103, 232, 249, ' + Math.min(1, actionK * 1.4) + ')';
        c.lineWidth = 2.2;
        c.setLineDash([7, 5]);
        c.beginPath();
        c.arc(0, 0, rad * 1.18, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
      }
      c.restore();
      // 3 Scan Pips beneath Drone
      for (let i = 0; i < 3; i++) {
        const active = i < charge;
        c.save();
        c.fillStyle = active ? '#00e5ff' : 'rgba(148, 163, 184, 0.35)';
        c.strokeStyle = '#071226';
        c.lineWidth = 1.2;
        c.beginPath();
        c.arc(px + (i - 1) * 10, py + petH * 0.56 + 6, 3.2, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.restore();
      }
    } else if (petId === 'pet_cat') {
      // Hovering crimson-gold cushion glow + orbiting Koban gold discs + coin fountain on jackpot
      c.save();
      c.fillStyle = 'rgba(220, 38, 38, 0.35)';
      c.strokeStyle = '#facc15';
      c.lineWidth = 1.6;
      c.beginPath();
      c.ellipse(px, py + petH * 0.48, petW * 0.42, 6, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      const coins = actionKind === 'jackpot' && actionK > 0 ? 6 : 2;
      for (let i = 0; i < coins; i++) {
        const ang = time * (actionKind === 'jackpot' ? 7.5 : 2.6) + (i * Math.PI * 2) / coins;
        const spread = actionKind === 'jackpot' && actionK > 0 ? rad * (0.9 + (1 - actionK) * 0.85) : rad * 0.82;
        const cx = px + Math.cos(ang) * spread;
        const cy = py + Math.sin(ang) * spread * 0.45 - (actionKind === 'jackpot' ? (1 - actionK) * 26 : 0);
        c.fillStyle = '#fde047';
        c.strokeStyle = '#b45309';
        c.lineWidth = 1.2;
        c.beginPath();
        c.ellipse(cx, cy, 4.2, 6.2, ang * 0.4, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.restore();
    } else if (petId === 'pet_note') {
      // Pulsing treble rings + orbiting musical notes matching charge (1..3)
      c.save();
      const pulseR = rad * (0.85 + (time * 0.7 % 0.6));
      c.strokeStyle = actionKind === 'chord' && actionK > 0 ? 'rgba(244, 114, 182, 0.85)' : 'rgba(244, 114, 182, 0.32)';
      c.lineWidth = actionKind === 'chord' ? 2.6 : 1.5;
      c.beginPath();
      c.arc(px, py, pulseR, 0, Math.PI * 2);
      c.stroke();
      const glyphs = ['♪', '♫', '♬'];
      const noteCount = actionKind === 'chord' && actionK > 0 ? 4 : Math.max(1, charge);
      c.font = '900 13px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (let i = 0; i < noteCount; i++) {
        const a = time * 3.1 + (i * Math.PI * 2) / noteCount;
        const nx = px + Math.cos(a) * rad * 0.92;
        const ny = py + Math.sin(a) * rad * 0.56;
        c.fillStyle = i % 2 === 0 ? '#f9a8d4' : '#fde047';
        c.fillText(glyphs[i % glyphs.length], nx, ny);
      }
      c.restore();
    } else if (petId === 'pet_owl') {
      // Rotating purple-gold astrolabe clock ring + Time-Shield halo while rewindReady
      c.save();
      c.translate(px, py);
      const revSign = actionKind === 'rewind' && actionK > 0 ? -7.5 : 0.9;
      c.rotate(time * revSign);
      c.strokeStyle = rewindReady ? 'rgba(192, 132, 252, 0.82)' : 'rgba(148, 163, 184, 0.32)';
      c.lineWidth = rewindReady ? 2.2 : 1.2;
      c.setLineDash([10, 6]);
      c.beginPath();
      c.arc(0, 0, rad * 1.05, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      if (rewindReady) {
        c.fillStyle = '#fde047';
        c.font = '900 10px monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('E=mc²', rad * 1.08, 0);
        c.fillText('π', -rad * 1.08, 0);
      }
      c.restore();
    } else if (petId === 'pet_fox') {
      // Electric afterimage trails behind Kitsune + crackling sparks
      if (img && isImageReady(img)) {
        for (let tIdx = 1; tIdx <= 2; tIdx++) {
          c.save();
          const lagX = px - facing * (tIdx * 14 + (actionKind === 'blink' && actionK > 0 ? 22 * actionK : 0));
          const lagY = py + Math.sin(time * 9 - tIdx * 0.9) * 4;
          c.translate(lagX, lagY);
          c.scale(facing, 1);
          c.globalAlpha = 0.28 / tIdx;
          c.filter = 'brightness(1.5) hue-rotate(15deg)';
          c.drawImage(img, -petW * 0.5, -petH * 0.5, petW, petH);
          c.restore();
        }
      }
      c.save();
      c.strokeStyle = 'rgba(125, 211, 252, 0.78)';
      c.lineWidth = 1.8;
      for (let z = 0; z < 2; z++) {
        const bx = px + Math.cos(time * 11 + z * 3) * rad * 0.65;
        const by = py + Math.sin(time * 13 + z * 2) * rad * 0.5;
        c.beginPath();
        c.moveTo(bx - 5, by - 4);
        c.lineTo(bx + 2, by);
        c.lineTo(bx - 2, by + 4);
        c.lineTo(bx + 5, by + 7);
        c.stroke();
      }
      c.restore();
    } else if (petId === 'pet_dragon') {
      // Visible orbiting fireballs (charge 1..3) + rising ember sparks + Inferno beam on breath
      c.save();
      const orbs = actionKind === 'breath' && actionK > 0 ? 4 : Math.max(0, charge);
      for (let i = 0; i < orbs; i++) {
        const ang = time * 4.4 + (i * Math.PI * 2) / Math.max(1, orbs);
        const ox = px + Math.cos(ang) * rad * 0.92;
        const oy = py + Math.sin(ang) * rad * 0.44;
        const fg = c.createRadialGradient(ox, oy, 1, ox, oy, 9);
        fg.addColorStop(0, '#fef08a');
        fg.addColorStop(0.55, '#f97316');
        fg.addColorStop(1, 'rgba(249, 115, 22, 0)');
        c.fillStyle = fg;
        c.beginPath();
        c.arc(ox, oy, 9, 0, Math.PI * 2);
        c.fill();
      }
      if (actionKind === 'breath' && actionK > 0) {
        c.globalCompositeOperation = 'lighter';
        const beamLen = drawH * 0.85 * Math.sin(actionK * Math.PI);
        const bg = c.createLinearGradient(px, py, px + facing * beamLen, py);
        bg.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
        bg.addColorStop(0.5, 'rgba(249, 115, 22, 0.72)');
        bg.addColorStop(1, 'rgba(220, 38, 38, 0)');
        c.fillStyle = bg;
        c.beginPath();
        c.moveTo(px + facing * 12, py - 8);
        c.lineTo(px + facing * beamLen, py - 24);
        c.lineTo(px + facing * beamLen, py + 16);
        c.lineTo(px + facing * 12, py + 6);
        c.closePath();
        c.fill();
      }
      c.restore();
    }
  }

  function drawCompanionPet(c, petId, sx, floorY, drawH, facing, time, sideState, actorState) {
    const cheer = Math.max(0, Math.min(1, (sideState && sideState.petCheerTimer) || 0));
    const swoop = Math.max(0, Math.min(1, (sideState && sideState.petSwoopTimer) || 0));
    const actionK = Math.max(0, Math.min(1, (sideState && sideState.petActionTimer) || 0));
    const actionKind = (sideState && sideState.petActionKind) || '';
    const gimmickText = (sideState && sideState.petGimmickText) || '';
    const charge = (sideState && sideState.petCharge) || 0;
    const rewindReady = sideState ? sideState.petRewindReady !== false : true;
    const activeBurst = cheer > 0.05 || swoop > 0.05 || actionK > 0.05 || actorState === 'victory';
    const petDef = QF.Characters && QF.Characters.getPetDef ? QF.Characters.getPetDef(petId) : null;
    const petCol = (petDef && petDef.color) || '#38bdf8';

    // Distinct Per-Pet Idle & Burst Motion Profiles
    let figX = Math.cos(time * 2.4) * drawH * 0.032;
    let figY = Math.sin(time * (activeBurst ? 10 : 4.2)) * (activeBurst ? 8 : 5);
    let tilt = Math.sin(time * 3.1) * 0.05;
    let stretchX = 1;
    let stretchY = 1;
    if (petId === 'pet_cat') {
      const hop = Math.abs(Math.sin(time * 5.2));
      figY = -hop * 12;
      stretchY = 0.94 + hop * 0.10;
      stretchX = 1.05 - hop * 0.08;
    } else if (petId === 'pet_fox') {
      figX = Math.sin(time * 4.8) * drawH * 0.07;
      figY = Math.cos(time * 6.4) * 7;
      tilt = Math.cos(time * 4.8) * 0.09;
    } else if (petId === 'pet_note') {
      figX = Math.sin(time * 3.0) * drawH * 0.06;
      figY = Math.sin(time * 6.0) * 6;
      tilt = Math.sin(time * 3.0) * 0.12;
    } else if (petId === 'pet_drone') {
      figX = Math.cos(time * 1.8) * drawH * 0.04;
      figY = Math.sin(time * 3.6) * 4;
      tilt = Math.sin(time * 1.8) * 0.11;
    }

    const swoopProgress = swoop > 0 ? Math.sin(swoop * Math.PI) : 0;
    const blinkShift = (petId === 'pet_fox' && actionKind === 'blink' && actionK > 0) ? Math.sin(actionK * Math.PI) * drawH * 0.45 : 0;
    const px = sx - facing * drawH * 0.45 + figX + facing * (swoopProgress * drawH * 0.70 + blinkShift);
    const py = floorY - drawH * 0.74 + figY - cheer * 9 - swoopProgress * drawH * 0.11;
    const scaleBoost = 1 + cheer * 0.09 + swoopProgress * 0.16;
    tilt += facing * swoopProgress * 0.16;

    const petPose = activeBurst ? 'cheer' : 'idle';
    const spriteUrl = QF.Characters && QF.Characters.getPetSpriteUrl ? QF.Characters.getPetSpriteUrl(petId, petPose) : '';
    const img = spriteUrl ? loadImage(spriteUrl) : null;

    const petH = Math.max(48, Math.min(114, drawH * 0.36 * scaleBoost));
    const aspect = (img && img.naturalWidth && img.naturalHeight) ? (img.naturalWidth / img.naturalHeight) : 1;
    const petW = petH * aspect;

    c.save();
    // Elemental radial aura behind pet
    const haloR = drawH * 0.22 * scaleBoost;
    const rad = c.createRadialGradient(px, py, 2, px, py, haloR);
    rad.addColorStop(0, petCol + (activeBurst ? 'aa' : '55'));
    rad.addColorStop(0.55, petCol + '22');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = rad;
    c.beginPath();
    c.arc(px, py, haloR, 0, Math.PI * 2);
    c.fill();

    // Handcrafted per-pet props, radar cones, coins, notes, astrolabes, trails & fireballs
    drawPetGimmickProps(c, petId, px, py, drawH, facing, time, charge, rewindReady, actionKind, actionK, petCol, img, petW, petH);

    c.translate(px, py);
    if (tilt) c.rotate(tilt);

    if (img && isImageReady(img)) {
      c.save();
      c.scale(facing * stretchX, stretchY);
      c.shadowColor = petCol;
      c.shadowBlur = activeBurst ? 18 : 10;
      c.drawImage(img, -petW * 0.5, -petH * 0.5, petW, petH);
      c.restore();
    } else {
      const r = Math.max(13, Math.min(22, drawH * 0.08)) * scaleBoost;
      c.fillStyle = petCol;
      c.strokeStyle = '#070a18';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }

    // Floating gimmick / cheer callout pill during active bursts
    const pillTxt = (actionK > 0.12 && gimmickText) ? gimmickText : (cheer > 0.42 && petDef && petDef.cheerQuote ? petDef.cheerQuote : '');
    if (pillTxt) {
      const alpha = Math.min(1, Math.max(actionK * 2, (cheer - 0.42) * 3.0));
      c.save();
      c.rotate(-tilt);
      c.globalAlpha = alpha;
      c.font = '900 10px "Trebuchet MS", sans-serif';
      const tw = c.measureText(pillTxt).width + 14;
      const pillY = -drawH * 0.23;
      c.fillStyle = 'rgba(5, 11, 24, 0.92)';
      c.strokeStyle = petCol;
      c.lineWidth = 1.6;
      c.beginPath();
      c.roundRect(-tw * 0.5, pillY - 10, tw, 18, 9);
      c.fill();
      c.stroke();
      c.fillStyle = '#fde047';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(pillTxt, 0, pillY - 1);
      c.restore();
    }
    c.restore();
  }

  function drawArenaEventOverlay(ev, w, h, m, time) {
    if (!ev) return;
    const topY = m.arenaTop || h * 0.52;
    const floorY = m.floorY || h * 0.92;
    const midY = (topY + floorY) * 0.5;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (ev.id === 'overdrive') {
      const glow = ctx.createLinearGradient(0, topY, 0, h);
      glow.addColorStop(0, 'rgba(0, 229, 255, 0)');
      glow.addColorStop(0.55, 'rgba(0, 229, 255, 0.14)');
      glow.addColorStop(1, 'rgba(56, 189, 248, 0.26)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, topY, w, h - topY);
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const bx = ((w * (i + 0.5)) / 4) + Math.sin(time * 9 + i * 2) * 28;
        ctx.beginPath();
        ctx.moveTo(bx, topY + 14);
        ctx.lineTo(bx + Math.cos(time * 17 + i) * 18, midY);
        ctx.lineTo(bx - Math.sin(time * 19 + i) * 16, floorY);
        ctx.stroke();
      }
    } else if (ev.id === 'blood_moon') {
      const rad = ctx.createRadialGradient(w * 0.5, midY * 0.92, 20, w * 0.5, midY * 0.92, w * 0.55);
      rad.addColorStop(0, 'rgba(239, 68, 68, 0.26)');
      rad.addColorStop(0.65, 'rgba(185, 28, 28, 0.14)');
      rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, topY, w, h - topY);
    } else if (ev.id === 'frozen_clock') {
      const frost = ctx.createLinearGradient(0, topY, 0, h);
      frost.addColorStop(0, 'rgba(186, 230, 253, 0.18)');
      frost.addColorStop(1, 'rgba(56, 189, 248, 0.14)');
      ctx.fillStyle = frost;
      ctx.fillRect(0, topY, w, h - topY);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
      for (let i = 0; i < 16; i++) {
        const x = ((i * 97 + time * 26) % (w + 40)) - 20;
        const y = topY + ((i * 53 + time * 42) % Math.max(80, h - topY));
        ctx.beginPath();
        ctx.arc(x, y, 2.2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (ev.id === 'combo_fever') {
      const fire = ctx.createLinearGradient(0, floorY - 40, 0, h);
      fire.addColorStop(0, 'rgba(245, 158, 11, 0)');
      fire.addColorStop(0.5, 'rgba(245, 158, 11, 0.22)');
      fire.addColorStop(1, 'rgba(255, 90, 20, 0.30)');
      ctx.fillStyle = fire;
      ctx.fillRect(0, floorY - 40, w, h - floorY + 40);
    }
    ctx.restore();
  }

  function render(battleState, time) {
    const w = viewW;
    const h = viewH;
    ctx.clearRect(0, 0, w, h);

    if (arenaBounds.targetTop !== null) {
      if (arenaBounds.smoothTop === null) arenaBounds.smoothTop = arenaBounds.targetTop;
      else arenaBounds.smoothTop += (arenaBounds.targetTop - arenaBounds.smoothTop) * 0.22;
    }

    const stage = QF.STAGES[QF.STATE.settings.stageIndex] || QF.STAGES[0];
    const inBattle = !!battleState;
    if (inBattle) {
      if (activeBattleRef !== battleState) {
        activeBattleRef = battleState;
        battleElapsedSec = 0;
        lastStageTime = time;
      } else {
        const dtStage = Math.max(0, Math.min(0.15, time - lastStageTime));
        battleElapsedSec += dtStage;
        lastStageTime = time;
      }
    } else {
      activeBattleRef = null;
      battleElapsedSec = 0;
      lastStageTime = time;
    }

    const m = getArenaMetrics();
    const floorY = inBattle ? m.floorY : h * 0.78;
    const cam = QF.Effects.cam;

    ctx.save();
    const sx = (Math.random() - 0.5) * cam.shake * 2 + (cam.kickX || 0);
    const sy = (Math.random() - 0.5) * cam.shake * 2 + (cam.kickY || 0);
    const pivotX = w * 0.5 + (cam.focusX ? (cam.focusX - w * 0.5) * 0.35 : 0);
    const pivotY = inBattle ? (m.arenaTop + m.floorY) * 0.55 : floorY * 0.65;
    ctx.translate(pivotX + sx, pivotY + sy);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-pivotX, -pivotY);

    ctx.save();
    if (!(QF.Stage3D && QF.Stage3D.isReady && QF.Stage3D.isReady())) {
      drawStage(stage, w, h, floorY, cam.focusX, time, inBattle, m.arenaTop, battleState);
    }
    ctx.restore();

    if (!inBattle) {
      drawMenuMotes(w, h, time);
    }

    if (cam.dimAlpha > 0.01) {
      ctx.fillStyle = `rgba(4, 4, 18, ${cam.dimAlpha})`;
      ctx.fillRect(-100, -100, w + 200, h + 200);
    }

    if (inBattle) {
      drawActiveDomains(battleState, m, time);
      if (battleState.arenaEvent) drawArenaEventOverlay(battleState.arenaEvent, w, h, m, time);
    }

    if (inBattle && battleState.actors) {
      const spriteHeight = m.spriteHeight;
      const maxWidth = w * 0.38;
      if (battleState.isBossRaid && battleState.boss) {
        const players = battleState.isBossSolo ? [battleState.actors[0]] : battleState.actors.slice();
        for (const actor of players) {
          drawFighter(actor, floorY, spriteHeight * (battleState.isBossSolo ? 1.0 : 0.90), maxWidth * 0.82, time, battleState.sides[actor.side], m.availableH);
        }
        drawRaidBoss(battleState.boss, floorY, spriteHeight, maxWidth, time, m.availableH);
      } else {
        const order = battleState.actors.slice().sort((a, b) => {
          const pa = (a.state === 'attack' || a.state === 'super') ? 1 : 0;
          const pb = (b.state === 'attack' || b.state === 'super') ? 1 : 0;
          return pa - pb;
        });
        for (const actor of order) {
          drawFighter(actor, floorY, spriteHeight, maxWidth, time, battleState.sides[actor.side], m.availableH);
        }
      }
    }

    QF.Effects.renderWorldEffects(ctx, w, h);
    ctx.restore();

    QF.Effects.renderOverlayEffects(ctx, w, h);
  }

  return {
    preloadAll,
    preloadUrls,
    preloadFighters,
    getPoseImage,
    drawVfxFrame,
    setArenaBounds,
    getArenaMetrics,
    render,
    getSize: () => ({ w: viewW, h: viewH })
  };
})();
