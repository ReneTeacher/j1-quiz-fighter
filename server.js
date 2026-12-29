// Zero-dependency HTTP + Range + RFC6455 WebSocket server for Local Wi-Fi & Online Play
'use strict';

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const zlib = require('zlib');

const { createHubEngine } = require('./lib/hub-core');

const ROOT_DIR = __dirname;
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT_DIR, 'data');
const LEADERBOARD_FILE = path.join(DATA_DIR, 'leaderboard.json');
const ACCOUNTS_FILE = path.join(DATA_DIR, 'accounts.json');
const WORLDBOSS_FILE = path.join(DATA_DIR, 'worldboss.json');
const REDIS_URL = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const REDIS_KEY = 'qf_hall_of_fame_v1';
const REDIS_ACCOUNTS_KEY = 'qf_accounts_v1';
const REDIS_WORLDBOSS_KEY = 'qf_worldboss_v1';
const GITHUB_TOKEN = (process.env.GITHUB_TOKEN || '').trim();
const GITHUB_GIST_ID = (process.env.GITHUB_GIST_ID || '').trim();
let cloudReady = !(REDIS_URL && REDIS_TOKEN) && !(GITHUB_TOKEN && GITHUB_GIST_ID);
let gistSaveTimer = null;

function getStorageMode() {
  if (REDIS_URL && REDIS_TOKEN) return 'upstash_redis';
  if (GITHUB_TOKEN && GITHUB_GIST_ID) return 'github_gist';
  if (process.env.DATA_DIR) return 'disk';
  return 'ephemeral';
}

const PORT = Number(process.env.PORT) || 8766;
const HOST = process.env.HOST || '0.0.0.0';
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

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

function sendJsonNode(client, obj) {
  if (!client || client.closed || !client.socket || client.socket.destroyed || !client.socket.writable) return;
  try {
    const buf = Buffer.from(JSON.stringify(obj), 'utf8');
    client.socket.write(wsFrame(0x1, buf));
  } catch (_) {}
}

function broadcastJsonNode(obj) {
  let frame;
  try {
    frame = wsFrame(0x1, Buffer.from(JSON.stringify(obj), 'utf8'));
  } catch (_) {
    return;
  }
  for (const c of hub.clients) {
    if (!c || c.closed || !c.socket || c.socket.destroyed || !c.socket.writable) continue;
    try { c.socket.write(frame); } catch (_) {}
  }
}

// Batched persistence: many saves within 2.5s become ONE disk write + ONE Redis SET per store.
// A save is never delayed more than SAVE_BATCH_MS, and SIGTERM/SIGINT flush everything before exit.
const SAVE_BATCH_MS = 2500;
const pendingSaves = { leaderboard: false, accounts: false, worldboss: false };
let saveFlushTimer = null;
let saveFlushInFlight = null;
let nextDeadlineTimer = null;

function scheduleSave(kind) {
  if (kind !== 'leaderboard' && kind !== 'accounts' && kind !== 'worldboss') return;
  pendingSaves[kind] = true;
  if (!saveFlushTimer) {
    saveFlushTimer = setTimeout(() => {
      saveFlushTimer = null;
      flushPendingSaves();
    }, SAVE_BATCH_MS);
  }
}

function scheduleHubDeadline(deadlineMs) {
  if (nextDeadlineTimer) {
    clearTimeout(nextDeadlineTimer);
    nextDeadlineTimer = null;
  }
  if (!deadlineMs || deadlineMs <= 0) return;
  const delay = Math.max(10, deadlineMs - Date.now());
  nextDeadlineTimer = setTimeout(() => {
    nextDeadlineTimer = null;
    hub.processTimers(Date.now());
  }, delay);
}

