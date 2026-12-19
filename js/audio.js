// Sample-based studio CC0 HTMLAudioElement 2-deck BGM crossfader & lazy-pooled SFX engine (100% offline, zero 8-bit synthesis)
window.QF = window.QF || {};

QF.Audio = (() => {
  const BGM_SOURCES = {
    lobby: 'assets/audio/bgm_lobby.mp3',
    dojo: 'assets/audio/bgm_dojo.mp3',
    arcade: 'assets/audio/bgm_arcade.mp3',
    cyber: 'assets/audio/bgm_overdrive.mp3',
    overdrive: 'assets/audio/bgm_overdrive.mp3',
    victory: 'assets/audio/bgm_victory.mp3'
  };

  const SFX_SOURCES = {
    hitLight1: { src: 'assets/audio/sfx_hit_light_1.mp3', voices: 2, vol: 0.72 },
    hitLight2: { src: 'assets/audio/sfx_hit_light_2.mp3', voices: 2, vol: 0.72 },
    hitHeavy1: { src: 'assets/audio/sfx_hit_heavy_1.mp3', voices: 2, vol: 0.86 },
    hitHeavy2: { src: 'assets/audio/sfx_hit_heavy_2.mp3', voices: 2, vol: 0.86 },
    slash1:    { src: 'assets/audio/sfx_slash_1.mp3', voices: 2, vol: 0.74 },
    slash2:    { src: 'assets/audio/sfx_slash_2.mp3', voices: 2, vol: 0.78 },
    laser:     { src: 'assets/audio/sfx_laser.mp3', voices: 1, vol: 0.72 },
    explosion: { src: 'assets/audio/sfx_explosion.mp3', voices: 1, vol: 0.88 },
    shield:    { src: 'assets/audio/sfx_shield.mp3', voices: 1, vol: 0.76 },
    whoosh:    { src: 'assets/audio/sfx_whoosh.mp3', voices: 1, vol: 0.62 },
    awaken:    { src: 'assets/audio/sfx_awaken.mp3', voices: 1, vol: 0.82 },
    correct:   { src: 'assets/audio/sfx_correct.mp3', voices: 2, vol: 0.56 },
    wrong:     { src: 'assets/audio/sfx_wrong.mp3', voices: 1, vol: 0.66 },
    click:     { src: 'assets/audio/sfx_click.mp3', voices: 2, vol: 0.48 },
    select:    { src: 'assets/audio/sfx_select.mp3', voices: 1, vol: 0.62 },
    gong:      { src: 'assets/audio/sfx_gong.mp3', voices: 1, vol: 0.84 },
    win:       { src: 'assets/audio/sfx_win.mp3', voices: 1, vol: 0.82 }
  };

  const VOL_LEVELS = { off: 0, low: 0.24, med: 0.45, high: 0.72 };

  const decks = [];
  const sfxPools = {};
  const lastPlayMs = {};

  let decksInit = false;
  let activeDeckIdx = -1;
  let unlocked = false;
  let musicMode = 'none'; // 'lobby' | 'battle' | 'pinch' | 'awakened' | 'clash' | 'victory' | 'none'
  let currentBgmSrc = null;
  let comboHype = 0;
  let paused = false;
  let pageHidden = false;
  let duckLevel = 1;
  let duckHoldUntil = 0;
  let lastFrameMs = 0;
  let rafId = null;

  function makeDeck() {
    const el = new Audio();
    el.preload = 'auto';
    el.volume = 0;
    return { el, src: '', weight: 0, targetWeight: 0, playPending: false, loop: true };
  }

  function ensureDecks() {
    if (decksInit || typeof Audio === 'undefined') return;
    decksInit = true;
    decks.push(makeDeck(), makeDeck());
  }

  function resolveBgmSrc() {
    if (musicMode === 'none') return null;
    if (musicMode === 'lobby') return BGM_SOURCES.lobby;
    if (musicMode === 'victory') return BGM_SOURCES.victory;
    if (musicMode === 'clash' || musicMode === 'awakened' || musicMode === 'pinch') {
      return BGM_SOURCES.overdrive;
    }
    const cfg = (QF.STATE && QF.STATE.settings) || {};
    const pref = cfg.bgmTrack || 'auto';
    if (pref !== 'auto' && BGM_SOURCES[pref]) return BGM_SOURCES[pref];
    const stage = QF.STAGES && QF.STAGES[cfg.stageIndex];
    if (stage && stage.id === 'cyber') return BGM_SOURCES.cyber;
    if (stage && stage.id === 'orbital') return BGM_SOURCES.arcade;
    return BGM_SOURCES.dojo;
  }

  function getTargetBgmVolume() {
    const cfg = (QF.STATE && QF.STATE.settings) || {};
    if (paused || pageHidden || cfg.muted || cfg.bgmEnabled === false) return 0;
    const base = VOL_LEVELS[cfg.bgmVolume] !== undefined ? VOL_LEVELS[cfg.bgmVolume] : VOL_LEVELS.med;
    const modeBoost = (musicMode === 'clash' || musicMode === 'awakened') ? 1.08 : 1.0;
    return Math.min(1, base * modeBoost);
  }

  function tryPlayDeck(deck) {
    if (!deck || !deck.src || deck.playPending) return;
    if (!deck.el.paused) return;
    if (musicMode === 'victory' && deck.el.ended) return;
    deck.playPending = true;
    try {
      const p = deck.el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => { deck.playPending = false; }).catch(() => { deck.playPending = false; });
      } else {
        deck.playPending = false;
      }
    } catch (_) {
      deck.playPending = false;
    }
  }

  function assignTargetDeck(targetSrc, maxVol) {
    ensureDecks();
    if (!decks.length) return;

    const wantLoop = musicMode !== 'victory';
    if (!targetSrc || maxVol <= 0 || !unlocked) {
      for (const d of decks) d.targetWeight = 0;
      currentBgmSrc = targetSrc;
      return;
    }

    // Reuse active deck smoothly if it already holds the exact same file path
    if (activeDeckIdx >= 0 && decks[activeDeckIdx].src === targetSrc) {
      const active = decks[activeDeckIdx];
      active.el.loop = wantLoop;
      active.targetWeight = 1;
      decks[1 - activeDeckIdx].targetWeight = 0;
      currentBgmSrc = targetSrc;
      tryPlayDeck(active);
      return;
    }

    // Reuse the other deck if it already has this src and is still fading out
    const otherIdx = activeDeckIdx === 0 ? 1 : 0;
    if (decks[otherIdx].src === targetSrc && targetSrc !== BGM_SOURCES.victory) {
      activeDeckIdx = otherIdx;
      const d = decks[activeDeckIdx];
      d.el.loop = wantLoop;
      d.targetWeight = 1;
      decks[1 - activeDeckIdx].targetWeight = 0;
      currentBgmSrc = targetSrc;
      tryPlayDeck(d);
      return;
    }

    // Switch cleanly onto the inactive deck
    const nextIdx = activeDeckIdx === 0 ? 1 : 0;
    const prevIdx = 1 - nextIdx;
    const nextDeck = decks[nextIdx];
    nextDeck.src = targetSrc;
    nextDeck.loop = wantLoop;
    nextDeck.weight = 0;
    nextDeck.targetWeight = 1;
    nextDeck.playPending = false;
    try {
      nextDeck.el.pause();
      nextDeck.el.src = targetSrc;
      nextDeck.el.loop = wantLoop;
      nextDeck.el.playbackRate = 1.0;
      nextDeck.el.volume = 0;
      nextDeck.el.load();
    } catch (_) {}
    decks[prevIdx].targetWeight = 0;
    activeDeckIdx = nextIdx;
    currentBgmSrc = targetSrc;
    tryPlayDeck(nextDeck);
  }

  function syncAudioState() {
    if (typeof Audio === 'undefined') return;
    ensureDecks();
    const targetSrc = unlocked ? resolveBgmSrc() : null;
    const maxVol = getTargetBgmVolume();
    assignTargetDeck(targetSrc, maxVol);
    kickLoop();
  }

  function stepAudioLoop(nowMs) {
    if (!lastFrameMs) lastFrameMs = nowMs;
    const dt = Math.min(0.08, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;

    const maxVol = getTargetBgmVolume();
    if (nowMs < duckHoldUntil) {
      duckLevel += (0.35 - duckLevel) * Math.min(1, dt * 16);
    } else {
      duckLevel += (1.0 - duckLevel) * Math.min(1, dt * 3.8);
    }

    const fadeStep = dt / 0.6;
    let needsMoreFrames = (nowMs < duckHoldUntil) || (Math.abs(1.0 - duckLevel) > 0.005);

    for (let i = 0; i < decks.length; i++) {
      const d = decks[i];
      const want = (unlocked && maxVol > 0 && d.targetWeight > 0) ? 1 : 0;
      if (want > d.weight) {
        d.weight = Math.min(1, d.weight + fadeStep);
      } else if (want < d.weight) {
        d.weight = Math.max(0, d.weight - fadeStep);
      }

      if (Math.abs(want - d.weight) > 0.002) {
        needsMoreFrames = true;
      }

      const outVol = Math.max(0, Math.min(1, d.weight * maxVol * duckLevel));
      d.el.volume = outVol;

      if (want > 0 && maxVol > 0 && unlocked) {
        tryPlayDeck(d);
      } else if (d.weight <= 0.002 && !d.el.paused) {
        d.el.pause();
      }
    }

    if (needsMoreFrames) {
      rafId = requestAnimationFrame(stepAudioLoop);
    } else {
      rafId = null;
      lastFrameMs = 0;
    }
  }

  function kickLoop() {
    if (!rafId && typeof requestAnimationFrame !== 'undefined') {
      lastFrameMs = 0;
      rafId = requestAnimationFrame(stepAudioLoop);
    }
  }

  function playSfx(key, opts = {}) {
    const cfg = (QF.STATE && QF.STATE.settings) || {};
    if (cfg.muted || pageHidden || typeof Audio === 'undefined') return;
    const spec = SFX_SOURCES[key];
    if (!spec) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (lastPlayMs[key] && (now - lastPlayMs[key]) < 35) return;
    lastPlayMs[key] = now;

    if (!unlocked) {
      unlocked = true;
      syncAudioState();
    }

    let pool = sfxPools[key];
    if (!pool) {
      pool = { list: [], idx: 0, baseVol: spec.vol };
      sfxPools[key] = pool;
    }

    // Pick an idle finished/paused voice first; lazily allocate up to spec.voices
    let voice = pool.list.find(v => v.paused || v.ended);
    if (!voice && pool.list.length < spec.voices) {
      const a = new Audio(spec.src);
      a.preload = 'auto';
      a.volume = spec.vol;
      pool.list.push(a);
      voice = a;
    }
    if (!voice) {
      voice = pool.list[pool.idx % pool.list.length];
      pool.idx = (pool.idx + 1) % pool.list.length;
    }

    const volScale = opts.vol !== undefined ? opts.vol : 1;
    const rate = opts.rate !== undefined ? opts.rate : 1;
    try {
      if (!voice.paused && !voice.ended) {
        voice.pause();
      }
      if (voice.readyState >= 1) {
        voice.currentTime = 0;
      }
      voice.volume = Math.max(0, Math.min(1, pool.baseVol * volScale));
      if ('preservesPitch' in voice) voice.preservesPitch = false;
      voice.playbackRate = Math.max(0.7, Math.min(1.4, rate));
      const p = voice.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (_) {}
  }

  function pick(keys) {
    return keys[Math.floor(Math.random() * keys.length)];
  }

  function duck(seconds = 0.7) {
    duckHoldUntil = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + seconds * 1000;
    kickLoop();
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      pageHidden = Boolean(document.hidden);
      if (pageHidden) {
        for (const d of decks) {
          if (!d.el.paused) d.el.pause();
        }
      } else {
        syncAudioState();
      }
    });
  }

  return {
    unlock() {
      const wasUnlocked = unlocked;
      unlocked = true;
      if (!wasUnlocked || (activeDeckIdx >= 0 && decks[activeDeckIdx].el.paused)) {
        syncAudioState();
      }
    },

    applySettings() {
      syncAudioState();
    },

    setMusicMode(mode) {
      const nextMode = mode || 'none';
      const prevSrc = currentBgmSrc;
      musicMode = nextMode;
      const nextSrc = resolveBgmSrc();
      if (nextMode === 'victory' && nextSrc !== prevSrc && activeDeckIdx >= 0) {
        const other = decks[1 - activeDeckIdx];
        if (other && other.src === nextSrc) {
          try { other.el.currentTime = 0; } catch (_) {}
        }
      }
      syncAudioState();
    },

    setComboHype(streak = 0) {
      comboHype = Math.max(0, streak | 0);
    },

    getMusicMode() {
      return musicMode;
    },

    setPaused(isPaused) {
      paused = Boolean(isPaused);
      syncAudioState();
    },

    blip() {
      playSfx('click', { vol: 0.78, rate: 1.04 });
    },

    partToggle(isOn = true) {
      playSfx('click', { vol: 0.9, rate: isOn ? 1.12 : 0.88 });
    },

    select() {
      playSfx('select', { vol: 0.95, rate: 1.0 });
    },

    correct(streak = 1) {
      const pitch = 1 + Math.min(7, Math.max(0, (streak | 0) - 1)) * 0.035;
      playSfx('correct', { vol: 0.92, rate: pitch });
    },

    comboMilestone(streak = 3) {
      playSfx('select', { vol: 1.05, rate: streak >= 5 ? 1.16 : 1.08 });
      setTimeout(() => playSfx('awaken', { vol: 0.55, rate: 1.18 }), 55);
    },

    fighterAttack(fighterId, isSuper = false) {
      const rate = isSuper ? 0.92 : 1.06;
      if (fighterId === 'shakespeare' || fighterId === 'libai' || fighterId === 'zhugeliang') {
        playSfx('slash1', { vol: isSuper ? 1.05 : 0.82, rate });
      } else if (fighterId === 'elon' || fighterId === 'jensen' || fighterId === 'einstein' || fighterId === 'stevejobs') {
        playSfx('laser', { vol: isSuper ? 1.0 : 0.78, rate });
      } else if (fighterId === 'beethoven') {
        playSfx('whoosh', { vol: isSuper ? 1.05 : 0.85, rate: rate * 0.92 });
        if (isSuper) playSfx('gong', { vol: 0.55, rate: 1.15 });
      } else if (fighterId === 'brucelee' || fighterId === 'stevenhe') {
        playSfx('slash2', { vol: isSuper ? 1.05 : 0.84, rate: rate * 1.08 });
      } else {
        playSfx('whoosh', { vol: isSuper ? 1.05 : 0.85, rate });
      }
    },

    skill() {
      playSfx('awaken', { vol: 0.78, rate: 1.12 });
    },

    readyChime(isSuper = false) {
      playSfx('select', { vol: isSuper ? 1.05 : 0.85, rate: isSuper ? 1.15 : 1.02 });
    },

    shieldBlock() {
      playSfx('shield', { vol: 1.0, rate: 0.98 + Math.random() * 0.08 });
    },

    vs() {
      duck(0.95);
      playSfx('gong', { vol: 1.0, rate: 0.95 });
      setTimeout(() => playSfx('explosion', { vol: 0.62, rate: 0.92 }), 110);
    },

    roundStart() {
      duck(0.65);
      playSfx('gong', { vol: 0.92, rate: 1.05 });
    },

    fightGo() {
      playSfx('slash2', { vol: 0.95, rate: 1.06 });
      playSfx('hitHeavy1', { vol: 0.72, rate: 1.04 });
    },

    countdownTick(sec) {
      playSfx('click', { vol: sec <= 3 ? 1.05 : 0.75, rate: sec <= 3 ? 1.24 : 1.06 });
    },

    hit(powerOrHeavy = false, opts = {}) {
      const tier = typeof powerOrHeavy === 'string'
        ? powerOrHeavy
        : (powerOrHeavy ? 'heavy' : 'light');
      const isSuper = tier === 'super';
      const isCrit = tier === 'crit' || Boolean(opts.isCrit) || Boolean(opts.isAwakened);
      const isHeavy = tier === 'heavy' || isCrit || isSuper;

      const streakBoost = 1 + Math.min(8, Math.max(0, opts.streak || 0)) * 0.022;
      const jitter = 0.95 + Math.random() * 0.1;
      const rate = streakBoost * jitter;
      const fid = opts.fighterId || '';

      try {
        if (!cfg.muted && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(isSuper ? [28, 18, 42] : (isCrit ? [22, 12, 24] : isHeavy ? 18 : 10));
        }
      } catch {}

      if (opts.shielded && !opts.pierced) {
        playSfx('shield', { vol: 0.95, rate });
        playSfx(pick(['hitLight1', 'hitLight2']), { vol: 0.65, rate: rate * 0.92 });
      } else {
        const hitKey = isHeavy ? pick(['hitHeavy1', 'hitHeavy2']) : pick(['hitLight1', 'hitLight2']);
        playSfx(hitKey, { vol: isSuper ? 1.15 : isCrit ? 1.05 : isHeavy ? 0.96 : 0.86, rate });
      }

      if (fid === 'shakespeare' || fid === 'libai' || fid === 'zhugeliang') {
        playSfx(pick(['slash1', 'slash2']), { vol: isHeavy ? 0.92 : 0.74, rate: rate * 1.02 });
      } else if (fid === 'elon' || fid === 'jensen' || fid === 'einstein' || fid === 'stevejobs') {
        playSfx('laser', { vol: isHeavy ? 0.90 : 0.72, rate });
      } else if ((fid === 'churchill' || fid === 'beethoven' || fid === 'brucelee' || fid === 'stevenhe') && isHeavy) {
        playSfx('explosion', { vol: fid === 'brucelee' ? 0.62 : 0.68, rate: fid === 'stevenhe' ? 1.08 : 0.88 });
      }

      if (opts.pierced) {
        playSfx('slash2', { vol: 1.0, rate: 1.16 });
      }
      if (isSuper || (isCrit && Math.random() < 0.75)) {
        playSfx('explosion', { vol: isSuper ? 1.1 : 0.74, rate: isSuper ? 0.92 : 1.05 });
      }
    },

    superMove() {
      duck(1.25);
      playSfx('awaken', { vol: 0.95, rate: 1.04 });
      setTimeout(() => playSfx('explosion', { vol: 1.05, rate: 0.94 }), 150);
      try { if (!cfg.muted && navigator.vibrate) navigator.vibrate([30, 15, 45]); } catch {}
    },

    awakenReady() {
      playSfx('select', { vol: 1.0, rate: 1.18 });
      playSfx('awaken', { vol: 0.65, rate: 1.15 });
    },

    awakenTransform() {
      duck(1.35);
      playSfx('awaken', { vol: 1.05, rate: 0.98 });
      setTimeout(() => playSfx('explosion', { vol: 0.95, rate: 0.90 }), 140);
      try { if (!cfg.muted && navigator.vibrate) navigator.vibrate([35, 20, 50]); } catch {}
    },

    domainClash() {
      duck(1.4);
      playSfx('gong', { vol: 0.95, rate: 0.88 });
      playSfx('explosion', { vol: 1.08, rate: 0.92 });
      setTimeout(() => playSfx('slash2', { vol: 0.95, rate: 1.10 }), 90);
    },

    wrong() {
      playSfx('wrong', { vol: 0.92, rate: 0.96 });
      try { if (!cfg.muted && navigator.vibrate) navigator.vibrate([24, 18, 24]); } catch {}
    },

    ko() {
      duck(1.55);
      playSfx('hitHeavy1', { vol: 1.1, rate: 0.86 });
      playSfx('explosion', { vol: 1.1, rate: 0.82 });
      try { if (!cfg.muted && navigator.vibrate) navigator.vibrate([60, 25, 90]); } catch {}
    },

    emoteChime() {
      playSfx('select', { vol: 0.72, rate: 1.24 });
      try { if (!cfg.muted && navigator.vibrate) navigator.vibrate(8); } catch {}
    },

    win() {
      duck(1.2);
      playSfx('win', { vol: 1.05, rate: 1.0 });
    },

    speakSentence(rawText) {
      if (cfg.muted || typeof window === 'undefined' || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') return;
      const clean = String(rawText || '')
        .replace(/\[\[BLANK\]\]/g, ' blank ')
        .replace(/_{2,}/g, ' blank ')
        .replace(/@@([^@]+)@@/g, '$1')
        .replace(/==([^=]+)==/g, '$1')
        .replace(/\([^)]*\)/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!clean) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(clean);
        const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
        const enVoice = voices.find(v => /^en[-_](GB|US|AU)/i.test(v.lang)) || voices.find(v => /^en/i.test(v.lang));
        if (enVoice) u.voice = enVoice;
        u.lang = (enVoice && enVoice.lang) || 'en-GB';
        u.rate = 0.94;
        u.pitch = 1.0;
        u.volume = 0.95;
        window.speechSynthesis.speak(u);
      } catch {}
    },

    parry() {
      const cfg = (QF.STATE && QF.STATE.settings) || {};
      duck(0.6);
      playSfx('gong', { vol: 0.92, rate: 1.48 });
      playSfx('shield', { vol: 1.05, rate: 1.32 });
      playSfx('slash2', { vol: 0.85, rate: 1.38 });
      try { if (!cfg.muted && navigator.vibrate) navigator.vibrate([18, 12, 34]); } catch {}
    },

    guardCrush() {
      const cfg = (QF.STATE && QF.STATE.settings) || {};
      duck(0.9);
      playSfx('explosion', { vol: 1.05, rate: 1.12 });
      playSfx('gong', { vol: 0.82, rate: 0.72 });
      try { if (!cfg.muted && navigator.vibrate) navigator.vibrate([38, 18, 38]); } catch {}
    },

    dash() {
      playSfx('whoosh', { vol: 0.76, rate: 1.18 + Math.random() * 0.14 });
    },

    announce(rawText, opts = {}) {
      if (typeof window === 'undefined' || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') return;
      const settings = (QF.STATE && QF.STATE.settings) || {};
      if (settings.muted || settings.sfxEnabled === false) return;
      const clean = String(rawText || '').replace(/\s+/g, ' ').trim();
      if (!clean) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(clean);
        const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
        const enVoice = voices.find(v => /^en[-_](US|GB|AU)/i.test(v.lang)) || voices.find(v => /^en/i.test(v.lang));
        if (enVoice) u.voice = enVoice;
        u.lang = (enVoice && enVoice.lang) || 'en-US';
        u.rate = typeof opts.rate === 'number' ? opts.rate : 1.18;
        u.pitch = typeof opts.pitch === 'number' ? opts.pitch : 0.94;
        u.volume = typeof opts.volume === 'number' ? opts.volume : 0.92;
        window.speechSynthesis.speak(u);
      } catch {}
    },

    stopSpeech() {
      try {
        if (typeof window !== 'undefined' && window.speechSynthesis) {
          window.speechSynthesis.cancel();
        }
      } catch {}
    }
  };
})();
