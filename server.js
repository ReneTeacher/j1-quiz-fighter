// Zero-dependency HTTP + Range + RFC6455 WebSocket server for Local Wi-Fi & Online Play
'use strict';

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'data');
const LEADERBOARD_FILE = path.join(DATA_DIR, 'leaderboard.json');
const REDIS_URL = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const REDIS_KEY = 'qf_hall_of_fame_v1';
const TEACHER_PIN = (process.env.TEACHER_PIN || 'J1TEACHER').trim();
const TEACHER_TOKEN_TTL_MS = 2 * 60 * 60 * 1000;
const teacherTokens = new Map();

const SCHOOL_CLASSES = {
  original: ['Junior 1A', 'Junior 1B', 'Junior 1C', 'Junior 1D'],
  streaming: ['J1 Class 1', 'J1 Class 2', 'J1 Class 3', 'J1 Class 4']
};
const ALL_CLASSES = [...SCHOOL_CLASSES.original, ...SCHOOL_CLASSES.streaming];
const PORT = Number(process.env.PORT) || 8766;
const HOST = process.env.HOST || '0.0.0.0';
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ico': 'image/x-icon'
};

const clients = new Set();
const rooms = new Map();
const quickQueue = [];
let leaderboardState = { players: {}, totalMatches: 0, partStats: { all: {}, byClass: {} }, updatedAt: Date.now() };

const UNSAFE_NAME_RE = /(fuck|fck|fuk|fack|fvck|phuck|shit|sh1t|bitch|asshole|dick|cock|pussy|cunt|nigger|nigga|faggot|slut|whore|bastard|wtf|stfu|porn|sex|penis|vagina|nazi|hitler|rape|kys|retard|dumbass|dllm|on9|diu|cnm|nmsl)/i;