const hub = createHubEngine({
  config: {
    teacherUser: process.env.TEACHER_USER || 'Teacher',
    teacherPin: process.env.TEACHER_PIN || 'J1TEACHER',
    guestDemoCode: process.env.GUEST_DEMO_CODE || 'J1DEMO',
    vaultSecret: process.env.VAULT_SECRET || process.env.TEACHER_PIN || 'J1TEACHER',
    rewardCooldownMs: process.env.QF_REWARD_COOLDOWN_MS,
    storageMode: getStorageMode
  },
  sendJson: sendJsonNode,
  broadcastJson: broadcastJsonNode,
  closeClient: client => {
    try {
      if (client && client.socket) client.socket.end(wsFrame(0x8, Buffer.alloc(0)));
    } catch (_) {}
  },
  saveStore: kind => {
    scheduleSave(kind);
  },
  scheduleNextTimer: scheduleHubDeadline,
  onClientStateChanged: () => {}
});

function writeJsonFileAtomic(file, json) {
  const tmp = `${file}.${process.pid}.tmp`;
  return fs.promises.mkdir(DATA_DIR, { recursive: true })
    .then(() => fs.promises.writeFile(tmp, json, 'utf8'))
    .then(() => fs.promises.rename(tmp, file))
    .catch(() => {});
}

function writeJsonFileSyncSafe(file, obj) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(obj, null, 2), 'utf8');
  } catch (_) {}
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
    req.on('timeout', () => { try { req.destroy(new Error('timeout')); } catch (_) {} });
    if (bodyStr) req.write(bodyStr);
    req.end();
  } catch (err) {
    if (cb) cb(err);
  }
}

function redisSetAsync(key, json) {
  return new Promise(resolve => {
    if (!REDIS_URL || !REDIS_TOKEN) {
      resolve(true);
      return;
    }
    upstashRequest('/', JSON.stringify(['SET', key, json]), (err, data) => {
      const ok = !err && typeof data === 'string' && !/"error"/i.test(data);
      resolve(ok);
    });
  });
}

function githubGistGet(cb) {
  if (!GITHUB_TOKEN || !GITHUB_GIST_ID) {
    if (cb) cb(null, null);
    return;
  }
  try {
    const req = https.request(`https://api.github.com/gists/${encodeURIComponent(GITHUB_GIST_ID)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${GITHUB_TOKEN}`,
        'User-Agent': 'j1-quiz-fighter',
        Accept: 'application/vnd.github+json'
      },
      timeout: 5000
    }, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode && res.statusCode >= 400) {
          if (cb) cb(new Error('GitHub Gist HTTP ' + res.statusCode));
          return;
        }
        try {
          if (cb) cb(null, JSON.parse(data));
        } catch (err) {
          if (cb) cb(err);
        }
      });
    });
    req.on('error', err => { if (cb) cb(err); });
    req.on('timeout', () => { try { req.destroy(new Error('timeout')); } catch (_) {} });
    req.end();
  } catch (err) {
    if (cb) cb(err);
  }
}

function scheduleGithubGistSave() {
  if (!GITHUB_TOKEN || !GITHUB_GIST_ID || !cloudReady) return;
  if (gistSaveTimer) clearTimeout(gistSaveTimer);
  gistSaveTimer = setTimeout(() => {
    gistSaveTimer = null;
    try {
      const bodyStr = JSON.stringify({
        files: {
          'qf_leaderboard.json': { content: JSON.stringify(hub.getSnapshot('leaderboard')) },
          'qf_accounts.json': { content: JSON.stringify(hub.getSnapshot('accounts')) },
          'qf_worldboss.json': { content: JSON.stringify(hub.getSnapshot('worldboss')) }
        }
      });
      const req = https.request(`https://api.github.com/gists/${encodeURIComponent(GITHUB_GIST_ID)}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${GITHUB_TOKEN}`,
          'User-Agent': 'j1-quiz-fighter',
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(bodyStr)
        },
        timeout: 6000
      }, res => { res.resume(); });
      req.on('error', () => {});
      req.write(bodyStr);
      req.end();
    } catch (_) {}
  }, 2500);
}

