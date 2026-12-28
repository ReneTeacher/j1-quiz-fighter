// Compact ISO/IEC 18004 QR Code Generator (Byte Mode, EC Level M, Versions 1-6)
// 100% OFFLINE_SAFE: pure math & canvas rects, zero network calls.
window.QF = window.QF || {};

window.QF.QR = (() => {
  // GF(256) with primitive polynomial 0x11D
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11D;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGenPoly(ecLen) {
    let g = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(g.length + 1).fill(0);
      const root = EXP[i];
      for (let j = 0; j < g.length; j++) {
        next[j] ^= g[j];
        next[j + 1] ^= gfMul(g[j], root);
      }
      g = next;
    }
    return g;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGenPoly(ecLen);
    const rem = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      for (let j = 0; j < ecLen - 1; j++) rem[j] = rem[j + 1];
      rem[ecLen - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return rem;
  }

  // EC Level M table (Versions 1-6): [totalDataCW, ecPerBlock, blocksG1, dataG1, blocksG2, dataG2, alignPos[]]
  const VER_M = {
    1: [16, 10, 1, 16, 0, 0, []],
    2: [28, 16, 1, 28, 0, 0, [6, 18]],
    3: [44, 26, 1, 44, 0, 0, [6, 22]],
    4: [64, 18, 2, 32, 0, 0, [6, 26]],
    5: [86, 24, 2, 43, 0, 0, [6, 30]],
    6: [108, 16, 4, 27, 0, 0, [6, 34]]
  };

  function utf8Bytes(str) {
    const s = String(str || '');
    if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(s));
    const out = [];
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
      else out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
    }
    return out;
  }

  function pickVersion(byteLen) {
    for (let v = 1; v <= 6; v++) {
      const cap = VER_M[v][0] - 2; // 4-bit mode + 8-bit len + 4-bit term <= 2 bytes
      if (byteLen <= cap) return v;
    }
    throw new Error('QR payload too long (max 106 bytes): ' + byteLen);
  }

  function buildCodewords(bytes, ver) {
    const [totalData, ecPerBlock, b1, d1, b2, d2] = VER_M[ver];
    const bits = [];
    const pushBits = (val, n) => {
      for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);
    const maxBits = totalData * 8;
    const term = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      data.push(byte);
    }
    const pads = [0xEC, 0x11];
    let pi = 0;
    while (data.length < totalData) { data.push(pads[pi & 1]); pi++; }

    const dataBlocks = [];
    const ecBlocks = [];
    let off = 0;
    for (let i = 0; i < b1; i++) {
      const blk = data.slice(off, off + d1);
      off += d1;
      dataBlocks.push(blk);
      ecBlocks.push(Array.from(rsEncode(blk, ecPerBlock)));
    }
    for (let i = 0; i < b2; i++) {
      const blk = data.slice(off, off + d2);
      off += d2;
      dataBlocks.push(blk);
      ecBlocks.push(Array.from(rsEncode(blk, ecPerBlock)));
    }

    const out = [];
    const maxDataLen = Math.max(d1, d2);
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of dataBlocks) if (i < blk.length) out.push(blk[i]);
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (const ec of ecBlocks) out.push(ec[i]);
    }
    return out;
  }

  function makeGrid(size, fill) {
    return Array.from({ length: size }, () => new Array(size).fill(fill));
  }

  function placeFinder(mod, isFn, r0, c0, size) {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        let dark = false;
        if (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) {
          if (dr === 0 || dr === 6 || dc === 0 || dc === 6) dark = true;
          else if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) dark = true;
        }
        mod[r][c] = dark;
        isFn[r][c] = true;
      }
    }
  }

  function placeAlignment(mod, isFn, cr, cc) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const r = cr + dr, c = cc + dc;
        const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
        mod[r][c] = dark;
        isFn[r][c] = true;
      }
    }
  }

  function formatBits(maskIdx) {
    // EC Level M = 00
    const data = (0b00 << 3) | maskIdx;
    let rem = data << 10;
    const poly = 0x537;
    for (let i = 14; i >= 10; i--) {
      if ((rem >> i) & 1) rem ^= poly << (i - 10);
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function writeFormat(mod, isFn, size, maskIdx) {
    const bits = formatBits(maskIdx);
    const bit = i => ((bits >> i) & 1) === 1;
    // ISO/IEC 18004: bit 14 is MSB, bit 0 is LSB.
    // Copy 1 (around top-left finder): MSB at [8][0] -> LSB at [0][8]
    for (let i = 0; i <= 5; i++) { mod[8][i] = bit(14 - i); isFn[8][i] = true; }
    mod[8][7] = bit(8); isFn[8][7] = true;
    mod[8][8] = bit(7); isFn[8][8] = true;
    mod[7][8] = bit(6); isFn[7][8] = true;
    for (let i = 0; i <= 5; i++) { mod[5 - i][8] = bit(5 - i); isFn[5 - i][8] = true; }
    // Copy 2 (bottom-left col 8 & top-right row 8): MSB at [size-1][8] -> LSB at [8][size-1]
    for (let i = 0; i <= 6; i++) { mod[size - 1 - i][8] = bit(14 - i); isFn[size - 1 - i][8] = true; }
    for (let i = 0; i <= 7; i++) { mod[8][size - 8 + i] = bit(7 - i); isFn[8][size - 8 + i] = true; }
    // Dark module (always dark at [size - 8][8])
    mod[size - 8][8] = true; isFn[size - 8][8] = true;
  }

  function maskFn(maskIdx, r, c) {
    switch (maskIdx) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2 + (r * c) % 3) === 0;
      case 6: return (((r * c) % 2 + (r * c) % 3) % 2) === 0;
      case 7: return (((r + c) % 2 + (r * c) % 3) % 2) === 0;
      default: return false;
    }
  }

  function penaltyScore(mod, size) {
    let score = 0;
    // Rule 1: runs of >= 5
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 1; c < size; c++) {
        if (mod[r][c] === mod[r][c - 1]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let c = 0; c < size; c++) {
      let run = 1;
      for (let r = 1; r < size; r++) {
        if (mod[r][c] === mod[r - 1][c]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    // Rule 2: 2x2 blocks
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = mod[r][c];
        if (v === mod[r][c + 1] && v === mod[r + 1][c] && v === mod[r + 1][c + 1]) score += 3;
      }
    }
    return score;
  }

  function encodeMatrix(text) {
    const bytes = utf8Bytes(text);
    const ver = pickVersion(bytes.length);
    const size = 17 + ver * 4;
    const codewords = buildCodewords(bytes, ver);
    const mod = makeGrid(size, false);
    const isFn = makeGrid(size, false);

    placeFinder(mod, isFn, 0, 0, size);
    placeFinder(mod, isFn, 0, size - 7, size);
    placeFinder(mod, isFn, size - 7, 0, size);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const dark = i % 2 === 0;
      if (!isFn[6][i]) { mod[6][i] = dark; isFn[6][i] = true; }
      if (!isFn[i][6]) { mod[i][6] = dark; isFn[i][6] = true; }
    }

    // Alignment patterns
    const pos = VER_M[ver][6];
    for (const r of pos) {
      for (const c of pos) {
        if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
        placeAlignment(mod, isFn, r, c);
      }
    }

    // Reserve format area
    writeFormat(mod, isFn, size, 0);

    // Place data bits (right-to-left 2-col zigzag)
    const totalBits = codewords.length * 8;
    let bitIdx = 0;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let i = 0; i < size; i++) {
        const r = upward ? (size - 1 - i) : i;
        for (let k = 0; k < 2; k++) {
          const c = right - k;
          if (!isFn[r][c]) {
            let dark = false;
            if (bitIdx < totalBits) {
              dark = ((codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1) === 1;
              bitIdx++;
            }
            mod[r][c] = dark;
          }
        }
      }
      upward = !upward;
    }

    // Pick lowest-penalty mask
    let bestMask = 0;
    let bestScore = Infinity;
    let bestMod = null;
    for (let m = 0; m < 8; m++) {
      const cand = mod.map((row, r) => row.map((v, c) => isFn[r][c] ? v : (v !== maskFn(m, r, c))));
      writeFormat(cand, isFn, size, m);
      const sc = penaltyScore(cand, size);
      if (sc < bestScore) { bestScore = sc; bestMask = m; bestMod = cand; }
    }
    return bestMod;
  }

  function renderToCanvas(canvas, text, pxSize = 220) {
    if (!canvas) return false;
    const mat = encodeMatrix(text);
    const n = mat.length;
    const quiet = 3;
    const total = n + quiet * 2;
    const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);
    canvas.width = Math.round(pxSize * dpr);
    canvas.height = Math.round(pxSize * dpr);
    canvas.style.width = pxSize + 'px';
    canvas.style.height = pxSize + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pxSize, pxSize);
    const cell = pxSize / total;
    ctx.fillStyle = '#070b18';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c]) {
          ctx.fillRect(
            Math.floor((c + quiet) * cell),
            Math.floor((r + quiet) * cell),
            Math.ceil(cell),
            Math.ceil(cell)
          );
        }
      }
    }
    return true;
  }

  return { encodeMatrix, renderToCanvas };
})();
