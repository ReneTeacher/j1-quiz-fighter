// Starlight Boutique — Dedicated Dreamy City-Pop / Music-Box Audio Engine (100% OFFLINE_SAFE)
window.QF = window.QF || {};

QF.StudioAudio = (() => {
  const BGM_SRC = 'assets/audio/bgm_studio.mp3';
  const SFX_MAP = {
    pop: 'assets/audio/sfx_studio_pop.mp3',
    sparkle: 'assets/audio/sfx_studio_sparkle.mp3',
    shutter: 'assets/audio/sfx_studio_shutter.mp3'
  };
  let bgm = null;
  let unlocked = false;
  let bgmOn = true;
  let sfxOn = true;
  const pools = {};

  function loadPrefs() {
    try {
      if (window.localStorage) {
        if (localStorage.getItem('sb_bgm_on') === '0') bgmOn = false;
        if (localStorage.getItem('sb_sfx_on') === '0') sfxOn = false;
      }
    } catch (_) {}
  }

  function ensureBgm() {
    if (bgm || typeof Audio === 'undefined') return;
    bgm = new Audio(BGM_SRC);
    bgm.loop = true;
    bgm.preload = 'auto';
    bgm.volume = 0.34;
  }

  function tryStartBgm() {
    if (!unlocked || !bgmOn) return;
    ensureBgm();
    if (bgm && bgm.paused) {
      const p = bgm.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  }

  function unlock() {
    if (!unlocked) {
      unlocked = true;
      loadPrefs();
    }
    tryStartBgm();
  }

  function play(name) {
    if (!sfxOn || typeof Audio === 'undefined') return;
    const src = SFX_MAP[name];
    if (!src) return;
    if (!pools[name]) {
      pools[name] = [new Audio(src), new Audio(src)];
      pools[name].forEach(a => { a.preload = 'auto'; a.volume = name === 'pop' ? 0.42 : 0.62; });
    }
    const arr = pools[name];
    const el = arr.find(a => a.paused || a.ended) || arr[0];
    try {
      el.currentTime = 0;
      const p = el.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (_) {}
  }

  function toggleBgm() {
    unlocked = true;
    bgmOn = !bgmOn;
    try { if (window.localStorage) localStorage.setItem('sb_bgm_on', bgmOn ? '1' : '0'); } catch (_) {}
    ensureBgm();
    if (bgm) {
      if (bgmOn) tryStartBgm();
      else bgm.pause();
    }
    return bgmOn;
  }

  function toggleSfx() {
    sfxOn = !sfxOn;
    try { if (window.localStorage) localStorage.setItem('sb_sfx_on', sfxOn ? '1' : '0'); } catch (_) {}
    if (sfxOn) play('pop');
    return sfxOn;
  }

  loadPrefs();
  return {
    unlock,
    play,
    toggleBgm,
    toggleSfx,
    isBgmOn: () => bgmOn,
    isSfxOn: () => sfxOn,
    getBgmSrc: () => BGM_SRC
  };
})();
