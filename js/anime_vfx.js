// Studio-Grade Animated Anime VFX Flipbook Engine (Dragon Ball FighterZ / Street Fighter 6 style)
// 100% OFFLINE_SAFE, pixel-read-free, GPU-cached offscreen tinted sheets
window.QF = window.QF || {};

QF.AnimeVFX = (() => {
  const MANIFEST = {
    slash_arc:        { src: 'assets/vfx_sheets/slash_arc.webp',        cols: 4, rows: 2, frames: 8, blend: 'lighter',     fps: 24, nativeTint: true  },
    hit_spark:        { src: 'assets/vfx_sheets/hit_spark.webp',        cols: 4, rows: 2, frames: 8, blend: 'lighter',     fps: 28, nativeTint: true  },
    ki_blast:         { src: 'assets/vfx_sheets/ki_blast.webp',         cols: 4, rows: 2, frames: 8, blend: 'lighter',     fps: 16, nativeTint: true  },
    kame_beam:        { src: 'assets/vfx_sheets/kame_beam.webp',        cols: 4, rows: 2, frames: 8, blend: 'lighter',     fps: 20, nativeTint: true  },
    mega_explosion:   { src: 'assets/vfx_sheets/mega_explosion.webp',   cols: 4, rows: 2, frames: 8, blend: 'lighter',     fps: 18, nativeTint: false },
    ki_aura:          { src: 'assets/vfx_sheets/ki_aura.webp',          cols: 4, rows: 2, frames: 8, blend: 'lighter',     fps: 15, nativeTint: true  },
    lightning_strike: { src: 'assets/vfx_sheets/lightning_strike.webp', cols: 4, rows: 2, frames: 8, blend: 'lighter',     fps: 18, nativeTint: true  },
    ground_wave:      { src: 'assets/vfx_sheets/ground_wave.webp',      cols: 4, rows: 2, frames: 8, blend: 'lighter',     fps: 16, nativeTint: false },
    parry_guard:      { src: 'assets/vfx_sheets/parry_guard.webp',      cols: 4, rows: 2, frames: 8, blend: 'lighter',     fps: 22, nativeTint: true  },
    dash_smoke:       { src: 'assets/vfx_sheets/dash_smoke.webp',       cols: 4, rows: 2, frames: 8, blend: 'source-over', fps: 20, nativeTint: false },
    dramatic_ko:      { src: 'assets/vfx_sheets/dramatic_ko.webp',      cols: 4, rows: 2, frames: 8, blend: 'lighter',     fps: 16, nativeTint: true  }
  };

  const MAX_TINT_CACHE = 48;
  const rawImgs = {};
  const tintCache = new Map();
  const active = [];
  let preloaded = false;

  function loadSheet(id) {
    const meta = MANIFEST[id];
    if (!meta) return null;
    if (rawImgs[id] && rawImgs[id]._bad) delete rawImgs[id];
    if (!rawImgs[id]) {
      const im = new Image();
      im._bad = false;
      im.onerror = () => { im._bad = true; };
      im.src = meta.src;
      rawImgs[id] = im;
    }
    return rawImgs[id];
  }

  function isReady(id) {
    const im = loadSheet(id);
    return Boolean(im && im.complete && im.naturalWidth > 0);
  }

  function preloadAll() {
    if (preloaded) return;
    preloaded = true;
    Object.keys(MANIFEST).forEach(id => loadSheet(id));
  }

  function getTintedSheet(id, color) {
    const meta = MANIFEST[id];
    const im = loadSheet(id);
    if (!meta || !im || !im.complete || im.naturalWidth === 0) return null;
    if (!color || color === 'native' || meta.blend === 'source-over') return im;

    const norm = String(color).trim().toLowerCase();
    const key = `${id}|${norm}`;
    if (tintCache.has(key)) {
      const hit = tintCache.get(key);
      // LRU refresh
      tintCache.delete(key);
      tintCache.set(key, hit);
      return hit;
    }

    const w = im.naturalWidth;
    const h = im.naturalHeight;
    const oc = document.createElement('canvas');
    oc.width = w;
    oc.height = h;
    const octx = oc.getContext('2d');
    // Desaturate -> vibrant color multiply -> white-hot core add back:
    // Cyan/gold sheets tint vividly into crimson, pink, blue, lime, or violet!
    // Black #000000 stays strictly #000000 (invisible under 'lighter' blend!)
    octx.filter = 'saturate(0) brightness(1.18)';
    octx.drawImage(im, 0, 0);
    octx.filter = 'none';
    octx.globalCompositeOperation = 'multiply';
    octx.fillStyle = color;
    octx.fillRect(0, 0, w, h);
    octx.globalCompositeOperation = 'lighter';
    octx.globalAlpha = 0.44;
    octx.filter = 'saturate(0) brightness(1.05)';
    octx.drawImage(im, 0, 0);
    octx.filter = 'none';
    octx.globalAlpha = 1;
    octx.globalCompositeOperation = 'source-over';

    if (tintCache.size >= MAX_TINT_CACHE) {
      const oldest = tintCache.keys().next().value;
      if (oldest) tintCache.delete(oldest);
    }
    tintCache.set(key, oc);
    return oc;
  }

  function drawFrame(ctx, id, frameIdx, x, y, w, h, opts = {}) {
    const meta = MANIFEST[id];
    if (!meta) return false;
    const sheet = opts.color ? getTintedSheet(id, opts.color) : loadSheet(id);
    if (!sheet) return false;
    const sw = sheet.naturalWidth || sheet.width;
    const sh = sheet.naturalHeight || sheet.height;
    if (!sw || !sh) return false;

    const idx = ((Math.floor(frameIdx) % meta.frames) + meta.frames) % meta.frames;
    const col = idx % meta.cols;
    const row = Math.floor(idx / meta.cols);
    const cw = sw / meta.cols;
    const ch = sh / meta.rows;
    const sx = col * cw;
    const sy = row * ch;

    ctx.save();
    ctx.translate(x, y);
    if (opts.rot) ctx.rotate(opts.rot);
    const fx = opts.facing === -1 ? -1 : 1;
    const fy = opts.flipY ? -1 : 1;
    if (fx !== 1 || fy !== 1) ctx.scale(fx, fy);
    ctx.globalCompositeOperation = opts.blend || meta.blend || 'lighter';
    ctx.globalAlpha = opts.alpha != null ? Math.max(0, Math.min(1, opts.alpha)) : 1;

    const anchorX = opts.anchorX != null ? opts.anchorX : 0.5;
    const anchorY = opts.anchorY != null ? opts.anchorY : 0.5;
    ctx.drawImage(sheet, sx, sy, cw, ch, -w * anchorX, -h * anchorY, w, h);
    if (opts.doubleHot) {
      ctx.globalAlpha *= 0.48;
      ctx.drawImage(sheet, sx, sy, cw, ch, -w * anchorX, -h * anchorY, w, h);
    }
    ctx.restore();
    return true;
  }

  // Roaring Dragon Ball Kamehameha / Final Flash multi-layered horizontal energy beam
  function drawBeam(ctx, x1, y1, x2, y2, thickness, color, timeSec, alpha = 1) {
    const meta = MANIFEST.kame_beam;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.max(24, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    const fidx = Math.floor(timeSec * meta.fps) % meta.frames;
    const sheet = color ? getTintedSheet('kame_beam', color) : loadSheet('kame_beam');
    if (!sheet) return false;

    const sw = sheet.naturalWidth || sheet.width;
    const sh = sheet.naturalHeight || sheet.height;
    if (!sw || !sh) return false;

    const col = fidx % meta.cols;
    const row = Math.floor(fidx / meta.cols);
    const cw = sw / meta.cols;
    const ch = sh / meta.rows;
    const pulse = 1 + Math.sin(timeSec * 42) * 0.09;
    const beamH = thickness * 2.15 * pulse;

    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(ang);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    // Stretched roaring beam body (tiled smoothly when very long)
    const segW = Math.max(120, beamH * 1.45);
    const reps = Math.max(1, Math.ceil(len / segW));
    const drawW = len / reps;
    for (let i = 0; i < reps; i++) {
      const f2 = (fidx + i * 2) % meta.frames;
      const c2 = f2 % meta.cols;
      const r2 = Math.floor(f2 / meta.cols);
      ctx.drawImage(sheet, c2 * cw, r2 * ch, cw, ch, i * drawW - 6, -beamH * 0.5, drawW + 12, beamH);
    }
    // White-hot core overdrive pass
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.65));
    ctx.drawImage(sheet, col * cw, row * ch, cw, ch, 0, -beamH * 0.34, len, beamH * 0.68);
    ctx.restore();

    // Muzzle blast flare at origin
    drawFrame(ctx, 'hit_spark', Math.floor(timeSec * 22) % 8, x1 + Math.cos(ang) * 14, y1 + Math.sin(ang) * 14, thickness * 2.35 * pulse, thickness * 2.35 * pulse, {
      color: color || '#38bdf8',
      alpha: alpha * 0.92,
      rot: timeSec * 5
    });
    // Roaring impact burst at target endpoint
    drawFrame(ctx, 'mega_explosion', Math.floor(timeSec * 16) % 8, x2, y2, thickness * 2.65 * pulse, thickness * 2.65 * pulse, {
      alpha: alpha * 0.95,
      rot: -timeSec * 2.5
    });
    return true;
  }

  // Looping Super Saiyan / Awakened rising anime Ki aura behind a fighter
  function drawAura(ctx, x, y, w, h, color, timeSec, alpha = 0.88) {
    const meta = MANIFEST.ki_aura;
    const fidx = Math.floor(timeSec * meta.fps) % meta.frames;
    const pulse = 1 + Math.sin(timeSec * 22) * 0.04;
    return drawFrame(ctx, 'ki_aura', fidx, x, y + h * 0.08, w * pulse, h * pulse, {
      color: color || '#fde047',
      alpha,
      anchorX: 0.5,
      anchorY: 1.0,
      doubleHot: alpha > 0.72
    });
  }

  function spawn(opts) {
    const meta = MANIFEST[opts.id];
    if (!meta) return null;
    if (active.length > 90) active.shift();
    const fps = opts.fps || meta.fps;
    const duration = opts.duration != null ? opts.duration : (meta.frames / fps);
    const fx = {
      id: opts.id,
      x: opts.x || 0,
      y: opts.y || 0,
      vx: opts.vx || 0,
      vy: opts.vy || 0,
      w: opts.w || 220,
      h: opts.h || 220,
      rot: opts.rot || 0,
      facing: opts.facing === -1 ? -1 : 1,
      flipY: Boolean(opts.flipY),
      color: opts.color || null,
      blend: opts.blend || meta.blend,
      fps,
      duration,
      loop: Boolean(opts.loop),
      life: 0,
      alpha: opts.alpha != null ? opts.alpha : 1,
      layer: opts.layer || 'front',
      anchorX: opts.anchorX != null ? opts.anchorX : 0.5,
      anchorY: opts.anchorY != null ? opts.anchorY : 0.5,
      growRate: opts.growRate || 0,
      doubleHot: Boolean(opts.doubleHot),
      fadeOut: opts.fadeOut !== false
    };
    active.push(fx);
    return fx;
  }

  function update(dt) {
    for (let i = active.length - 1; i >= 0; i--) {
      const fx = active[i];
      fx.life += dt;
      fx.x += fx.vx * dt;
      fx.y += fx.vy * dt;
      if (fx.growRate) {
        fx.w *= 1 + fx.growRate * dt;
        fx.h *= 1 + fx.growRate * dt;
      }
      if (!fx.loop && fx.life >= fx.duration) {
        active.splice(i, 1);
      }
    }
  }

  function render(ctx, toScreenX, toScreenY, unitScale, layer = 'front') {
    for (const fx of active) {
      if (fx.layer !== layer) continue;
      const meta = MANIFEST[fx.id];
      if (!meta) continue;
      const progress = fx.loop
        ? ((fx.life * fx.fps) % meta.frames)
        : Math.min(meta.frames - 0.001, (fx.life / fx.duration) * meta.frames);
      const t = fx.loop ? 0 : (fx.life / fx.duration);
      const alpha = fx.fadeOut && t > 0.72 ? fx.alpha * (1 - (t - 0.72) / 0.28) : fx.alpha;
      const sx = toScreenX ? toScreenX(fx.x) : fx.x;
      const sy = toScreenY ? toScreenY(fx.y) : fx.y;
      const sc = unitScale || 1;
      drawFrame(ctx, fx.id, Math.floor(progress), sx, sy, fx.w * sc, fx.h * sc, {
        color: fx.color,
        rot: fx.rot,
        facing: fx.facing,
        flipY: fx.flipY,
        blend: fx.blend,
        alpha,
        anchorX: fx.anchorX,
        anchorY: fx.anchorY,
        doubleHot: fx.doubleHot
      });
    }
  }

  function clear() {
    active.length = 0;
  }

  return {
    MANIFEST,
    preloadAll,
    isReady,
    loadSheet,
    drawFrame,
    drawBeam,
    drawAura,
    spawn,
    update,
    render,
    clear,
    getActiveCount: () => active.length
  };
})();