function flushPendingSaves() {
  if (saveFlushInFlight) {
    return saveFlushInFlight.then(() => (Object.values(pendingSaves).some(Boolean) ? flushPendingSaves() : undefined));
  }
  const stores = [
    { kind: 'leaderboard', file: LEADERBOARD_FILE, key: REDIS_KEY },
    { kind: 'accounts', file: ACCOUNTS_FILE, key: REDIS_ACCOUNTS_KEY },
    { kind: 'worldboss', file: WORLDBOSS_FILE, key: REDIS_WORLDBOSS_KEY }
  ];
  const jobs = [];
  let anyCloud = false;
  for (const st of stores) {
    if (!pendingSaves[st.kind]) continue;
    pendingSaves[st.kind] = false;
    const json = JSON.stringify(hub.getSnapshot(st.kind));
    jobs.push(writeJsonFileAtomic(st.file, json));
    if (cloudReady && REDIS_URL && REDIS_TOKEN) {
      jobs.push(redisSetAsync(st.key, json).then(ok => {
        if (!ok) scheduleSave(st.kind);
      }));
    }
    if (cloudReady) anyCloud = true;
  }
  if (anyCloud && GITHUB_TOKEN && GITHUB_GIST_ID) scheduleGithubGistSave();
  saveFlushInFlight = Promise.all(jobs).finally(() => {
    saveFlushInFlight = null;
  });
  return saveFlushInFlight;
}

let shuttingDown = false;
function gracefulShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`QF_SHUTDOWN ${signal}: flushing pending saves...`);
  if (saveFlushTimer) {
    clearTimeout(saveFlushTimer);
    saveFlushTimer = null;
  }
  const exitNow = () => process.exit(0);
  const guard = setTimeout(exitNow, 8000);
  flushPendingSaves()
    .catch(() => {})
    .finally(() => {
      clearTimeout(guard);
      console.log('QF_SHUTDOWN_FLUSHED');
      exitNow();
    });
}
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