function isUnsafeName(raw) {
  const s = String(raw || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  const collapsed = s.toLowerCase()
    .replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a')
    .replace(/5/g, 's').replace(/7/g, 't').replace(/@/g, 'a').replace(/\$/g, 's')
    .replace(/[^a-z0-9]+/g, '');
  if (!collapsed) return false;
  return UNSAFE_NAME_RE.test(collapsed) || UNSAFE_NAME_RE.test(s.toLowerCase());
}

function sanitizeStudentName(raw, fallback = 'HERO', maxLen = 20) {
  const cleaned = String(raw || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  const hasAlnum = /[a-z0-9]/i.test(cleaned);
  if (!cleaned || !hasAlnum || isUnsafeName(cleaned)) return fallback;
  return cleaned.slice(0, maxLen) || fallback;
}

function sanitizePartStatsMap(rawPartStats) {
  const clean = {};
  if (!rawPartStats || typeof rawPartStats !== 'object') return clean;
  let count = 0;
  for (const [k, v] of Object.entries(rawPartStats)) {
    if (count >= 24) break;
    const code = String(k || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
    if (!code || !v || typeof v !== 'object') continue;
    const total = clampInt(v.total, 0, 100);
    const correct = clampInt(v.correct, 0, total);
    if (total > 0) {
      clean[code] = { correct, total };
      count++;
    }
  }
  return clean;
}

function mergePartStats(targetMap, incoming) {
  if (!targetMap || !incoming) return;
  const clean = sanitizePartStatsMap(incoming);
  for (const [code, stat] of Object.entries(clean)) {
    const cur = targetMap[code] || { correct: 0, total: 0 };
    cur.correct += stat.correct;
    cur.total += stat.total;
    targetMap[code] = cur;
  }
}

function buildAnalyticsList(map) {
  if (!map || typeof map !== 'object') return [];
  return Object.entries(map)
    .map(([part, v]) => {
      const total = Math.max(0, Number(v && v.total) || 0);
      const correct = Math.max(0, Math.min(total, Number(v && v.correct) || 0));
      return {
        part,
        correct,
        total,
        accuracy: total > 0 ? Math.round((correct / total) * 100) : 0
      };
    })
    .filter(item => item.total > 0)
    .sort((a, b) => (a.accuracy - b.accuracy) || (b.total - a.total) || a.part.localeCompare(b.part));
}

function clampInt(val, min, max) {
  const n = Math.round(Number(val) || 0);
  return Math.max(min, Math.min(max, n));
}

function verifyPin(inputPin) {
  const a = crypto.createHash('sha256').update(String(inputPin || '').trim()).digest();
  const b = crypto.createHash('sha256').update(TEACHER_PIN).digest();
  return crypto.timingSafeEqual(a, b);
}

function pruneTeacherTokens() {
  const now = Date.now();
  for (const [tok, exp] of teacherTokens.entries()) {
    if (exp <= now) teacherTokens.delete(tok);
  }
}

function issueTeacherToken() {
  pruneTeacherTokens();
  const tok = crypto.randomBytes(24).toString('hex');
  teacherTokens.set(tok, Date.now() + TEACHER_TOKEN_TTL_MS);
  return tok;
}

function isValidTeacherToken(tok) {
  if (!tok || typeof tok !== 'string') return false;
  pruneTeacherTokens();
  const exp = teacherTokens.get(tok);
  return Boolean(exp && exp > Date.now());
}

function broadcastLeaderboard() {
  const payload = buildLeaderboardPayload();
  for (const c of clients) {
    sendJson(c, { t: 'leaderboard', data: payload });
  }
}

function upstashRequest(pathname, bodyStr, cb) {
  if (!REDIS_URL || !REDIS_TOKEN) return;
  try {
    const u = new URL(REDIS_URL + pathname);
    const req = https.request(u, {
      method: bodyStr ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${REDIS_TOKEN}`,
        ...(bodyStr ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(bodyStr) } : {})
      },
      timeout: 5000
    }, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => { if (cb) cb(null, data); });
    });
    req.on('error', err => { if (cb) cb(err); });
    if (bodyStr) req.write(bodyStr);
    req.end();
  } catch (err) {
    if (cb) cb(err);
  }
}

function normalizePartStatsState(rawPs) {
  const out = { all: {}, byClass: {} };
  if (!rawPs || typeof rawPs !== 'object') return out;
  if (rawPs.all && typeof rawPs.all === 'object') {
    for (const [code, val] of Object.entries(rawPs.all)) {
      const c = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
      if (!c || !val || typeof val !== 'object') continue;
      const total = Math.max(0, Math.round(Number(val.total) || 0));
      const correct = Math.max(0, Math.min(total, Math.round(Number(val.correct) || 0)));
      if (total > 0) out.all[c] = { correct, total };
    }
  }
  if (rawPs.byClass && typeof rawPs.byClass === 'object') {
    for (const cls of ALL_CLASSES) {
      const src = rawPs.byClass[cls];
      if (!src || typeof src !== 'object') continue;
      out.byClass[cls] = {};
      for (const [code, val] of Object.entries(src)) {
        const c = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
        if (!c || !val || typeof val !== 'object') continue;
        const total = Math.max(0, Math.round(Number(val.total) || 0));
        const correct = Math.max(0, Math.min(total, Math.round(Number(val.correct) || 0)));
        if (total > 0) out.byClass[cls][c] = { correct, total };
      }
    }
  }
  return out;
}

function loadLeaderboard() {
  try {
    if (fs.existsSync(LEADERBOARD_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LEADERBOARD_FILE, 'utf8'));
      if (parsed && parsed.players && typeof parsed.players === 'object') {
        leaderboardState = {
          players: parsed.players,
          totalMatches: Number(parsed.totalMatches) || 0,
          partStats: normalizePartStatsState(parsed.partStats),
          updatedAt: Number(parsed.updatedAt) || Date.now()
        };
      }
    }
  } catch (_) {}

  if (REDIS_URL && REDIS_TOKEN) {
    upstashRequest('/get/' + encodeURIComponent(REDIS_KEY), null, (err, raw) => {
      if (err || !raw) return;
      try {
        const resObj = JSON.parse(raw);
        if (resObj && typeof resObj.result === 'string' && resObj.result) {
          const remote = JSON.parse(resObj.result);
          if (remote && remote.players && (Number(remote.totalMatches) || 0) >= leaderboardState.totalMatches) {
            leaderboardState = {
              players: remote.players,
              totalMatches: Number(remote.totalMatches) || 0,
              partStats: normalizePartStatsState(remote.partStats),
              updatedAt: Number(remote.updatedAt) || Date.now()
            };
            try {
              fs.mkdirSync(DATA_DIR, { recursive: true });
              fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify(leaderboardState, null, 2), 'utf8');
            } catch (_) {}
          }
        }
      } catch (_) {}
    });
  }
}

function saveLeaderboard() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify(leaderboardState, null, 2), 'utf8');
  } catch (_) {}
  if (REDIS_URL && REDIS_TOKEN) {
    upstashRequest('/set/' + encodeURIComponent(REDIS_KEY), JSON.stringify(leaderboardState));
  }
}

function resolvePlayerClasses(raw) {
  const r = raw || {};
  const orig = SCHOOL_CLASSES.original.includes(r.className) ? r.className : 'Junior 1A';
  const stream = SCHOOL_CLASSES.streaming.includes(r.streamClass)
    ? r.streamClass
    : (SCHOOL_CLASSES.streaming.includes(r.className) ? r.className : 'J1 Class 1');
  return { orig, stream };
}

function sanitizeClassNo(raw) {
  const s = String(raw === null || raw === undefined ? '' : raw).trim();
  if (!/^\d{1,2}$/.test(s)) return '';
  const n = Number(s);
  return (n >= 1 && n <= 38) ? String(n) : '';
}

function recordScore(raw) {
  if (!raw || typeof raw !== 'object') return;
  const cleanStudent = sanitizeStudentName(raw.name, 'HERO', 20);
  const { orig: cls, stream: streamCls } = resolvePlayerClasses(raw);
  const classNo = sanitizeClassNo(raw.classNo);
  const key = classNo
    ? `${cleanStudent.toLowerCase()}|${cls}|${streamCls}|${classNo}`
    : `${cleanStudent.toLowerCase()}|${cls}|${streamCls}`;
  const legacyNoNumKey = `${cleanStudent.toLowerCase()}|${cls}|${streamCls}`;
  const legacyKey = `${cleanStudent.toLowerCase()}|${cls}`;
  if (!leaderboardState.players[key] && classNo && leaderboardState.players[legacyNoNumKey] && !leaderboardState.players[legacyNoNumKey].classNo) {
    leaderboardState.players[key] = leaderboardState.players[legacyNoNumKey];
    delete leaderboardState.players[legacyNoNumKey];
  } else if (!leaderboardState.players[key] && leaderboardState.players[legacyKey] && legacyKey !== key) {
    leaderboardState.players[key] = leaderboardState.players[legacyKey];
    delete leaderboardState.players[legacyKey];
  }
  const pts = clampInt(raw.points, 0, 5000);
  const wins = clampInt(raw.wins, 0, 1);
  const correct = clampInt(raw.correct, 0, 200);
  const total = clampInt(raw.total, 0, 200);
  const bestCombo = clampInt(raw.bestCombo, 0, 100);
  const bossCleared = clampInt(raw.bossCleared, 0, 1);
  const fighterId = String(raw.fighterId || '').replace(/[^a-z0-9_]/gi, '').slice(0, 24) || 'elon';
  const fighterShort = String(raw.fighterShort || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 16) || 'ELON';

  const cur = leaderboardState.players[key] || {
    name: cleanStudent,
    classNo,
    className: cls,
    streamClass: streamCls,
    fighterId,
    fighterShort,
    points: 0,
    wins: 0,
    matches: 0,
    correct: 0,
    total: 0,
    bestCombo: 0,
    bossClears: 0,
    updatedAt: Date.now()
  };

  cur.name = cleanStudent;
  if (classNo) cur.classNo = classNo;
  cur.className = cls;
  cur.streamClass = streamCls;
  cur.fighterId = fighterId;
  cur.fighterShort = fighterShort;
  cur.points += pts;
  cur.wins += wins;
  cur.matches += 1;
  cur.correct += correct;
  cur.total += total;
  cur.bestCombo = Math.max(cur.bestCombo || 0, bestCombo);
  cur.bossClears = (cur.bossClears || 0) + bossCleared;
  cur.updatedAt = Date.now();
  leaderboardState.players[key] = cur;
  leaderboardState.totalMatches = (leaderboardState.totalMatches || 0) + 1;
  leaderboardState.updatedAt = Date.now();

  if (raw.partStats && typeof raw.partStats === 'object') {
    if (!leaderboardState.partStats) leaderboardState.partStats = { all: {}, byClass: {} };
    if (!leaderboardState.partStats.all) leaderboardState.partStats.all = {};
    if (!leaderboardState.partStats.byClass) leaderboardState.partStats.byClass = {};
    if (!leaderboardState.partStats.byClass[cls]) leaderboardState.partStats.byClass[cls] = {};
    if (!leaderboardState.partStats.byClass[streamCls]) leaderboardState.partStats.byClass[streamCls] = {};
    mergePartStats(leaderboardState.partStats.all, raw.partStats);
    mergePartStats(leaderboardState.partStats.byClass[cls], raw.partStats);
    if (streamCls !== cls) mergePartStats(leaderboardState.partStats.byClass[streamCls], raw.partStats);
  }

  const keys = Object.keys(leaderboardState.players);
  if (keys.length > 300) {
    keys.sort((a, b) => (leaderboardState.players[b].points || 0) - (leaderboardState.players[a].points || 0));
    keys.slice(300).forEach(k => delete leaderboardState.players[k]);
  }
  saveLeaderboard();
}

function buildClassList(classNames) {
  const allP = Object.values(leaderboardState.players || {});
  return classNames.map(className => {
    const members = allP.filter(p => p.className === className || p.streamClass === className);
    const totalPoints = members.reduce((s, p) => s + (p.points || 0), 0);
    const totalWins = members.reduce((s, p) => s + (p.wins || 0), 0);
    const bossClears = members.reduce((s, p) => s + (p.bossClears || 0), 0);
    const sumCorrect = members.reduce((s, p) => s + (p.correct || 0), 0);
    const sumTotal = members.reduce((s, p) => s + (p.total || 0), 0);
    const avgAccuracy = sumTotal > 0 ? Math.round((sumCorrect / sumTotal) * 100) : 0;
    return {
      className,
      totalPoints,
      totalWins,
      bossClears,
      playerCount: members.length,
      avgAccuracy
    };
  }).sort((a, b) => (b.totalPoints - a.totalPoints) || (b.totalWins - a.totalWins) || a.className.localeCompare(b.className));
}

function buildLeaderboardPayload() {
  const players = Object.entries(leaderboardState.players || {})
    .map(([k, p]) => {
      const resolved = resolvePlayerClasses(p);
      return {
        key: k,
        name: p.name,
        classNo: sanitizeClassNo(p.classNo),
        className: resolved.orig,
        streamClass: resolved.stream,
        fighterId: p.fighterId,
        fighterShort: p.fighterShort,
        points: p.points || 0,
        wins: p.wins || 0,
        matches: p.matches || 0,
        bestCombo: p.bestCombo || 0,
        bossClears: p.bossClears || 0,
        accuracy: p.total > 0 ? Math.round((p.correct / p.total) * 100) : 0
      };
    })
    .sort((a, b) => (b.points - a.points) || (b.wins - a.wins) || (b.bossClears - a.bossClears))
    .slice(0, 100);

  const ps = leaderboardState.partStats || { all: {}, byClass: {} };
  const byClassAnalytics = {};
  for (const c of ALL_CLASSES) {
    byClassAnalytics[c] = buildAnalyticsList(ps.byClass && ps.byClass[c]);
  }

  return {
    classes: {
      original: buildClassList(SCHOOL_CLASSES.original),
      streaming: buildClassList(SCHOOL_CLASSES.streaming)
    },
    players,
    analytics: {
      all: buildAnalyticsList(ps.all),
      byClass: byClassAnalytics
    },
    totalMatches: leaderboardState.totalMatches || 0,
    updatedAt: leaderboardState.updatedAt || Date.now()
  };
}

function teacherUpsertPlayer(raw) {
  if (!raw || typeof raw !== 'object') return false;
  const cleanName = sanitizeStudentName(raw.name, '', 20);
  if (!cleanName) return false;
  const { orig: cls, stream: streamCls } = resolvePlayerClasses(raw);
  const classNo = sanitizeClassNo(raw.classNo);
  const newKey = classNo
    ? `${cleanName.toLowerCase()}|${cls}|${streamCls}|${classNo}`
    : `${cleanName.toLowerCase()}|${cls}|${streamCls}`;
  const origKey = typeof raw.origKey === 'string' ? raw.origKey : '';

  const prev = (origKey && leaderboardState.players[origKey]) || leaderboardState.players[newKey] || null;
  if (origKey && origKey !== newKey && leaderboardState.players[origKey]) {
    delete leaderboardState.players[origKey];
  }

  const acc = clampInt(raw.accuracy, 0, 100);
  const fShort = String(raw.fighterShort || (prev && prev.fighterShort) || 'HERO').replace(/[\r\n\t]+/g, ' ').trim().toUpperCase().slice(0, 16) || 'HERO';
  const fId = String((prev && prev.fighterId) || 'elon').replace(/[^a-z0-9_]/gi, '').slice(0, 24) || 'elon';

  leaderboardState.players[newKey] = {
    name: cleanName,
    classNo,
    className: cls,
    streamClass: streamCls,
    fighterId: fId,
    fighterShort: fShort,
    points: clampInt(raw.points, 0, 999999),
    wins: clampInt(raw.wins, 0, 9999),
    matches: Math.max(1, Number(prev && prev.matches) || 1),
    correct: acc,
    total: 100,
    bestCombo: clampInt(raw.bestCombo !== undefined ? raw.bestCombo : (prev && prev.bestCombo), 0, 999),
    bossClears: clampInt(raw.bossClears, 0, 9999),
    updatedAt: Date.now()
  };
  if (!leaderboardState.totalMatches) leaderboardState.totalMatches = 1;
  leaderboardState.updatedAt = Date.now();
  saveLeaderboard();
  return true;
}

function teacherDeletePlayer(key) {
  if (!key || typeof key !== 'string') return false;
  if (!leaderboardState.players[key]) return false;
  delete leaderboardState.players[key];
  leaderboardState.updatedAt = Date.now();
  saveLeaderboard();
  return true;
}

function teacherResetLeaderboard() {
  leaderboardState = { players: {}, totalMatches: 0, partStats: { all: {}, byClass: {} }, updatedAt: Date.now() };
  saveLeaderboard();
  return true;
}

function csvCell(val) {
  const s = String(val === null || val === undefined ? '' : val);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function buildLeaderboardCsv() {
  const payload = buildLeaderboardPayload();
  const rows = ['Rank,Student,ClassNo,OriginalClass,StreamingClass,Points,Wins,BossClears,Accuracy,BestCombo,FavoriteFighter'];
  payload.players.forEach((p, idx) => {
    rows.push([
      idx + 1,
      csvCell(p.name),
      csvCell(p.classNo || ''),
      csvCell(p.className),
      csvCell(p.streamClass || 'J1 Class 1'),
      p.points,
      p.wins,
      p.bossClears,
      `${p.accuracy}%`,
      p.bestCombo,
      csvCell(p.fighterShort)
    ].join(','));
  });
  return rows.join('\r\n');
}

loadLeaderboard();

function wsFrame(opcode, payloadBuf) {
  const len = payloadBuf.length;
  let header;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payloadBuf]);
}

function sendJson(client, obj) {
  if (!client || client.closed || !client.socket || client.socket.destroyed) return;
  try {
    const buf = Buffer.from(JSON.stringify(obj), 'utf8');
    client.socket.write(wsFrame(0x1, buf));
  } catch (_) {}
}

function broadcastStats() {
  const msg = { t: 'stats', online: clients.size };
  for (const c of clients) {
    sendJson(c, msg);
  }
}

function getOpenRoomsPayload() {
  const list = [];
  for (const r of rooms.values()) {
    if (!r || !r.host || r.guest || r.host.closed) continue;
    list.push({
      code: r.code,
      hostName: r.host.playerName || 'PLAYER 1',
      teamMode: r.teamMode || '1v1',
      bossMode: Boolean(r.bossMode),
      bossIndex: Number(r.bossIndex) || 0,
      createdAt: r.createdAt || Date.now()
    });
  }
  return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 12);
}

function broadcastOpenRooms() {
  const msg = { t: 'open_rooms', rooms: getOpenRoomsPayload() };
  for (const c of clients) {
    sendJson(c, msg);
  }
}

function makeRoomCode() {
  for (let tries = 0; tries < 200; tries++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

function removeFromQueue(client) {
  const idx = quickQueue.indexOf(client);
  if (idx !== -1) quickQueue.splice(idx, 1);
}

function detachFromRoom(client, notifyPeer = true) {
  removeFromQueue(client);
  const code = client.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  client.roomCode = null;
  client.side = null;
  if (!room) return;
  const peer = room.host === client ? room.guest : room.host === null ? null : room.host;
  if (room.host === client) room.host = null;
  if (room.guest === client) room.guest = null;
  if (peer && notifyPeer) {
    peer.roomCode = null;
    peer.side = null;
    sendJson(peer, { t: 'peer_left', code });
  }
  rooms.delete(code);
  broadcastOpenRooms();
}

function cleanName(raw, fallback) {
  const s = sanitizeStudentName(raw, '', 16).toUpperCase();
  return s || fallback;
}

function handleWsMessage(client, rawText) {
  let msg;
  try {
    msg = JSON.parse(rawText);
  } catch (_) {
    return;
  }
  if (!msg || typeof msg.t !== 'string') return;

  if (msg.t === 'ping') {
    sendJson(client, { t: 'pong', online: clients.size });
    return;
  }

  if (msg.t === 'get_leaderboard') {
    sendJson(client, { t: 'leaderboard', data: buildLeaderboardPayload() });
    return;
  }

  if (msg.t === 'get_open_rooms') {
    sendJson(client, { t: 'open_rooms', rooms: getOpenRoomsPayload() });
    return;
  }

  if (msg.t === 'submit_score') {
    recordScore(msg.entry);
    broadcastLeaderboard();
    return;
  }

  if (msg.t === 'teacher_auth') {
    const now = Date.now();
    if ((client.authLockUntil || 0) > now) {
      sendJson(client, { t: 'teacher_auth_err', message: 'Too many attempts — wait 30 seconds.' });
      return;
    }
    if (verifyPin(msg.pin)) {
      client.isTeacher = true;
      client.teacherToken = issueTeacherToken();
      client.authFails = 0;
      sendJson(client, { t: 'teacher_auth_ok', token: client.teacherToken });
    } else {
      client.authFails = (client.authFails || 0) + 1;
      if (client.authFails >= 5) {
        client.authLockUntil = now + 30000;
        client.authFails = 0;
      }
      sendJson(client, { t: 'teacher_auth_err', message: 'Incorrect Teacher PIN.' });
    }
    return;
  }

  if (msg.t === 'teacher_logout') {
    if (client.teacherToken) teacherTokens.delete(client.teacherToken);
    client.isTeacher = false;
    client.teacherToken = null;
    sendJson(client, { t: 'teacher_logged_out' });
    return;
  }

  if (msg.t === 'teacher_upsert_player' || msg.t === 'teacher_delete_player' || msg.t === 'teacher_reset_leaderboard') {
    if (!client.isTeacher || !isValidTeacherToken(client.teacherToken)) {
      sendJson(client, { t: 'err', message: 'Teacher login required to edit Hall of Fame.' });
      return;
    }
    if (msg.t === 'teacher_upsert_player') {
      if (!teacherUpsertPlayer(msg.entry)) {
        sendJson(client, { t: 'err', message: 'Student name is required.' });
        return;
      }
    } else if (msg.t === 'teacher_delete_player') {
      teacherDeletePlayer(msg.key);
    } else if (msg.t === 'teacher_reset_leaderboard') {
      teacherResetLeaderboard();
    }
    broadcastLeaderboard();
    return;
  }

  if (msg.t === 'create_room') {
    detachFromRoom(client, true);
    client.playerName = cleanName(msg.name, 'PLAYER 1');
    client.teamMode = msg.teamMode === '3v3' ? '3v3' : msg.teamMode === '2v2' ? '2v2' : '1v1';
    client.bossMode = Boolean(msg.bossMode);
    client.bossIndex = clampInt(msg.bossIndex, 0, 3);
    const code = makeRoomCode();
    client.roomCode = code;
    client.side = 0;
    rooms.set(code, {
      code,
      host: client,
      guest: null,
      teamMode: client.bossMode ? '1v1' : client.teamMode,
      bossMode: client.bossMode,
      bossIndex: client.bossIndex,
      createdAt: Date.now()
    });
    sendJson(client, { t: 'room_created', code, side: 0, bossMode: client.bossMode, bossIndex: client.bossIndex, online: clients.size });
    broadcastOpenRooms();
    return;
  }

  if (msg.t === 'join_room') {
    const code = String(msg.code || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room || !room.host) {
      sendJson(client, { t: 'err', message: `Room ${code || '????'} not found.` });
      return;
    }
    if (room.guest) {
      sendJson(client, { t: 'err', message: `Room ${code} is already full.` });
      return;
    }
    if (room.host === client) return;
    detachFromRoom(client, true);
    client.playerName = cleanName(msg.name, 'PLAYER 2');
    client.roomCode = code;
    client.side = 1;
    room.guest = client;

    sendJson(room.host, {
      t: 'room_ready',
      code,
      side: 0,
      hostName: room.host.playerName,
      guestName: client.playerName,
      teamMode: room.teamMode,
      bossMode: Boolean(room.bossMode),
      bossIndex: Number(room.bossIndex) || 0,
      quick: false
    });
    sendJson(client, {
      t: 'room_ready',
      code,
      side: 1,
      hostName: room.host.playerName,
      guestName: client.playerName,
      teamMode: room.teamMode,
      bossMode: Boolean(room.bossMode),
      bossIndex: Number(room.bossIndex) || 0,
      quick: false
    });
    broadcastOpenRooms();
    return;
  }

  if (msg.t === 'quick_match') {
    detachFromRoom(client, true);
    client.playerName = cleanName(msg.name, 'FIGHTER');
    client.teamMode = msg.teamMode === '3v3' ? '3v3' : msg.teamMode === '2v2' ? '2v2' : '1v1';
    client.bossMode = Boolean(msg.bossMode);
    client.bossIndex = clampInt(msg.bossIndex, 0, 3);

    let matchIdx = quickQueue.findIndex(c => c !== client && !c.closed && Boolean(c.bossMode) === client.bossMode && (!client.bossMode || c.bossIndex === client.bossIndex) && c.teamMode === client.teamMode);
    if (matchIdx === -1) {
      matchIdx = quickQueue.findIndex(c => c !== client && !c.closed && Boolean(c.bossMode) === client.bossMode);
    }
    if (matchIdx === -1) {
      quickQueue.push(client);
      sendJson(client, { t: 'queued', online: clients.size });
      return;
    }

    const host = quickQueue.splice(matchIdx, 1)[0];
    const code = makeRoomCode();
    host.roomCode = code;
    host.side = 0;
    client.roomCode = code;
    client.side = 1;
    rooms.set(code, {
      code,
      host,
      guest: client,
      teamMode: host.bossMode ? '1v1' : host.teamMode,
      bossMode: Boolean(host.bossMode),
      bossIndex: Number(host.bossIndex) || 0,
      createdAt: Date.now()
    });

    sendJson(host, {
      t: 'room_ready',
      code,
      side: 0,
      hostName: host.playerName,
      guestName: client.playerName,
      teamMode: host.bossMode ? '1v1' : host.teamMode,
      bossMode: Boolean(host.bossMode),
      bossIndex: Number(host.bossIndex) || 0,
      quick: true
    });
    sendJson(client, {
      t: 'room_ready',
      code,
      side: 1,
      hostName: host.playerName,
      guestName: client.playerName,
      teamMode: host.bossMode ? '1v1' : host.teamMode,
      bossMode: Boolean(host.bossMode),
      bossIndex: Number(host.bossIndex) || 0,
      quick: true
    });
    return;
  }

  if (msg.t === 'cancel_match' || msg.t === 'leave_room') {
    detachFromRoom(client, true);
    sendJson(client, { t: 'left', online: clients.size });
    return;
  }

  if (msg.t === 'relay') {
    const room = client.roomCode && rooms.get(client.roomCode);
    if (!room) return;
    const peer = room.host === client ? room.guest : room.host;
    if (peer) {
      sendJson(peer, { t: 'relay', from: client.side, data: msg.data });
    }
  }
}

function attachWebSocket(req, socket, head) {
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }
  const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  socket.write([
    'HTTP/1.1 101 Switching Protocols',
    'Upgrade: websocket',
    'Connection: Upgrade',
    `Sec-WebSocket-Accept: ${accept}`,
    '\r\n'
  ].join('\r\n'));

  const client = {
    socket,
    closed: false,
    roomCode: null,
    side: null,
    playerName: 'PLAYER',
    teamMode: '1v1',
    buf: Buffer.alloc(0)
  };
  clients.add(client);
  sendJson(client, { t: 'welcome', online: clients.size });
  sendJson(client, { t: 'open_rooms', rooms: getOpenRoomsPayload() });
  broadcastStats();

  const pingInterval = setInterval(() => {
    if (client.closed || socket.destroyed) {
      clearInterval(pingInterval);
      return;
    }
    try {
      socket.write(wsFrame(0x9, Buffer.alloc(0)));
    } catch (_) {}
  }, 25000);

  function cleanup() {
    if (client.closed) return;
    client.closed = true;
    clearInterval(pingInterval);
    clients.delete(client);
    detachFromRoom(client, true);
    broadcastStats();
  }

  socket.on('data', chunk => {
    client.buf = Buffer.concat([client.buf, chunk]);
    while (client.buf.length >= 2) {
      const b0 = client.buf[0];
      const b1 = client.buf[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (client.buf.length < 4) return;
        payloadLen = client.buf.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (client.buf.length < 10) return;
        payloadLen = Number(client.buf.readBigUInt64BE(2));
        offset = 10;
      }

      if (payloadLen > 262144) {
        socket.destroy();
        cleanup();
        return;
      }
      const maskLen = masked ? 4 : 0;
      if (client.buf.length < offset + maskLen + payloadLen) return;

      const mask = masked ? client.buf.subarray(offset, offset + 4) : null;
      offset += maskLen;
      const payload = Buffer.from(client.buf.subarray(offset, offset + payloadLen));
      client.buf = client.buf.subarray(offset + payloadLen);

      if (masked && mask) {
        for (let i = 0; i < payload.length; i++) {
          payload[i] ^= mask[i & 3];
        }
      }

      if (opcode === 0x8) {
        try { socket.end(wsFrame(0x8, Buffer.alloc(0))); } catch (_) {}
        cleanup();
        return;
      }
      if (opcode === 0x9) {
        try { socket.write(wsFrame(0xA, payload)); } catch (_) {}
        continue;
      }
      if (opcode === 0xA) continue;
      if (opcode === 0x1) {
        handleWsMessage(client, payload.toString('utf8'));
      }
    }
  });

  if (head && head.length) {
    socket.emit('data', head);
  }
  socket.on('close', cleanup);
  socket.on('error', cleanup);
}

function serveStatic(req, res) {
  const urlPath = (req.url || '/').split('?')[0];
  let relPath = decodeURIComponent(urlPath);
  if (relPath === '/' || relPath === '') relPath = '/index.html';

  const absPath = path.resolve(ROOT_DIR, '.' + relPath);
  if (absPath !== ROOT_DIR && !absPath.startsWith(ROOT_DIR + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(absPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    const ext = path.extname(absPath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    const isMedia = ext === '.mp3' || ext === '.png' || ext === '.jpg' || ext === '.jpeg' || ext === '.webp';
    const cacheHeader = isMedia ? 'public, max-age=3600' : 'no-cache';
    const size = stat.size;
    const range = req.headers.range;

    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (!m || (m[1] === '' && m[2] === '')) {
        res.writeHead(416, { 'Content-Range': `bytes */${size}` });
        res.end();
        return;
      }
      let start, end;
      if (m[1] === '') {
        const suffix = parseInt(m[2], 10);
        start = Math.max(0, size - suffix);
        end = size - 1;
      } else {
        start = parseInt(m[1], 10);
        end = m[2] !== '' ? Math.min(size - 1, parseInt(m[2], 10)) : size - 1;
      }
      if (start >= size || end < start) {
        res.writeHead(416, { 'Content-Range': `bytes */${size}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        'Content-Type': mime,
        'Content-Length': end - start + 1,
        'Content-Range': `bytes ${start}-${end}/${size}`,
        'Accept-Ranges': 'bytes',
        'Cache-Control': cacheHeader
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(absPath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': size,
      'Accept-Ranges': 'bytes',
      'Cache-Control': cacheHeader
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(absPath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, online: clients.size, rooms: rooms.size, matches: leaderboardState.totalMatches || 0 }));
    return;
  }
  if (urlPath === '/api/leaderboard.csv') {
    const qStr = (req.url || '').split('?')[1] || '';
    const qTok = new URLSearchParams(qStr).get('token') || '';
    const hTok = String(req.headers['x-teacher-token'] || '');
    const tok = qTok || hTok;
    if (!isValidTeacherToken(tok)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end('403 Forbidden: Teacher login required to download Hall of Fame CSV.');
      return;
    }
    const csv = buildLeaderboardCsv();
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="quiz-fighter-hall-of-fame.csv"',
      'Cache-Control': 'no-cache'
    });
    res.end(csv);
    return;
  }
  serveStatic(req, res);
});

server.on('upgrade', (req, socket, head) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/ws') {
    attachWebSocket(req, socket, head);
  } else {
    socket.destroy();
  }
});

server.listen(PORT, HOST, () => {
  console.log(`QUIZ_FIGHTER_SERVER_READY host=${HOST} port=${PORT}`);
  console.log(`  Local:   http://localhost:${PORT}`);
  if (HOST === '0.0.0.0') {
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
      for (const ni of nets[name] || []) {
        if (ni.family === 'IPv4' && !ni.internal) {
          console.log(`  Wi-Fi:   http://${ni.address}:${PORT}`);
        }
      }
    }
  }
});
