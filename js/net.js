// Real-Time WebSocket Client for Online & Local Wi-Fi Live Versus (Offline file:// safe)
window.QF = window.QF || {};

QF.Net = (() => {
  let ws = null;
  let status = 'disconnected'; // disconnected | connecting | lobby | waiting | matched
  let role = null;             // 'host' (side 0) | 'guest' (side 1) | null
  let roomCode = '';
  let onlineCount = 0;
  let peerName = '';
  let localName = 'STUDENT';
  let pendingQueue = [];
  let listeners = [];

  function isServerAvailable() {
    if (typeof window === 'undefined' || !window.location) return false;
    return window.location.protocol !== 'file:' && Boolean(window.location.host);
  }

  function buildWsUrl() {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return proto + '//' + window.location.host + '/ws';
  }

  function emit(evt) {
    listeners.forEach(fn => {
      try { fn(evt); } catch (_) {}
    });
  }

  function onEvent(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  function rawSend(obj) {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(obj));
      return true;
    }
    pendingQueue.push(obj);
    connect();
    return false;
  }

  function connect() {
    if (!isServerAvailable()) {
      status = 'disconnected';
      emit({ t: 'unavailable', message: 'Open via the online link or local server to play live versus.' });
      return false;
    }
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return true;

    status = 'connecting';
    emit({ t: 'status', status });

    try {
      ws = new WebSocket(buildWsUrl());
    } catch (_) {
      status = 'disconnected';
      emit({ t: 'err', message: 'Could not connect to live server.' });
      return false;
    }

    ws.onopen = () => {
      status = 'lobby';
      emit({ t: 'status', status, online: onlineCount });
      while (pendingQueue.length && ws && ws.readyState === 1) {
        ws.send(JSON.stringify(pendingQueue.shift()));
      }
    };

    ws.onmessage = e => {
      let msg;
      try { msg = JSON.parse(e.data); } catch (_) { return; }
      if (!msg || !msg.t) return;

      if (typeof msg.online === 'number') onlineCount = msg.online;

      if (msg.t === 'welcome' || msg.t === 'stats' || msg.t === 'pong') {
        emit({ t: 'stats', online: onlineCount });
        return;
      }

      if (msg.t === 'room_created') {
        role = 'host';
        roomCode = msg.code || '';
        status = 'waiting';
        emit({ t: 'room_created', code: roomCode, side: 0, online: onlineCount });
        return;
      }

      if (msg.t === 'queued') {
        role = null;
        roomCode = '';
        status = 'waiting';
        emit({ t: 'queued', online: onlineCount });
        return;
      }

      if (msg.t === 'room_ready') {
        role = msg.side === 1 ? 'guest' : 'host';
        roomCode = msg.code || '';
        status = 'matched';
        peerName = role === 'host' ? (msg.guestName || 'RIVAL') : (msg.hostName || 'RIVAL');
        emit({
          t: 'room_ready',
          code: roomCode,
          side: role === 'guest' ? 1 : 0,
          hostName: msg.hostName || 'PLAYER 1',
          guestName: msg.guestName || 'PLAYER 2',
          teamMode: msg.teamMode || '1v1',
          quick: Boolean(msg.quick)
        });
        return;
      }

      if (msg.t === 'peer_left') {
        const prevRole = role;
        role = null;
        roomCode = '';
        status = 'lobby';
        emit({ t: 'peer_left', prevRole });
        return;
      }

      if (msg.t === 'left') {
        role = null;
        roomCode = '';
        status = 'lobby';
        emit({ t: 'left', online: onlineCount });
        return;
      }

      if (msg.t === 'err') {
        emit({ t: 'err', message: msg.message || 'Connection error.' });
        return;
      }

      if (msg.t === 'relay') {
        emit({ t: 'relay', from: msg.from, data: msg.data });
      }
    };

    ws.onclose = () => {
      const wasMatched = status === 'matched';
      ws = null;
      role = null;
      roomCode = '';
      status = 'disconnected';
      pendingQueue = [];
      emit({ t: 'disconnected', wasMatched });
    };

    ws.onerror = () => {
      emit({ t: 'err', message: 'Live server unreachable right now.' });
    };
    return true;
  }

  function createRoom(name, teamMode) {
    localName = String(name || 'PLAYER 1').trim().toUpperCase().slice(0, 16) || 'PLAYER 1';
    rawSend({ t: 'create_room', name: localName, teamMode: teamMode || '1v1' });
  }

  function joinRoom(code, name) {
    const clean = String(code || '').trim().toUpperCase().slice(0, 6);
    if (!clean) {
      emit({ t: 'err', message: 'Please enter a 4-letter room code.' });
      return;
    }
    localName = String(name || 'PLAYER 2').trim().toUpperCase().slice(0, 16) || 'PLAYER 2';
    rawSend({ t: 'join_room', code: clean, name: localName });
  }

  function quickMatch(name, teamMode) {
    localName = String(name || 'FIGHTER').trim().toUpperCase().slice(0, 16) || 'FIGHTER';
    rawSend({ t: 'quick_match', name: localName, teamMode: teamMode || '1v1' });
  }

  function leaveRoom() {
    role = null;
    roomCode = '';
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ t: 'leave_room' }));
      status = 'lobby';
    } else {
      status = 'disconnected';
    }
  }

  function sendRelay(data) {
    if (!ws || ws.readyState !== 1 || !roomCode) return false;
    ws.send(JSON.stringify({ t: 'relay', data }));
    return true;
  }

  function sendAction(actionType, payload) {
    return sendRelay({ ev: 'action', actionType, payload: payload || {} });
  }

  function getInviteUrl() {
    if (!isServerAvailable() || !roomCode) return '';
    return window.location.origin + window.location.pathname + '?room=' + encodeURIComponent(roomCode);
  }

  function parseRoomFromQuery() {
    if (typeof window === 'undefined' || !window.location || !window.location.search) return '';
    const params = new URLSearchParams(window.location.search);
    return String(params.get('room') || '').trim().toUpperCase().slice(0, 6);
  }

  return {
    isServerAvailable,
    isOnline: () => status === 'matched' && (role === 'host' || role === 'guest'),
    isHost: () => status === 'matched' && role === 'host',
    isGuest: () => status === 'matched' && role === 'guest',
    getSide: () => (role === 'guest' ? 1 : 0),
    getStatus: () => status,
    getRoomCode: () => roomCode,
    getOnlineCount: () => onlineCount,
    getPeerName: () => peerName,
    connect,
    createRoom,
    joinRoom,
    quickMatch,
    leaveRoom,
    sendRelay,
    sendAction,
    getInviteUrl,
    parseRoomFromQuery,
    onEvent
  };
})();