function readJsonFileSyncSafe(file) {
  try {
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (_) {}
  return null;
}

hub.hydrateState({
  leaderboard: readJsonFileSyncSafe(LEADERBOARD_FILE),
  accounts: readJsonFileSyncSafe(ACCOUNTS_FILE),
  worldboss: readJsonFileSyncSafe(WORLDBOSS_FILE)
});

function loadCloudStateAsync() {
  if (!(REDIS_URL && REDIS_TOKEN) && !(GITHUB_TOKEN && GITHUB_GIST_ID)) {
    cloudReady = true;
    return Promise.resolve();
  }
  return new Promise(resolve => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      cloudReady = true;
      resolve();
    };
    const safety = setTimeout(finish, 5000);
    const tasks = [];
    if (REDIS_URL && REDIS_TOKEN) {
      tasks.push(new Promise(done => {
        upstashRequest('/get/' + encodeURIComponent(REDIS_KEY), null, (err, raw) => {
          if (!err && raw) {
            try {
              const resObj = JSON.parse(raw);
              if (resObj && typeof resObj.result === 'string' && resObj.result) {
                if (hub.applyRemoteLeaderboard(JSON.parse(resObj.result), false)) {
                  writeJsonFileSyncSafe(LEADERBOARD_FILE, hub.getSnapshot('leaderboard'));
                }
              }
            } catch (_) {}
          }
          done();
        });
      }));
      tasks.push(new Promise(done => {
        upstashRequest('/get/' + encodeURIComponent(REDIS_ACCOUNTS_KEY), null, (err, raw) => {
          if (!err && raw) {
            try {
              const resObj = JSON.parse(raw);
              if (resObj && typeof resObj.result === 'string' && resObj.result) {
                if (hub.applyRemoteAccounts(JSON.parse(resObj.result), false)) {
                  writeJsonFileSyncSafe(ACCOUNTS_FILE, hub.getSnapshot('accounts'));
                }
              }
            } catch (_) {}
          }
          done();
        });
      }));
      tasks.push(new Promise(done => {
        upstashRequest('/get/' + encodeURIComponent(REDIS_WORLDBOSS_KEY), null, (err, raw) => {
          if (!err && raw) {
            try {
              const resObj = JSON.parse(raw);
              if (resObj && typeof resObj.result === 'string' && resObj.result) {
                if (hub.applyRemoteWorldBoss(JSON.parse(resObj.result), false)) {
                  writeJsonFileSyncSafe(WORLDBOSS_FILE, hub.getSnapshot('worldboss'));
                }
              }
            } catch (_) {}
          }
          done();
        });
      }));
    } else if (GITHUB_TOKEN && GITHUB_GIST_ID) {
      tasks.push(new Promise(done => {
        githubGistGet((err, gist) => {
          if (!err && gist && gist.files) {
            try {
              const lbFile = gist.files['qf_leaderboard.json'];
              if (lbFile && lbFile.content && hub.applyRemoteLeaderboard(JSON.parse(lbFile.content), false)) {
                writeJsonFileSyncSafe(LEADERBOARD_FILE, hub.getSnapshot('leaderboard'));
              }
            } catch (_) {}
            try {
              const acFile = gist.files['qf_accounts.json'];
              if (acFile && acFile.content && hub.applyRemoteAccounts(JSON.parse(acFile.content), false)) {
                writeJsonFileSyncSafe(ACCOUNTS_FILE, hub.getSnapshot('accounts'));
              }
            } catch (_) {}
            try {
              const wbFile = gist.files['qf_worldboss.json'];
              if (wbFile && wbFile.content && hub.applyRemoteWorldBoss(JSON.parse(wbFile.content), false)) {
                writeJsonFileSyncSafe(WORLDBOSS_FILE, hub.getSnapshot('worldboss'));
              }
            } catch (_) {}
          }
          done();
        });
      }));
    }
    Promise.all(tasks).then(() => {
      clearTimeout(safety);
      finish();
    });
  });
}

function attachWebSocket(req, socket, head) {
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }
  const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  try { socket.setNoDelay(true); } catch (_) {}
  try { socket.allowHalfOpen = false; } catch (_) {}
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
    buf: Buffer.alloc(0),
    fragOpcode: 0,
    fragChunks: [],
    fragSize: 0
  };
  hub.onConnect(client);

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
    clearInterval(pingInterval);
    client.fragChunks = [];
    client.fragOpcode = 0;
    client.fragSize = 0;
    hub.onDisconnect(client);
  }

  socket.on('data', chunk => {
    client.buf = Buffer.concat([client.buf, chunk]);
    while (client.buf.length >= 2) {
      const b0 = client.buf[0];
      const b1 = client.buf[1];
      const fin = (b0 & 0x80) !== 0;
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

      if (payloadLen > 524288) {
        socket.destroy();
        cleanup();
        return;
      }
      const maskLen = masked ? 4 : 0;
      if (client.buf.length < offset + maskLen + payloadLen) return;

      const mask = masked ? client.buf.subarray(offset, offset + 4) : null;
      offset += maskLen;
      const payload = Buffer.from(client.buf.subarray(offset, offset + payloadLen));
      const rem = offset + payloadLen;
      client.buf = rem >= client.buf.length ? Buffer.alloc(0) : Buffer.from(client.buf.subarray(rem));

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

      if (opcode === 0x1 || opcode === 0x2) {
        if (fin) {
          client.fragOpcode = 0;
          client.fragChunks = [];
          client.fragSize = 0;
          if (opcode === 0x1) hub.onMessage(client, payload.toString('utf8'));
        } else {
          client.fragOpcode = opcode;
          client.fragChunks = [payload];
          client.fragSize = payload.length;
        }
      } else if (opcode === 0x0) {
        if (!client.fragOpcode) continue;
        client.fragChunks.push(payload);
        client.fragSize += payload.length;
        if (client.fragSize > 524288) {
          socket.destroy();
          cleanup();
          return;
        }
        if (fin) {
          const full = Buffer.concat(client.fragChunks);
          const op = client.fragOpcode;
          client.fragOpcode = 0;
          client.fragChunks = [];
          client.fragSize = 0;
          if (op === 0x1) hub.onMessage(client, full.toString('utf8'));
        }
      }
    }
  });

  if (head && head.length) {
    socket.emit('data', head);
  }
  socket.on('end', () => {
    try { socket.end(); } catch (_) {}
    cleanup();
  });
  socket.on('close', cleanup);
  socket.on('error', cleanup);
}

