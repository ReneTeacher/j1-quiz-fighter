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
let leaderboardState = { players: {}, totalMatches: 0, updatedAt: Date.now() };

function clampInt(val, min, max) {
  const n = Math.round(Number(val) || 0);
  return Math.max(min, Math.min(max, n));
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

function loadLeaderboard() {
  try {
    if (fs.existsSync(LEADERBOARD_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LEADERBOARD_FILE, 'utf8'));
      if (parsed && parsed.players && typeof parsed.players === 'object') {
        leaderboardState = {
          players: parsed.players,
          totalMatches: Number(parsed.totalMatches) || 0,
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

function recordScore(raw) {
  if (!raw || typeof raw !== 'object') return;
  const cleanStudent = String(raw.name || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 20) || 'HERO';
  const cls = ALL_CLASSES.includes(raw.className) ? raw.className : 'Junior 1A';
  const key = `${cleanStudent.toLowerCase()}|${cls}`;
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
    className: cls,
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
  cur.className = cls;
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
    const members = allP.filter(p => p.className === className);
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
  const players = Object.values(leaderboardState.players || {})
    .map(p => ({
      name: p.name,
      className: p.className,
      fighterId: p.fighterId,
      fighterShort: p.fighterShort,
      points: p.points || 0,
      wins: p.wins || 0,
      matches: p.matches || 0,
      bestCombo: p.bestCombo || 0,
      bossClears: p.bossClears || 0,
      accuracy: p.total > 0 ? Math.round((p.correct / p.total) * 100) : 0
    }))
    .sort((a, b) => (b.points - a.points) || (b.wins - a.wins) || (b.bossClears - a.bossClears))
    .slice(0, 100);

  return {
    classes: {
      original: buildClassList(SCHOOL_CLASSES.original),
      streaming: buildClassList(SCHOOL_CLASSES.streaming)
    },
    players,
    totalMatches: leaderboardState.totalMatches || 0,
    updatedAt: leaderboardState.updatedAt || Date.now()
  };
}

function csvCell(val) {
  const s = String(val === null || val === undefined ? '' : val);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function buildLeaderboardCsv() {
  const payload = buildLeaderboardPayload();
  const rows = ['Rank,Student,Class,Track,Points,Wins,BossClears,Accuracy,BestCombo,FavoriteFighter'];
  payload.players.forEach((p, idx) => {
    const track = SCHOOL_CLASSES.original.includes(p.className) ? 'Original Class' : 'Streaming Class';
    rows.push([
      idx + 1,
      csvCell(p.name),
      csvCell(p.className),
      csvCell(track),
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
}

function cleanName(raw, fallback) {
  const s = String(raw || '').trim().toUpperCase().slice(0, 16);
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

  if (msg.t === 'submit_score') {
    recordScore(msg.entry);
    const payload = buildLeaderboardPayload();
    for (const c of clients) {
      sendJson(c, { t: 'leaderboard', data: payload });
    }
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
