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
  let openRooms = [];
  let teacherToken = '';
  let serverStorageMode = 'unknown';
  let authToken = '';
  let account = null;
  let friendsState = { friends: [], incoming: [], outgoing: [], onlineCount: 0, pendingCount: 0 };
  let playerSearchResults = [];
  let lastOpponentKey = '';
  let lastOpponentName = '';
  let lastMatchReward = null;
  let reconnectToken = '';
  let lastRoomCode = '';
  let lastRole = null;
  let reconnecting = false;
  let reconnectAttempts = 0;
  let reconnectTimer = null;
  let heartbeatTimer = null;
  let lastServerActivityAt = 0;
  let lastRttMs = 0;
  let lastRelayAt = 0;
  let intentionalLeave = false;
  let vaultRestoreAttempted = false;
  const LB_CACHE_KEY = 'qf_leaderboard_v1';
  const LB_BACKUP_KEY = 'qf_leaderboard_backup_v1';
  const AUTH_TOKEN_KEY = 'qf_auth_token';
  const LOCAL_ACC_KEY = 'qf_local_account_v1';
  const VAULT_KEY = 'qf_account_vault_v1';

  try {
    if (typeof localStorage !== 'undefined') {
      authToken = localStorage.getItem(AUTH_TOKEN_KEY) || '';
    }
  } catch (_) {}

  let teacherGuestDemoCode = 'J1DEMO';

  function persistAuthToken(tok, ephemeral = false) {
    authToken = String(tok || '');
    if (ephemeral) return;
    try {
      if (typeof localStorage !== 'undefined') {
        if (authToken) localStorage.setItem(AUTH_TOKEN_KEY, authToken);
        else localStorage.removeItem(AUTH_TOKEN_KEY);
      }
    } catch (_) {}
  }

  function saveLocalAccount(acc) {
    account = acc || null;
    if (acc && acc.isGuest) return;
    try {
      if (typeof localStorage !== 'undefined') {
        if (acc) localStorage.setItem(LOCAL_ACC_KEY, JSON.stringify(acc));
        else localStorage.removeItem(LOCAL_ACC_KEY);
      }
    } catch (_) {}
  }

  function loadLocalAccountFallback() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(LOCAL_ACC_KEY);
        if (raw) return JSON.parse(raw);
      }
    } catch (_) {}
    return null;
  }

  function saveAccountVault(vault) {
    if (!vault || typeof vault !== 'object' || !vault.sig || !vault.u) return;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(VAULT_KEY, JSON.stringify(vault));
      }
    } catch (_) {}
  }

  function loadAccountVault() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(VAULT_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.v === 1 && parsed.u && parsed.sig) return parsed;
        }
      }
    } catch (_) {}
    return null;
  }

  function clearAccountVault() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(VAULT_KEY);
      }
    } catch (_) {}
  }

  function saveLeaderboardBackup(data) {
    if (!data || !Array.isArray(data.players) || !data.players.length) return;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(LB_BACKUP_KEY, JSON.stringify(data));
      }
    } catch (_) {}
  }

  function loadLeaderboardBackup() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(LB_BACKUP_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.players) && parsed.players.length) return parsed;
        }
      }
    } catch (_) {}
    return null;
  }

  function getSchoolDateLocal() {
    const ms = Date.now() + 8 * 3600 * 1000;
    return new Date(ms).toISOString().slice(0, 10);
  }

  function hasUnclaimedRewards() {
    if (!account) return false;
    if (account.canClaimDaily) return true;
    const prog = (window.QF && window.QF.PROGRESSION) || {};
    const defs = prog.DAILY_MISSIONS || [];
    const ms = account.missions || {};
    if (defs.some(d => ms[d.id] && !ms[d.id].claimed && (ms[d.id].progress || 0) >= d.target)) return true;
    if (!account.isTeacher) {
      const owned = Array.isArray(account.ownedItems) ? account.ownedItems : [];
      const heroUnlocks = prog.HERO_UNLOCKS || [];
      const bossClears = Math.max(0, Number(account.stats && account.stats.bossClears) || 0);
      const correctTotal = Math.max(0, Number(account.stats && account.stats.correct) || 0);
      const hq = account.heroQuizzes || {};
      const heroReady = heroUnlocks.some(u => {
        if (!u || owned.includes(u.itemId)) return false;
        if (u.mode === 'boss_raid') return bossClears >= Math.max(1, Number(u.bossClearsTarget) || 1);
        const passed = Boolean(hq[u.fighterId] && hq[u.fighterId].passed);
        return correctTotal >= Math.max(1, Number(u.grammarTarget) || 10) && passed;
      });
      if (heroReady) return true;
    }
    return false;
  }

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

  function sanitizeName(raw, fallback = 'HERO', maxLen = 20) {
    const cleaned = String(raw || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned || !/[a-z0-9]/i.test(cleaned) || isUnsafeName(cleaned)) return fallback;
    return cleaned.slice(0, maxLen) || fallback;
  }

  function buildLocalAnalyticsList(map) {
    if (!map || typeof map !== 'object') return [];
    return Object.entries(map)
      .map(([part, v]) => {
        const total = Math.max(0, Number(v && v.total) || 0);
        const correct = Math.max(0, Math.min(total, Number(v && v.correct) || 0));
        return { part, correct, total, accuracy: total > 0 ? Math.round((correct / total) * 100) : 0 };
      })
      .filter(item => item.total > 0)
      .sort((a, b) => (a.accuracy - b.accuracy) || (b.total - a.total) || a.part.localeCompare(b.part));
  }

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
    return { classes: getEmptyClasses(), players: [], analytics: { all: [], byClass: {} }, totalMatches: 0, updatedAt: Date.now() };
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
    const name = sanitizeName(entry.name, 'HERO', 20);
    const className = sc.original.includes(entry.className) ? entry.className : 'Junior 1A';
    const streamClass = sc.streaming.includes(entry.streamClass)
      ? entry.streamClass
      : (sc.streaming.includes(entry.className) ? entry.className : 'J1 Class 1');
    const cNoRaw = String(entry.classNo || '').trim();
    const classNo = (/^\d{1,2}$/.test(cNoRaw) && Number(cNoRaw) >= 1 && Number(cNoRaw) <= 38) ? String(Number(cNoRaw)) : '';
    const pts = Math.max(0, Math.round(Number(entry.points) || 0));
    const wins = Number(entry.wins) ? 1 : 0;
    const bossCleared = Number(entry.bossCleared) ? 1 : 0;
    const correct = Math.max(0, Math.round(Number(entry.correct) || 0));
    const total = Math.max(1, Math.round(Number(entry.total) || 1));
    const acc = Math.round((correct / total) * 100);
    const bestCombo = Math.max(0, Math.round(Number(entry.bestCombo) || 0));

    let existing = data.players.find(p => p.name.toLowerCase() === name.toLowerCase() && p.className === className && (p.streamClass || 'J1 Class 1') === streamClass && (p.classNo || '') === classNo);
    if (!existing) {
      existing = {
        key: classNo ? `${name.toLowerCase()}|${className}|${streamClass}|${classNo}` : `${name.toLowerCase()}|${className}|${streamClass}`,
        name,
        classNo,
        className,
        streamClass,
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
      if (c.className !== className && c.className !== streamClass) return c;
      const members = data.players.filter(p => p.className === c.className || p.streamClass === c.className);
      return {
        className: c.className,
        totalPoints: (c.totalPoints || 0) + pts,
        totalWins: (c.totalWins || 0) + wins,
        bossClears: (c.bossClears || 0) + bossCleared,
        playerCount: members.length,
        avgAccuracy: members.length ? Math.round(members.reduce((s, p) => s + (p.accuracy || 0), 0) / members.length) : acc
      };
    }).sort((a, b) => (b.totalPoints - a.totalPoints) || (b.totalWins - a.totalWins));

    data.classes.original = updateTrack(data.classes.original || getEmptyClasses().original);
    data.classes.streaming = updateTrack(data.classes.streaming || getEmptyClasses().streaming);

    if (entry.partStats && typeof entry.partStats === 'object') {
      const psRaw = data.partStatsRaw || { all: {}, byClass: {} };
      psRaw.all = psRaw.all || {};
      psRaw.byClass = psRaw.byClass || {};
      psRaw.byClass[className] = psRaw.byClass[className] || {};
      psRaw.byClass[streamClass] = psRaw.byClass[streamClass] || {};
      for (const [k, v] of Object.entries(entry.partStats)) {
        const code = String(k || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
        if (!code || !v || typeof v !== 'object') continue;
        const tot = Math.max(0, Math.min(100, Math.round(Number(v.total) || 0)));
        const cor = Math.max(0, Math.min(tot, Math.round(Number(v.correct) || 0)));
        if (tot <= 0) continue;
        psRaw.all[code] = { correct: ((psRaw.all[code] && psRaw.all[code].correct) || 0) + cor, total: ((psRaw.all[code] && psRaw.all[code].total) || 0) + tot };
        psRaw.byClass[className][code] = { correct: ((psRaw.byClass[className][code] && psRaw.byClass[className][code].correct) || 0) + cor, total: ((psRaw.byClass[className][code] && psRaw.byClass[className][code].total) || 0) + tot };
        psRaw.byClass[streamClass][code] = { correct: ((psRaw.byClass[streamClass][code] && psRaw.byClass[streamClass][code].correct) || 0) + cor, total: ((psRaw.byClass[streamClass][code] && psRaw.byClass[streamClass][code].total) || 0) + tot };
      }
      data.partStatsRaw = psRaw;
      const byClass = {};
      allCls.forEach(c => { byClass[c] = buildLocalAnalyticsList(psRaw.byClass[c]); });
      const partSet = new Set();
      allCls.forEach(c => Object.keys(psRaw.byClass[c] || {}).forEach(p => partSet.add(p)));
      const partsSorted = Array.from(partSet).sort();
      const buildRows = clsList => partsSorted.map(part => {
        const cells = {};
        clsList.forEach(c => {
          const st = psRaw.byClass[c] && psRaw.byClass[c][part];
          cells[c] = (st && st.total > 0) ? Math.round((Math.min(st.total, st.correct || 0) / st.total) * 100) : null;
        });
        return { part, cells };
      });
      data.analytics = {
        all: buildLocalAnalyticsList(psRaw.all),
        byClass,
        topMissed: (data.analytics && data.analytics.topMissed) || [],
        topMissedByClass: (data.analytics && data.analytics.topMissedByClass) || {},
        matrix: { parts: partsSorted, original: buildRows(sc.original), streaming: buildRows(sc.streaming) }
      };
    }
    if (Array.isArray(entry.questionStats) && entry.questionStats.length) {
      const qsRaw = data.questionStatsRaw || {};
      entry.questionStats.forEach(q => {
        const qKey = String((q && (q.id || q.prompt)) || '').slice(0, 80);
        if (!qKey || !q.prompt) return;
        const tot = Math.max(0, Math.round(Number(q.total) || 0));
        const wr = Math.max(0, Math.min(tot, Math.round(Number(q.wrong) || 0)));
        if (tot <= 0) return;
        const cur = qsRaw[qKey] || { key: qKey, id: q.id || '', part: q.part || '', pageTag: q.pageTag || '', prompt: q.prompt, correctText: q.correctText || '', wrong: 0, total: 0, byClass: {}, rawQuestion: q.rawQuestion || null };
        cur.wrong += wr;
        cur.total += tot;
        if (!cur.rawQuestion && q.rawQuestion) cur.rawQuestion = q.rawQuestion;
        [className, streamClass].forEach((c, idx, arr) => {
          if (idx > 0 && c === arr[0]) return;
          const cc = cur.byClass[c] || { wrong: 0, total: 0 };
          cc.wrong += wr;
          cc.total += tot;
          cur.byClass[c] = cc;
        });
        qsRaw[qKey] = cur;
      });
      data.questionStatsRaw = qsRaw;
      const toMissed = (clsF) => Object.values(qsRaw).map(q => {
        const src = clsF === 'all' ? q : (q.byClass && q.byClass[clsF]);
        if (!src || !src.wrong) return null;
        return { key: q.key, id: q.id, part: q.part, pageTag: q.pageTag, prompt: q.prompt, correctText: q.correctText, wrong: src.wrong, total: src.total, missRate: Math.round((src.wrong / Math.max(1, src.total)) * 100), rawQuestion: q.rawQuestion || null };
      }).filter(Boolean).sort((a, b) => (b.wrong - a.wrong) || (b.missRate - a.missRate)).slice(0, 15);
      data.analytics = data.analytics || { all: [], byClass: {} };
      data.analytics.topMissed = toMissed('all');
      data.analytics.topMissedByClass = {};
      allCls.forEach(c => { data.analytics.topMissedByClass[c] = toMissed(c); });
    }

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
      try { fn(evt); } catch (err) {
        if (typeof console !== 'undefined' && console.error) {
          console.error('[QF.Net] listener error:', evt && evt.t, err);
        }
      }
    });
  }

  function stopHeartbeat() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  }

  function startHeartbeat() {
    stopHeartbeat();
    lastServerActivityAt = Date.now();
    let tickCount = 0;
    heartbeatTimer = setInterval(() => {
      if (!ws || ws.readyState !== 1) return;
      tickCount += 1;
      const inActiveMatch = status === 'matched' || reconnecting;
      const staleLimitMs = inActiveMatch ? 14000 : 26000;
      if (Date.now() - lastServerActivityAt > staleLimitMs) {
        try { ws.close(); } catch (_) {}
        return;
      }
      if (!inActiveMatch && (tickCount % 2) === 1) return;
      try {
        // Idle lobby sends a static string so Cloudflare DO auto-responds without waking from hibernation.
        ws.send(inActiveMatch ? JSON.stringify({ t: 'ping', ts: Date.now() }) : '{"t":"ping"}');
      } catch (_) {}
    }, 5000);
  }

  function clearReconnectState() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    reconnectToken = '';
    lastRoomCode = '';
    lastRole = null;
    reconnecting = false;
    reconnectAttempts = 0;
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
      const wasReconnecting = reconnecting && Boolean(lastRoomCode && reconnectToken);
      status = wasReconnecting ? 'reconnecting' : 'lobby';
      vaultRestoreAttempted = false;
      startHeartbeat();
      emit({ t: 'status', status, online: onlineCount });
      const hasPendingAuth = pendingQueue.some(m => m && (m.t === 'auth_login' || m.t === 'auth_register' || m.t === 'auth_resume' || m.t === 'auth_restore_vault' || m.t === 'auth_restore_legacy' || m.t === 'auth_guest_demo'));
      if (authToken && !hasPendingAuth) {
        ws.send(JSON.stringify({ t: 'auth_resume', token: authToken }));
      } else if (!authToken && !hasPendingAuth) {
        const v = loadAccountVault();
        if (v) {
          vaultRestoreAttempted = true;
          ws.send(JSON.stringify({ t: 'auth_restore_vault', vault: v }));
        }
      }
      if (wasReconnecting) {
        ws.send(JSON.stringify({ t: 'rejoin_room', code: lastRoomCode, reconnectToken }));
      }
      while (pendingQueue.length && ws && ws.readyState === 1) {
        ws.send(JSON.stringify(pendingQueue.shift()));
      }
    };

    ws.onmessage = e => {
      lastServerActivityAt = Date.now();
      let msg;
      try { msg = JSON.parse(e.data); } catch (_) { return; }
      if (!msg || !msg.t) return;

      if (typeof msg.online === 'number') onlineCount = msg.online;

      if (msg.t === 'pong') {
        if (typeof msg.ts === 'number' && msg.ts > 0) {
          lastRttMs = Math.max(1, Math.min(9999, Date.now() - msg.ts));
        }
        emit({ t: 'stats', online: onlineCount, rtt: lastRttMs });
        return;
      }

      if (msg.t === 'welcome' || msg.t === 'stats') {
        emit({ t: 'stats', online: onlineCount, rtt: lastRttMs });
        return;
      }

      if (msg.t === 'room_created') {
        intentionalLeave = false;
        reconnecting = false;
        reconnectAttempts = 0;
        role = 'host';
        roomCode = msg.code || '';
        lastRole = 'host';
        lastRoomCode = roomCode;
        reconnectToken = msg.reconnectToken || reconnectToken;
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
        const cached = loadLocalLeaderboard();
        const incoming = msg.data;
        const incomingEmpty = !incoming || !Array.isArray(incoming.players) || (incoming.players.length === 0 && !(incoming.totalMatches > 0));
        const cachedNonEmpty = cached && Array.isArray(cached.players) && cached.players.length > 0;
        if (!incomingEmpty) {
          saveLocalLeaderboard(incoming);
          saveLeaderboardBackup(incoming);
          emit({ t: 'leaderboard', data: incoming });
        } else if (msg.explicitReset) {
          saveLocalLeaderboard(incoming);
          try { if (window.localStorage) window.localStorage.removeItem(LB_BACKUP_KEY); } catch (_) {}
          emit({ t: 'leaderboard', data: incoming });
        } else if (cachedNonEmpty) {
          saveLeaderboardBackup(cached);
          emit({ t: 'leaderboard', data: cached });
        } else {
          emit({ t: 'leaderboard', data: incoming || cached });
        }
        return;
      }

      if (msg.t === 'open_rooms') {
        openRooms = Array.isArray(msg.rooms) ? msg.rooms : [];
        emit({ t: 'open_rooms', rooms: openRooms.slice() });
        return;
      }

      if (msg.t === 'auth_ok') {
        vaultRestoreAttempted = false;
        const isGuestAcc = Boolean(msg.account && msg.account.isGuest);
        if (msg.account) saveLocalAccount(msg.account);
        if (msg.token) persistAuthToken(msg.token, isGuestAcc);
        if (msg.vault && !isGuestAcc) saveAccountVault(msg.vault);
        if (msg.teacherToken) teacherToken = String(msg.teacherToken);
        if (msg.guestDemoCode) teacherGuestDemoCode = String(msg.guestDemoCode);
        if (msg.storage) serverStorageMode = String(msg.storage);
        emit({ t: 'auth_ok', account, isNew: Boolean(msg.isNew), resumed: Boolean(msg.resumed), restored: Boolean(msg.restored), isGuestDemo: Boolean(msg.isGuestDemo || isGuestAcc) });
        if (msg.teacherToken) {
          emit({ t: 'teacher_auth_ok', token: teacherToken, guestDemoCode: teacherGuestDemoCode, storage: serverStorageMode });
        }
        return;
      }
      if (msg.t === 'auth_err') {
        emit({ t: 'auth_err', message: msg.message || 'Authentication failed.' });
        return;
      }
      if (msg.t === 'auth_logged_out') {
        const hadTeacherAcc = Boolean((account && account.isTeacher) || msg.teacherCleared);
        const wasGuestAcc = Boolean(account && account.isGuest);
        if (wasGuestAcc) {
          authToken = '';
          account = null;
        } else {
          persistAuthToken('');
          saveLocalAccount(null);
          clearAccountVault();
        }
        if (hadTeacherAcc) {
          teacherToken = '';
          emit({ t: 'teacher_logged_out' });
        }
        friendsState = { friends: [], incoming: [], outgoing: [], onlineCount: 0, pendingCount: 0 };
        playerSearchResults = [];
        lastOpponentKey = '';
        lastOpponentName = '';
        emit({ t: 'friends_state', data: friendsState });
        emit({ t: 'auth_logged_out' });
        return;
      }
      if (msg.t === 'auth_invalid') {
        if (!vaultRestoreAttempted) {
          const v = loadAccountVault();
          if (v && ws && ws.readyState === 1) {
            vaultRestoreAttempted = true;
            ws.send(JSON.stringify({ t: 'auth_restore_vault', vault: v }));
            return;
          }
        }
        const hadTeacherAcc = Boolean(account && account.isTeacher);
        persistAuthToken('');
        // Preserve local account backup in localStorage! Only clear live session memory.
        account = null;
        if (hadTeacherAcc) {
          teacherToken = '';
          emit({ t: 'teacher_logged_out' });
        }
        const saved = loadLocalAccountFallback();
        if (saved && !saved.isTeacher && saved.role !== 'teacher' && saved.username) {
          emit({ t: 'auth_needs_legacy_restore', savedAccount: saved });
        } else {
          emit({ t: 'auth_invalid' });
        }
        return;
      }
      if (msg.t === 'account_state') {
        if (msg.account) saveLocalAccount(msg.account);
        if (msg.vault) saveAccountVault(msg.vault);
        emit({ t: 'account_state', account, message: msg.message || '' });
        return;
      }
      if (msg.t === 'reward_claimed') {
        if (msg.account) saveLocalAccount(msg.account);
        if (msg.vault) saveAccountVault(msg.vault);
        emit({ t: 'reward_claimed', kind: msg.kind, day: msg.day, missionId: msg.missionId, heroId: msg.heroId, itemId: msg.itemId, delta: msg.delta, account });
        return;
      }
      if (msg.t === 'hero_quiz_result') {
        if (msg.account) saveLocalAccount(msg.account);
        if (msg.vault) saveAccountVault(msg.vault);
        emit({
          t: 'hero_quiz_result',
          heroId: msg.heroId,
          score: msg.score,
          total: msg.total,
          passed: Boolean(msg.passed),
          bestScore: msg.bestScore,
          correctFlags: Array.isArray(msg.correctFlags) ? msg.correctFlags : [],
          account
        });
        return;
      }
      if (msg.t === 'match_reward') {
        if (msg.account) saveLocalAccount(msg.account);
        if (msg.vault) saveAccountVault(msg.vault);
        lastMatchReward = { delta: msg.delta, account };
        emit({ t: 'match_reward', delta: msg.delta, account });
        return;
      }

      if (msg.t === 'teacher_auth_ok') {
        teacherToken = String(msg.token || '');
        if (msg.guestDemoCode) teacherGuestDemoCode = String(msg.guestDemoCode);
        if (msg.storage) serverStorageMode = String(msg.storage);
        emit({ t: 'teacher_auth_ok', token: teacherToken, guestDemoCode: teacherGuestDemoCode, storage: serverStorageMode });
        return;
      }
      if (msg.t === 'teacher_auth_err') {
        emit({ t: 'teacher_auth_err', message: msg.message || 'Incorrect Teacher PIN.' });
        return;
      }
      if (msg.t === 'teacher_logged_out') {
        teacherToken = '';
        emit({ t: 'teacher_logged_out' });
        return;
      }
      if (msg.t === 'teacher_accounts') {
        emit({ t: 'teacher_accounts', accounts: Array.isArray(msg.accounts) ? msg.accounts : [] });
        return;
      }
      if (msg.t === 'class_focus') {
        classroomFocus = msg.focus || null;
        emit({ t: 'class_focus', focus: classroomFocus });
        return;
      }
      if (msg.t === 'blitz_state') {
        liveBlitzState = msg.blitz || null;
        emit({ t: 'blitz_state', blitz: liveBlitzState });
        return;
      }
      if (msg.t === 'teacher_action_ok') {
        emit({ t: 'teacher_action_ok', message: msg.message || '' });
        return;
      }
      if (msg.t === 'vouchers_state') {
        emit({
          t: 'vouchers_state',
          vouchers: Array.isArray(msg.vouchers) ? msg.vouchers : [],
          myRedemptions: Array.isArray(msg.myRedemptions) ? msg.myRedemptions : []
        });
        return;
      }
      if (msg.t === 'voucher_redeemed') {
        emit({ t: 'voucher_redeemed', ticket: msg.ticket || null });
        return;
      }
      if (msg.t === 'teacher_vouchers') {
        emit({
          t: 'teacher_vouchers',
          vouchers: Array.isArray(msg.vouchers) ? msg.vouchers : [],
          redemptions: Array.isArray(msg.redemptions) ? msg.redemptions : []
        });
        return;
      }

      if (msg.t === 'world_boss_state') {
        if (msg.data) {
          try { if (window.localStorage) window.localStorage.setItem('qf_worldboss_v1', JSON.stringify(msg.data)); } catch (_) {}
          emit({ t: 'world_boss_state', data: msg.data });
        }
        return;
      }

      if (msg.t === 'friends_state') {
        friendsState = (msg.data && typeof msg.data === 'object')
          ? {
              friends: Array.isArray(msg.data.friends) ? msg.data.friends : [],
              incoming: Array.isArray(msg.data.incoming) ? msg.data.incoming : [],
              outgoing: Array.isArray(msg.data.outgoing) ? msg.data.outgoing : [],
              onlineCount: Number(msg.data.onlineCount) || 0,
              pendingCount: Number(msg.data.pendingCount) || 0
            }
          : { friends: [], incoming: [], outgoing: [], onlineCount: 0, pendingCount: 0 };
        emit({ t: 'friends_state', data: friendsState });
        return;
      }
      if (msg.t === 'player_search_results') {
        playerSearchResults = Array.isArray(msg.players) ? msg.players : [];
        emit({ t: 'player_search_results', players: playerSearchResults.slice() });
        return;
      }
      if (msg.t === 'friend_request_received' || msg.t === 'friend_accepted' || msg.t === 'battle_invite' || msg.t === 'invite_sent' || msg.t === 'invite_declined' || msg.t === 'invite_dismissed') {
        emit(msg);
        return;
      }

      if (msg.t === 'room_ready') {
        intentionalLeave = false;
        reconnecting = false;
        reconnectAttempts = 0;
        role = msg.side === 1 ? 'guest' : 'host';
        roomCode = msg.code || '';
        lastRole = role;
        lastRoomCode = roomCode;
        reconnectToken = msg.reconnectToken || reconnectToken;
        status = 'matched';
        peerName = role === 'host' ? (msg.guestName || 'RIVAL') : (msg.hostName || 'RIVAL');
        lastOpponentKey = String(role === 'host' ? (msg.guestAccountKey || '') : (msg.hostAccountKey || '')).trim().toLowerCase();
        lastOpponentName = peerName;
        emit({
          t: 'room_ready',
          code: roomCode,
          side: role === 'guest' ? 1 : 0,
          hostName: msg.hostName || 'PLAYER 1',
          guestName: msg.guestName || 'PLAYER 2',
          hostAccountKey: msg.hostAccountKey || '',
          guestAccountKey: msg.guestAccountKey || '',
          teamMode: msg.teamMode || '1v1',
          bossMode: Boolean(msg.bossMode),
          bossIndex: Number(msg.bossIndex) || 0,
          quick: Boolean(msg.quick)
        });
        return;
      }

      if (msg.t === 'room_rejoined') {
        intentionalLeave = false;
        reconnecting = false;
        reconnectAttempts = 0;
        if (reconnectTimer) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        role = msg.side === 1 ? 'guest' : 'host';
        roomCode = msg.code || '';
        lastRole = role;
        lastRoomCode = roomCode;
        reconnectToken = msg.reconnectToken || reconnectToken;
        status = 'matched';
        peerName = role === 'host' ? (msg.guestName || 'RIVAL') : (msg.hostName || 'RIVAL');
        emit({
          t: 'room_rejoined',
          code: roomCode,
          side: role === 'guest' ? 1 : 0,
          hostName: msg.hostName || 'PLAYER 1',
          guestName: msg.guestName || 'PLAYER 2',
          teamMode: msg.teamMode || '1v1',
          bossMode: Boolean(msg.bossMode),
          bossIndex: Number(msg.bossIndex) || 0
        });
        return;
      }

      if (msg.t === 'rejoin_failed') {
        clearReconnectState();
        role = null;
        roomCode = '';
        status = 'lobby';
        emit({ t: 'disconnected', wasMatched: true, message: msg.message || 'Match session expired.' });
        return;
      }

      if (msg.t === 'peer_reconnecting') {
        emit({ t: 'peer_reconnecting', code: msg.code, side: msg.side, graceMs: msg.graceMs || 20000 });
        return;
      }

      if (msg.t === 'peer_reconnected') {
        emit({ t: 'peer_reconnected', code: msg.code, side: msg.side });
        return;
      }

      if (msg.t === 'peer_left') {
        const prevRole = role || lastRole;
        clearReconnectState();
        role = null;
        roomCode = '';
        status = 'lobby';
        emit({ t: 'peer_left', prevRole });
        return;
      }

      if (msg.t === 'left') {
        clearReconnectState();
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
        lastRelayAt = Date.now();
        emit({ t: 'relay', from: msg.from, data: msg.data });
        return;
      }
      if (msg.t === 'pad_hosted' || msg.t === 'pad_joined' || msg.t === 'pad_join_err' ||
          msg.t === 'pad_slot_update' || msg.t === 'pad_input' || msg.t === 'pad_tv_state' ||
          msg.t === 'pad_host_closed' || msg.t === 'studio_pet_fed' ||
          msg.t === 'studio_gacha_result' || msg.t === 'studio_quiz_reward' ||
          msg.t === 'studio_lookbook') {
        emit(msg);
      }
    };

    ws.onclose = () => {
      stopHeartbeat();
      const wasMatched = status === 'matched' || reconnecting;
      ws = null;
      pendingQueue = [];
      if (wasMatched && !intentionalLeave && lastRoomCode && reconnectToken && reconnectAttempts < 8) {
        reconnecting = true;
        status = 'reconnecting';
        reconnectAttempts++;
        const waitMs = Math.min(3000, 600 + (reconnectAttempts - 1) * 450);
        emit({ t: 'reconnecting', code: lastRoomCode, role: role || lastRole, attempt: reconnectAttempts });
        if (reconnectTimer) clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          connect();
        }, waitMs);
        return;
      }
      clearReconnectState();
      role = null;
      roomCode = '';
      teacherToken = '';
      status = 'disconnected';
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

  function requestOpenRooms() {
    if (isServerAvailable()) {
      rawSend({ t: 'get_open_rooms' });
    }
    return openRooms.slice();
  }

  function getCachedLeaderboard() {
    return loadLocalLeaderboard();
  }

  function recalcLocalClasses(data) {
    const sc = (window.QF && window.QF.SCHOOL_CLASSES) || {
      original: ['Junior 1A', 'Junior 1B', 'Junior 1C', 'Junior 1D'],
      streaming: ['J1 Class 1', 'J1 Class 2', 'J1 Class 3', 'J1 Class 4']
    };
    const players = data.players || [];
    const buildTrack = list => list.map(className => {
      const members = players.filter(p => p.className === className || p.streamClass === className);
      return {
        className,
        totalPoints: members.reduce((s, p) => s + (p.points || 0), 0),
        totalWins: members.reduce((s, p) => s + (p.wins || 0), 0),
        bossClears: members.reduce((s, p) => s + (p.bossClears || 0), 0),
        playerCount: members.length,
        avgAccuracy: members.length ? Math.round(members.reduce((s, p) => s + (p.accuracy || 0), 0) / members.length) : 0
      };
    }).sort((a, b) => (b.totalPoints - a.totalPoints) || (b.totalWins - a.totalWins));
    data.classes = { original: buildTrack(sc.original), streaming: buildTrack(sc.streaming) };
    saveLocalLeaderboard(data);
    return data;
  }

  function teacherLogin(pin) {
    const clean = String(pin || '').trim();
    if (isServerAvailable()) {
      rawSend({ t: 'teacher_auth', pin: clean });
    } else if (clean === 'J1TEACHER') {
      teacherToken = 'offline_teacher';
      emit({ t: 'teacher_auth_ok', token: teacherToken });
    } else {
      emit({ t: 'teacher_auth_err', message: 'Incorrect Teacher PIN.' });
    }
  }

  function teacherLogout() {
    teacherToken = '';
    if (isServerAvailable() && ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ t: 'teacher_logout' }));
    }
    emit({ t: 'teacher_logged_out' });
  }

  function teacherUpsertPlayer(entry) {
    if (!entry) return;
    if (isServerAvailable()) {
      rawSend({ t: 'teacher_upsert_player', entry });
      return;
    }
    const data = loadLocalLeaderboard();
    const cleanName = String(entry.name || '').trim().slice(0, 20);
    if (!cleanName) return;
    const sc = (window.QF && window.QF.SCHOOL_CLASSES) || {
      original: ['Junior 1A', 'Junior 1B', 'Junior 1C', 'Junior 1D'],
      streaming: ['J1 Class 1', 'J1 Class 2', 'J1 Class 3', 'J1 Class 4']
    };
    const cls = sc.original.includes(entry.className) ? entry.className : 'Junior 1A';
    const streamCls = sc.streaming.includes(entry.streamClass) ? entry.streamClass : 'J1 Class 1';
    const cNoRaw = String(entry.classNo || '').trim();
    const classNo = (/^\d{1,2}$/.test(cNoRaw) && Number(cNoRaw) >= 1 && Number(cNoRaw) <= 38) ? String(Number(cNoRaw)) : '';
    const newKey = classNo ? `${cleanName.toLowerCase()}|${cls}|${streamCls}|${classNo}` : `${cleanName.toLowerCase()}|${cls}|${streamCls}`;
    const origKey = entry.origKey || '';
    data.players = (data.players || []).filter(p => {
      const pk = p.key || `${String(p.name || '').toLowerCase()}|${p.className}`;
      return pk !== newKey && (!origKey || pk !== origKey);
    });
    data.players.push({
      key: newKey,
      name: cleanName,
      classNo,
      className: cls,
      streamClass: streamCls,
      fighterShort: String(entry.fighterShort || 'HERO').trim().toUpperCase().slice(0, 16) || 'HERO',
      points: Math.max(0, Math.round(Number(entry.points) || 0)),
      wins: Math.max(0, Math.round(Number(entry.wins) || 0)),
      bossClears: Math.max(0, Math.round(Number(entry.bossClears) || 0)),
      accuracy: Math.max(0, Math.min(100, Math.round(Number(entry.accuracy) || 0)))
    });
    data.players.sort((a, b) => (b.points - a.points) || (b.wins - a.wins));
    emit({ t: 'leaderboard', data: recalcLocalClasses(data) });
  }

  function teacherDeletePlayer(key) {
    if (!key) return;
    if (isServerAvailable()) {
      rawSend({ t: 'teacher_delete_player', key });
      return;
    }
    const data = loadLocalLeaderboard();
    data.players = (data.players || []).filter(p => (p.key || `${String(p.name || '').toLowerCase()}|${p.className}`) !== key);
    emit({ t: 'leaderboard', data: recalcLocalClasses(data) });
  }

  function teacherResetLeaderboard() {
    if (isServerAvailable()) {
      rawSend({ t: 'teacher_reset_leaderboard' });
      return;
    }
    const data = { classes: getEmptyClasses(), players: [], analytics: { all: [], byClass: {} }, totalMatches: 0, updatedAt: Date.now() };
    saveLocalLeaderboard(data);
    emit({ t: 'leaderboard', data });
  }

  function leaveRoom() {
    intentionalLeave = true;
    clearReconnectState();
    role = null;
    roomCode = '';
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ t: 'leave_room' }));
      status = 'lobby';
    } else {
      status = 'disconnected';
    }
  }

  function handleForegroundRecovery() {
    if (intentionalLeave) return;
    const inMatch = status === 'matched' || reconnecting || Boolean(lastRoomCode && reconnectToken);
    if (!inMatch) return;
    if (ws && ws.readyState === 1) {
      try { ws.send(JSON.stringify({ t: 'ping', ts: Date.now() })); } catch (_) {}
      if ((role || lastRole) === 'guest' && roomCode) {
        sendRelay({ ev: 'req_snap' });
      }
    } else if (lastRoomCode && reconnectToken) {
      reconnecting = true;
      connect();
    }
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') handleForegroundRecovery();
    });
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('online', handleForegroundRecovery);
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

  function parseDemoFromQuery() {
    if (typeof window === 'undefined' || !window.location || !window.location.search) return '';
    const params = new URLSearchParams(window.location.search);
    return String(params.get('demo') || params.get('guest') || '').trim().slice(0, 24);
  }

  function parsePadFromQuery() {
    if (typeof window === 'undefined' || !window.location || !window.location.search) return '';
    const params = new URLSearchParams(window.location.search);
    return String(params.get('pad') || '').trim().toUpperCase().slice(0, 6);
  }

  function getPadJoinUrl(code) {
    if (typeof window === 'undefined' || !window.location || !code) return '';
    return window.location.origin + window.location.pathname + '?pad=' + encodeURIComponent(String(code).toUpperCase());
  }

  function hostPadSession() {
    rawSend({ t: 'pad_host_create' });
  }
  function closePadSession() {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'pad_host_close' }));
  }
  function joinPadSession(code, slot, name) {
    rawSend({ t: 'pad_join', code: String(code || '').trim().toUpperCase(), slot: (slot === 0 || slot === 1) ? slot : -1, name: String(name || '').trim().slice(0, 16) });
  }
  function leavePadSession() {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'pad_leave' }));
  }
  function swapPadSlots() {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'pad_swap_slots' }));
  }
  function kickPadSlot(side) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'pad_kick_slot', side: side === 1 ? 1 : 0 }));
  }
  function sendPadInput(payload) {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ t: 'pad_input', ...(payload || {}) }));
      return true;
    }
    return false;
  }
  function sendPadTvState(data) {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ t: 'pad_tv_state', data: data || {} }));
      return true;
    }
    return false;
  }

  function studioSend(obj) {
    if (ws && ws.readyState === 1 && authToken) {
      ws.send(JSON.stringify({ ...obj, authToken }));
      return true;
    }
    return false;
  }
  function studioSave(patch) { return studioSend({ t: 'studio_save', ...(patch || {}) }); }
  function studioFeedPet(petId) { return studioSend({ t: 'studio_feed_pet', petId }); }
  function studioGacha(useCoins) { return studioSend({ t: 'studio_gacha', useCoins: Boolean(useCoins) }); }
  function studioQuizComplete(payload) { return studioSend({ t: 'studio_quiz_complete', ...(payload || {}) }); }
  function studioGetLookbook() {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ t: 'studio_get_lookbook' }));
      return true;
    }
    return false;
  }
  function studioPublishLook(payload) { return studioSend({ t: 'studio_publish_look', ...(payload || {}) }); }
  function studioVoteLook(lookId) { return studioSend({ t: 'studio_vote_look', lookId }); }

  function loginGuestDemo(nickname, code) {
    const cleanCode = String(code || '').trim();
    const cleanNick = String(nickname || '').replace(/\s+/g, ' ').trim().slice(0, 20);
    if (isServerAvailable()) {
      rawSend({ t: 'auth_guest_demo', nickname: cleanNick, code: cleanCode });
      return;
    }
    if (!cleanCode || cleanCode.toLowerCase() !== teacherGuestDemoCode.toLowerCase()) {
      emit({ t: 'auth_err', message: 'Invalid Visitor Demo code. Ask Mr. Rene for the Friend Demo link!' });
      return;
    }
    const shopItems = (window.QF && window.QF.PROGRESSION && Array.isArray(window.QF.PROGRESSION.SHOP_ITEMS))
      ? window.QF.PROGRESSION.SHOP_ITEMS.map(x => x.id)
      : ['aura_none', 'title_rookie', 'skin_classic', 'pet_none', 'fin_classic', 'frame_hextech'];
    const guestAcc = {
      username: cleanNick || ('Guest_' + String(Math.floor(1000 + Math.random() * 9000))),
      role: 'guest',
      isTeacher: false,
      isGuest: true,
      classNo: '',
      className: 'Visitor Demo',
      streamClass: 'Sandbox',
      level: 10,
      xp: 0,
      xpNext: 840,
      coins: 2500,
      loginStreak: 1,
      ownedItems: shopItems,
      equippedAura: 'aura_none',
      equippedTitle: 'title_rookie',
      equippedSkin: 'skin_classic',
      equippedSkins: {},
      equippedPet: 'pet_none',
      equippedFinisher: 'fin_classic',
      equippedFrame: 'frame_hextech',
      titleName: 'Visitor Demo',
      badges: [],
      mistakes: [],
      mistakeCount: 0,
      mastery: {},
      heroQuizzes: {},
      storyProgress: { maxUnlockedChapter: 4, clearedChapters: [], totalStoryClears: 0 },
      stats: { matches: 0, wins: 0, bossClears: 0, bestTowerFloor: 0, correct: 0, bestCombo: 0 }
    };
    saveLocalAccount(guestAcc);
    persistAuthToken('offline_guest_tok', true);
    emit({ t: 'auth_ok', account: guestAcc, isNew: true, isGuestDemo: true });
  }

  function registerAccount(payload) {
    const p = payload || {};
    if (isServerAvailable()) {
      rawSend({
        t: 'auth_register',
        username: p.username,
        pin: p.pin,
        classNo: p.classNo,
        className: p.className,
        streamClass: p.streamClass
      });
      return;
    }
    const today = getSchoolDateLocal();
    const prog = (window.QF && window.QF.PROGRESSION) || {};
    const missions = {};
    (prog.DAILY_MISSIONS || []).forEach(m => { missions[m.id] = { progress: 0, claimed: false }; });
    const offlineAcc = {
      username: sanitizeName(p.username, 'HERO', 20),
      classNo: String(p.classNo || '1'),
      className: p.className || 'Junior 1A',
      streamClass: p.streamClass || 'J1 Class 1',
      level: 1,
      xp: 0,
      xpNext: 100,
      coins: 100,
      loginStreak: 1,
      dailyClaimedDate: '',
      canClaimDaily: true,
      today,
      missions,
      ownedItems: ['aura_none', 'title_rookie', 'skin_classic', 'pet_none', 'fin_classic'],
      equippedAura: 'aura_none',
      equippedTitle: 'title_rookie',
      equippedSkin: 'skin_classic',
      equippedSkins: {},
      equippedPet: 'pet_none',
      equippedFinisher: 'fin_classic',
      equippedFrame: 'frame_none',
      passXp: 0,
      passClaimed: [],
      titleName: 'Grammar Rookie',
      badges: [],
      mistakes: [],
      mistakeCount: 0,
      mastery: {},
      heroQuizzes: {},
      stats: { matches: 0, wins: 0, bossClears: 0, bestTowerFloor: 0, correct: 0, bestCombo: 0 }
    };
    persistAuthToken('offline_tok');
    saveLocalAccount(offlineAcc);
    emit({ t: 'auth_ok', account: offlineAcc, isNew: true });
  }

  function loginTeacherAccount(username, pin) {
    const cleanUser = String(username || 'Teacher').trim() || 'Teacher';
    const cleanPin = String(pin || '').trim();
    if (isServerAvailable()) {
      rawSend({ t: 'auth_login', username: cleanUser, pin: cleanPin, asTeacher: true });
      return;
    }
    if (cleanPin === 'J1TEACHER') {
      const prog = (window.QF && window.QF.PROGRESSION) || {};
      const allIds = (prog.SHOP_ITEMS || []).map(x => x.id);
      const today = getSchoolDateLocal();
      const tAcc = {
        username: cleanUser,
        role: 'teacher',
        isTeacher: true,
        classNo: '',
        className: 'Junior 1A',
        streamClass: 'J1 Class 1',
        level: 99,
        xp: 0,
        xpNext: 100,
        coins: 9999,
        loginStreak: 7,
        dailyClaimedDate: today,
        canClaimDaily: false,
        today,
        missions: {},
        ownedItems: allIds,
        equippedAura: 'aura_dragon',
        equippedTitle: 'title_teacher',
        equippedSkin: 'skin_classic',
        equippedSkins: {},
        equippedPet: 'pet_dragon',
        equippedFinisher: 'fin_legend',
        titleName: 'Master Teacher',
        badges: (prog.BADGES || []).map(b => b.id),
        stats: { matches: 0, wins: 0, bossClears: 0, correct: 0, bestCombo: 0 }
      };
      teacherToken = 'offline_teacher';
      persistAuthToken('offline_teacher_tok');
      saveLocalAccount(tAcc);
      emit({ t: 'auth_ok', account: tAcc, isNew: false });
      emit({ t: 'teacher_auth_ok', token: teacherToken });
    } else {
      emit({ t: 'auth_err', message: 'Incorrect Teacher PIN.' });
    }
  }

  function loginAccount(username, pin) {
    if (isServerAvailable()) {
      rawSend({ t: 'auth_login', username, pin });
      return;
    }
    const unameLower = String(username || '').trim().toLowerCase();
    if (unameLower === 'teacher' || unameLower === 'reneteacher') {
      loginTeacherAccount(username, pin);
      return;
    }
    const saved = loadLocalAccountFallback();
    if (saved && saved.username && saved.username.toLowerCase() === unameLower) {
      persistAuthToken('offline_tok');
      saveLocalAccount(saved);
      emit({ t: 'auth_ok', account: saved, isNew: false });
    } else {
      emit({ t: 'auth_err', message: 'Offline mode: create an account first or connect to the server.' });
    }
  }

  function logoutAccount() {
    const wasTeacherAcc = Boolean(account && account.isTeacher);
    const wasGuestAcc = Boolean(account && account.isGuest);
    if (isServerAvailable() && ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ t: 'auth_logout', token: authToken }));
    }
    if (wasGuestAcc) {
      authToken = '';
      account = null;
    } else {
      persistAuthToken('');
      saveLocalAccount(null);
      clearAccountVault();
    }
    if (wasTeacherAcc) {
      teacherToken = '';
      emit({ t: 'teacher_logged_out' });
    }
    emit({ t: 'auth_logged_out' });
  }

  function restoreLegacyAccount(pin, profile) {
    const cleanPin = String(pin || '').trim();
    const prof = profile || loadLocalAccountFallback();
    if (!prof || !prof.username) {
      emit({ t: 'auth_err', message: 'No saved account found on this device.' });
      return;
    }
    if (cleanPin.length < 4 || cleanPin.length > 16) {
      emit({ t: 'auth_err', message: 'Please enter a 4–16 character PIN to restore.' });
      return;
    }
    if (isServerAvailable()) {
      rawSend({ t: 'auth_restore_legacy', pin: cleanPin, profile: prof });
    } else {
      persistAuthToken('offline_tok');
      saveLocalAccount(prof);
      emit({ t: 'auth_ok', account: prof, isNew: false, restored: true });
    }
  }

  function getSavedLegacyAccount() {
    const saved = loadLocalAccountFallback();
    if (!saved || saved.isTeacher || saved.role === 'teacher' || !saved.username) return null;
    return saved;
  }

  function clearSavedLegacyAccount() {
    saveLocalAccount(null);
    clearAccountVault();
  }

  function getCachedLeaderboardBackup() {
    const bk = loadLeaderboardBackup();
    if (bk && Array.isArray(bk.players) && bk.players.length) return bk;
    const cached = loadLocalLeaderboard();
    if (cached && Array.isArray(cached.players) && cached.players.length) return cached;
    return null;
  }

  function teacherMergeLocalLeaderboard() {
    const data = getCachedLeaderboardBackup();
    if (!data || !Array.isArray(data.players) || !data.players.length) return false;
    if (isServerAvailable()) {
      rawSend({ t: 'teacher_merge_leaderboard', data });
      return true;
    }
    return false;
  }

  function teacherListAccounts() {
    if (isServerAvailable()) {
      rawSend({ t: 'teacher_list_accounts' });
    } else {
      emit({ t: 'teacher_accounts', accounts: [] });
    }
  }

  function teacherResetStudentPin(userKey, newPin) {
    if (!userKey) return;
    if (isServerAvailable()) {
      rawSend({ t: 'teacher_reset_student_pin', userKey, newPin });
    }
  }

  function teacherGrantCoins(userKey, amount) {
    if (!userKey) return;
    if (isServerAvailable()) {
      rawSend({ t: 'teacher_grant_coins', userKey, amount });
    }
  }

  function teacherDeleteAccount(userKey) {
    if (!userKey) return;
    if (isServerAvailable()) {
      rawSend({ t: 'teacher_delete_account', userKey });
    }
  }

  function requestVouchers() {
    const def = (window.QF && window.QF.PROGRESSION && window.QF.PROGRESSION.DEFAULT_VOUCHERS) || [];
    if (isServerAvailable()) {
      rawSend({ t: 'get_vouchers', token: authToken });
    } else {
      emit({ t: 'vouchers_state', vouchers: def, myRedemptions: [] });
    }
  }

  function redeemVoucher(voucherId) {
    if (!voucherId) return;
    if (isServerAvailable()) {
      rawSend({ t: 'redeem_voucher', token: authToken, voucherId });
    }
  }

  function teacherGetVouchers() {
    const def = (window.QF && window.QF.PROGRESSION && window.QF.PROGRESSION.DEFAULT_VOUCHERS) || [];
    if (isServerAvailable()) {
      rawSend({ t: 'teacher_get_vouchers' });
    } else {
      emit({ t: 'teacher_vouchers', vouchers: def, redemptions: [] });
    }
  }

  function teacherUpsertVoucher(voucher) {
    if (!voucher) return;
    if (isServerAvailable()) {
      rawSend({ t: 'teacher_upsert_voucher', voucher });
    }
  }

  function teacherDeleteVoucher(voucherId) {
    if (!voucherId) return;
    if (isServerAvailable()) {
      rawSend({ t: 'teacher_delete_voucher', voucherId });
    }
  }

  function teacherResolveRedemption(ticketId, action) {
    if (!ticketId) return;
    if (isServerAvailable()) {
      rawSend({ t: 'teacher_resolve_redemption', ticketId, action });
    }
  }

  function updateAccountProfile(payload) {
    if (!authToken && !account) return;
    const p = payload || {};
    if (isServerAvailable()) {
      rawSend({ t: 'account_update_profile', token: authToken, classNo: p.classNo, className: p.className, streamClass: p.streamClass });
      return;
    }
    if (account) {
      account.classNo = String(p.classNo || account.classNo);
      account.className = p.className || account.className;
      account.streamClass = p.streamClass || account.streamClass;
      saveLocalAccount(account);
      emit({ t: 'account_state', account });
    }
  }

  function claimDailyReward() {
    if (!account) return;
    if (isServerAvailable()) {
      rawSend({ t: 'claim_daily', token: authToken });
      return;
    }
    const today = getSchoolDateLocal();
    if (account.dailyClaimedDate === today) return;
    const prog = (window.QF && window.QF.PROGRESSION) || {};
    const rw = (prog.DAILY_REWARDS || [])[Math.max(0, Math.min(6, (account.loginStreak || 1) - 1))] || { coins: 30, xp: 35 };
    account.coins = (account.coins || 0) + rw.coins;
    account.xp = (account.xp || 0) + rw.xp;
    account.dailyClaimedDate = today;
    account.canClaimDaily = false;
    saveLocalAccount(account);
    emit({ t: 'reward_claimed', kind: 'daily', delta: { coins: rw.coins, xp: rw.xp, levelsGained: 0 }, account });
  }

  function claimMission(missionId) {
    if (!account) return;
    if (isServerAvailable()) {
      rawSend({ t: 'claim_mission', token: authToken, missionId });
    }
  }

  function claimPassTier(tier) {
    if (!account || !isServerAvailable()) return;
    rawSend({ t: 'claim_pass_tier', token: authToken, tier });
  }

  let liveBlitzState = null;
  function teacherBlitzCreate(payload) {
    if (!teacherToken || !isServerAvailable()) return;
    rawSend({ t: 'teacher_blitz_create', ...(payload || {}) });
  }
  function teacherBlitzNext() {
    if (!teacherToken || !isServerAvailable()) return;
    rawSend({ t: 'teacher_blitz_next' });
  }
  function teacherBlitzReveal() {
    if (!teacherToken || !isServerAvailable()) return;
    rawSend({ t: 'teacher_blitz_reveal' });
  }
  function teacherBlitzEnd(clear = false) {
    if (!teacherToken || !isServerAvailable()) return;
    rawSend({ t: 'teacher_blitz_end', clear: Boolean(clear) });
  }
  function blitzJoin(payload) {
    if (!isServerAvailable()) return;
    rawSend({ t: 'blitz_join', ...(payload || {}) });
  }
  function blitzAnswer(choiceIdx) {
    if (!isServerAvailable()) return;
    rawSend({ t: 'blitz_answer', choiceIdx });
  }

  function buyShopItem(itemId) {
    if (!account) return;
    if (isServerAvailable()) {
      rawSend({ t: 'buy_item', token: authToken, itemId });
    }
  }

  function equipShopItem(itemId) {
    if (!account) return;
    if (isServerAvailable()) {
      rawSend({ t: 'equip_item', token: authToken, itemId });
    }
  }

  function submitHeroQuiz(heroId, answers) {
    if (!account) return;
    if (isServerAvailable()) {
      rawSend({ t: 'submit_hero_quiz', token: authToken, heroId, answers });
      return;
    }
    const prog = (window.QF && window.QF.PROGRESSION) || {};
    const def = (prog.HERO_UNLOCKS || []).find(u => u && u.fighterId === heroId);
    if (!def || !Array.isArray(def.quizQuestions)) return;
    const rawAns = Array.isArray(answers) ? answers : [];
    const correctFlags = def.quizQuestions.map((q, idx) => Number(rawAns[idx]) === Number(q.answer));
    const score = correctFlags.filter(Boolean).length;
    const total = def.quizQuestions.length;
    if (!account.heroQuizzes || typeof account.heroQuizzes !== 'object') account.heroQuizzes = {};
    const prev = account.heroQuizzes[heroId] || { bestScore: 0, attempts: 0, passed: false };
    const bestScore = Math.max(Number(prev.bestScore) || 0, score);
    const passed = Boolean(prev.passed) || bestScore >= total;
    account.heroQuizzes[heroId] = { bestScore, attempts: (Number(prev.attempts) || 0) + 1, passed, lastScore: score, updatedAt: Date.now() };
    saveLocalAccount(account);
    emit({ t: 'hero_quiz_result', heroId, score, total, passed: score >= total, bestScore, correctFlags, account });
  }

  function claimHeroUnlock(heroId) {
    if (!account) return;
    if (isServerAvailable()) {
      rawSend({ t: 'claim_hero_unlock', token: authToken, heroId });
      return;
    }
    const prog = (window.QF && window.QF.PROGRESSION) || {};
    const def = (prog.HERO_UNLOCKS || []).find(u => u && u.fighterId === heroId);
    if (!def) return;
    if (!Array.isArray(account.ownedItems)) account.ownedItems = [];
    if (account.ownedItems.includes(def.itemId)) return;
    if (!account.isTeacher) {
      if (def.mode === 'boss_raid') {
        const bossClears = Math.max(0, Number(account.stats && account.stats.bossClears) || 0);
        const target = Math.max(1, Number(def.bossClearsTarget) || 1);
        if (bossClears < target) {
          emit({ t: 'auth_err', message: `Complete ${target} Boss Raid first (${bossClears}/${target})!` });
          return;
        }
      } else {
        const correctTotal = Math.max(0, Number(account.stats && account.stats.correct) || 0);
        const quizPassed = Boolean(account.heroQuizzes && account.heroQuizzes[heroId] && account.heroQuizzes[heroId].passed);
        if (correctTotal < def.grammarTarget || !quizPassed) {
          emit({ t: 'auth_err', message: `Need ${def.grammarTarget} grammar Qs & 5/5 Hero Quiz!` });
          return;
        }
      }
    }
    account.ownedItems.push(def.itemId);
    account.xp = (account.xp || 0) + 50;
    saveLocalAccount(account);
    emit({ t: 'reward_claimed', kind: 'hero_unlock', heroId, itemId: def.itemId, delta: { coins: 0, xp: 50, levelsGained: 0 }, account });
  }

  let classroomFocus = null;
  function teacherSetFocus(payload) {
    if (!teacherToken || !isServerAvailable()) return;
    rawSend({ t: 'teacher_set_focus', ...(payload || {}) });
  }

  function teacherRestoreBackup(backup) {
    if (!backup || typeof backup !== 'object') return;
    if (isServerAvailable()) {
      rawSend({ t: 'teacher_restore_backup', backup });
    }
  }

  function recordMatchReward(summary) {
    if (!authToken || !account || !summary) return;
    if (isServerAvailable()) {
      rawSend({ t: 'record_match_reward', token: authToken, summary });
      return;
    }
    if (account && !account.isTeacher) {
      if (!Array.isArray(account.mistakes)) account.mistakes = [];
      const missedIn = Array.isArray(summary.missedItems) ? summary.missedItems : [];
      missedIn.forEach(m => {
        if (!m || !m.rawQuestion) return;
        const k = m.id || m.prompt;
        if (!account.mistakes.some(x => (x && (x.id || x.prompt)) === k)) {
          account.mistakes.unshift(m);
        }
      });
      const mastered = new Set((summary.masteredIds || []).map(x => String(x || '')));
      let cleared = 0;
      if (mastered.size) {
        account.mistakes = account.mistakes.filter(m => {
          const hit = (m.id && mastered.has(String(m.id))) || (m.prompt && mastered.has(String(m.prompt)));
          if (hit) cleared++;
          return !hit;
        });
      }
      if (account.mistakes.length > 40) account.mistakes.length = 40;
      account.mistakeCount = account.mistakes.length;
      if (summary.isTowerMode && (Number(summary.towerCleared) || 0) > (account.stats.bestTowerFloor || 0)) {
        account.stats.bestTowerFloor = Number(summary.towerCleared) || 0;
      }
      if (account.stats) {
        account.stats.matches = (account.stats.matches || 0) + 1;
        if (summary.won) account.stats.wins = (account.stats.wins || 0) + 1;
        if (summary.bossCleared) {
          account.stats.bossClears = (account.stats.bossClears || 0) + 1;
          const ch = Number(summary.storyChapter) || 0;
          if (ch >= 1 && ch <= 4) {
            if (!account.storyProgress || typeof account.storyProgress !== 'object') {
              account.storyProgress = { maxUnlockedChapter: 1, clearedChapters: [], totalStoryClears: 0 };
            }
            if (!Array.isArray(account.storyProgress.clearedChapters)) account.storyProgress.clearedChapters = [];
            if (!account.storyProgress.clearedChapters.includes(ch)) account.storyProgress.clearedChapters.push(ch);
            account.storyProgress.maxUnlockedChapter = Math.min(4, Math.max(Number(account.storyProgress.maxUnlockedChapter) || 1, ch + 1));
            account.storyProgress.totalStoryClears = (Number(account.storyProgress.totalStoryClears) || 0) + 1;
          }
        }
        account.stats.correct = (account.stats.correct || 0) + (Number(summary.correct) || 0);
      }
      if (summary.fighterId) {
        if (!account.mastery || typeof account.mastery !== 'object') account.mastery = {};
        const cm = account.mastery[summary.fighterId] || { xp: 0, wins: 0, matches: 0, tier: 'none' };
        const addMastery = summary.isExamSprint
          ? Math.min(50, 10 + Math.round((summary.correct || 0) * 1.5) + (summary.won ? 10 : 4))
          : Math.min(80, 14 + (summary.correct || 0) * 2 + (summary.won ? 18 : 6));
        const remM = Math.max(0, 180 - (Number(account.dailyMasteryXpEarned) || 0));
        const gainM = Math.min(remM, addMastery);
        account.dailyMasteryXpEarned = (Number(account.dailyMasteryXpEarned) || 0) + gainM;
        cm.xp += gainM;
        cm.matches += 1;
        if (summary.won) cm.wins += 1;
        account.mastery[summary.fighterId] = cm;
      }
      const offRaw = summary.isExamSprint
        ? Math.min(55, 6 + Math.round((summary.correct || 0) * 1.5) + (summary.won ? 8 : 3))
        : Math.min(120, 10 + (summary.correct || 0) * 2 + (summary.won ? 16 : 5) + (summary.bossCleared ? 30 : 0));
      const remC = Math.max(0, 220 - (Number(account.dailyCoinsEarned) || 0));
      const gainC = Math.min(remC, offRaw);
      account.dailyCoinsEarned = (Number(account.dailyCoinsEarned) || 0) + gainC;
      account.coins = (Number(account.coins) || 0) + gainC;
      saveLocalAccount(account);
      emit({ t: 'account_state', account });
    }
  }

  function getCachedWorldBoss() {
    try {
      const raw = window.localStorage && window.localStorage.getItem('qf_worldboss_v1');
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { cycle: 1, bossId: 'tense_rex', hp: 25000, maxHp: 25000, totalDefeats: 0, topContributors: [], contributorCount: 0, recentHits: [], canClaimChest: false };
  }

  function requestWorldBoss() {
    const cached = getCachedWorldBoss();
    emit({ t: 'world_boss_state', data: cached });
    if (isServerAvailable()) rawSend({ t: 'get_world_boss', token: authToken });
    return cached;
  }

  function claimWorldBossReward() {
    if (isServerAvailable() && authToken) rawSend({ t: 'claim_world_boss_reward', token: authToken });
  }

  function teacherResetWorldBoss() {
    if (isServerAvailable() && teacherToken) rawSend({ t: 'teacher_reset_world_boss' });
  }

  function requestFriends() {
    if (isServerAvailable() && authToken) rawSend({ t: 'get_friends', token: authToken });
  }

  function searchPlayers(query = '', classFilter = 'all') {
    if (!isServerAvailable() || !authToken) return;
    rawSend({ t: 'search_players', token: authToken, query: String(query || ''), classFilter: String(classFilter || 'all') });
  }

  function sendFriendRequest(targetKey) {
    if (!isServerAvailable() || !authToken || !targetKey) return;
    rawSend({ t: 'friend_request', token: authToken, targetKey: String(targetKey).trim().toLowerCase() });
  }

  function respondFriendRequest(fromKey, accept) {
    if (!isServerAvailable() || !authToken || !fromKey) return;
    rawSend({ t: 'friend_respond', token: authToken, fromKey: String(fromKey).trim().toLowerCase(), accept: Boolean(accept) });
  }

  function cancelFriendRequest(targetKey) {
    if (!isServerAvailable() || !authToken || !targetKey) return;
    rawSend({ t: 'friend_cancel', token: authToken, targetKey: String(targetKey).trim().toLowerCase() });
  }

  function removeFriend(targetKey) {
    if (!isServerAvailable() || !authToken || !targetKey) return;
    rawSend({ t: 'friend_remove', token: authToken, targetKey: String(targetKey).trim().toLowerCase() });
  }

  function inviteFriend(targetKey, opts = {}) {
    if (!isServerAvailable() || !authToken || !targetKey) return;
    rawSend({
      t: 'invite_friend',
      token: authToken,
      targetKey: String(targetKey).trim().toLowerCase(),
      teamMode: opts.teamMode || '1v1',
      bossMode: Boolean(opts.bossMode),
      bossIndex: Number(opts.bossIndex) || 0,
      existingCode: opts.existingCode ? String(opts.existingCode).trim().toUpperCase() : ''
    });
  }

  function respondBattleInvite(inviteId, accept) {
    if (!isServerAvailable() || !authToken || !inviteId) return;
    rawSend({ t: 'respond_invite', token: authToken, inviteId: String(inviteId).trim(), accept: Boolean(accept) });
  }

  return {
    isServerAvailable,
    isOnline: () => (status === 'matched' || reconnecting) && ((role || lastRole) === 'host' || (role || lastRole) === 'guest'),
    isHost: () => (status === 'matched' || reconnecting) && (role || lastRole) === 'host',
    isGuest: () => (status === 'matched' || reconnecting) && (role || lastRole) === 'guest',
    getSide: () => ((role || lastRole) === 'guest' ? 1 : 0),
    getStatus: () => status,
    getRoomCode: () => roomCode || lastRoomCode,
    getOnlineCount: () => onlineCount,
    getPeerName: () => peerName,
    getPingMs: () => lastRttMs,
    isReconnecting: () => reconnecting,
    getLastRelayAt: () => lastRelayAt,
    connect,
    createRoom,
    joinRoom,
    quickMatch,
    leaveRoom,
    sendRelay,
    sendAction,
    submitScore,
    requestLeaderboard,
    requestOpenRooms,
    getOpenRooms: () => openRooms.slice(),
    getCachedLeaderboard,
    isUnsafeName,
    sanitizeName,
    getAccount: () => account,
    getAuthToken: () => authToken,
    isLoggedIn: () => Boolean(authToken && account),
    hasUnclaimedRewards,
    getLastMatchReward: () => lastMatchReward,
    clearLastMatchReward: () => { lastMatchReward = null; },
    registerAccount,
    loginAccount,
    loginTeacherAccount,
    loginGuestDemo,
    logoutAccount,
    restoreLegacyAccount,
    getSavedLegacyAccount,
    clearSavedLegacyAccount,
    getCachedLeaderboardBackup,
    teacherMergeLocalLeaderboard,
    updateAccountProfile,
    claimDailyReward,
    claimMission,
    claimPassTier,
    buyShopItem,
    equipShopItem,
    submitHeroQuiz,
    claimHeroUnlock,
    teacherBlitzCreate,
    teacherBlitzNext,
    teacherBlitzReveal,
    teacherBlitzEnd,
    blitzJoin,
    blitzAnswer,
    getLiveBlitz: () => liveBlitzState,
    recordMatchReward,
    getCachedWorldBoss,
    requestWorldBoss,
    claimWorldBossReward,
    teacherResetWorldBoss,
    isTeacher: () => Boolean(teacherToken),
    isTeacherAccount: () => Boolean(account && account.isTeacher),
    isGuestAccount: () => Boolean(account && account.isGuest),
    getGuestDemoCode: () => teacherGuestDemoCode || 'J1DEMO',
    getTeacherToken: () => teacherToken,
    getStorageMode: () => serverStorageMode,
    teacherLogin,
    teacherLogout,
    teacherUpsertPlayer,
    teacherDeletePlayer,
    teacherResetLeaderboard,
    teacherRestoreBackup,
    teacherListAccounts,
    teacherResetStudentPin,
    teacherGrantCoins,
    teacherDeleteAccount,
    teacherSetFocus,
    getClassFocus: () => classroomFocus,
    requestVouchers,
    redeemVoucher,
    teacherGetVouchers,
    teacherUpsertVoucher,
    teacherDeleteVoucher,
    teacherResolveRedemption,
    getInviteUrl,
    parseRoomFromQuery,
    parseDemoFromQuery,
    parsePadFromQuery,
    getPadJoinUrl,
    hostPadSession,
    closePadSession,
    joinPadSession,
    leavePadSession,
    swapPadSlots,
    kickPadSlot,
    sendPadInput,
    sendPadTvState,
    studioSave,
    studioFeedPet,
    studioGacha,
    studioQuizComplete,
    studioGetLookbook,
    studioPublishLook,
    studioVoteLook,
    getFriendsState: () => friendsState,
    getPlayerSearchResults: () => playerSearchResults.slice(),
    getLastOpponent: () => ({ key: lastOpponentKey, name: lastOpponentName }),
    requestFriends,
    searchPlayers,
    sendFriendRequest,
    respondFriendRequest,
    cancelFriendRequest,
    removeFriend,
    inviteFriend,
    respondBattleInvite,
    onEvent
  };
})();
