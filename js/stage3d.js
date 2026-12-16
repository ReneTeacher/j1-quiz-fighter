// Real-Time WebGL 3D Per-Fighter & Per-Boss Dynamic Arena Engine (Zero dependencies, OFFLINE_SAFE)
window.QF = window.QF || {};

QF.Stage3D = (() => {
  let canvas = null;
  let gl = null;
  let ready = false;
  let viewW = 1280;
  let viewH = 720;

  let skyProg = null;
  let geoProg = null;
  let quadBuf = null;

  let currentWorldId = 'elon';
  let worldCfg = null;
  let skyState = null;
  let staticMesh = null;
  let spinGroups = []; // { buf, count, mode, speed, axis, phase, basePos }
  let particleBuf = null;
  let particleCount = 0;

  let riseT = 1.0;
  let camShake = 0;
  let camPunch = 0;
  let camTilt = 0;
  let camYawTarget = 0;
  let camYaw = 0;

  // ---------- 3D Vector / Matrix Math ----------
  function vec3(x, y, z) { return [x, y, z]; }
  function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross3(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norm3(v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpRgb(c1, c2, t) {
    return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
  }
  function hexRgb(hex) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h, 16) || 0;
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function mat4Perspective(fovRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovRad * 0.5);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, (2 * far * near) * nf, 0
    ]);
  }

  function mat4LookAt(eye, center, up) {
    const z = norm3(sub3(eye, center));
    const x = norm3(cross3(up, z));
    const y = cross3(z, x);
    return new Float32Array([
      x[0], y[0], z[0], 0,
      x[1], y[1], z[1], 0,
      x[2], y[2], z[2], 0,
      -dot3(x, eye), -dot3(y, eye), -dot3(z, eye), 1
    ]);
  }

  function mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        out[c * 4 + r] =
          a[0 * 4 + r] * b[c * 4 + 0] +
          a[1 * 4 + r] * b[c * 4 + 1] +
          a[2 * 4 + r] * b[c * 4 + 2] +
          a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
    return out;
  }

  function mat4ModelTransform(tx, ty, tz, rx, ry, rz, sx, sy, sz) {
    const cx = Math.cos(rx), sxr = Math.sin(rx);
    const cy = Math.cos(ry), syr = Math.sin(ry);
    const cz = Math.cos(rz), szr = Math.sin(rz);
    // Rotation Y * X * Z scaled
    const m = new Float32Array(16);
    m[0] = (cy * cz + syr * sxr * szr) * sx;
    m[1] = (cx * szr) * sx;
    m[2] = (-syr * cz + cy * sxr * szr) * sx;
    m[3] = 0;
    m[4] = (-cy * szr + syr * sxr * cz) * sy;
    m[5] = (cx * cz) * sy;
    m[6] = (syr * szr + cy * sxr * cz) * sy;
    m[7] = 0;
    m[8] = (syr * cx) * sz;
    m[9] = (-sxr) * sz;
    m[10] = (cy * cx) * sz;
    m[11] = 0;
    m[12] = tx;
    m[13] = ty;
    m[14] = tz;
    m[15] = 1;
    return m;
  }

  // ---------- 3D Mesh Builder (x, y, z, nx, ny, nz, r, g, b, emissive) ----------
  function pushTri(arr, a, b, c, n, col, em) {
    const e = em || 0;
    arr.push(
      a[0], a[1], a[2], n[0], n[1], n[2], col[0], col[1], col[2], e,
      b[0], b[1], b[2], n[0], n[1], n[2], col[0], col[1], col[2], e,
      c[0], c[1], c[2], n[0], n[1], n[2], col[0], col[1], col[2], e
    );
  }

  function pushQuad(arr, a, b, c, d, col, em) {
    const n = norm3(cross3(sub3(b, a), sub3(c, a)));
    pushTri(arr, a, b, c, n, col, em);
    pushTri(arr, a, c, d, n, col, em);
  }

  function addBox(arr, cx, cy, cz, w, h, d, col, em = 0, ry = 0) {
    const hw = w * 0.5, hh = h * 0.5, hd = d * 0.5;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const pt = (x, y, z) => [cx + x * cs - z * sn, cy + y, cz + x * sn + z * cs];
    const p000 = pt(-hw, -hh, -hd), p100 = pt(hw, -hh, -hd);
    const p110 = pt(hw, hh, -hd), p010 = pt(-hw, hh, -hd);
    const p001 = pt(-hw, -hh, hd), p101 = pt(hw, -hh, hd);
    const p111 = pt(hw, hh, hd), p011 = pt(-hw, hh, hd);
    pushQuad(arr, p001, p101, p111, p011, col, em); // front
    pushQuad(arr, p100, p000, p010, p110, col, em); // back
    pushQuad(arr, p000, p001, p011, p010, col, em); // left
    pushQuad(arr, p101, p100, p110, p111, col, em); // right
    pushQuad(arr, p011, p111, p110, p010, col, em); // top
    pushQuad(arr, p000, p100, p101, p001, col, em); // bottom
  }

  function addCylinder(arr, cx, cy, cz, rBot, rTop, h, segs, col, em = 0) {
    const y0 = cy - h * 0.5, y1 = cy + h * 0.5;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const b0 = [cx + c0 * rBot, y0, cz + s0 * rBot];
      const b1 = [cx + c1 * rBot, y0, cz + s1 * rBot];
      const t0 = [cx + c0 * rTop, y1, cz + s0 * rTop];
      const t1 = [cx + c1 * rTop, y1, cz + s1 * rTop];
      pushQuad(arr, b0, b1, t1, t0, col, em);
      if (rTop > 0.01) pushTri(arr, [cx, y1, cz], t0, t1, [0, 1, 0], col, em);
      if (rBot > 0.01) pushTri(arr, [cx, y0, cz], b1, b0, [0, -1, 0], col, em);
    }
  }

  function addCone(arr, cx, cy, cz, r, h, segs, col, em = 0) {
    addCylinder(arr, cx, cy, cz, r, 0.001, h, segs, col, em);
  }

  function addTorusRing(arr, cx, cy, cz, radius, tube, segs, col, em = 1, tiltX = 0, tiltZ = 0) {
    const ct = Math.cos(tiltX), st = Math.sin(tiltX);
    const czc = Math.cos(tiltZ), szc = Math.sin(tiltZ);
    const rot = (x, y, z) => {
      const y1 = y * ct - z * st;
      const z1 = y * st + z * ct;
      const x2 = x * czc - y1 * szc;
      const y2 = x * szc + y1 * czc;
      return [cx + x2, cy + y2, cz + z1];
    };
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const rIn = radius - tube, rOut = radius + tube;
      const i0 = rot(c0 * rIn, tube, s0 * rIn);
      const i1 = rot(c1 * rIn, tube, s1 * rIn);
      const o0 = rot(c0 * rOut, -tube, s0 * rOut);
      const o1 = rot(c1 * rOut, -tube, s1 * rOut);
      pushQuad(arr, i0, i1, o1, o0, col, em);
      const i0b = rot(c0 * rIn, -tube, s0 * rIn);
      const i1b = rot(c1 * rIn, -tube, s1 * rIn);
      const o0b = rot(c0 * rOut, tube, s0 * rOut);
      const o1b = rot(c1 * rOut, tube, s1 * rOut);
      pushQuad(arr, o0b, o1b, i1b, i0b, col, em);
    }
  }

  function addGridFloor(arr, floorCol, lineCol, sizeW = 90, sizeD = 90, step = 4.5, emLine = 0.85) {
    // Solid floor plane at y = 0
    pushQuad(arr, [-sizeW, 0, -2], [sizeW, 0, -2], [sizeW, 0, -sizeD], [-sizeW, 0, -sizeD], floorCol, 0.08);
    // Glowing recessed perspective grid bars
    const lw = 0.09;
    for (let x = -sizeW; x <= sizeW; x += step) {
      pushQuad(arr, [x - lw, 0.02, -2], [x + lw, 0.02, -2], [x + lw, 0.02, -sizeD], [x - lw, 0.02, -sizeD], lineCol, emLine);
    }
    for (let z = -3; z >= -sizeD; z -= step) {
      pushQuad(arr, [-sizeW, 0.02, z - lw], [sizeW, 0.02, z - lw], [sizeW, 0.02, z + lw], [-sizeW, 0.02, z + lw], lineCol, emLine);
    }
  }

  function addArenaStageDeck(arr, rimCol, deckCol, width = 28) {
    const hw = width * 0.5;
    addBox(arr, 0, -0.35, -13, width, 0.7, 10, deckCol, 0.12);
    addBox(arr, 0, 0.06, -8.05, width, 0.12, 0.25, rimCol, 0.95);
    addBox(arr, -hw, 0.06, -13, 0.25, 0.12, 10, rimCol, 0.95);
    addBox(arr, hw, 0.06, -13, 0.25, 0.12, 10, rimCol, 0.95);
  }

  // ---------- 19 Distinct 3D Fighter & Boss Worlds ----------
  const WORLDS = {
    elon: {
      label: 'MARS ORBITAL LAUNCHPAD',
      skyTop: '#190509', skyMid: '#68191e', skyHor: '#ea5822', sunColor: '#ffd280', sunY: 0.66, sunSize: 0.12,
      floorCol: '#381611', gridCol: '#00e5ff', fogCol: '#85241b', fogDens: 0.015, rimCol: '#38d6ff',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 4.5, 0.75);
        addArenaStageDeck(stat, hexRgb('#38d6ff'), hexRgb('#1a1f36'), 26);
        // Launchpad gantry towers + rocket
        const gantry = hexRgb('#475569'), cyan = hexRgb('#38d6ff'), fire = hexRgb('#ff6b1a');
        addBox(stat, -16, 10, -28, 3.2, 20, 3.2, gantry, 0.1);
        addBox(stat, -16, 17, -25.5, 5.2, 0.8, 4.0, cyan, 0.85);
        // Starship chrome cylinder
        addCylinder(stat, -10.5, 11, -28, 1.8, 1.8, 18, 14, hexRgb('#cbd5e1'), 0.2);
        addCone(stat, -10.5, 22.5, -28, 1.8, 5, 14, hexRgb('#e2e8f0'), 0.25);
        addBox(stat, -10.5, 1.6, -28, 4.4, 2.2, 4.4, fire, 0.95);
        // Mars red mesas & crater ridges
        addCone(stat, 22, 6, -42, 12, 12, 7, hexRgb('#7c2d12'), 0.05);
        addCone(stat, -28, 7, -48, 14, 14, 7, hexRgb('#6b2210'), 0.05);
        addCone(stat, 8, 5, -52, 11, 10, 6, hexRgb('#9a3412'), 0.05);
        // Orbiting Starlink / Satellite rings
        const ring = [];
        addTorusRing(ring, 0, 0, 0, 9.5, 0.28, 28, cyan, 1.0, 0.35, 0.15);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          addBox(ring, Math.cos(a) * 9.5, 0, Math.sin(a) * 9.5, 1.2, 0.45, 0.9, hexRgb('#fde047'), 0.95, a);
        }
        anim.push({ verts: ring, x: 4, y: 15, z: -32, rx: 0.2, ry: 0, rz: 0.15, spinY: 0.42, spinZ: 0.08 });
        buildSparkParticles(parts, hexRgb('#38d6ff'), hexRgb('#ff8a3d'), 55);
      }
    },

    mrbeast: {
      label: '$1,000,000 CHALLENGE DOME',
      skyTop: '#031326', skyMid: '#073566', skyHor: '#00b4ff', sunColor: '#fde047', sunY: 0.62, sunSize: 0.14,
      floorCol: '#091f3e', gridCol: '#fde047', fogCol: '#074078', fogDens: 0.014, rimCol: '#fde047',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 5.0, 0.85);
        addArenaStageDeck(stat, hexRgb('#fde047'), hexRgb('#0b2a52'), 26);
        const blue = hexRgb('#0284c7'), gold = hexRgb('#fde047'), cash = hexRgb('#22c55e');
        for (let i = -3; i <= 3; i++) {
          if (i === 0) continue;
          const x = i * 9.5, z = -30 - Math.abs(i) * 4;
          addCylinder(stat, x, 11, z, 1.2, 0.9, 22, 8, blue, 0.45);
          addBox(stat, x, 22.5, z, 2.8, 0.9, 2.8, gold, 0.95);
        }
        // Central giant gold vault monument
        addBox(stat, 0, 6.5, -36, 9, 13, 6, hexRgb('#0f386e'), 0.25);
        addTorusRing(stat, 0, 7, -32.7, 3.6, 0.45, 20, gold, 1.0, Math.PI * 0.5, 0);
        // Floating golden prize cubes
        for (let i = 0; i < 5; i++) {
          const cube = [];
          const col = i % 2 === 0 ? gold : cash;
          addBox(cube, 0, 0, 0, 2.2, 2.2, 2.2, col, 0.9);
          anim.push({ verts: cube, x: -16 + i * 8, y: 10 + (i % 2) * 3.5, z: -26 - (i % 3) * 4, spinY: 0.7 + i * 0.15, spinX: 0.4, bobY: 1.1, phase: i });
        }
        buildSparkParticles(parts, gold, cash, 60);
      }
    },

    ishowspeed: {
      label: 'WORLD CUP HYPER STADIUM',
      skyTop: '#16040a', skyMid: '#680b1f', skyHor: '#ff4422', sunColor: '#fef08a', sunY: 0.64, sunSize: 0.12,
      floorCol: '#092e1a', gridCol: '#4ade80', fogCol: '#4d0a1a', fogDens: 0.015, rimCol: '#fbbf24',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 5.0, 0.8);
        addArenaStageDeck(stat, hexRgb('#ef4444'), hexRgb('#0d3b22'), 26);
        const steel = hexRgb('#334155'), flood = hexRgb('#fef08a'), red = hexRgb('#ef4444');
        // 4 Stadium Floodlight Towers
        [-24, -13, 13, 24].forEach((x, idx) => {
          const z = idx === 0 || idx === 3 ? -32 : -44;
          addBox(stat, x, 11, z, 1.8, 22, 1.8, steel, 0.25);
          addBox(stat, x, 22.5, z + 0.8, 6.2, 3.0, 1.2, flood, 1.0);
        });
        // Stadium Goal Arch in back
        addBox(stat, -9, 5, -36, 0.9, 10, 0.9, hexRgb('#ffffff'), 0.8);
        addBox(stat, 9, 5, -36, 0.9, 10, 0.9, hexRgb('#ffffff'), 0.8);
        addBox(stat, 0, 10, -36, 18.9, 0.9, 0.9, red, 0.95);
        // Spinning Crimson-Gold Lightning Rings
        const ring = [];
        addTorusRing(ring, 0, 0, 0, 6.5, 0.35, 22, flood, 1.0, 0.4, 0.2);
        addTorusRing(ring, 0, 0, 0, 4.4, 0.25, 18, red, 1.0, -0.5, 0.3);
        anim.push({ verts: ring, x: 0, y: 15, z: -34, spinY: 1.25, spinZ: 0.4 });
        buildSparkParticles(parts, flood, red, 60);
      }
    },

    shakespeare: {
      label: 'GLOBE THEATRE ROYAL STAGE',
      skyTop: '#120624', skyMid: '#4c1146', skyHor: '#c94b28', sunColor: '#ffd23f', sunY: 0.65, sunSize: 0.11,
      floorCol: '#2e1612', gridCol: '#fbbf24', fogCol: '#380f36', fogDens: 0.015, rimCol: '#f59e0b',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 4.5, 0.65);
        addArenaStageDeck(stat, hexRgb('#fbbf24'), hexRgb('#3f1c16'), 26);
        const wood = hexRgb('#6b2f1b'), gold = hexRgb('#fbbf24'), velvet = hexRgb('#991b1b');
        // Elizabethan Theatre Pillars & Tiered Galleries
        [-16, -9, 9, 16].forEach((x, i) => {
          const z = i === 0 || i === 3 ? -24 : -34;
          addCylinder(stat, x, 9, z, 1.1, 0.9, 18, 10, wood, 0.15);
          addBox(stat, x, 18.5, z, 3.0, 1.0, 3.0, gold, 0.85);
        });
        addBox(stat, 0, 16, -37, 28, 2.5, 3, velvet, 0.45);
        addBox(stat, 0, 18.8, -37, 26, 0.8, 3.4, gold, 0.95);
        const halo = [];
        addTorusRing(halo, 0, 0, 0, 6.8, 0.28, 24, gold, 1.0, 0.25, 0);
        anim.push({ verts: halo, x: 0, y: 12, z: -34, spinY: 0.5, spinX: 0.2 });
        buildSparkParticles(parts, gold, hexRgb('#f472b6'), 50);
      }
    },

    taylor: {
      label: 'ERAS WORLD TOUR ARENA',
      skyTop: '#13072e', skyMid: '#5b1b78', skyHor: '#f472b6', sunColor: '#fbcfe8', sunY: 0.64, sunSize: 0.13,
      floorCol: '#1f0d3e', gridCol: '#f472b6', fogCol: '#4a1466', fogDens: 0.014, rimCol: '#f9a8d4',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 4.5, 0.85);
        addArenaStageDeck(stat, hexRgb('#f472b6'), hexRgb('#2a1252'), 26);
        const neon = hexRgb('#ec4899'), ice = hexRgb('#38bdf8'), gold = hexRgb('#fde047');
        // Sweeping Concert Catwalk Pylons
        [-18, -11, 11, 18].forEach((x, idx) => {
          const z = -26 - idx * 2;
          addBox(stat, x, 10, z, 1.5, 20, 1.5, hexRgb('#3b186e'), 0.3);
          addCone(stat, x, 21.5, z, 1.4, 3.5, 6, idx % 2 === 0 ? neon : ice, 0.95);
        });
        // Floating Crystal Diamonds
        for (let i = 0; i < 4; i++) {
          const gem = [];
          addCone(gem, 0, 1.5, 0, 1.6, 3.0, 4, i % 2 === 0 ? neon : gold, 0.95);
          addCylinder(gem, 0, -1.5, 0, 0.001, 1.6, 3.0, 4, i % 2 === 0 ? ice : neon, 0.95);
          anim.push({ verts: gem, x: -13 + i * 8.6, y: 12 + (i % 2) * 3, z: -31, spinY: 0.9, bobY: 1.0, phase: i });
        }
        buildSparkParticles(parts, neon, ice, 65);
      }
    },

    jensen: {
      label: 'SILICON GPU SUPERCORE',
      skyTop: '#020b05', skyMid: '#072a15', skyHor: '#65a30d', sunColor: '#bef264', sunY: 0.64, sunSize: 0.11,
      floorCol: '#07140b', gridCol: '#84cc16', fogCol: '#062611', fogDens: 0.014, rimCol: '#a3e635',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 4.0, 0.95);
        addArenaStageDeck(stat, hexRgb('#84cc16'), hexRgb('#0c1f12'), 26);
        const dark = hexRgb('#111827'), green = hexRgb('#84cc16'), lime = hexRgb('#bef264');
        // Towering GPU Compute Blades
        [-22, -13, 13, 22].forEach((x, idx) => {
          const h = 18 + (idx % 2) * 7;
          addBox(stat, x, h * 0.5, -34, 4.5, h, 3.5, dark, 0.15);
          for (let s = 3; s < h - 2; s += 3.2) {
            addBox(stat, x, s, -32.1, 3.6, 0.4, 0.3, green, 1.0);
          }
        });
        const core = [];
        addTorusRing(core, 0, 0, 0, 5.5, 0.35, 8, lime, 1.0, 0.45, 0);
        addTorusRing(core, 0, 0, 0, 3.8, 0.25, 6, green, 1.0, -0.45, 0.4);
        anim.push({ verts: core, x: 0, y: 14, z: -35, spinY: 0.95, spinZ: 0.35 });
        buildSparkParticles(parts, lime, green, 60);
      }
    },

    libai: {
      label: 'MISTY TANG MOONLIT PEAKS',
      skyTop: '#050b24', skyMid: '#0f2454', skyHor: '#38bdf8', sunColor: '#f8fafc', sunY: 0.58, sunSize: 0.17,
      floorCol: '#081834', gridCol: '#38bdf8', fogCol: '#0f295c', fogDens: 0.015, rimCol: '#bae6fd',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 6.0, 0.65);
        addArenaStageDeck(stat, hexRgb('#7dd3fc'), hexRgb('#0d2247'), 26);
        // Layered Ink-Wash Tang Mountain Peaks
        const m1 = hexRgb('#102348'), m2 = hexRgb('#163161'), gold = hexRgb('#fde047');
        addCone(stat, -22, 11, -44, 14, 22, 7, m1, 0.1);
        addCone(stat, 22, 12, -46, 15, 24, 7, m1, 0.1);
        addCone(stat, -7, 9, -54, 12, 18, 6, m2, 0.15);
        addCone(stat, 9, 10, -52, 13, 20, 6, m2, 0.15);
        // Floating Sky Lanterns
        for (let i = 0; i < 6; i++) {
          const l = [];
          addCylinder(l, 0, 0, 0, 0.8, 1.1, 2.0, 6, gold, 0.95);
          anim.push({ verts: l, x: -18 + i * 7.2, y: 8 + (i % 3) * 3.5, z: -26 - (i % 2) * 8, bobY: 1.4, spinY: 0.3, phase: i * 1.1 });
        }
        buildSparkParticles(parts, hexRgb('#bae6fd'), gold, 55);
      }
    },

    luther: {
      label: 'GOTHIC PRINTING CATHEDRAL',
      skyTop: '#160b07', skyMid: '#4f2814', skyHor: '#f59e0b', sunColor: '#fde68a', sunY: 0.62, sunSize: 0.13,
      floorCol: '#24140d', gridCol: '#f59e0b', fogCol: '#3f2010', fogDens: 0.015, rimCol: '#fbbf24',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 4.5, 0.7);
        addArenaStageDeck(stat, hexRgb('#fbbf24'), hexRgb('#2e1a12'), 26);
        const stone = hexRgb('#57443b'), gold = hexRgb('#fbbf24');
        [-19, -11, 11, 19].forEach((x, idx) => {
          const z = -26 - (idx % 2) * 8;
          addBox(stat, x, 10, z, 2.2, 20, 2.2, stone, 0.15);
          addCone(stat, x, 23, z, 2.0, 6, 4, hexRgb('#78350f'), 0.25);
        });
        // Rose Window Halo
        const rose = [];
        addTorusRing(rose, 0, 0, 0, 6.2, 0.35, 16, gold, 1.0, Math.PI * 0.5, 0);
        addTorusRing(rose, 0, 0, 0, 3.6, 0.24, 12, hexRgb('#ef4444'), 0.95, Math.PI * 0.5, 0);
        anim.push({ verts: rose, x: 0, y: 15, z: -38, spinZ: 0.28 });
        buildSparkParticles(parts, gold, hexRgb('#fb923c'), 50);
      }
    },

    churchill: {
      label: 'WESTMINSTER WAR ROOM',
      skyTop: '#060c1a', skyMid: '#13294b', skyHor: '#4b6b94', sunColor: '#e2e8f0', sunY: 0.60, sunSize: 0.11,
      floorCol: '#0e1726', gridCol: '#60a5fa', fogCol: '#162b4d', fogDens: 0.016, rimCol: '#93c5fd',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 5.0, 0.7);
        addArenaStageDeck(stat, hexRgb('#60a5fa'), hexRgb('#152238'), 26);
        const stone = hexRgb('#475569'), gold = hexRgb('#fbbf24'), beam = hexRgb('#bae6fd');
        // Big Ben Clocktower Silhouette
        addBox(stat, -16, 12, -38, 4.6, 24, 4.6, stone, 0.15);
        addCone(stat, -16, 27.5, -38, 3.4, 7, 4, hexRgb('#1e293b'), 0.2);
        addBox(stat, -16, 19.5, -35.6, 2.8, 2.8, 0.3, gold, 1.0);
        // Stone Bridge Arches Right
        addBox(stat, 15, 7, -36, 4.5, 14, 4.5, stone, 0.15);
        // Sweeping Searchlight Cones
        for (let i = 0; i < 2; i++) {
          const s = [];
          addCone(s, 0, 14, 0, 3.8, 28, 10, beam, 0.75);
          anim.push({ verts: s, x: i === 0 ? -9 : 10, y: 0, z: -32, rz: i === 0 ? 0.3 : -0.3, spinZ: 0, spinY: i === 0 ? 0.45 : -0.45 });
        }
        buildSparkParticles(parts, beam, gold, 45);
      }
    },

    einstein: {
      label: 'SPACETIME RELATIVITY COSMOS',
      skyTop: '#060318', skyMid: '#241159', skyHor: '#7c3aed', sunColor: '#c4b5fd', sunY: 0.60, sunSize: 0.13,
      floorCol: '#0d0726', gridCol: '#a78bfa', fogCol: '#200f4a', fogDens: 0.013, rimCol: '#c4b5fd',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 4.0, 0.85);
        addArenaStageDeck(stat, hexRgb('#a78bfa'), hexRgb('#160c3b'), 26);
        const violet = hexRgb('#8b5cf6'), cyan = hexRgb('#38bdf8'), gold = hexRgb('#fde047');
        // Orbiting Gravitational Rings & Atom Orbitals
        for (let i = 0; i < 3; i++) {
          const orb = [];
          addTorusRing(orb, 0, 0, 0, 7.2 + i * 2.1, 0.25, 24, i === 0 ? gold : (i === 1 ? cyan : violet), 1.0, 0.55 - i * 0.45, i * 0.5);
          anim.push({ verts: orb, x: 0, y: 13.5, z: -34, spinY: 0.5 + i * 0.25, spinX: 0.3 });
        }
        // Corner Spacetime Pylons
        [-20, 20].forEach(x => {
          addCone(stat, x, 8, -32, 3.2, 16, 6, hexRgb('#312e81'), 0.35);
          addBox(stat, x, 17, -32, 1.8, 1.8, 1.8, cyan, 1.0);
        });
        buildSparkParticles(parts, cyan, violet, 70);
      }
    },

    brucelee: {
      label: 'DRAGON PAGODA DOJO',
      skyTop: '#1c0503', skyMid: '#7c1808', skyHor: '#f59e0b', sunColor: '#fde047', sunY: 0.62, sunSize: 0.15,
      floorCol: '#291208', gridCol: '#fbbf24', fogCol: '#5c1408', fogDens: 0.015, rimCol: '#f97316',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 4.5, 0.7);
        addArenaStageDeck(stat, hexRgb('#f59e0b'), hexRgb('#3b180b'), 26);
        const red = hexRgb('#dc2626'), gold = hexRgb('#fde047'), dark = hexRgb('#1f120b');
        // Vermilion Pagoda Pillars + Tiered Roofs
        [-16, -9, 9, 16].forEach(x => {
          addCylinder(stat, x, 8, -30, 1.0, 0.9, 16, 10, red, 0.35);
        });
        addCone(stat, 0, 18, -36, 14, 5, 4, dark, 0.2);
        addCone(stat, 0, 22.5, -36, 10, 4.5, 4, gold, 0.55);
        addCone(stat, 0, 26.5, -36, 6, 4, 4, red, 0.7);
        const ring = [];
        addTorusRing(ring, 0, 0, 0, 5.5, 0.3, 20, gold, 1.0, 0.25, 0);
        anim.push({ verts: ring, x: 0, y: 11, z: -32, spinY: 0.85, spinZ: 0.15 });
        buildSparkParticles(parts, gold, hexRgb('#ef4444'), 60);
      }
    },

    beethoven: {
      label: 'VIENNESE SYMPHONY HALL',
      skyTop: '#0d0718', skyMid: '#371e52', skyHor: '#d97706', sunColor: '#fde68a', sunY: 0.63, sunSize: 0.12,
      floorCol: '#1f1210', gridCol: '#fbbf24', fogCol: '#2c173d', fogDens: 0.014, rimCol: '#fde047',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 4.5, 0.75);
        addArenaStageDeck(stat, hexRgb('#fbbf24'), hexRgb('#2a1816'), 26);
        const gold = hexRgb('#fbbf24'), bronze = hexRgb('#78350f'), ivory = hexRgb('#fef3c7');
        // Grand Pipe Organ Columns
        for (let i = -5; i <= 5; i++) {
          const h = 22 - Math.abs(i) * 2.2;
          addCylinder(stat, i * 2.2, h * 0.5 + 2, -38, 0.75, 0.75, h, 8, i % 2 === 0 ? gold : bronze, 0.45);
        }
        // Floating Musical Keyboard Steps
        for (let k = -3; k <= 3; k++) {
          const kb = [];
          addBox(kb, 0, 0, 0, 1.8, 0.5, 3.4, k % 2 === 0 ? ivory : hexRgb('#1e293b'), 0.65);
          anim.push({ verts: kb, x: k * 3.8, y: 9.5 + Math.abs(k) * 0.8, z: -28, bobY: 1.1, phase: k * 0.7, spinY: 0.15 });
        }
        buildSparkParticles(parts, gold, hexRgb('#818cf8'), 55);
      }
    },

    stevejobs: {
      label: 'INFINITE KEYNOTE AUDITORIUM',
      skyTop: '#040812', skyMid: '#0f1c33', skyHor: '#38bdf8', sunColor: '#e0f2fe', sunY: 0.62, sunSize: 0.13,
      floorCol: '#08101c', gridCol: '#38bdf8', fogCol: '#0d1a2e', fogDens: 0.013, rimCol: '#67e8f9',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 5.0, 0.8);
        addArenaStageDeck(stat, hexRgb('#67e8f9'), hexRgb('#0c1729'), 26);
        const glass = hexRgb('#1e293b'), cyan = hexRgb('#38bdf8'), white = hexRgb('#f8fafc');
        // Sleek Titanium Monoliths
        [-16, 16].forEach(x => {
          addBox(stat, x, 10, -32, 4.2, 20, 1.6, glass, 0.25);
          addBox(stat, x, 10, -31.1, 3.6, 18.8, 0.2, cyan, 0.65);
        });
        const halo = [];
        addTorusRing(halo, 0, 0, 0, 7.5, 0.35, 32, white, 1.0, Math.PI * 0.5, 0);
        anim.push({ verts: halo, x: 0, y: 14, z: -36, spinY: 0.35 });
        buildSparkParticles(parts, white, cyan, 50);
      }
    },

    zhugeliang: {
      label: 'RED CLIFFS STRATEGIST PAVILION',
      skyTop: '#031515', skyMid: '#0b3b3a', skyHor: '#2dd4bf', sunColor: '#fef08a', sunY: 0.62, sunSize: 0.13,
      floorCol: '#062121', gridCol: '#2dd4bf', fogCol: '#092e2d', fogDens: 0.015, rimCol: '#5eead4',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 4.5, 0.8);
        addArenaStageDeck(stat, hexRgb('#2dd4bf'), hexRgb('#0a2929'), 26);
        const jade = hexRgb('#14b8a6'), gold = hexRgb('#fde047'), cliff = hexRgb('#1e293b');
        addCone(stat, -24, 10, -45, 13, 20, 6, cliff, 0.1);
        addCone(stat, 24, 11, -45, 13, 22, 6, cliff, 0.1);
        // Rotating Octagonal Bagua Compass Floor Ring
        const bagua = [];
        addTorusRing(bagua, 0, 0, 0, 9.5, 0.35, 8, jade, 1.0, 0, 0);
        addTorusRing(bagua, 0, 0, 0, 5.5, 0.28, 8, gold, 1.0, 0, 0);
        anim.push({ verts: bagua, x: 0, y: 0.3, z: -13.5, spinY: 0.38 });
        buildSparkParticles(parts, jade, gold, 55);
      }
    },

    stevenhe: {
      label: 'EMOTIONAL DAMAGE DOJO',
      skyTop: '#1a0605', skyMid: '#631312', skyHor: '#f97316', sunColor: '#fde047', sunY: 0.64, sunSize: 0.14,
      floorCol: '#260b0a', gridCol: '#fb923c', fogCol: '#4d110e', fogDens: 0.015, rimCol: '#f87171',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 4.5, 0.8);
        addArenaStageDeck(stat, hexRgb('#f97316'), hexRgb('#360e0c'), 26);
        const red = hexRgb('#dc2626'), gold = hexRgb('#fbbf24');
        [-15, 15].forEach(x => {
          addCylinder(stat, x, 9, -30, 1.2, 1.0, 18, 8, red, 0.35);
          addBox(stat, x, 18.5, -30, 3.2, 1.2, 3.2, gold, 0.9);
        });
        const ring = [];
        addTorusRing(ring, 0, 0, 0, 6.2, 0.35, 16, gold, 1.0, 0.35, 0.15);
        anim.push({ verts: ring, x: 0, y: 13, z: -33, spinY: 1.1, spinZ: 0.25 });
        buildSparkParticles(parts, gold, red, 55);
      }
    },

    // ---------- 4 Educational Raid Boss 3D Lairs ----------
    tense_rex: {
      label: 'JURASSIC CLOCKWORK VOLCANO',
      skyTop: '#1f0803', skyMid: '#6e1f07', skyHor: '#f59e0b', sunColor: '#fde047', sunY: 0.62, sunSize: 0.15,
      floorCol: '#2b1208', gridCol: '#f59e0b', fogCol: '#591a06', fogDens: 0.014, rimCol: '#fbbf24',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 4.5, 0.75);
        addArenaStageDeck(stat, hexRgb('#f59e0b'), hexRgb('#36150a'), 28);
        const rock = hexRgb('#3f1d14'), lava = hexRgb('#ff571a'), bronze = hexRgb('#d97706');
        // Central Erupting Volcano Cone
        addCylinder(stat, 0, 10, -48, 22, 6, 20, 12, rock, 0.12);
        addCylinder(stat, 0, 20.5, -48, 5.8, 4.5, 1.8, 12, lava, 1.0);
        // Giant Counter-Rotating Chronometer Clock Gears
        for (let g = 0; g < 2; g++) {
          const gear = [];
          const col = g === 0 ? bronze : hexRgb('#fde047');
          addTorusRing(gear, 0, 0, 0, 7.5 - g * 2.2, 0.55, 16, col, 0.9, Math.PI * 0.5, 0);
          for (let t = 0; t < 8; t++) {
            const a = (t / 8) * Math.PI * 2;
            addBox(gear, Math.cos(a) * (8.2 - g * 2.2), Math.sin(a) * (8.2 - g * 2.2), 0, 1.2, 1.2, 0.7, col, 0.9, a);
          }
          anim.push({ verts: gear, x: g === 0 ? -15 : 16, y: 14, z: -36, spinZ: g === 0 ? 0.55 : -0.75 });
        }
        buildSparkParticles(parts, lava, hexRgb('#fde047'), 70);
      }
    },

    cleopatra: {
      label: 'PYRAMIDS OF GIZA & NILE TEMPLE',
      skyTop: '#071429', skyMid: '#133e59', skyHor: '#eab308', sunColor: '#fef08a', sunY: 0.62, sunSize: 0.16,
      floorCol: '#092d38', gridCol: '#22d3ee', fogCol: '#1f454d', fogDens: 0.013, rimCol: '#fde047',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 5.0, 0.8);
        addArenaStageDeck(stat, hexRgb('#fde047'), hexRgb('#0f3845'), 28);
        const sandGold = hexRgb('#b45309'), gold = hexRgb('#fde047'), cyan = hexRgb('#22d3ee');
        // Great Pyramids of Giza (4-sided cones!)
        addCone(stat, -18, 11, -48, 16, 22, 4, sandGold, 0.18);
        addCone(stat, 18, 13, -52, 19, 26, 4, hexRgb('#92400e'), 0.15);
        addCone(stat, 18, 24.5, -52, 4, 4, 4, gold, 0.95);
        // Golden Temple Obelisks
        [-13, 13].forEach(x => {
          addBox(stat, x, 7.5, -28, 1.8, 15, 1.8, hexRgb('#78350f'), 0.25);
          addCone(stat, x, 16.5, -28, 1.4, 3.2, 4, gold, 1.0);
        });
        const eye = [];
        addTorusRing(eye, 0, 0, 0, 5.5, 0.3, 20, cyan, 1.0, Math.PI * 0.5, 0);
        anim.push({ verts: eye, x: 0, y: 15, z: -38, spinY: 0.45 });
        buildSparkParticles(parts, gold, cyan, 60);
      }
    },

    tesla: {
      label: 'WARDENCLYFFE LIGHTNING TOWER',
      skyTop: '#03081a', skyMid: '#0c2359', skyHor: '#38bdf8', sunColor: '#e0f2fe', sunY: 0.62, sunSize: 0.12,
      floorCol: '#07122b', gridCol: '#38bdf8', fogCol: '#0c2459', fogDens: 0.014, rimCol: '#a78bfa',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 4.5, 0.9);
        addArenaStageDeck(stat, hexRgb('#38bdf8'), hexRgb('#0d1b3d'), 28);
        const copper = hexRgb('#d97706'), arc = hexRgb('#7dd3fc'), violet = hexRgb('#a78bfa');
        // Twin Giant Copper Tesla Coils
        [-16, 0, 16].forEach((x, idx) => {
          const z = idx === 1 ? -40 : -30;
          const h = idx === 1 ? 22 : 16;
          addCylinder(stat, x, h * 0.5, z, 1.8, 1.4, h, 10, copper, 0.35);
          addTorusRing(stat, x, h + 1, z, idx === 1 ? 4.2 : 3.0, 0.85, 18, arc, 0.95, 0, 0);
        });
        const arcRing = [];
        addTorusRing(arcRing, 0, 0, 0, 8.2, 0.28, 22, arc, 1.0, 0.25, 0.25);
        addTorusRing(arcRing, 0, 0, 0, 6.2, 0.22, 18, violet, 1.0, -0.35, -0.2);
        anim.push({ verts: arcRing, x: 0, y: 16, z: -36, spinY: 1.5, spinX: 0.5 });
        buildSparkParticles(parts, arc, violet, 75);
      }
    },

    equation_hydra: {
      label: 'HYPER-GEOMETRY VOID',
      skyTop: '#0d041c', skyMid: '#3b0764', skyHor: '#ec4899', sunColor: '#f472b6', sunY: 0.62, sunSize: 0.14,
      floorCol: '#17062e', gridCol: '#f472b6', fogCol: '#38095e', fogDens: 0.013, rimCol: '#e879f9',
      build(stat, anim, parts) {
        addGridFloor(stat, hexRgb(this.floorCol), hexRgb(this.gridCol), 80, 90, 4.5, 0.9);
        addArenaStageDeck(stat, hexRgb('#e879f9'), hexRgb('#240a47'), 28);
        const pink = hexRgb('#ec4899'), gold = hexRgb('#fde047'), cyan = hexRgb('#38bdf8');
        // Three Floating Polyhedral Math Crystals
        [-14, 0, 14].forEach((x, idx) => {
          const poly = [];
          const col = idx === 0 ? cyan : (idx === 1 ? gold : pink);
          addCone(poly, 0, 2.2, 0, 2.4, 4.4, 5, col, 0.95);
          addCylinder(poly, 0, -2.2, 0, 0.001, 2.4, 4.4, 5, col, 0.95);
          anim.push({ verts: poly, x, y: 12 + (idx === 1 ? 4 : 0), z: -32 - idx * 2, spinY: 0.9 + idx * 0.2, spinX: 0.35, bobY: 1.3, phase: idx * 1.4 });
        });
        const piRing = [];
        addTorusRing(piRing, 0, 0, 0, 9.0, 0.36, 26, gold, 1.0, 0.45, -0.2);
        anim.push({ verts: piRing, x: 0, y: 15, z: -38, spinY: 0.7, spinZ: 0.35 });
        buildSparkParticles(parts, pink, cyan, 75);
      }
    }
  };

  function buildSparkParticles(parts, colA, colB, count) {
    for (let i = 0; i < count; i++) {
      const col = i % 2 === 0 ? colA : colB;
      const x = (Math.random() - 0.5) * 46;
      const y = 1.5 + Math.random() * 20;
      const z = -10 - Math.random() * 44;
      const s = 0.22 + Math.random() * 0.25;
      addBox(parts, x, y, z, s, s * 1.8, s, col, 1.0, Math.random() * Math.PI);
    }
  }

  // ---------- GLSL Shaders ----------
  const SKY_VS = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.9999, 1.0);
    }
  `;
  const SKY_FS = `
    precision mediump float;
    varying vec2 vUv;
    uniform vec3 uSkyTop;
    uniform vec3 uSkyMid;
    uniform vec3 uSkyHor;
    uniform vec3 uSunCol;
    uniform vec2 uSunPos;
    uniform float uSunSize;
    uniform float uAspect;
    uniform float uTime;
    void main() {
      float y = clamp(vUv.y, 0.0, 1.0);
      vec3 col = y > 0.52
        ? mix(uSkyMid, uSkyTop, (y - 0.52) / 0.48)
        : mix(uSkyHor, uSkyMid, y / 0.52);
      vec2 d = vec2((vUv.x - uSunPos.x) * uAspect, vUv.y - uSunPos.y);
      float dist = length(d);
      float disc = smoothstep(uSunSize, uSunSize * 0.78, dist);
      float glow = exp(-dist * 7.5) * 0.65;
      col += uSunCol * (disc * 0.95 + glow);
      // Subtle horizon shimmer bands
      float horBand = exp(-abs(vUv.y - 0.42) * 14.0) * 0.28;
      col += uSkyHor * horBand;
      // Twinkling starfield in upper sky
      float starSeed = fract(sin(dot(floor(vUv * vec2(180.0, 110.0)), vec2(12.9898, 78.233))) * 43758.5453);
      float starMask = step(0.992, starSeed) * smoothstep(0.48, 0.85, y);
      col += vec3(0.9, 0.95, 1.0) * starMask * (0.45 + 0.55 * sin(uTime * 3.0 + starSeed * 40.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const GEO_VS = `
    attribute vec3 aPos;
    attribute vec3 aNor;
    attribute vec3 aCol;
    attribute float aEm;
    uniform mat4 uProjView;
    uniform mat4 uModel;
    uniform float uRise;
    varying vec3 vNor;
    varying vec3 vCol;
    varying float vEm;
    varying float vDist;
    void main() {
      vec4 wp = uModel * vec4(aPos.x, aPos.y * uRise, aPos.z, 1.0);
      vNor = mat3(uModel) * aNor;
      vCol = aCol;
      vEm = aEm;
      vec4 clip = uProjView * wp;
      vDist = clip.w;
      gl_Position = clip;
    }
  `;
  const GEO_FS = `
    precision mediump float;
    varying vec3 vNor;
    varying vec3 vCol;
    varying float vEm;
    varying float vDist;
    uniform vec3 uFogCol;
    uniform float uFogDens;
    uniform vec3 uRimCol;
    void main() {
      vec3 n = normalize(vNor);
      vec3 l1 = normalize(vec3(0.45, 0.85, 0.55));
      vec3 l2 = normalize(vec3(-0.7, 0.35, -0.4));
      float diff = max(dot(n, l1), 0.0) * 0.72 + 0.28;
      float rim = pow(max(dot(n, l2), 0.0), 1.5) * 0.45;
      vec3 lit = vCol * diff + uRimCol * rim;
      vec3 col = mix(lit, vCol * 1.15, vEm);
      float fog = 1.0 - exp(-pow(max(vDist, 0.0) * uFogDens, 1.45));
      col = mix(col, uFogCol, clamp(fog, 0.0, 0.92));
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function compileShader(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function makeProgram(vsSrc, fsSrc) {
    const vs = compileShader(gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      gl.deleteProgram(p);
      return null;
    }
    return p;
  }

  function uploadBuffer(arr) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
    return { buf, count: (arr.length / 10) | 0 };
  }

  function disposeWorldBuffers() {
    if (!gl) return;
    if (staticMesh && staticMesh.buf) gl.deleteBuffer(staticMesh.buf);
    staticMesh = null;
    spinGroups.forEach(g => { if (g.buf) gl.deleteBuffer(g.buf); });
    spinGroups = [];
    if (particleBuf) gl.deleteBuffer(particleBuf);
    particleBuf = null;
    particleCount = 0;
  }

  function rebuildWorld(worldId) {
    const def = WORLDS[worldId] || WORLDS.elon;
    worldCfg = def;
    if (!skyState) {
      skyState = {
        skyTop: hexRgb(def.skyTop),
        skyMid: hexRgb(def.skyMid),
        skyHor: hexRgb(def.skyHor),
        sunCol: hexRgb(def.sunColor),
        fogCol: hexRgb(def.fogCol),
        rimCol: hexRgb(def.rimCol),
        sunY: def.sunY,
        sunSize: def.sunSize,
        fogDens: def.fogDens
      };
    }
    if (!gl) return;
    disposeWorldBuffers();
    const stat = [];
    const anim = [];
    const parts = [];
    def.build(stat, anim, parts);
    staticMesh = uploadBuffer(stat);
    spinGroups = anim.map(g => {
      const uploaded = uploadBuffer(g.verts);
      return { ...g, buf: uploaded.buf, count: uploaded.count };
    });
    const pUp = uploadBuffer(parts);
    particleBuf = pUp.buf;
    particleCount = pUp.count;
    riseT = 0.08;
  }

  function init(canvasEl) {
    canvas = canvasEl || document.getElementById('stage3d');
    if (!canvas) return false;
    try {
      gl = canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' })
        || canvas.getContext('experimental-webgl');
    } catch (_) {
      gl = null;
    }
    if (!gl) {
      ready = false;
      return false;
    }
    skyProg = makeProgram(SKY_VS, SKY_FS);
    geoProg = makeProgram(GEO_VS, GEO_FS);
    if (!skyProg || !geoProg) {
      ready = false;
      return false;
    }
    quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    ready = true;
    resize(window.innerWidth, window.innerHeight, Math.min(window.devicePixelRatio || 1, 2));
    rebuildWorld(currentWorldId);
    return true;
  }

  function resize(w, h, dpr) {
    viewW = Math.max(1, w || window.innerWidth || 1280);
    viewH = Math.max(1, h || window.innerHeight || 720);
    if (!canvas || !gl) return;
    const scale = Math.min(dpr || window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(viewW * scale);
    canvas.height = Math.round(viewH * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function setWorld(worldId) {
    const nextId = WORLDS[worldId] ? worldId : 'elon';
    if (nextId === currentWorldId && worldCfg) return WORLDS[nextId].label;
    currentWorldId = nextId;
    if (ready) rebuildWorld(nextId);
    return WORLDS[nextId].label;
  }

  const MOVIE_WORLDS = ['elon', 'brucelee', 'jensen', 'shakespeare', 'einstein', 'beethoven', 'stevejobs', 'zhugeliang', 'taylor', 'mrbeast', 'ishowspeed', 'cleopatra', 'tesla'];

  function getWorldLabel(worldId) {
    const w = WORLDS[worldId];
    return w ? w.label : 'STORM ARENA';
  }

  function getNextSceneWorldId(excludeId) {
    const pool = MOVIE_WORLDS.filter(id => WORLDS[id] && id !== excludeId && id !== currentWorldId);
    if (!pool.length) return 'elon';
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function setChoreographyCamera(yawVal, punchImpulse = 0) {
    camYawTarget = Math.max(-3.2, Math.min(3.2, Number(yawVal) || 0));
    if (punchImpulse > 0) camPunch = Math.min(0.85, camPunch + punchImpulse);
  }

  function triggerCameraPunch(kind) {
    if (kind === 'super' || kind === 'awaken') {
      camPunch = Math.min(1.0, camPunch + 0.85);
      camShake = Math.min(1.0, camShake + 0.65);
      camYawTarget = (Math.random() - 0.5) * 2.2;
    } else if (kind === 'boss') {
      camPunch = Math.min(1.0, camPunch + 0.65);
      camShake = Math.min(1.0, camShake + 0.55);
    } else {
      camPunch = Math.min(0.6, camPunch + 0.25);
      camShake = Math.min(0.45, camShake + 0.18);
    }
  }

  function bindGeoAttribs(buf) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const stride = 40;
    const aPos = gl.getAttribLocation(geoProg, 'aPos');
    const aNor = gl.getAttribLocation(geoProg, 'aNor');
    const aCol = gl.getAttribLocation(geoProg, 'aCol');
    const aEm = gl.getAttribLocation(geoProg, 'aEm');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(aNor);
    gl.vertexAttribPointer(aNor, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(aCol);
    gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(aEm);
    gl.vertexAttribPointer(aEm, 1, gl.FLOAT, false, stride, 36);
  }

  function render(t, rawDt, battleState) {
    if (!ready || !gl || !worldCfg) return;
    const dt = Math.min(0.05, rawDt || 0.016);
    riseT = Math.min(1.0, riseT + dt * 2.2);
    camPunch = Math.max(0, camPunch - dt * 2.4);
    camShake = Math.max(0, camShake - dt * 2.8);
    camTilt += (0 - camTilt) * Math.min(1, dt * 6);
    camYaw += (camYawTarget - camYaw) * Math.min(1, dt * 3.5);
    camYawTarget *= Math.pow(0.2, dt);

    // Smoothly cross-fade sky/fog/rim palette when changing fighter/boss worlds
    const sRate = Math.min(1, dt * 5.0);
    skyState.skyTop = lerpRgb(skyState.skyTop, hexRgb(worldCfg.skyTop), sRate);
    skyState.skyMid = lerpRgb(skyState.skyMid, hexRgb(worldCfg.skyMid), sRate);
    skyState.skyHor = lerpRgb(skyState.skyHor, hexRgb(worldCfg.skyHor), sRate);
    skyState.sunCol = lerpRgb(skyState.sunCol, hexRgb(worldCfg.sunColor), sRate);
    skyState.fogCol = lerpRgb(skyState.fogCol, hexRgb(worldCfg.fogCol), sRate);
    skyState.rimCol = lerpRgb(skyState.rimCol, hexRgb(worldCfg.rimCol), sRate);
    skyState.sunY = lerp(skyState.sunY, worldCfg.sunY, sRate);
    skyState.sunSize = lerp(skyState.sunSize, worldCfg.sunSize, sRate);
    skyState.fogDens = lerp(skyState.fogDens, worldCfg.fogDens, sRate);

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 1. Sky Dome Pass
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(skyProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    const sPos = gl.getAttribLocation(skyProg, 'aPos');
    gl.enableVertexAttribArray(sPos);
    gl.vertexAttribPointer(sPos, 2, gl.FLOAT, false, 0, 0);
    const aspect = viewW / Math.max(1, viewH);
    const eyeSwayX = Math.sin(t * 0.35) * 1.45 + camYaw + (Math.random() - 0.5) * camShake * 0.9;
    gl.uniform3fv(gl.getUniformLocation(skyProg, 'uSkyTop'), skyState.skyTop);
    gl.uniform3fv(gl.getUniformLocation(skyProg, 'uSkyMid'), skyState.skyMid);
    gl.uniform3fv(gl.getUniformLocation(skyProg, 'uSkyHor'), skyState.skyHor);
    gl.uniform3fv(gl.getUniformLocation(skyProg, 'uSunCol'), skyState.sunCol);
    gl.uniform2f(gl.getUniformLocation(skyProg, 'uSunPos'), 0.5 - eyeSwayX * 0.012, skyState.sunY);
    gl.uniform1f(gl.getUniformLocation(skyProg, 'uSunSize'), skyState.sunSize);
    gl.uniform1f(gl.getUniformLocation(skyProg, 'uAspect'), aspect);
    gl.uniform1f(gl.getUniformLocation(skyProg, 'uTime'), t);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // 2. 3D World Geometry Pass
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(geoProg);

    const inBattle = Boolean(battleState);
    const isPhone = viewW <= 820;
    const eyeY = (inBattle ? (isPhone ? 5.6 : 4.9) : 5.4) + Math.cos(t * 0.45) * 0.32 + (Math.random() - 0.5) * camShake * 0.7;
    const eyeZ = (inBattle ? (isPhone ? 9.5 : 8.5) : 7.0) - camPunch * 2.2;
    const lookY = inBattle ? (isPhone ? 5.8 : 6.4) : 4.6;
    const fov = ((inBattle ? (isPhone ? 62 : 52) : 54) - camPunch * 6) * (Math.PI / 180);

    const proj = mat4Perspective(fov, aspect, 0.5, 160);
    const view = mat4LookAt([eyeSwayX, eyeY, eyeZ], [eyeSwayX * 0.25, lookY, -28], [0, 1, 0]);
    const projView = mat4Mul(proj, view);

    gl.uniformMatrix4fv(gl.getUniformLocation(geoProg, 'uProjView'), false, projView);
    gl.uniform3fv(gl.getUniformLocation(geoProg, 'uFogCol'), skyState.fogCol);
    gl.uniform1f(gl.getUniformLocation(geoProg, 'uFogDens'), skyState.fogDens);
    gl.uniform3fv(gl.getUniformLocation(geoProg, 'uRimCol'), skyState.rimCol);

    const uModelLoc = gl.getUniformLocation(geoProg, 'uModel');
    const uRiseLoc = gl.getUniformLocation(geoProg, 'uRise');
    const smoothRise = 1 - Math.pow(1 - riseT, 3);

    if (staticMesh && staticMesh.count > 0) {
      bindGeoAttribs(staticMesh.buf);
      gl.uniformMatrix4fv(uModelLoc, false, mat4ModelTransform(0, 0, 0, 0, 0, 0, 1, 1, 1));
      gl.uniform1f(uRiseLoc, smoothRise);
      gl.drawArrays(gl.TRIANGLES, 0, staticMesh.count);
    }

    for (const g of spinGroups) {
      if (!g.count) continue;
      bindGeoAttribs(g.buf);
      const bob = g.bobY ? Math.sin(t * 1.6 + (g.phase || 0)) * g.bobY : 0;
      const m = mat4ModelTransform(
        g.x,
        (g.y + bob) * smoothRise,
        g.z,
        (g.rx || 0) + t * (g.spinX || 0),
        (g.ry || 0) + t * (g.spinY || 0),
        (g.rz || 0) + t * (g.spinZ || 0),
        smoothRise, smoothRise, smoothRise
      );
      gl.uniformMatrix4fv(uModelLoc, false, m);
      gl.uniform1f(uRiseLoc, 1.0);
      gl.drawArrays(gl.TRIANGLES, 0, g.count);
    }

    if (particleBuf && particleCount > 0) {
      bindGeoAttribs(particleBuf);
      const pm = mat4ModelTransform(Math.sin(t * 0.4) * 1.2, ((t * 1.2) % 4) - 1.5, 0, 0, Math.sin(t * 0.15) * 0.08, 0, 1, 1, 1);
      gl.uniformMatrix4fv(uModelLoc, false, pm);
      gl.uniform1f(uRiseLoc, smoothRise);
      gl.drawArrays(gl.TRIANGLES, 0, particleCount);
    }
  }

  return {
    init,
    isReady: () => ready,
    resize,
    setWorld,
    getCurrentWorld: () => currentWorldId,
    getWorldLabel,
    getNextSceneWorldId,
    setChoreographyCamera,
    triggerCameraPunch,
    render
  };
})();
