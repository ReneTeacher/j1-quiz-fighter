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
  const LB_CACHE_KEY = 'qf_leaderboard_v1';

  function getEmptyClasses() {
    const sc = (window.QF && window.QF.SCHOOL_CLASSES) || {
      original: ['Junior 1A', 'Junior 1B', 'Junior 1C', 'Junior 1D'],
      streaming: ['J1 Class 1', 'J1 Class 2', 'J1 Class 3', 'J1 Class 4']
    };
    const mk = name => ({ className: name, totalPoints: 0, totalWins: 0, bossClears: 0, playerCount: 0, avgAccuracy: 0 });
    return { original: sc.original.map(mk), streaming: sc.streaming.map(mk) };
  }

  function loadLocalLeaderboard() {
    try {
      const raw = window.localStorage && window.localStorage.getItem(LB_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.classes && Array.isArray(parsed.players)) return parsed;
      }
    } catch (_) {}
    return { classes: getEmptyClasses(), players: [], totalMatches: 0, updatedAt: Date.now() };
  }

  function saveLocalLeaderboard(data) {
    if (!data || !data.classes || !Array.isArray(data.players)) return;
    try {
      if (window.localStorage) window.localStorage.setItem(LB_CACHE_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function mergeLocalScore(entry) {
    const data = loadLocalLeaderboard();
    const sc = (window.QF && window.QF.SCHOOL_CLASSES) || {
      original: ['Junior 1A', 'Junior 1B', 'Junior 1C', 'Junior 1D'],
      streaming: ['J1 Class 1', 'J1 Class 2', 'J1 Class 3', 'J1 Class 4']
    };
    const allCls = [...sc.original, ...sc.streaming];
    const name = String(entry.name || 'HERO').trim().slice(0, 20) || 'HERO';
    const className = allCls.includes(entry.className) ? entry.className : 'Junior 1A';
    const pts = Math.max(0, Math.round(Number(entry.points) || 0));
    const wins = Number(entry.wins) ? 1 : 0;
    const bossCleared = Number(entry.bossCleared) ? 1 : 0;
    const correct = Math.max(0, Math.round(Number(entry.correct) || 0));
    const total = Math.max(1, Math.round(Number(entry.total) || 1));
    const acc = Math.round((correct / total) * 100);
    const bestCombo = Math.max(0, Math.round(Number(entry.bestCombo) || 0));

    let existing = data.players.find(p => p.name.toLowerCase() === name.toLowerCase() && p.className === className);
    if (!existing) {
      existing = {
        name,
        className,
        fighterId: entry.fighterId || 'elon',
        fighterShort: entry.fighterShort || 'ELON',
        points: 0,
        wins: 0,
        matches: 0,
        bestCombo: 0,
        bossClears: 0,
        accuracy: acc
      };
      data.players.push(existing);
    }
    existing.fighterId = entry.fighterId || existing.fighterId;
    existing.fighterShort = entry.fighterShort || existing.fighterShort;
    existing.points += pts;
    existing.wins += wins;
    existing.matches = (existing.matches || 0) + 1;
    existing.bestCombo = Math.max(existing.bestCombo || 0, bestCombo);
    existing.bossClears = (existing.bossClears || 0) + bossCleared;
    existing.accuracy = Math.round(((existing.accuracy || acc) * Math.max(0, existing.matches - 1) + acc) / existing.matches);
    data.players.sort((a, b) => (b.points - a.points) || (b.wins - a.wins));
    data.players = data.players.slice(0, 100);
    data.totalMatches = (data.totalMatches || 0) + 1;

    const updateTrack = trackList => trackList.map(c => {
      if (c.className !== className) return c;
      const members = data.players.filter(p => p.className === className);
      return {
        className,
        totalPoints: (c.totalPoints || 0) + pts,
        totalWins: (c.totalWins || 0) + wins,
        bossClears: (c.bossClears || 0) + bossCleared,
        playerCount: members.length,
        avgAccuracy: members.length ? Math.round(members.reduce((s, p) => s + (p.accuracy || 0), 0) / members.length) : acc
      };
    }).sort((a, b) => (b.totalPoints - a.totalPoints) || (b.totalWins - a.totalWins));

    data.classes.original = updateTrack(data.classes.original || getEmptyClasses().original);
    data.classes.streaming = updateTrack(data.classes.streaming || getEmptyClasses().streaming);
    saveLocalLeaderboard(data);
    return data;
  }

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

      if (msg.t === 'leaderboard') {
        if (msg.data) saveLocalLeaderboard(msg.data);
        emit({ t: 'leaderboard', data: msg.data || loadLocalLeaderboard() });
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
          bossMode: Boolean(msg.bossMode),
          bossIndex: Number(msg.bossIndex) || 0,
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

  function createRoom(name, teamMode, bossOpts) {
    localName = String(name || 'PLAYER 1').trim().toUpperCase().slice(0, 16) || 'PLAYER 1';
    const b = bossOpts || {};
    rawSend({ t: 'create_room', name: localName, teamMode: teamMode || '1v1', bossMode: Boolean(b.bossMode), bossIndex: Number(b.bossIndex) || 0 });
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

  function quickMatch(name, teamMode, bossOpts) {
    localName = String(name || 'FIGHTER').trim().toUpperCase().slice(0, 16) || 'FIGHTER';
    const b = bossOpts || {};
    rawSend({ t: 'quick_match', name: localName, teamMode: teamMode || '1v1', bossMode: Boolean(b.bossMode), bossIndex: Number(b.bossIndex) || 0 });
  }

  function submitScore(entry) {
    if (!entry) return;
    const localData = mergeLocalScore(entry);
    if (isServerAvailable()) {
      rawSend({ t: 'submit_score', entry });
    } else {
      emit({ t: 'leaderboard', data: localData });
    }
  }

  function requestLeaderboard() {
    const cached = loadLocalLeaderboard();
    emit({ t: 'leaderboard', data: cached });
    if (isServerAvailable()) {
      rawSend({ t: 'get_leaderboard' });
    }
    return cached;
  }

  function getCachedLeaderboard() {
    return loadLocalLeaderboard();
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
    submitScore,
    requestLeaderboard,
    getCachedLeaderboard,
    getInviteUrl,
    parseRoomFromQuery,
    onEvent
  };
})();