// Only the game client is public. Server code, package files, git metadata and data/ (accounts) are never served.
const STATIC_ALLOW_RE = /^\/(?:index\.html|studio\.html|manifest\.json|(?:assets|js|css|topics)\/.+)$/;
const GZIP_EXTS = new Set(['.html', '.js', '.css', '.json', '.svg']);
const gzipCache = new Map();

function serveStatic(req, res) {
  const urlPath = (req.url || '/').split('?')[0];
  let relPath;
  try {
    relPath = decodeURIComponent(urlPath);
  } catch (_) {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  if (relPath === '/studio/') {
    res.writeHead(302, { Location: '/studio' });
    res.end();
    return;
  }
  if (relPath === '/' || relPath === '') relPath = '/index.html';
  else if (relPath === '/studio') relPath = '/studio.html';
  if (!STATIC_ALLOW_RE.test(relPath) || relPath.includes('\0') || relPath.split('/').some(seg => seg.startsWith('.'))) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const absPath = path.resolve(ROOT_DIR, '.' + relPath);
  if (absPath !== ROOT_DIR && !absPath.startsWith(ROOT_DIR + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  const sendFile = (filePath, stat) => {
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    const isMedia = ext === '.mp3' || ext === '.png' || ext === '.jpg' || ext === '.jpeg' || ext === '.webp' || ext === '.wav';
    // Media: reuse instantly for 24h, then serve the cached copy while revalidating for 7d (304 = ~0 bytes).
    // Code/HTML: always revalidate so updates appear on the next load, but unchanged files cost only a 304.
    const cacheHeader = isMedia ? 'public, max-age=86400, stale-while-revalidate=604800' : 'no-cache';
    const size = stat.size;
    const range = req.headers.range;
    const etag = `W/"${size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
    const baseHeaders = {
      'Content-Type': mime,
      'Cache-Control': cacheHeader,
      ETag: etag,
      'Last-Modified': stat.mtime.toUTCString()
    };
    if (GZIP_EXTS.has(ext)) baseHeaders.Vary = 'Accept-Encoding';

    const inm = String(req.headers['if-none-match'] || '');
    if (inm && inm.split(',').some(tag => tag.trim() === etag)) {
      res.writeHead(304, { ETag: etag, 'Cache-Control': cacheHeader, 'Last-Modified': baseHeaders['Last-Modified'] });
      res.end();
      return;
    }

    const acceptsGzip = /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));
    if (!range && acceptsGzip && GZIP_EXTS.has(ext)) {
      const sendGz = gz => {
        res.writeHead(200, { ...baseHeaders, 'Content-Encoding': 'gzip', 'Content-Length': gz.length });
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        res.end(gz);
      };
      const cached = gzipCache.get(filePath);
      if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === size) {
        sendGz(cached.buf);
        return;
      }
      fs.readFile(filePath, (rErr, raw) => {
        if (rErr) {
          res.writeHead(500);
          res.end('Read error');
          return;
        }
        zlib.gzip(raw, { level: 6 }, (zErr, gz) => {
          if (zErr) {
            res.writeHead(200, { ...baseHeaders, 'Content-Length': raw.length });
            res.end(req.method === 'HEAD' ? undefined : raw);
            return;
          }
          gzipCache.set(filePath, { mtimeMs: stat.mtimeMs, size, buf: gz });
          sendGz(gz);
        });
      });
      return;
    }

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
        ...baseHeaders,
        'Content-Length': end - start + 1,
        'Content-Range': `bytes ${start}-${end}/${size}`,
        'Accept-Ranges': 'bytes'
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      ...baseHeaders,
      'Content-Length': size,
      'Accept-Ranges': 'bytes'
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  };

  fs.stat(absPath, (err, stat) => {
    if (!err && stat.isFile()) {
      sendFile(absPath, stat);
      return;
    }
    if (relPath.startsWith('/assets/') && /\.(png|jpe?g)$/i.test(absPath)) {
      const webpPath = absPath.replace(/\.(png|jpe?g)$/i, '.webp');
      fs.stat(webpPath, (wErr, wStat) => {
        if (!wErr && wStat.isFile()) {
          sendFile(webpPath, wStat);
          return;
        }
        res.writeHead(404);
        res.end('Not found');
      });
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });
}

function isAuthorizedTeacherReq(req) {
  const qStr = (req.url || '').split('?')[1] || '';
  const qTok = new URLSearchParams(qStr).get('token') || '';
  const hTok = String(req.headers['x-teacher-token'] || '');
  const hPin = String(req.headers['x-teacher-pin'] || '');
  return hub.isValidTeacherToken(qTok || hTok) || hub.isValidTeacherPin(hPin);
}

const CANONICAL_REDIRECT_URL = String(
  process.env.CANONICAL_REDIRECT_URL ||
  (process.env.RENDER === 'true' ? 'https://j1-quiz-fighter.reneteacher.workers.dev' : '')
).replace(/\/+$/, '');

function sendCanonicalRedirectPage(res) {
  const targetJson = JSON.stringify(CANONICAL_REDIRECT_URL);
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Quiz Fighter — Moved to Faster Arena</title>
  <meta http-equiv="refresh" content="1;url=${CANONICAL_REDIRECT_URL}/?moved=1">
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#070b18;color:#f8fafc;font-family:system-ui,-apple-system,sans-serif;text-align:center;padding:24px;}
    .card{max-width:420px;background:rgba(15,23,42,.95);border:2px solid #38bdf8;border-radius:18px;padding:28px 24px;box-shadow:0 0 36px rgba(56,189,248,.28);}
    h1{margin:0 0 10px;font-size:22px;color:#fde047;}
    p{margin:0 0 18px;font-size:14px;color:#cbd5e1;line-height:1.5;}
    a{display:inline-block;padding:12px 22px;border-radius:10px;background:linear-gradient(90deg,#f59e0b,#ef4444);color:#fff;font-weight:900;text-decoration:none;}
  </style>
</head>
<body>
  <div class="card">
    <h1>⚡ Quiz Fighter Upgraded!</h1>
    <p>Taking you to our new ultra-fast permanent arena — all your coins, skins, pets, story &amp; friends are already there!</p>
    <a id="goLink" href="${CANONICAL_REDIRECT_URL}/?moved=1">PLAY NOW →</a>
  </div>
  <script>
    (function () {
      var target = ${targetJson};
      var u = '';
      try {
        var saved = JSON.parse(localStorage.getItem('qf_local_account_v1') || 'null');
        if (saved && typeof saved.username === 'string') u = saved.username.trim().slice(0, 20);
      } catch (e) {}
      var dest = target + '/?moved=1' + (u ? '&u=' + encodeURIComponent(u) : '');
      var link = document.getElementById('goLink');
      if (link) link.href = dest;
      window.location.replace(dest);
    })();
  </script>
</body>
</html>`;
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(html);
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify(hub.getHealthPayload()));
    return;
  }
  if (urlPath === '/api/backup.json') {
    if (!isAuthorizedTeacherReq(req)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end('403 Forbidden: Teacher login required to export backup JSON.');
      return;
    }
    const payload = hub.getBackupPayload();
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="quiz-fighter-backup.json"',
      'Cache-Control': 'no-cache'
    });
    res.end(JSON.stringify(payload, null, 2));
    return;
  }
  if (urlPath === '/api/import-backup') {
    if (req.method !== 'POST') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end('Method Not Allowed: use POST.');
      return;
    }
    if (!isAuthorizedTeacherReq(req)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end('403 Forbidden: Teacher login or PIN required to import backup JSON.');
      return;
    }
    const MAX_BYTES = 10 * 1024 * 1024;
    const chunks = [];
    let totalBytes = 0;
    let aborted = false;
    req.on('data', chunk => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_BYTES) {
        aborted = true;
        res.writeHead(413, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify({ ok: false, error: 'Payload too large (max 10 MB).' }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (aborted) return;
      let parsed;
      try {
        parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch (_) {
        res.writeHead(400, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify({ ok: false, error: 'Malformed JSON body.' }));
        return;
      }
      const qStr = (req.url || '').split('?')[1] || '';
      const mergeMode = new URLSearchParams(qStr).get('merge') === '1';
      const result = hub.importBackup(parsed, { mergeMode });
      res.writeHead(result.ok ? 200 : 400, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify(result));
    });
    return;
  }
  if (urlPath === '/api/leaderboard.csv') {
    const qStr = (req.url || '').split('?')[1] || '';
    const qTok = new URLSearchParams(qStr).get('token') || '';
    const hTok = String(req.headers['x-teacher-token'] || '');
    if (!hub.isValidTeacherToken(qTok || hTok)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end('403 Forbidden: Teacher login required to download Hall of Fame CSV.');
      return;
    }
    const csv = hub.buildLeaderboardCsv();
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="quiz-fighter-hall-of-fame.csv"',
      'Cache-Control': 'no-cache'
    });
    res.end(csv);
    return;
  }
  if (urlPath === '/api/students-report.csv') {
    const qStr = (req.url || '').split('?')[1] || '';
    const qTok = new URLSearchParams(qStr).get('token') || '';
    const hTok = String(req.headers['x-teacher-token'] || '');
    if (!hub.isValidTeacherToken(qTok || hTok)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end('403 Forbidden: Teacher login required to download Student Diagnostic CSV.');
      return;
    }
    const csv = hub.buildStudentsReportCsv();
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="j1_students_diagnostic_report.csv"',
      'Cache-Control': 'no-cache'
    });
    res.end(csv);
    return;
  }
  if (CANONICAL_REDIRECT_URL) {
    if (urlPath === '/' || urlPath === '/index.html') {
      sendCanonicalRedirectPage(res);
      return;
    }
    res.writeHead(302, { Location: CANONICAL_REDIRECT_URL + (req.url || '/'), 'Cache-Control': 'no-store' });
    res.end();
    return;
  }
  serveStatic(req, res);
});

server.on('upgrade', (req, socket, head) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/ws') {
    if (CANONICAL_REDIRECT_URL) {
      try {
        socket.end('HTTP/1.1 426 Upgrade Required\r\nConnection: close\r\nContent-Type: text/plain\r\n\r\nMoved permanently to ' + CANONICAL_REDIRECT_URL + '\n');
      } catch (_) {
        socket.destroy();
      }
      return;
    }
    attachWebSocket(req, socket, head);
  } else {
    socket.destroy();
  }
});

loadCloudStateAsync().finally(() => {
  server.listen(PORT, HOST, () => {
    console.log(`QUIZ_FIGHTER_SERVER_READY host=${HOST} port=${PORT} storage=${getStorageMode()}`);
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
});
