// Zero-dependency HTTP + Range + RFC6455 WebSocket server for Local Wi-Fi & Online Play
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const ROOT_DIR = __dirname;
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

  if (msg.t === 'create_room') {
    detachFromRoom(client, true);
    client.playerName = cleanName(msg.name, 'PLAYER 1');
    client.teamMode = msg.teamMode === '3v3' ? '3v3' : msg.teamMode === '2v2' ? '2v2' : '1v1';
    const code = makeRoomCode();
    client.roomCode = code;
    client.side = 0;
    rooms.set(code, {
      code,
      host: client,
      guest: null,
      teamMode: client.teamMode,
      createdAt: Date.now()
    });
    sendJson(client, { t: 'room_created', code, side: 0, online: clients.size });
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
      quick: false
    });
    sendJson(client, {
      t: 'room_ready',
      code,
      side: 1,
      hostName: room.host.playerName,
      guestName: client.playerName,
      teamMode: room.teamMode,
      quick: false
    });
    return;
  }

  if (msg.t === 'quick_match') {
    detachFromRoom(client, true);
    client.playerName = cleanName(msg.name, 'FIGHTER');
    client.teamMode = msg.teamMode === '3v3' ? '3v3' : msg.teamMode === '2v2' ? '2v2' : '1v1';

    let matchIdx = quickQueue.findIndex(c => c !== client && !c.closed && c.teamMode === client.teamMode);
    if (matchIdx === -1) {
      matchIdx = quickQueue.findIndex(c => c !== client && !c.closed);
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
      teamMode: host.teamMode,
      createdAt: Date.now()
    });

    sendJson(host, {
      t: 'room_ready',
      code,
      side: 0,
      hostName: host.playerName,
      guestName: client.playerName,
      teamMode: host.teamMode,
      quick: true
    });
    sendJson(client, {
      t: 'room_ready',
      code,
      side: 1,
      hostName: host.playerName,
      guestName: client.playerName,
      teamMode: host.teamMode,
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
    res.end(JSON.stringify({ ok: true, online: clients.size, rooms: rooms.size }));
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
