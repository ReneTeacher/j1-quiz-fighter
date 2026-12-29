// Storm Arena 3.0 — "STREET BRAWL": 60 FPS Real-Time Street Fighter Engine + 4-Pillar Grammar-to-Power (100% OFFLINE_SAFE)
window.QF = window.QF || {};

QF.Brawl = (() => {
  const WORLD_W = 1520;
  const X_MIN = 105;
  const X_MAX = 1415;
  const GRAVITY = 2850;
  const BASE_MAX_HP = 200;
  const BOSS_MAX_HP = 340;
  const ROUND_SEC = 99;
  const MAX_GRAMMAR_AMMO = 6;

  function getMoveAmmoCost(kind) {
    if (kind === 'light' || kind === 'light1' || kind === 'light2' || kind === 'light3' || kind === 'air') return 1;
    if (kind === 'heavy' || kind === 'overhead' || kind === 'sweep' || kind === 'throw' ||
        kind === 'special' || kind === 'shoryuken' || kind === 'tatsu' || kind === 'drive_impact') return 2;
    return 0;
  }

  function isHumanFighter(f) {
    return Boolean(state && f && (f.side === 0 || (isTwoPlayerMode() && !(state.mode === 'tvpad2p' && state.tvP2Ai))));
  }

  function triggerAmmoEmptyFeedback(f, cost) {
    if (!state || !f) return;
    const now = performance.now();
    if (now - (f.lastEmptyWarnAt || 0) < 650) return;
    f.lastEmptyWarnAt = now;
    const msg = (cost > 1 && (f.grammarAmmo || 0) === 1)
      ? 'NEED 2⚡ • USE LIGHT OR ANSWER!'
      : '🔒 ANSWER GRAMMAR TO ATTACK!';
    spawnPopup(f.x, f.y + 215, msg, '#fde047', 1.0);
    if (QF.Audio && QF.Audio.blip) QF.Audio.blip();
    const gBar = document.getElementById('brawlGrammarBar');
    if (gBar) {
      gBar.classList.remove('need-answer');
      void gBar.offsetWidth;
      gBar.classList.add('need-answer');
      clearTimeout(gBar._needT);
      gBar._needT = setTimeout(() => gBar.classList.remove('need-answer'), 450);
    }
    const qRow = document.getElementById(`bbpQuiz${f.side}`);
    if (qRow) {
      qRow.classList.remove('shake');
      void qRow.offsetWidth;
      qRow.classList.add('shake');
      clearTimeout(qRow._shkT);
      qRow._shkT = setTimeout(() => qRow.classList.remove('shake'), 400);
    }
  }

  const STYLE_TIERS = [
    { rank: 'D',   min: 0,   label: 'DULL',        color: '#94a3b8' },
    { rank: 'C',   min: 22,  label: 'CRISP',       color: '#38bdf8' },
    { rank: 'B',   min: 48,  label: 'BRUTAL',      color: '#34d399' },
    { rank: 'A',   min: 82,  label: 'ANARCHIC',    color: '#fbbf24' },
    { rank: 'S',   min: 125, label: 'SAVAGE',      color: '#f97316' },
    { rank: 'SS',  min: 175, label: 'SENSATIONAL', color: '#f43f5e' },
    { rank: 'SSS', min: 235, label: 'GRAMMAR GOD', color: '#fef08a' }
  ];

  const SPECIAL_SPECS = {
    brucelee:    { kind: 'rush',       name: 'DRAGON LUNGE',      color: '#facc15', accent: '#fef08a', speed: 1020, dmg: 20, multi: 2, launch: 420 },
    ishowspeed:  { kind: 'rush',       name: 'HYPER BICYCLE',     color: '#ef4444', accent: '#fca5a5', speed: 1080, dmg: 21, multi: 2, launch: 440 },
    mulan:       { kind: 'rush',       name: 'BLOSSOM CYCLONE',   color: '#fb7185', accent: '#fecdd3', speed: 990,  dmg: 20, multi: 2, launch: 460 },
    lisa:        { kind: 'rush',       name: 'NEON ENCORE RUSH',  color: '#f472b6', accent: '#fdf2f8', speed: 1040, dmg: 20, multi: 2, launch: 450 },
    elon:        { kind: 'projectile', name: 'STARLINK PLASMA',   color: '#38bdf8', accent: '#e0f2fe', projKind: 'beam',   speed: 980, dmg: 19 },
    einstein:    { kind: 'projectile', name: 'GRAVITY ORB',       color: '#c084fc', accent: '#f3e8ff', projKind: 'orb',    speed: 680, dmg: 20 },
    curie:       { kind: 'projectile', name: 'RADIUM BOLT',       color: '#22d3ee', accent: '#cffafe', projKind: 'bolt',   speed: 920, dmg: 19 },
    jensen:      { kind: 'projectile', name: 'TENSOR OVERCLOCK',  color: '#84cc16', accent: '#ecfccb', projKind: 'twin',   speed: 860, dmg: 18 },
    stevejobs:   { kind: 'projectile', name: 'KEYNOTE LASER',     color: '#60a5fa', accent: '#dbeafe', projKind: 'beam',   speed: 1040, dmg: 19 },
    mrrene:      { kind: 'trick',      name: 'STRATOCASTER WAVE', color: '#3b82f6', accent: '#bae6fd', projKind: 'sonic',  speed: 820, dmg: 20 },
    mrbryan:     { kind: 'trick',      name: 'DREAMY WAND STAR',  color: '#ec4899', accent: '#fbcfe8', projKind: 'homing', speed: 620, dmg: 19 },
    stevenhe:    { kind: 'trick',      name: 'SLIPPER BOOMERANG', color: '#ef4444', accent: '#fef08a', projKind: 'boom',   speed: 780, dmg: 18 },
    zhugeliang:  { kind: 'trick',      name: 'RED CLIFF GALE',    color: '#10b981', accent: '#a7f3d0', projKind: 'tornado',speed: 600, dmg: 19 },
    joan:        { kind: 'power',      name: 'AEGIS CHARGE',      color: '#3b82f6', accent: '#fde047', speed: 820,  dmg: 22, armor: true },
    churchill:   { kind: 'power',      name: 'IRON LION SLAM',    color: '#f59e0b', accent: '#fef3c7', speed: 760,  dmg: 23, armor: true },
    mrbeast:     { kind: 'power',      name: 'GOLDEN VAULT DROP', color: '#eab308', accent: '#fef9c3', speed: 740,  dmg: 22, armor: true },
    shakespeare: { kind: 'power',      name: 'QUILL CRESCENT',    color: '#fbbf24', accent: '#ffffff', projKind: 'wave',   speed: 840, dmg: 21 },
    beethoven:   { kind: 'power',      name: 'SYMPHONY SHOCK',    color: '#fde047', accent: '#ffffff', projKind: 'wave',   speed: 780, dmg: 21 },
    taylor:      { kind: 'power',      name: 'ERAS STARBURST',    color: '#f472b6', accent: '#fde047', projKind: 'orb',    speed: 760, dmg: 20 },
    libai:       { kind: 'power',      name: 'MOONLIT BLADE',     color: '#0ea5e9', accent: '#e0f2fe', projKind: 'wave',   speed: 900, dmg: 22 },
    luther:      { kind: 'power',      name: 'CATHEDRAL HAMMER',  color: '#fbbf24', accent: '#fff7ed', speed: 730,  dmg: 23, armor: true }
  };

  const BOSS_SPECS = {
    tense_rex: {
      id: 'tense_rex', name: 'TENSE REX', short: 'TENSE REX', worldId: 'tense_rex',
      color: '#f97316', glow: '#fde047', scale: 1.44, maxHp: 320, maxArmor: 100,
      idle: 'assets/bosses/tense_rex.webp', attack: 'assets/bosses/tense_rex_attack.webp', ko: 'assets/bosses/tense_rex_ko.webp',
      idleFlip: -1, attackFlip: 1,
      tag: 'PREHISTORIC ACTION BOSS', gimmick: 'Jump volcanic waves • Parry jaw rush'
    },
    tesla: {
      id: 'tesla', name: 'NIKOLA TESLA', short: 'TESLA', worldId: 'tesla',
      color: '#38bdf8', glow: '#bae6fd', scale: 1.32, maxHp: 340, maxArmor: 100,
      idle: 'assets/bosses/tesla.webp', attack: 'assets/bosses/tesla_attack.webp', ko: 'assets/bosses/tesla_ko.webp',
      idleFlip: 1, attackFlip: 1,
      tag: 'STORM COIL BOSS', gimmick: 'Dodge 3 lightning pillars • Parry orbs'
    },
    lord_null: {
      id: 'lord_null', name: 'LORD NULL', short: 'LORD NULL', worldId: 'lord_null',
      color: '#f43f5e', glow: '#fda4af', scale: 1.38, maxHp: 380, maxArmor: 115,
      idle: 'assets/bosses/lord_null.webp', attack: 'assets/bosses/lord_null_attack.webp', ko: 'assets/bosses/lord_null_ko.webp',
      idleFlip: 1, attackFlip: 1,
      tag: 'FINAL ECLIPSE BOSS', gimmick: 'Leap blank-page traps • Break scythe armor'
    }
  };

  const PERK_POOL = [
    { id: 'turbo_dash',   gold: false, icon: '⚡', title: 'TURBO DASH',      desc: 'Dash speed +25% & lower cooldown' },
    { id: 'iron_guard',   gold: false, icon: '🛡', title: 'IRON AEGIS',      desc: 'Guard bar +45% & chip DMG -40%' },
    { id: 'long_od',      gold: true,  icon: '🔥', title: 'BLAZING GRAMMAR', desc: 'Overdrive grants 5 enchanted hits (+80% DMG)' },
    { id: 'double_proj',  gold: true,  icon: '✨', title: 'TWIN ECHO ART',   desc: 'Special & Pet launch a bonus echo projectile' },
    { id: 'parry_heal',   gold: true,  icon: '💚', title: 'PARRY SIPHON',    desc: 'Perfect Parry restores +12% HP & +35% EX' },
    { id: 'armor_break',  gold: true,  icon: '💥', title: 'TITAN BREAKER',   desc: 'Heavy & Special deal +45% Guard & Boss Armor DMG' }
  ];

  const AI_PROFILES = {
    rookie:      { name: 'ROOKIE',      aggro: 0.36, blockRate: 0.16, parryRate: 0.02, reactMs: 560, grammarRate: 0.04, speedMult: 0.84, punishRate: 0.22, throwRate: 0.12, neutralMin: 0.48, neutralMax: 0.75 },
    brawler:     { name: 'BRAWLER',     aggro: 0.54, blockRate: 0.30, parryRate: 0.06, reactMs: 390, grammarRate: 0.07, speedMult: 0.94, punishRate: 0.48, throwRate: 0.24, neutralMin: 0.34, neutralMax: 0.56 },
    champion:    { name: 'CHAMPION',    aggro: 0.68, blockRate: 0.44, parryRate: 0.12, reactMs: 280, grammarRate: 0.10, speedMult: 1.02, punishRate: 0.74, throwRate: 0.38, neutralMin: 0.24, neutralMax: 0.42 },
    grandmaster: { name: 'GRANDMASTER', aggro: 0.82, blockRate: 0.56, parryRate: 0.18, reactMs: 195, grammarRate: 0.14, speedMult: 1.08, punishRate: 0.90, throwRate: 0.50, neutralMin: 0.18, neutralMax: 0.32 }
  };

  // Snappy, hard-hitting Street Fighter frame data, neutral gaps & command moves (seconds)
  const ATTACK_DEFS = {
    light1:   { dur: 0.24, a0: 0.05, a1: 0.12, gap: 0.05, reach: 150, dmg: 9,  hitstun: 0.25, blockstun: 0.13, pushHit: 185, pushBlkDef: 170, pushBlkAtk: 95,  guardDmg: 34,  lunge: 90 },
    light2:   { dur: 0.28, a0: 0.06, a1: 0.14, gap: 0.07, reach: 162, dmg: 11, hitstun: 0.27, blockstun: 0.14, pushHit: 225, pushBlkDef: 220, pushBlkAtk: 115, guardDmg: 44,  lunge: 120 },
    light3:   { dur: 0.40, a0: 0.08, a1: 0.17, gap: 0.11, reach: 174, dmg: 15, hitstun: 0.36, blockstun: 0.15, pushHit: 360, pushBlkDef: 380, pushBlkAtk: 200, guardDmg: 60,  lunge: 210 },
    heavy:    { dur: 0.54, a0: 0.14, a1: 0.26, gap: 0.14, reach: 198, dmg: 22, hitstun: 0.44, blockstun: 0.16, pushHit: 420, pushBlkDef: 450, pushBlkAtk: 225, guardDmg: 90,  lunge: 180, launch: 760 },
    overhead: { dur: 0.56, a0: 0.20, a1: 0.30, gap: 0.14, reach: 178, dmg: 17, hitstun: 0.38, blockstun: 0.16, pushHit: 185, pushBlkDef: 220, pushBlkAtk: 130, guardDmg: 85,  lunge: 180, overhead: true },
    sweep:    { dur: 0.48, a0: 0.10, a1: 0.21, gap: 0.13, reach: 184, dmg: 16, hitstun: 0.38, blockstun: 0.14, pushHit: 340, pushBlkDef: 290, pushBlkAtk: 155, guardDmg: 70,  lunge: 255, launch: 460 },
    air:      { dur: 0.34, a0: 0.06, a1: 0.24, gap: 0.04, reach: 168, dmg: 14, hitstun: 0.32, blockstun: 0.18, pushHit: 210, pushBlkDef: 200, pushBlkAtk: 85,  guardDmg: 50,  lunge: 0 },
    throw:    { dur: 0.46, a0: 0.07, a1: 0.14, gap: 0.12, reach: 124, dmg: 18, hitstun: 0.44, blockstun: 0,    pushHit: 600, pushBlkDef: 0,   pushBlkAtk: 0,   guardDmg: 0,   lunge: 110, launch: 520 },
    shoryuken:{ dur: 0.68, a0: 0.08, a1: 0.28, gap: 0.20, reach: 160, dmg: 23, hitstun: 0.48, blockstun: 0.16, pushHit: 320, pushBlkDef: 360, pushBlkAtk: 210, guardDmg: 95,  lunge: 155, launch: 790, antiAir: true },
    tatsu:    { dur: 0.58, a0: 0.10, a1: 0.34, gap: 0.16, reach: 176, dmg: 20, hitstun: 0.40, blockstun: 0.16, pushHit: 540, pushBlkDef: 420, pushBlkAtk: 160, guardDmg: 80,  lunge: 480, launch: 340, cornerCarry: true },
    drive_impact: { dur: 1.32, a0: 0.86, a1: 1.02, gap: 0.18, reach: 212, dmg: 26, hitstun: 0.56, blockstun: 0.22, pushHit: 650, pushBlkDef: 490, pushBlkAtk: 145, guardDmg: 140, lunge: 310, launch: 600 }
  };

  // Authentic Street Fighter combo routes with live step tracking & completion bonuses
  const COMBO_ROUTES = [
    {
      id: 'street_target',
      name: 'STREET TARGET',
      tokens: ['light', 'light', 'special_any'],
      labels: ['LIGHT', 'LIGHT', 'SPECIAL'],
      keys1p: ['J', 'J', 'L'],
      keys2p: ['Z', 'Z', 'C'],
      bonusEx: 14, bonusDmg: 10, bonusStyle: 36
    },
    {
      id: 'air_rave',
      name: 'AIR RAVE LAUNCHER',
      tokens: ['light', 'heavy', 'air', 'special_any'],
      labels: ['LIGHT', 'HEAVY', 'JUMP+AIR', 'DRAGON/SPEC'],
      keys1p: ['J', 'K', 'W→J', '↓+L'],
      keys2p: ['Z', 'X', 'W→Z', 'S+C'],
      bonusEx: 22, bonusDmg: 15, bonusStyle: 52
    },
    {
      id: 'guard_breaker',
      name: 'GUARD BREAKER MIX',
      tokens: ['overhead', 'light', 'tatsu_or_spec'],
      labels: ['OVERHEAD', 'LIGHT', 'HURRICANE'],
      keys1p: ['→+K', 'J', '←+L'],
      keys2p: ['→+X', 'Z', '←+C'],
      bonusEx: 18, bonusDmg: 12, bonusStyle: 45
    },
    {
      id: 'grammar_drive',
      name: 'GRAMMAR DRIVE COMBO',
      tokens: ['light', 'heavy', 'drive_rush', 'special_any'],
      labels: ['LIGHT', 'HEAVY', 'GRAMMAR', 'SPECIAL'],
      keys1p: ['J', 'K', '1/2/3', '↓+L'],
      keys2p: ['Z', 'X', '1/2/3', 'S+C'],
      bonusEx: 30, bonusDmg: 22, bonusStyle: 70
    }
  ];

  // Auto-calibrated per-frame body-height boosts from normalize_all_brawl_sheets.py
  // (Low crouch-sweep special[3] kept natural at 1.0 except wide-weapon Joan/Mulan)
  const SHEET_FRAME_SCALES = {
    mrbryan: { combo: [1.10, 1.0, 1.09, 1.0], special: [1.0, 1.10, 1.0, 1.0] },
    mulan:   { combo: [1.16, 1.0, 1.0, 1.0],  special: [1.0, 1.16, 1.0, 1.06] },
    joan:    { move:  [1.0, 1.09, 1.0, 1.0],  combo:   [1.20, 1.38, 1.07, 1.0], special: [1.34, 1.38, 1.0, 1.22] }
  };

  const SHEET_VER = '20261221b';
  const SHEET_PAD_B_RATIO = 4 / 512;

  const PET_MAP = {
    pet_drone:  { key: 'drone',  color: '#38bdf8', name: 'DRONE' },
    pet_cat:    { key: 'cat',    color: '#facc15', name: 'LUCKY CAT' },
    pet_note:   { key: 'note',   color: '#c084fc', name: 'SPRITE' },
    pet_owl:    { key: 'owl',    color: '#fbbf24', name: 'SPARK OWL' },
    pet_fox:    { key: 'fox',    color: '#22d3ee', name: 'KITSUNE' },
    pet_dragon: { key: 'dragon', color: '#f97316', name: 'DRAGON' }
  };

  const canvas = document.getElementById('stage');
  const ctx = canvas ? canvas.getContext('2d') : null;
  const flashCanvas = document.createElement('canvas');
  const flashCtx = flashCanvas.getContext('2d');
  const imgCache = {};
  const HD_ACTION_FIGHTERS = new Set(['mrrene', 'mrbryan', 'brucelee', 'ishowspeed', 'mulan', 'elon', 'joan', 'lisa']);

  function preloadBrawlSheets(fid) {
    if (!HD_ACTION_FIGHTERS.has(fid)) return;
    ['stance', 'walk', 'move', 'combo', 'special'].forEach(k => loadImg(`assets/brawl_sheets/${fid}_${k}.webp?v=${SHEET_VER}`));
  }

  let state = null;
  let controlsBound = false;
  let keyHeld = {};
  let touchInput = { left: false, right: false, block: false, jump: false, stickX: 0 };
  const padInput = [
    { left: false, right: false, block: false },
    { left: false, right: false, block: false }
  ];
  const activeHoldPointers = new Map();
  let activeStickPointer = null;
  let stickOrigin = { x: 0, y: 0 };

  function isTwoPlayerMode(m) {
    const md = m != null ? m : (state && state.mode);
    return md === 'local2p' || md === 'smartboard2p' || md === 'tvpad2p';
  }

  function clearAllPadInputs() {
    padInput[0].left = padInput[0].right = padInput[0].block = false;
    padInput[1].left = padInput[1].right = padInput[1].block = false;
    activeHoldPointers.forEach(entry => {
      if (entry && entry.el) entry.el.classList.remove('pressed');
    });
    activeHoldPointers.clear();
  }

  function recomputePadHolds() {
    padInput[0].left = padInput[0].right = padInput[0].block = false;
    padInput[1].left = padInput[1].right = padInput[1].block = false;
    activeHoldPointers.forEach(entry => {
      if (entry && padInput[entry.side] && entry.key in padInput[entry.side]) {
        padInput[entry.side][entry.key] = true;
      }
    });
  }

  function tryDoubleTapDash(f, dir) {
    if (!f) return;
    const now = performance.now();
    if (f.lastTapDir === dir && (now - f.lastTapAt) < 260) {
      f.lastTapDir = 0;
      startDash(f, dir);
    } else {
      f.lastTapDir = dir;
      f.lastTapAt = now;
    }
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function rand(lo, hi) { return lo + Math.random() * (hi - lo); }

  function loadImg(src) {
    if (!src) return null;
    if (imgCache[src] && imgCache[src]._bad) delete imgCache[src];
    if (!imgCache[src]) {
      const im = new Image();
      im._bad = false;
      im.onerror = () => { im._bad = true; };
      im.src = src;
      imgCache[src] = im;
    }
    return imgCache[src];
  }

  function readyImg(im) {
    return Boolean(im && im.complete && im.naturalWidth > 0);
  }

  function getSpecialSpec(fighterId) {
    return SPECIAL_SPECS[fighterId] || SPECIAL_SPECS.elon;
  }

  function findFighter(id) {
    const list = (QF.FIGHTERS && QF.FIGHTERS.length) ? QF.FIGHTERS : [];
    return list.find(f => f.id === id) || list[0];
  }

  function getDeckQuestions() {
    let qs = [];
    try {
      if (QF.getSelectedDeck) {
        const sel = QF.getSelectedDeck(QF.STATE.settings);
        if (sel && Array.isArray(sel.questions)) qs = sel.questions.slice();
      }
    } catch (_) {}
    if (!qs.length && QF.topics && QF.topics[0] && Array.isArray(QF.topics[0].questions)) {
      qs = QF.topics[0].questions.slice();
    }
    return qs;
  }

  function cleanText(raw) {
    return String(raw || '')
      .replace(/\[\[BLANK\]\]/g, '____')
      .replace(/@@([^@]+)@@/g, '$1')
      .replace(/==([^=]+)==/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function buildBrawlPrompt() {
    if (!state || !state.deck.length) {
      return {
        id: 'fallback',
        prompt: 'Yesterday, he ____ to school early.',
        choices: ['went', 'goes', 'gone'],
        answer: 0,
        ruleHint: 'Use simple past (went) with "yesterday".',
        rawQ: null
      };
    }
    if (state.deckCursor >= state.deck.length) {
      shuffleInPlace(state.deck);
      state.deckCursor = 0;
    }
    const q = state.deck[state.deckCursor++];
    let prompt = cleanText(q.esent || q.question || '');
    if (q.wprompt && prompt.length < 56) {
      const shortWp = cleanText(q.wprompt).replace(/\(.*?\)/g, '').trim();
      if (shortWp && shortWp.length <= 30 && !prompt.toLowerCase().includes(shortWp.toLowerCase().slice(0, 10))) {
        prompt = prompt || shortWp;
      }
    }
    if (prompt.length > 98) prompt = prompt.slice(0, 95) + '...';
    const origChoices = Array.isArray(q.choices) ? q.choices.map(c => cleanText(c)) : ['is', 'are', 'am'];
    const correctIdx = clamp(Number(q.answer) || 0, 0, origChoices.length - 1);
    const correctText = origChoices[correctIdx] || origChoices[0];
    const distractors = origChoices.filter((_, i) => i !== correctIdx && origChoices[i]);
    shuffleInPlace(distractors);
    const three = [{ text: correctText, ok: true }];
    for (const d of distractors) {
      if (three.length >= 3) break;
      if (!three.some(x => x.text.toLowerCase() === d.toLowerCase())) {
        three.push({ text: d, ok: false });
      }
    }
    while (three.length < Math.min(3, Math.max(2, origChoices.length))) {
      three.push({ text: 'none', ok: false });
    }
    shuffleInPlace(three);
    const answer = three.findIndex(x => x.ok);
    const ruleHint = (QF.Battle && QF.Battle.getGrammarRuleHint)
      ? QF.Battle.getGrammarRuleHint(q)
      : 'Check time markers and subject-verb agreement!';
    return {
      id: q.id || prompt.slice(0, 40),
      prompt,
      choices: three.map(x => x.text.length > 34 ? x.text.slice(0, 32) + '..' : x.text),
      answer: Math.max(0, answer),
      ruleHint,
      rawQ: q,
      correctText
    };
  }

  function shuffleInPlace(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
  }

  function makeFighterObj(side, fDef, x, opts = {}) {
    const isBoss = Boolean(opts.isBoss);
    const bossDef = isBoss ? opts.bossDef : null;
    const maxHp = isBoss ? bossDef.maxHp : Math.round(BASE_MAX_HP * (fDef.hpMult || 1.0));
    const skinId = (!isBoss && QF.Characters && QF.Characters.getEquippedSkinId)
      ? QF.Characters.getEquippedSkinId(fDef.id)
      : '';
    const petId = (side === 0 && !isBoss && QF.Net && QF.Net.getAccount && QF.Net.getAccount())
      ? (QF.Net.getAccount().equippedPet || 'pet_none')
      : 'pet_none';
    const petInfo = (side === 0 && PET_MAP[petId]) ? PET_MAP[petId] : null;
    if (isBoss) {
      loadImg(bossDef.idle);
      loadImg(bossDef.attack);
      loadImg(bossDef.ko);
    } else {
      ['idle', 'attack', 'skill', 'guard', 'hit', 'super', 'awakened', 'victory'].forEach(p => {
        const u = QF.Characters.getSpriteUrl(fDef.id, p, p === 'awakened', skinId);
        if (u) loadImg(u);
      });
      preloadBrawlSheets(fDef.id);
    }
    if (petInfo) {
      loadImg(`assets/pets/pet_${petInfo.key}_idle.webp`);
      loadImg(`assets/pets/pet_${petInfo.key}_cheer.webp`);
    }

    return {
      side,
      isBoss,
      bossDef,
      fighter: fDef,
      skinId,
      name: isBoss ? bossDef.name : (fDef.short || fDef.name),
      color: isBoss ? bossDef.color : (fDef.color || '#38bdf8'),
      glow: isBoss ? bossDef.glow : (fDef.glow || '#fde047'),
      spec: isBoss ? { kind: 'boss', name: 'BOSS ART', color: bossDef.color, accent: bossDef.glow } : getSpecialSpec(fDef.id),
      x,
      y: 0,
      vx: 0,
      vy: 0,
      facing: side === 0 ? 1 : -1,
      hp: maxHp,
      maxHp,
      drainHp: maxHp,
      ex: opts.startEx || (side === 0 ? 35 : 15),
      guard: 600,
      maxGuard: 600,
      burnoutTimer: 0,
      inBurnout: false,
      recentMoves: [],
      grammarStreak: 0,
      grammarAmmo: opts.grammarLock ? 0 : MAX_GRAMMAR_AMMO,
      grammarLockout: 0,
      wrongChoiceIdx: -1,
      lastAtkAmmoCost: 0,
      lastEmptyWarnAt: 0,
      diArmorHits: 0,
      walkingBack: false,
      armor: isBoss ? bossDef.maxArmor : 0,
      maxArmor: isBoss ? bossDef.maxArmor : 0,
      staggerTimer: 0,
      // Action state
      state: 'idle', // idle|walk|dash|jump|atk|block|hitstun|launch|dizzy|ko|victory|ultra
      atkKind: '',   // light1|light2|light3|heavy|air|special
      stateTimer: 0,
      atkDuration: 0,
      atkActiveStart: 0,
      atkActiveEnd: 0,
      atkHitDone: false,
      atkHitResult: 'none', // none|hit|block
      atkVfxSpawned: false,
      atkCancelable: false,
      atkQueued: '',
      atkGapCd: 0,
      blockstunTimer: 0,
      blockHoldTime: 0,
      vanishCd: 0,
      throwPressAt: 0,
      lastLightPressAt: 0,
      lastHeavyPressAt: 0,
      lastTapDir: 0,
      lastTapAt: 0,
      walkPhase: side * 1.3,
      walkDist: 0,
      projPending: false,
      comboCount: 0,
      hitsTakenCombo: 0,
      comboChain: [],
      completedRoutesInCombo: new Set(),
      activeRouteIdx: 0,
      comboMasterFlash: 0,
      lastRouteCompleted: '',
      driveRushedInCombo: false,
      lastHitBy: 0,
      hitFlash: 0,
      hitFlashColor: '#ffffff',
      invulnTimer: 0,
      parryWindow: 0,
      specialCd: 0,
      dashCd: 0,
      overdriveHits: 0,
      overdriveTimer: 0,
      burstUsed: false,
      awakenTimer: 0,
      roundsWon: 0,
      // Visual rigging
      scaleX: 1,
      scaleY: 1,
      rot: 0,
      bobPhase: side * 2.1,
      afterimages: [],
      afterTick: 0,
      dustTick: 0,
      // AI memory
      aiTimer: 0.25,
      aiAction: 'approach',
      aiPhase: 'footsie',
      aiPhaseTimer: 0.4,
      aiGrammarTimer: rand(6, 10),
      aiAmmoTimer: 4.2,
      bossAttackTick: 2.2,
      bossPhase2: false,
      // Perks
      perks: new Set(),
      // Pet
      pet: petInfo ? { ...petInfo, x: x - 65, y: 120, cheer: 0 } : null,
      // Track last combo damage for Dojo
      comboDmg: 0,
      comboTimer: 0,
      // Jump buffer
      coyoteJump: 0
    };
  }

  function makeLadderQueue(playerFighterId) {
    const all = (QF.FIGHTERS || []).filter(f => f.id !== playerFighterId && HD_ACTION_FIGHTERS.has(f.id));
    shuffleInPlace(all);
    return all.slice(0, 5).map(f => ({ kind: 'fighter', id: f.id }));
  }

  function start(opts = {}) {
    if (QF.Battle && QF.Battle.stopMatch) QF.Battle.stopMatch();
    const mode = opts.mode || 'duel'; // duel|ladder|boss|local2p|dojo
    const diff = AI_PROFILES[opts.diff] ? opts.diff : 'brawler';
    const reqP1 = opts.p1Id || (QF.STATE.players[0] && QF.STATE.players[0].fighterId) || 'brucelee';
    const safeP1 = HD_ACTION_FIGHTERS.has(reqP1) ? reqP1 : 'brucelee';
    const p1Def = findFighter(safeP1);

    let ladderQueue = [];
    let ladderStage = 0;
    const reqP2 = opts.p2Id || (safeP1 === 'elon' ? 'brucelee' : 'elon');
    const safeP2 = HD_ACTION_FIGHTERS.has(reqP2) ? reqP2 : (safeP1 === 'elon' ? 'brucelee' : 'elon');
    let oppDef = findFighter(safeP2);
    let isBoss = false;
    let bossDef = null;

    if (mode === 'boss') {
      isBoss = true;
      bossDef = BOSS_SPECS[opts.bossId] || BOSS_SPECS.tense_rex;
    } else if (mode === 'ladder') {
      ladderQueue = Array.isArray(opts.ladderQueue) ? opts.ladderQueue : makeLadderQueue(p1Def.id);
      ladderStage = Number(opts.ladderStage) || 0;
      if (ladderStage >= ladderQueue.length) {
        isBoss = true;
        bossDef = BOSS_SPECS[opts.bossId || 'lord_null'] || BOSS_SPECS.lord_null;
      } else {
        oppDef = findFighter(ladderQueue[ladderStage].id);
      }
    }

    const deck = getDeckQuestions();
    shuffleInPlace(deck);

    const worldId = isBoss ? bossDef.worldId : p1Def.id;
    if (QF.Stage3D && QF.Stage3D.setWorld) QF.Stage3D.setWorld(worldId);

    const grammarLock = mode === 'dojo'
      ? false
      : (typeof opts.grammarLock === 'boolean' ? opts.grammarLock : (mode === 'smartboard2p' || mode === 'tvpad2p'));
    const p0 = makeFighterObj(0, p1Def, 460, { startEx: mode === 'dojo' ? 100 : 35, grammarLock });
    const p1 = makeFighterObj(1, oppDef, 1060, { isBoss, bossDef, startEx: 15, grammarLock });
    if (opts.carryPerks) {
      opts.carryPerks.forEach(pk => p0.perks.add(pk));
    }

    state = {
      mode,
      diff,
      aiProfile: AI_PROFILES[diff],
      ladderQueue,
      ladderStage,
      ladderTotal: mode === 'ladder' ? ladderQueue.length + 1 : 1,
      worldId,
      round: 1,
      roundMax: isBoss || mode === 'dojo' ? 1 : 3,
      timer: mode === 'dojo' ? 999 : ROUND_SEC,
      phase: 'intro', // intro|fight|ultra_prompt|burst_prompt|perk|round_end|ko|match_end
      phaseTimer: 1.45,
      paused: false,
      timeScale: 1,
      hitStop: 0,
      hitStopTarget: -1,
      camX: 760,
      camY: 0,
      camZoom: 1.04,
      camHitZoom: 0,
      camShake: 0,
      camKickX: 0,
      camKickY: 0,
      camDim: 0,
      flashAlpha: 0,
      flashColor: '#ffffff',
      impactFlash: 0,
      impactX: 760,
      impactY: 110,
      ultraBeam: null,
      ultraRush: null,
      speedLines: 0,
      speedColor: '#fde047',
      fighters: [p0, p1],
      projectiles: [],
      hazards: [],
      particles: [],
      slashes: [],
      stars: [],
      rings: [],
      cracks: [],
      popups: [],
      grammarRune: null,
      runeCooldown: 5.5,
      deck,
      deckCursor: 0,
      curPrompt: null,
      promptLock: 0,
      promptFeedback: null,
      ultraState: null,
      burstState: null,
      clashState: null,
      clashUsedThisRound: false,
      perkChoices: [],
      // Stats for Style, Perks & Rewards
      stylePoints: 0,
      styleDecayPause: 0,
      lastStyleRank: 'D',
      maxCombo: 0,
      parryCount: 0,
      counterParryCount: 0,
      clashWins: 0,
      counterCount: 0,
      punishCount: 0,
      throwCount: 0,
      techCount: 0,
      comboMasterCount: 0,
      comboGuideOpen: !(isTwoPlayerMode(mode) || (window.innerWidth <= 560 && window.innerHeight > window.innerWidth)),
      grammarCorrect: 0,
      grammarTotal: 0,
      roundGrammarCorrect: 0,
      roundGrammarTotal: 0,
      missedItems: [],
      masteredIds: [],
      totalScore: 0,
      // Dojo
      dojoDummy: 'stand', // stand|guard|fight
      infiniteEx: mode === 'dojo',
      dojoDpsWindow: [],
      // Announcer
      announcer: null,
      koBanner: null,
      rewardSent: false,
      winnerSide: -1,
      lastTickSec: 0,
      tvP2Ai: Boolean(opts.tvP2Ai),
      tvLastSyncAt: 0,
      tvCode: opts.tvCode || '',
      grammarLock,
      simplePad: !isTwoPlayerMode(mode),
      bulletTime: 0,
      bulletTimeMax: 5.5,
      bulletTimeCd: 0,
      bulletTimeAutoTriggered: false,
      curPromptShownAt: performance.now()
    };

    keyHeld = {};
    touchInput = { left: false, right: false, block: false, jump: false, stickX: 0 };
    clearAllPadInputs();
    state.curPrompt = buildBrawlPrompt();
    state.curPromptShownAt = performance.now();

    hideAllOverlays();
    if (QF.UI && QF.UI.showScreen) QF.UI.showScreen('brawl');
    const brawlSec = document.getElementById('brawl');
    if (brawlSec) {
      brawlSec.classList.toggle('mode-2p', mode === 'local2p');
      brawlSec.classList.toggle('mode-board2p', mode === 'smartboard2p');
      brawlSec.classList.toggle('mode-tvpad', mode === 'tvpad2p');
      brawlSec.classList.toggle('grammar-locked', Boolean(state.grammarLock));
      brawlSec.classList.toggle('simple-pad', Boolean(state.simplePad));
      brawlSec.classList.remove('bullet-time');
    }
    const gBarInit = document.getElementById('brawlGrammarBar');
    if (gBarInit) gBarInit.classList.remove('bullet-time');
    const focusBtn = document.getElementById('brawlFocusBtn');
    if (focusBtn) focusBtn.style.display = isTwoPlayerMode(mode) ? 'none' : '';
    const padModeBtn = document.getElementById('brawlPadModeBtn');
    if (padModeBtn) {
      padModeBtn.style.display = isTwoPlayerMode(mode) ? 'none' : '';
      padModeBtn.textContent = state.simplePad ? 'PAD: SIMPLE' : 'PAD: PRO';
    }
    const lightLbl = document.querySelector('#bBtnLight small');
    if (lightLbl) lightLbl.textContent = state.simplePad ? 'COMBO' : 'LIGHT';
    const tvBadge = document.getElementById('tvPadCodeBadge');
    if (tvBadge) tvBadge.style.display = mode === 'tvpad2p' ? '' : 'none';
    const kh = document.getElementById('brawlKeyHint');
    if (kh) {
      kh.classList.toggle('is-2p', mode === 'local2p');
      if (mode === 'local2p') {
        kh.innerHTML = `
          <div class="kh-side p1"><span class="kh-tag">P1</span><span><b>WASD</b> Move (2× Dash)</span><span><b>Z</b> Light</span><span><b>X</b> Heavy (<b>→+X</b> Over • <b>S+X</b> Sweep)</span><span><b>C</b> Spec (<b>S+C</b> Dragon • <b>←+C</b> Spin)</span><span><b>V</b> Power</span><span><b>1/2/3</b> Quiz</span></div>
          <div class="kh-side p2"><span class="kh-tag">P2</span><span><b>IJKL</b> Move (2× Dash)</span><span><b>P</b> Light</span><span><b>[</b> Heavy (<b>→+[</b> Over • <b>K+[</b> Sweep)</span><span><b>]</b> Spec (<b>K+]</b> Dragon • <b>←+]</b> Spin)</span><span><b>\\</b> Power</span><span><b>8/9/0</b> Quiz</span></div>
        `;
      } else {
        kh.innerHTML = `
          <span><b>A/D</b> Move (2× Dash)</span><span><b>W</b> Jump (Cancel!)</span><span><b>S</b> Block/Parry</span><span><b>→+K</b> Overhead</span><span><b>S+K</b> Sweep</span><span><b>J</b> Light</span><span><b>K</b> Launch</span><span><b>L</b> Spec (<b>S+L</b> Dragon • <b>←+L</b> Spin)</span><span><b>U</b> Grab</span><span><b>V</b> Vanish</span><span><b>I</b> Ultra</span><span><b>1/2/3</b> Drive Rush</span>
        `;
      }
    }
    if (QF.AnimeVFX) {
      QF.AnimeVFX.clear();
      QF.AnimeVFX.preloadAll();
    }
    if (QF.Audio && QF.Audio.setMusicMode) QF.Audio.setMusicMode(isBoss ? 'overdrive' : 'battle');

    showAnnouncer(
      isBoss ? `ACTION BOSS: ${bossDef.name}` : (mode === 'ladder' ? `STAGE ${ladderStage + 1}/${state.ladderTotal}` : `ROUND 1`),
      isBoss ? bossDef.gimmick : (state.grammarLock ? 'ANSWER A / B / C TO LOAD ⚡ STRIKES!' : 'FIGHT!'),
      isBoss ? bossDef.color : '#fde047',
      1.35
    );
    if (mode === 'tvpad2p' && opts.openPairOverlay) {
      state.phase = 'intro';
      state.phaseTimer = 9999; // Hold until TV host clicks START TV FIGHT!
      document.getElementById('brawlTvPairOv')?.classList.add('show');
    }
    bindControls();
    syncHudDom(true);
    if (QF.Audio && QF.Audio.announce && !opts.openPairOverlay) {
      QF.Audio.announce(isBoss ? `${bossDef.name}! Fight!` : `Round one! Fight!`);
    }
  }

  function startTvFight(p2HasPhone) {
    if (!state || state.mode !== 'tvpad2p') return;
    state.tvP2Ai = !p2HasPhone;
    document.getElementById('brawlTvPairOv')?.classList.remove('show');
    state.phase = 'intro';
    state.phaseTimer = 1.25;
    showAnnouncer('ROUND 1', p2HasPhone ? 'PHONE VS PHONE!' : 'PHONE VS AI RIVAL!', '#fde047', 1.25);
    if (QF.Audio && QF.Audio.announce) QF.Audio.announce('Round one! Fight!');
    pushTvStateToPads(true);
  }

  function setTvP2Connected(hasPhone) {
    if (!state || state.mode !== 'tvpad2p') return;
    state.tvP2Ai = !hasPhone;
  }

  function setTvFighter(side, fighterId) {
    if (!state || state.mode !== 'tvpad2p') return;
    const s = side === 1 ? 1 : 0;
    if (!HD_ACTION_FIGHTERS.has(fighterId)) return;
    const fDef = findFighter(fighterId);
    if (!fDef) return;
    const oldX = state.fighters[s].x;
    state.fighters[s] = makeFighterObj(s, fDef, oldX, { startEx: 35 });
    if (s === 0 && QF.Stage3D && QF.Stage3D.setWorld) QF.Stage3D.setWorld(fighterId);
    syncHudDom(true);
    pushTvStateToPads(true);
  }

  function applyRemotePadInput(msg) {
    if (!state || state.mode !== 'tvpad2p' || !msg) return;
    const side = msg.side === 1 ? 1 : 0;
    const f = state.fighters[side];
    if (!f) return;
    if (msg.kind === 'fighter' && msg.fid) {
      setTvFighter(side, msg.fid);
      return;
    }
    if (msg.kind === 'release_all') {
      padInput[side].left = padInput[side].right = padInput[side].block = false;
      return;
    }
    if (msg.kind === 'hold' && (msg.act === 'left' || msg.act === 'right' || msg.act === 'block')) {
      padInput[side][msg.act] = Boolean(msg.on);
      if (msg.on && state.phase === 'fight') {
        if (msg.act === 'block') f.parryWindow = 0.18;
        else if (msg.act === 'left') tryDoubleTapDash(f, -1);
        else if (msg.act === 'right') tryDoubleTapDash(f, 1);
      }
      return;
    }
    if (msg.kind === 'quiz' && msg.idx >= 0) {
      if (state.phase === 'clash_prompt') triggerClashAnswer(msg.idx, side);
      else if (state.phase === 'ultra_prompt' && state.ultraState && state.ultraState.side === side) triggerUltraAnswer(msg.idx);
      else if (state.phase === 'burst_prompt' && state.burstState && state.burstState.side === side) triggerBurstAnswer(msg.idx);
      else if (state.phase === 'fight') triggerGrammarAnswer(side, msg.idx);
      pushTvStateToPads(true);
      return;
    }
    if (msg.kind === 'rematch' && state.phase === 'match_end') {
      retry();
      return;
    }
    if (msg.kind === 'tap' && state.phase === 'fight') {
      if (msg.act === 'jump') tryJump(f);
      else if (msg.act === 'dash') startDash(f, padInput[side].left ? -1 : padInput[side].right ? 1 : f.facing);
      else if (msg.act === 'power') triggerSmartPower(side);
      else if (msg.act === 'light' || msg.act === 'heavy' || msg.act === 'special') startAttack(f, msg.act);
    }
  }

  function pushTvStateToPads(force = false) {
    if (!state || state.mode !== 'tvpad2p' || !QF.Net || !QF.Net.sendPadTvState) return;
    const now = performance.now();
    if (!force && (now - (state.tvLastSyncAt || 0)) < 180) return;
    state.tvLastSyncAt = now;
    const p0 = state.fighters[0], p1 = state.fighters[1];
    let qte = null;
    if (state.phase === 'clash_prompt' && state.clashState) {
      qte = { kind: 'CLASH', side: -1, prompt: state.clashState.prompt.prompt, choices: state.clashState.prompt.choices };
    } else if (state.phase === 'ultra_prompt' && state.ultraState) {
      qte = { kind: 'ULTRA', side: state.ultraState.side, prompt: state.ultraState.prompt.prompt, choices: state.ultraState.prompt.choices };
    } else if (state.phase === 'burst_prompt' && state.burstState) {
      qte = { kind: 'BURST', side: state.burstState.side, prompt: state.burstState.prompt.prompt, choices: state.burstState.prompt.choices };
    }
    QF.Net.sendPadTvState({
      phase: state.phase,
      hp: [Math.round((p0.hp / p0.maxHp) * 100), Math.round((p1.hp / p1.maxHp) * 100)],
      ex: [Math.round(p0.ex), Math.round(p1.ex)],
      names: [p0.name, p1.name],
      fighters: [p0.fighter.id, p1.fighter.id],
      canPower: [
        p0.ex >= 100 || (!p0.burstUsed && (p0.hitsTakenCombo >= 4 || p0.hp <= p0.maxHp * 0.35)),
        p1.ex >= 100 || (!p1.burstUsed && (p1.hitsTakenCombo >= 4 || p1.hp <= p1.maxHp * 0.35))
      ],
      grammarLock: Boolean(state.grammarLock),
      ammo: [p0.grammarAmmo || 0, p1.grammarAmmo || 0],
      maxAmmo: MAX_GRAMMAR_AMMO,
      wrongLock: [Math.ceil((p0.grammarLockout || 0) * 10) / 10, Math.ceil((p1.grammarLockout || 0) * 10) / 10],
      wrongIdx: [typeof p0.wrongChoiceIdx === 'number' ? p0.wrongChoiceIdx : -1, typeof p1.wrongChoiceIdx === 'number' ? p1.wrongChoiceIdx : -1],
      prompt: state.curPrompt ? { prompt: state.curPrompt.prompt, choices: state.curPrompt.choices } : null,
      qte,
      winnerSide: state.winnerSide
    });
  }

  function stop() {
    if (state && state.mode === 'tvpad2p' && QF.Net && QF.Net.closePadSession) {
      QF.Net.closePadSession();
    }
    state = null;
    keyHeld = {};
    touchInput = { left: false, right: false, block: false, jump: false, stickX: 0 };
    clearAllPadInputs();
    if (QF.AnimeVFX) QF.AnimeVFX.clear();
    const tvBadge = document.getElementById('tvPadCodeBadge');
    if (tvBadge) tvBadge.style.display = 'none';
    document.getElementById('brawlTvPairOv')?.classList.remove('show');
    hideAllOverlays();
  }

  function hideAllOverlays() {
    ['brawlUltraOv', 'brawlPerkOv', 'brawlPauseOv', 'brawlResultOv', 'brawlRuleToast', 'brawlTvPairOv'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.remove('show');
    });
  }

  function pause() {
    if (!state || state.phase === 'match_end') return;
    state.paused = true;
    document.getElementById('brawlPauseOv')?.classList.add('show');
  }

  function resume() {
    if (!state) return;
    state.paused = false;
    document.getElementById('brawlPauseOv')?.classList.remove('show');
  }

  function retry() {
    if (!state) return;
    const prev = state;
    start({
      mode: prev.mode,
      diff: prev.diff,
      p1Id: prev.fighters[0].fighter.id,
      p2Id: prev.fighters[1].fighter.id,
      bossId: prev.fighters[1].isBoss ? prev.fighters[1].bossDef.id : 'tense_rex',
      ladderQueue: prev.ladderQueue,
      ladderStage: prev.ladderStage
    });
  }

  function nextLadderStage() {
    if (!state || state.mode !== 'ladder') return;
    const carry = Array.from(state.fighters[0].perks);
    start({
      mode: 'ladder',
      diff: state.diff,
      p1Id: state.fighters[0].fighter.id,
      bossId: 'lord_null',
      ladderQueue: state.ladderQueue,
      ladderStage: state.ladderStage + 1,
      carryPerks: carry
    });
  }

  function setDojoDummy(mode) {
    if (!state) return;
    state.dojoDummy = mode || 'stand';
    syncHudDom(true);
  }

  function toggleInfiniteEx() {
    if (!state) return;
    state.infiniteEx = !state.infiniteEx;
    if (state.infiniteEx) state.fighters[0].ex = 100;
    syncHudDom(true);
  }

  // ===== ANNOUNCER & VFX HELPERS =====
  function showAnnouncer(title, sub, color = '#fde047', dur = 1.15) {
    if (!state) return;
    state.announcer = { title, sub, color, timer: dur, max: dur };
    const el = document.getElementById('brawlAnnouncer');
    if (el) {
      el.innerHTML = `<b style="color:${color}">${escapeHtml(title)}</b>${sub ? `<small>${escapeHtml(sub)}</small>` : ''}`;
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
    }
  }

  function escapeHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function addStyle(pts) {
    if (!state) return;
    state.stylePoints = clamp(state.stylePoints + pts, 0, 290);
    state.styleDecayPause = 2.1;
    const r = getStyleTier(state.stylePoints);
    if (r.rank !== state.lastStyleRank) {
      state.lastStyleRank = r.rank;
      if ((r.rank === 'S' || r.rank === 'SS' || r.rank === 'SSS') && QF.Audio && QF.Audio.setMusicMode) {
        QF.Audio.setMusicMode('overdrive');
      }
    }
  }

  function getStyleTier(pts) {
    let best = STYLE_TIERS[0];
    for (const t of STYLE_TIERS) {
      if (pts >= t.min) best = t;
    }
    return best;
  }

  function spawnPopup(x, y, text, color = '#fde047', scale = 1.0) {
    if (!state) return;
    state.popups.push({ x, y, text, color, scale, vy: 115, life: 0, max: 0.85 });
    if (state.popups.length > 26) state.popups.shift();
  }

  function spawnBurst(x, y, color, accent, count = 18, speed = 520, kind = 'spark') {
    if (!state) return;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * rand(0.35, 1.15);
      state.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd + 110,
        size: rand(4, 10),
        color: i % 3 === 0 ? accent : color,
        kind,
        life: 0,
        max: rand(0.24, 0.55),
        grav: kind === 'dust' ? -40 : 1200,
        rot: rand(0, 6.28),
        vrot: rand(-12, 12)
      });
    }
    if (state.particles.length > 280) state.particles.splice(0, state.particles.length - 280);
  }

  function spawnDust(x, dir, count = 5) {
    if (!state) return;
    if (QF.AnimeVFX && QF.AnimeVFX.isReady('dash_smoke')) {
      QF.AnimeVFX.spawn({
        id: 'dash_smoke',
        x: x - dir * 18,
        y: 36,
        w: count >= 6 ? 195 : 132,
        h: count >= 6 ? 168 : 114,
        facing: dir >= 0 ? -1 : 1,
        fps: count >= 6 ? 24 : 20,
        duration: count >= 6 ? 0.36 : 0.30,
        alpha: count >= 6 ? 0.92 : 0.72,
        layer: 'front'
      });
      return;
    }
    for (let i = 0; i < count; i++) {
      state.particles.push({
        x: x + rand(-18, 18),
        y: rand(4, 18),
        vx: dir * rand(60, 210),
        vy: rand(35, 120),
        size: rand(7, 15),
        color: 'rgba(226,232,240,0.52)',
        kind: 'dust',
        life: 0,
        max: rand(0.25, 0.45),
        grav: -20,
        rot: 0,
        vrot: 0
      });
    }
  }

  function spawnSlashArc(x, y, facing, color, accent, radius = 92, thickness = 18, angle = -0.35) {
    if (!state) return;
    if (QF.AnimeVFX && QF.AnimeVFX.isReady('slash_arc')) {
      const sz = Math.max(104, radius * 1.50);
      QF.AnimeVFX.spawn({
        id: 'slash_arc',
        x, y,
        w: sz,
        h: sz,
        rot: angle,
        facing,
        color: color || '#38bdf8',
        fps: 36,
        duration: 0.16,
        alpha: 0.78,
        doubleHot: false
      });
      return;
    }
    state.slashes.push({ x, y, facing, color, accent, radius: radius * 0.85, thickness: thickness * 0.8, angle, life: 0, max: 0.16 });
  }

  function spawnRing(x, y, color, maxR = 145) {
    if (!state) return;
    if (QF.AnimeVFX && QF.AnimeVFX.isReady('parry_guard')) {
      QF.AnimeVFX.spawn({
        id: 'parry_guard',
        x, y,
        w: Math.max(140, maxR * 1.9),
        h: Math.max(140, maxR * 1.9),
        color: color || '#38bdf8',
        fps: 24,
        duration: 0.34,
        alpha: 0.94,
        doubleHot: true
      });
      return;
    }
    state.rings.push({ x, y, color, r: 16, maxR, life: 0, max: 0.34 });
  }

  function spawnImpactStar(x, y, color, size = 78, isBig = false) {
    if (!state) return;
    if (QF.AnimeVFX && QF.AnimeVFX.isReady('hit_spark')) {
      const sz = Math.max(96, size * (isBig ? 2.15 : 1.80));
      QF.AnimeVFX.spawn({
        id: 'hit_spark',
        x, y,
        w: sz,
        h: sz,
        rot: rand(-0.6, 0.6),
        color: color || '#fde047',
        fps: 36,
        duration: isBig ? 0.21 : 0.17,
        alpha: isBig ? 0.98 : 0.88,
        doubleHot: Boolean(isBig)
      });
      return;
    }
    state.stars.push({ x, y, color, size: size * 0.85, rot: rand(0, 3.14), life: 0, max: 0.15 });
  }

  function spawnExplosionVfx(x, y, size = 260, isKo = false) {
    if (!state || !QF.AnimeVFX) return;
    if (isKo && QF.AnimeVFX.isReady('dramatic_ko')) {
      QF.AnimeVFX.spawn({
        id: 'dramatic_ko',
        x, y,
        w: size * 1.65,
        h: size * 1.65,
        color: '#fde047',
        fps: 14,
        duration: 0.65,
        alpha: 1.0,
        doubleHot: true
      });
    }
    if (QF.AnimeVFX.isReady('mega_explosion')) {
      QF.AnimeVFX.spawn({
        id: 'mega_explosion',
        x, y,
        w: size,
        h: size,
        fps: 18,
        duration: 0.48,
        alpha: 0.96,
        doubleHot: isKo
      });
    }
  }

  function addAfterimage(f, color) {
    if (!state) return;
    const spec = getFrameDrawSpec(f);
    f.afterimages.push({
      x: f.x, y: f.y, facing: f.facing, pose: getDesiredPose(f),
      spec,
      scaleBoost: spec ? (spec.scaleBoost || 1.0) : 1.0,
      scaleX: f.scaleX, scaleY: f.scaleY, rot: f.rot,
      color: color || f.color, life: 0, max: 0.15
    });
    if (f.afterimages.length > 2) f.afterimages.shift();
  }

  // ===== GRAMMAR-TO-POWER (4 PILLARS) =====
  function spawnGrammarRune() {
    if (!state || state.phase !== 'fight' || state.grammarRune) return;
    const midX = clamp((state.fighters[0].x + state.fighters[1].x) * 0.5 + rand(-170, 170), X_MIN + 150, X_MAX - 150);
    state.grammarRune = {
      x: midX,
      y: rand(55, 165),
      r: 34,
      bob: 0,
      life: 0,
      maxLife: 10.5
    };
  }

  function igniteOverdrive(side, fromRune = false) {
    if (!state) return;
    const f = state.fighters[side];
    f.grammarStreak = (f.grammarStreak || 0) + 1;
    const tier = f.grammarStreak >= 5 ? 'ultra' : (f.grammarStreak >= 3 ? 'blue' : 'gold');
    const ammoGain = state.grammarLock ? (f.grammarStreak >= 3 ? 4 : 3) : 0;
    if (state.grammarLock) {
      f.grammarAmmo = Math.min(MAX_GRAMMAR_AMMO, (f.grammarAmmo || 0) + ammoGain);
    }
    const extraEx = fromRune ? 55 : 40;
    f.ex = clamp(f.ex + extraEx, 0, 100);
    f.overdriveHits = f.perks.has('long_od') ? 6 : 4;
    f.overdriveTimer = f.perks.has('long_od') ? 9.5 : 8.0;
    // Grammar refills SF6 Drive Gauge (+200 = 2 full bars) & chips away Burnout!
    if (f.inBurnout) {
      f.burnoutTimer = Math.max(0, f.burnoutTimer - 2.5);
      if (f.burnoutTimer <= 0) { f.inBurnout = false; f.guard = Math.round(f.maxGuard * 0.5); }
    } else {
      f.guard = clamp(f.guard + 200, 0, f.maxGuard);
    }
    if (fromRune) {
      f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.08));
    }
    if (tier === 'ultra') {
      f.awakenTimer = Math.max(f.awakenTimer, 6.0);
    }
    // SF6 Grammar Drive Rush Cancel: answering correctly mid-combo cancels recovery into green dash!
    const midComboCancel = !fromRune && ((f.state === 'atk' && f.atkHitResult === 'hit') || (f.comboCount >= 1 && f.comboTimer > 0.35));
    if (midComboCancel) {
      f.state = 'dash';
      f.atkKind = '';
      f.atkHitResult = 'none';
      f.atkCancelable = false;
      f.atkQueued = '';
      f.atkGapCd = 0;
      f.projPending = false;
      f.stateTimer = 0.12;
      f.vx = f.facing * 680;
      f.driveRushedInCombo = true;
      f.comboTimer = Math.max(f.comboTimer, 1.45);
      const opp = state.fighters[1 - side];
      if (opp && (opp.state === 'hitstun' || opp.state === 'launch')) {
        opp.stateTimer += 0.26;
      }
      f.afterimages = [];
      addAfterimage(f, '#10b981');
      spawnRing(f.x, f.y + 95, '#10b981', 165);
      spawnPopup(f.x, f.y + 245, 'DRIVE RUSH CANCEL!', '#34d399', 1.12);
      recordComboToken(f, 'drive_rush', opp);
    }
    state.flashAlpha = tier === 'ultra' ? 0.34 : 0.24;
    state.flashColor = tier === 'ultra' ? '#e2e8f0' : (tier === 'blue' ? '#38bdf8' : (fromRune ? '#22d3ee' : '#fde047'));
    state.camShake = Math.max(state.camShake, tier === 'ultra' ? 12 : 7);
    state.camHitZoom = Math.max(state.camHitZoom, tier === 'ultra' ? 0.14 : 0.08);
    spawnRing(f.x, f.y + 95, state.flashColor, tier === 'ultra' ? 230 : 185);
    spawnBurst(f.x, f.y + 95, state.flashColor, '#10b981', 24, 580, 'spark');
    const popTitle = state.grammarLock && !fromRune
      ? (tier === 'ultra'
          ? `★ ULTRA INSTINCT! +${ammoGain}⚡ (2.3×)`
          : (tier === 'blue' ? `💎 +${ammoGain}⚡ STRIKES! (2.05×)` : `⚡ +${ammoGain} STRIKES LOADED!`))
      : (tier === 'ultra'
          ? `★ ULTRA INSTINCT ×${f.grammarStreak}! (2.3× DMG)`
          : (tier === 'blue'
              ? `💎 BLUE OVERDRIVE ×${f.grammarStreak}! (2.05× DMG)`
              : (fromRune ? '⚡ RUNE DRIVE RUSH! +2 DRIVE' : '⚡ DRIVE RUSH! +2 DRIVE • 1.85×')));
    spawnPopup(f.x, f.y + 225, popTitle, state.flashColor, tier === 'ultra' ? 1.24 : 1.12);
    if (tier === 'ultra') {
      showAnnouncer('ULTRA INSTINCT!', `${f.grammarStreak}× GRAMMAR STREAK • 2.3× DMG!`, '#f8fafc', 1.15);
    }
    if (side === 0) {
      addStyle(fromRune ? 36 : (tier === 'ultra' ? 42 : 26));
      state.totalScore += fromRune ? 220 : (tier === 'ultra' ? 300 : 160);
      if (f.pet && (fromRune || tier === 'blue' || tier === 'ultra')) launchPetAssist(f);
    }
    if (QF.Audio && QF.Audio.correct) QF.Audio.correct(tier === 'ultra' ? 4 : (tier === 'blue' ? 3 : 2));
    showRuleToast(
      tier === 'ultra' ? `ULTRA INSTINCT ×${f.grammarStreak}! 2.3× DMG + AWAKENED!`
        : (tier === 'blue' ? `BLUE OVERDRIVE ×${f.grammarStreak}! 2.05× DMG + PET ASSIST!`
        : 'DRIVE RUSH! +2 Drive Bars • Next 4 hits pierce Ki Guard (1.85× DMG)!'),
      'good'
    );
  }

  function launchPetAssist(owner) {
    if (!state || !owner.pet) return;
    const opp = state.fighters[1 - owner.side];
    owner.pet.cheer = 1.6;
    const dir = opp.x >= owner.x ? 1 : -1;
    state.projectiles.push({
      owner: owner.side,
      x: owner.pet.x,
      y: owner.pet.y + 25,
      vx: dir * 780,
      vy: 0,
      r: 22,
      dmg: 14,
      color: owner.pet.color,
      accent: '#ffffff',
      kind: 'pet',
      life: 0,
      maxLife: 1.8,
      guardDmg: 30,
      hitDone: false
    });
    spawnPopup(owner.pet.x, owner.pet.y + 55, `${owner.pet.name} ASSIST!`, owner.pet.color, 0.85);
  }

  function showRuleToast(text, tone = 'good') {
    const el = document.getElementById('brawlRuleToast');
    if (!el) return;
    el.textContent = text;
    el.className = `brawl-rule-toast show ${tone}`;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.classList.remove('show'); }, 2700);
  }

  function recordGrammarStat(isCorrect, promptObj, chosenIdx) {
    if (!state || !promptObj) return;
    state.grammarTotal++;
    state.roundGrammarTotal++;
    if (isCorrect) {
      state.grammarCorrect++;
      state.roundGrammarCorrect++;
      if (promptObj.id && !state.masteredIds.includes(promptObj.id)) {
        state.masteredIds.push(promptObj.id);
      }
    } else if (promptObj.rawQ) {
      state.missedItems.push({
        id: promptObj.id,
        part: promptObj.rawQ.part || '',
        partName: promptObj.rawQ.partName || '',
        pageTag: promptObj.rawQ.pageTag || '',
        prompt: promptObj.prompt,
        correctText: promptObj.correctText || promptObj.choices[promptObj.answer],
        chosenText: promptObj.choices[chosenIdx] || 'Missed',
        ruleHint: promptObj.ruleHint,
        missCount: 1,
        lastMissedAt: Date.now(),
        rawQuestion: promptObj.rawQ
      });
    }
  }

  function activateBulletTime(auto = false) {
    if (!state || state.paused || state.phase !== 'fight' || isTwoPlayerMode()) return false;
    const p0 = state.fighters[0];
    if (!p0 || state.bulletTime > 0 || state.bulletTimeCd > 0 || state.promptLock > 0 || p0.grammarLockout > 0) return false;
    state.bulletTime = state.bulletTimeMax || 5.5;
    if (auto) state.bulletTimeAutoTriggered = true;
    const brawlSec = document.getElementById('brawl');
    if (brawlSec) brawlSec.classList.add('bullet-time');
    const gBar = document.getElementById('brawlGrammarBar');
    if (gBar) gBar.classList.add('bullet-time');
    spawnPopup(p0.x, p0.y + 230, '⏱️ SLOW-MO FOCUS!', '#38bdf8', 1.15);
    if (QF.Audio && QF.Audio.dash) QF.Audio.dash();
    return true;
  }

  function performAutoCombo(f) {
    if (!state || state.phase !== 'fight' || !f) return;
    const opp = state.fighters[1 - f.side];
    const dist = opp ? Math.abs(opp.x - f.x) : 999;
    if (f.y <= 14 && (f.state === 'idle' || f.state === 'walk') && dist > 140 && dist < 310) {
      f.vx = f.facing * 420;
    }
    if (f.state === 'atk') {
      if (f.atkKind === 'light2') { startAttack(f, 'heavy'); return; }
      if (f.atkKind === 'heavy' && (!opp || dist < 210 || opp.y > 18)) { startAttack(f, 'special'); return; }
    }
    startAttack(f, 'light');
  }

  function toggleSimplePad() {
    if (!state || isTwoPlayerMode()) return;
    state.simplePad = !state.simplePad;
    const brawlSec = document.getElementById('brawl');
    if (brawlSec) brawlSec.classList.toggle('simple-pad', state.simplePad);
    const padModeBtn = document.getElementById('brawlPadModeBtn');
    if (padModeBtn) padModeBtn.textContent = state.simplePad ? 'PAD: SIMPLE' : 'PAD: PRO';
    const lightLbl = document.querySelector('#bBtnLight small');
    if (lightLbl) lightLbl.textContent = state.simplePad ? 'COMBO' : 'LIGHT';
  }

  function triggerGrammarAnswer(side, choiceIdx) {
    if (!state || state.paused || state.phase !== 'fight' || state.promptLock > 0 || !state.curPrompt) return;
    const p = state.curPrompt;
    const f = state.fighters[side];
    const opp = state.fighters[1 - side];
    if (!f || f.grammarLockout > 0 || f.wrongChoiceIdx === Number(choiceIdx)) return;
    const elapsedMs = performance.now() - (state.curPromptShownAt || 0);
    const isRushGuess = elapsedMs < 800;
    const wasBulletTime = side === 0 && state.bulletTime > 0;
    const isCorrect = Number(choiceIdx) === p.answer;
    if (side === 0) recordGrammarStat(isCorrect, p, choiceIdx);
    if (isCorrect) {
      f.wrongChoiceIdx = -1;
      f.grammarLockout = 0;
      f.grammarWrongStreak = 0;
      if (opp) { opp.wrongChoiceIdx = -1; opp.grammarLockout = 0; }
      if (wasBulletTime) {
        state.bulletTime = 0;
        state.bulletTimeCd = 4.5;
        state.bulletTimeAutoTriggered = false;
        document.getElementById('brawl')?.classList.remove('bullet-time');
        document.getElementById('brawlGrammarBar')?.classList.remove('bullet-time');
        f.ex = clamp(f.ex + 35, 0, 100);
        if (opp && Math.abs(opp.x - f.x) < 280) {
          opp.vx = (opp.x >= f.x ? 1 : -1) * 360;
        }
        if ((f.grammarStreak || 0) >= 2) {
          f.hp = Math.min(f.maxHp, f.hp + 8);
        }
        state.hitStop = Math.max(state.hitStop, 0.08);
        spawnRing(f.x, f.y + 95, '#38bdf8', 210);
        spawnPopup(f.x, f.y + 245, '⚡ BULLET-TIME COUNTER! +35% EX', '#38bdf8', 1.18);
      }
      // SPECIAL PRIORITY: Instant SF6 Counter-Parry if opponent is charging Crimson Drive Impact!
      if (opp && opp.state === 'atk' && opp.atkKind === 'drive_impact' && opp.stateTimer < opp.atkActiveStart) {
        opp.state = 'dizzy';
        opp.atkKind = '';
        opp.diArmorHits = 0;
        opp.stateTimer = 1.35;
        opp.vx = -opp.facing * 260;
        f.guard = clamp(f.guard + 250, 0, f.maxGuard);
        f.inBurnout = false;
        f.burnoutTimer = 0;
        f.ex = clamp(f.ex + 35, 0, 100);
        f.grammarStreak = (f.grammarStreak || 0) + 1;
        if (state.grammarLock) {
          f.grammarAmmo = Math.min(MAX_GRAMMAR_AMMO, (f.grammarAmmo || 0) + (f.grammarStreak >= 3 ? 4 : 3));
        }
        state.hitStop = 0.14;
        state.camHitZoom = 0.16;
        state.camShake = Math.max(state.camShake, 16);
        state.impactFlash = 0.055;
        state.impactX = (f.x + opp.x) * 0.5;
        state.impactY = 100;
        spawnRing(opp.x, opp.y + 98, '#fde047', 240);
        spawnImpactStar((f.x + opp.x) * 0.5, 100, '#fde047', 120);
        spawnBurst(opp.x, opp.y + 98, '#fde047', '#38bdf8', 32, 680, 'spark');
        spawnPopup(f.x, f.y + 230, '★ COUNTER-PARRY! +2.5 DRIVE', '#fde047', 1.28);
        showAnnouncer('COUNTER-PARRY!', 'DRIVE IMPACT SHATTERED • FREE COMBO!', '#fde047', 1.1);
        state.parryCount += 1;
        state.counterParryCount += 1;
        if (side === 0) { addStyle(56); state.totalScore += 360; }
        if (QF.Audio && QF.Audio.parry) QF.Audio.parry();
        if (QF.Audio && QF.Audio.announce) QF.Audio.announce('Counter parry!');
      } else {
        igniteOverdrive(side, false);
      }
      state.promptFeedback = { idx: choiceIdx, ok: true, ans: p.answer, side, timer: 0.55 };
      state.promptLock = 0.58;
    } else {
      f.grammarStreak = 0;
      f.grammarWrongStreak = (f.grammarWrongStreak || 0) + 1;
      if (wasBulletTime) {
        state.bulletTime = 0;
        state.bulletTimeCd = 6.0;
        document.getElementById('brawl')?.classList.remove('bullet-time');
        document.getElementById('brawlGrammarBar')?.classList.remove('bullet-time');
      }
      f.ex = Math.max(0, f.ex - 15);
      f.guard = Math.max(0, f.guard - 150);
      if (f.guard <= 0 && !f.inBurnout) triggerBurnout(f);
      if (f.state === 'idle' || f.state === 'walk' || f.state === 'block') {
        f.state = 'hitstun';
        f.stateTimer = 0.42;
      }
      f.hitFlash = 0.16;
      f.hitFlashColor = '#ef4444';
      if (QF.Audio && QF.Audio.wrong) QF.Audio.wrong();
      const rushAddLock = isRushGuess ? 1.0 : 0;
      if (state.grammarLock) {
        const ws = f.grammarWrongStreak;
        const hpLoss = ws >= 3 ? 20 : (ws === 2 ? 14 : 8);
        f.grammarAmmo = Math.max(0, (f.grammarAmmo || 0) - 1);
        f.hp = Math.max(1, f.hp - hpLoss);
        f.wrongChoiceIdx = Number(choiceIdx);
        const human2p = isTwoPlayerMode() && !(state.mode === 'tvpad2p' && state.tvP2Ai);
        const baseLock = ws >= 3 ? 4.2 : (ws === 2 ? 2.8 : (human2p ? 2.2 : 1.5));
        f.grammarLockout = baseLock + rushAddLock;
        const warnTag = isRushGuess ? '⚡ RUSH GUESS! ' : (ws >= 2 ? `⚠️ ${ws}× MISS! ` : '❌ WRONG! ');
        if (human2p) {
          if (opp && opp.wrongChoiceIdx >= 0) {
            state.promptFeedback = { idx: choiceIdx, ok: false, ans: p.answer, side, timer: 0.85 };
            state.promptLock = 0.88;
            showRuleToast(`FIX: "${p.choices[p.answer]}" — ${p.ruleHint}`, 'bad');
          } else {
            spawnPopup(f.x, f.y + 215, `${warnTag}-${hpLoss} HP • ${f.grammarLockout.toFixed(1)}s`, '#f87171', 1.0);
            showRuleToast(`P${side + 1} MISSED! P${2 - side} STEAL CHANCE!`, 'bad');
          }
        } else {
          spawnPopup(f.x, f.y + 215, `${warnTag}-${hpLoss} HP • ${f.grammarLockout.toFixed(1)}s`, '#f87171', 1.0);
          state.promptFeedback = { idx: choiceIdx, ok: false, ans: p.answer, side, timer: 0.65 };
          state.promptLock = 0.68;
          showRuleToast(`FIX: "${p.choices[p.answer]}" — ${p.ruleHint}`, 'bad');
        }
      } else {
        if (isRushGuess || f.grammarWrongStreak >= 2) {
          f.hp = Math.max(1, f.hp - 8);
          f.grammarLockout = 2.0 + rushAddLock;
          spawnPopup(f.x, f.y + 215, isRushGuess ? '⚡ RUSH GUESS! -8 HP' : '⚠️ MASH PENALTY! -8 HP', '#f87171', 1.0);
        } else {
          spawnPopup(f.x, f.y + 215, 'KI BACKFIRE! -1.5 DRIVE', '#f87171', 1.0);
        }
        showRuleToast(`FIX: "${p.choices[p.answer]}" — ${p.ruleHint}`, 'bad');
        state.promptFeedback = { idx: choiceIdx, ok: false, ans: p.answer, side, timer: 0.52 };
        state.promptLock = 0.55;
      }
    }
    syncGrammarDom();
    syncHudDom(false);
  }

  function triggerBurnout(f) {
    if (!state || f.inBurnout) return;
    f.inBurnout = true;
    f.burnoutTimer = 5.5;
    f.guard = 0;
    state.hitStop = Math.max(state.hitStop, 0.09);
    state.camShake = Math.max(state.camShake, 12);
    spawnRing(f.x, f.y + 95, '#ef4444', 180);
    spawnBurst(f.x, f.y + 95, '#94a3b8', '#ef4444', 22, 420, 'spark');
    spawnPopup(f.x, f.y + 235, '🔥 BURNOUT!', '#ef4444', 1.24);
    showAnnouncer('BURNOUT!', `${f.name} — 2× CHIP & STUN RISK!`, '#ef4444', 0.95);
    if (QF.Audio && QF.Audio.guardCrush) QF.Audio.guardCrush();
  }

  function startDriveImpact(f) {
    if (!state || state.phase !== 'fight' || !f) return false;
    if (f.y > 14 || f.state === 'ko' || f.state === 'hitstun' || f.state === 'launch' || f.state === 'dizzy' || f.state === 'dash') return false;
    if (f.blockstunTimer > 0 || f.atkGapCd > 0 || f.state === 'atk') return false;
    const d = ATTACK_DEFS.drive_impact;
    f.state = 'atk';
    f.atkKind = 'drive_impact';
    f.stateTimer = 0;
    f.atkDuration = d.dur;
    f.atkActiveStart = d.a0;
    f.atkActiveEnd = d.a1;
    f.atkHitDone = false;
    f.atkHitResult = 'none';
    f.atkCancelable = false;
    f.atkQueued = '';
    f.projPending = false;
    f.diArmorHits = 2;
    f.vx = 0;
    state.camHitZoom = Math.max(state.camHitZoom, 0.10);
    state.speedLines = 0.65;
    state.speedColor = '#ef4444';
    spawnRing(f.x, f.y + 98, '#ef4444', 170);
    spawnPopup(f.x, f.y + 235, '⚠ DRIVE IMPACT!', '#ef4444', 1.18);
    if (f.side === 1) {
      showAnnouncer('DRIVE IMPACT!', 'ANSWER GRAMMAR TO COUNTER-PARRY!', '#ef4444', 1.0);
    }
    if (QF.Audio && QF.Audio.superMove) QF.Audio.superMove();
    syncHudDom(false);
    return true;
  }

  function startClash(reason = 'CLASH') {
    if (!state || state.phase !== 'fight') return false;
    state.clashUsedThisRound = true;
    const promptObj = buildBrawlPrompt();
    const p0 = state.fighters[0];
    const p1 = state.fighters[1];
    state.timeScale = 0.06;
    state.speedLines = 1.0;
    state.speedColor = '#fde047';
    state.camDim = 0.56;
    state.camHitZoom = 0.24;
    state.camShake = Math.max(state.camShake, 16);
    spawnImpactStar((p0.x + p1.x) * 0.5, 110, '#fde047', 160);
    spawnRing((p0.x + p1.x) * 0.5, 110, '#38bdf8', 260);
    if (QF.Audio && QF.Audio.superMove) QF.Audio.superMove();
    if (QF.Audio && QF.Audio.announce) QF.Audio.announce('Dramatic Clash!');
    state.clashState = {
      reason,
      prompt: promptObj,
      timeLeft: isTwoPlayerMode() ? 4.2 : 3.2,
      maxTime: isTwoPlayerMode() ? 4.2 : 3.2,
      elapsed: 0,
      lock: [0, 0]
    };
    state.phase = 'clash_prompt';
    openUltraOverlay('CLASH', p0, promptObj);
    return true;
  }

  function triggerClashAnswer(choiceIdx, answerSide = 0) {
    if (!state || state.phase !== 'clash_prompt' || !state.clashState) return;
    const cs = state.clashState;
    const is2p = isTwoPlayerMode();
    const side = (is2p && answerSide === 1) ? 1 : 0;
    if (choiceIdx >= 0 && cs.lock && cs.lock[side] > 0) return;

    const isCorrect = Number(choiceIdx) === cs.prompt.answer;
    // In 2P head-to-head Clash race, a wrong answer locks that player briefly so rival can steal!
    if (is2p && choiceIdx >= 0 && !isCorrect) {
      cs.lock[side] = 0.65;
      const opp = state.fighters[1 - side];
      const self = state.fighters[side];
      self.hitFlash = 0.14;
      self.hitFlashColor = '#ef4444';
      spawnPopup(self.x, self.y + 215, 'LOCKED! STEAL CHANCE!', '#f87171', 0.95);
      if (QF.Audio && QF.Audio.wrong) QF.Audio.wrong();
      if (opp && cs.lock[1 - side] > 0) {
        // Both missed -> cancel Clash neutrally
        state.clashState = null; state.phase = 'fight'; state.timeScale = 1; state.camDim = 0;
        document.getElementById('brawlUltraOv')?.classList.remove('show');
        showAnnouncer('DOUBLE MISS!', 'CLASH CANCELLED', '#94a3b8', 0.9);
      }
      return;
    }

    const winner = isCorrect ? state.fighters[side] : state.fighters[1];
    const loser = isCorrect ? state.fighters[1 - side] : state.fighters[0];
    if (side === 0 || !is2p) recordGrammarStat(isCorrect, cs.prompt, choiceIdx);
    state.clashState = null;
    state.phase = 'fight';
    state.timeScale = 1;
    state.camDim = 0;
    document.getElementById('brawlUltraOv')?.classList.remove('show');

    const midX = (winner.x + loser.x) * 0.5;
    if (isCorrect) {
      if (winner.side === 0) state.clashWins += 1;
      winner.grammarStreak = (winner.grammarStreak || 0) + 1;
      if (state.grammarLock) {
        winner.grammarAmmo = Math.min(MAX_GRAMMAR_AMMO, (winner.grammarAmmo || 0) + 3);
      }
      winner.ex = clamp(winner.ex + 35, 0, 100);
      winner.guard = clamp(winner.guard + 200, 0, winner.maxGuard);
      winner.inBurnout = false;
      winner.burnoutTimer = 0;
      winner.invulnTimer = 0.65;
      loser.state = 'idle';
      loser.atkKind = '';
      loser.diArmorHits = 0;
      state.impactFlash = 0.065;
      state.impactX = midX;
      state.impactY = 105;
      spawnExplosionVfx(loser.x, loser.y + 100, 340, true);
      showAnnouncer(isTwoPlayerMode() ? `⚡ P${winner.side + 1} WINS CLASH!` : '⚡ CLASH WON!', '30 DMG • +35% EX • +2 DRIVE!', '#fde047', 1.3);
      if (winner.side === 0) { addStyle(55); state.totalScore += 360; }
      applyHit(winner, loser, 30, { kind: 'clash', unblockable: true, launch: 620, push: 860, armorDmg: 55, label: '⚡ CLASH BREAK!' });
    } else {
      loser.grammarStreak = 0;
      loser.guard = Math.max(0, loser.guard - 120);
      if (loser.guard <= 0 && !loser.inBurnout) triggerBurnout(loser);
      showRuleToast(`CLASH LOST! Fix: "${cs.prompt.choices[cs.prompt.answer]}" — ${cs.prompt.ruleHint}`, 'bad');
      showAnnouncer('CLASH LOST!', 'GUARD SHATTERED!', '#f87171', 1.05);
      if (QF.Audio && QF.Audio.wrong) QF.Audio.wrong();
      applyHit(winner, loser, 22, { kind: 'clash', unblockable: true, launch: 480, push: 680, label: '💥 BLASTED!' });
    }
    syncHudDom(true);
  }

  function triggerSmartPower(side) {
    if (!state || state.paused || state.phase !== 'fight') return false;
    const f = state.fighters[side];
    if (!f || f.state === 'ko') return false;
    const canBurst = !f.burstUsed && (f.hitsTakenCombo >= 4 || f.hp <= f.maxHp * 0.35) && (f.state === 'hitstun' || f.state === 'launch' || f.state === 'dizzy');
    if (canBurst) { tryStartBurst(side); return true; }
    if (f.ex >= 100) { tryStartUltra(side); return true; }
    if (f.ex >= 25 && f.vanishCd <= 0) return startVanish(side);
    if (f.y <= 14 && f.guard >= 150 && !f.inBurnout && f.state !== 'atk' && f.blockstunTimer <= 0) {
      f.guard = Math.max(0, f.guard - 120);
      return startDriveImpact(f);
    }
    return false;
  }

  function tryStartUltra(side) {
    if (!state || state.paused || state.phase !== 'fight') return;
    const f = state.fighters[side];
    if (f.ex < 100 || f.state === 'ko' || f.state === 'hitstun' || f.state === 'launch') return;
    if (side === 1 && !isTwoPlayerMode()) return;
    f.ex = 0;
    f.state = 'ultra';
    f.stateTimer = 0.25;
    state.timeScale = 0.10;
    state.speedLines = 1.0;
    state.speedColor = f.color;
    state.camDim = 0.58;
    state.camHitZoom = 0.18;
    if (QF.Audio && QF.Audio.superMove) QF.Audio.superMove();

    const promptObj = buildBrawlPrompt();
    state.ultraState = {
      side,
      prompt: promptObj,
      timeLeft: 2.8,
      maxTime: 2.8,
      elapsed: 0
    };
    state.phase = 'ultra_prompt';
    openUltraOverlay('ULTRA', f, promptObj);
  }

  function tryStartBurst(side) {
    if (!state || state.paused || state.phase !== 'fight') return;
    const f = state.fighters[side];
    if (f.burstUsed) return;
    const eligible = f.hitsTakenCombo >= 4 || f.hp <= f.maxHp * 0.35;
    if (!eligible) return;
    f.burstUsed = true;
    state.timeScale = 0.08;
    state.speedLines = 0.9;
    state.speedColor = '#38bdf8';
    state.camDim = 0.55;
    const promptObj = buildBrawlPrompt();
    state.burstState = {
      side,
      prompt: promptObj,
      timeLeft: 2.3,
      maxTime: 2.3,
      elapsed: 0
    };
    state.phase = 'burst_prompt';
    openUltraOverlay('BURST', f, promptObj);
  }

  function openUltraOverlay(kind, fighter, promptObj) {
    const ov = document.getElementById('brawlUltraOv');
    if (!ov) return;
    const isUltra = kind === 'ULTRA';
    const isClash = kind === 'CLASH';
    const skinUrl = (!fighter.isBoss && QF.Characters && QF.Characters.getSpriteUrl)
      ? QF.Characters.getSpriteUrl(fighter.fighter.id, (isUltra || isClash) ? 'super' : 'guard', true, fighter.skinId)
      : '';
    const is2p = isTwoPlayerMode();
    const isBoard2p = state.mode === 'smartboard2p';
    const isP2Owned = is2p && fighter.side === 1 && !isClash;
    const tagText = isClash
      ? (isBoard2p ? `⚡ 2P CLASH RACE! — SLAP YOUR SIDE!` : (is2p ? `⚡ 2P CLASH RACE! — P1 (1/2/3) vs P2 (8/9/0)!` : `⚡ DRAGON BALL CLASH! — POWER STRUGGLE!`))
      : (isUltra ? `🔥 ${escapeHtml(fighter.name)} — DRIVE ULTRA ART!` : `💥 GRAMMAR BURST — ESCAPE COMBO!`);
    const subText = isClash
      ? (is2p ? 'First correct answer blasts your rival across the stage (30 DMG)!' : `Nail the grammar fix in 3.2s to BLAST your rival (30 DMG • +35% EX • +2 Drive)!`)
      : (isUltra ? 'Answer under 1.8s for ★★★ PERFECT ULTRA (2.2× DMG)!' : 'Nail the fix to blast opponent back & heal +15% HP!');
    const kLbl = idx => (isClash && is2p) ? `${idx + 1}/${idx === 2 ? 0 : idx + 8}` : (isP2Owned ? String(idx === 2 ? 0 : idx + 8) : String(idx + 1));
    const choicesHtml = (isClash && isBoard2p)
      ? `<div class="bu-clash-split">
          <div class="bu-col p1"><span class="bu-col-tag">🔵 P1 TAP</span>${promptObj.choices.map((c, idx) => `<button type="button" class="bu-btn p1" data-idx="${idx}" data-side="0"><span>${escapeHtml(c)}</span></button>`).join('')}</div>
          <div class="bu-col p2"><span class="bu-col-tag">🔴 P2 TAP</span>${promptObj.choices.map((c, idx) => `<button type="button" class="bu-btn p2" data-idx="${idx}" data-side="1"><span>${escapeHtml(c)}</span></button>`).join('')}</div>
        </div>`
      : `<div class="bu-choices">${promptObj.choices.map((c, idx) => `<button type="button" class="bu-btn" data-idx="${idx}" data-side="${isP2Owned ? 1 : 0}"><kbd>${kLbl(idx)}</kbd><span>${escapeHtml(c)}</span></button>`).join('')}</div>`;
    ov.innerHTML = `
      <div class="bu-speedlines" aria-hidden="true"></div>
      <div class="bu-cutin">
        ${skinUrl ? `<img class="bu-portrait" src="${skinUrl}" alt="${escapeHtml(fighter.name)}">` : ''}
        <div class="bu-panel">
          <div class="bu-tag ${(isUltra || isClash) ? 'gold' : 'cyan'}">${tagText}</div>
          <div class="bu-sub">${subText}</div>
          <div class="bu-timer"><i id="buTimerFill"></i></div>
          <div class="bu-prompt">${escapeHtml(promptObj.prompt)}</div>
          ${choicesHtml}
        </div>
      </div>
    `;
    ov.querySelectorAll('.bu-btn').forEach(btn => {
      btn.addEventListener('pointerdown', ev => {
        ev.preventDefault();
        const idx = Number(btn.dataset.idx);
        const s = Number(btn.dataset.side) || 0;
        if (kind === 'ULTRA') triggerUltraAnswer(idx);
        else if (kind === 'CLASH') triggerClashAnswer(idx, s);
        else triggerBurstAnswer(idx);
      });
    });
    ov.classList.add('show');
  }

  function triggerUltraAnswer(choiceIdx) {
    if (!state || state.phase !== 'ultra_prompt' || !state.ultraState) return;
    const us = state.ultraState;
    const isCorrect = Number(choiceIdx) === us.prompt.answer;
    const isFast = isCorrect && us.elapsed < 1.8;
    const f = state.fighters[us.side];
    const opp = state.fighters[1 - us.side];
    if (us.side === 0) recordGrammarStat(isCorrect, us.prompt, choiceIdx);
    state.ultraState = null;
    state.phase = 'fight';
    state.timeScale = 1;
    state.camDim = 0;
    document.getElementById('brawlUltraOv')?.classList.remove('show');

    const baseDmg = 34;
    const isRush = !f.isBoss && f.spec && f.spec.kind === 'rush';
    if (isFast || isCorrect) {
      if (isFast) f.awakenTimer = 8.0;
      const totalDmg = Math.round(baseDmg * (isFast ? 2.2 : 1.45));
      if (isFast) {
        showAnnouncer('★★★ PERFECT ULTRA!', `${f.name} — 2.2× ${isRush ? 'VANISH BARRAGE!' : 'KAMEHAMEHA!'}`, '#fde047', 1.45);
        if (QF.Audio && QF.Audio.awakenTransform) QF.Audio.awakenTransform();
        if (QF.Audio && QF.Audio.announce) QF.Audio.announce('Perfect Ultra!');
        if (us.side === 0) { addStyle(68); state.totalScore += 420; }
      } else {
        showAnnouncer('★ SUPER ART!', `1.45× ${isRush ? 'RUSH ART!' : 'ENERGY BEAM!'}`, '#38bdf8', 1.25);
        if (us.side === 0) { addStyle(44); state.totalScore += 260; }
      }
      state.impactFlash = 0.055;
      state.impactX = f.x + f.facing * 90;
      state.impactY = f.y + 100;
      state.speedLines = 1.0;
      state.speedColor = isFast ? '#fde047' : f.color;
      state.camDim = 0.34;
      f.facing = opp.x >= f.x ? 1 : -1;
      f.state = 'atk';
      f.atkKind = 'ultra';
      f.stateTimer = 0.14;
      f.atkActiveStart = 0.10;
      f.atkActiveEnd = 0.90;
      f.atkDuration = 0.92;
      f.atkHitDone = true;
      f.invulnTimer = 0.95;

      if (isRush) {
        state.ultraRush = {
          owner: us.side,
          hitsLeft: 5,
          totalHits: 5,
          tick: 0,
          perHitDmg: Math.max(4, Math.round(totalDmg / 5)),
          isFast,
          color: isFast ? '#fde047' : f.color
        };
      } else {
        state.ultraBeam = {
          owner: us.side,
          color: isFast ? '#fde047' : (f.spec.color || '#38bdf8'),
          life: 0,
          maxLife: 0.85,
          thickness: isFast ? 96 : 70,
          hitsLeft: 5,
          hitTick: 0,
          perHitDmg: Math.max(4, Math.round(totalDmg / 5)),
          isFast
        };
        spawnExplosionVfx(opp.x, opp.y + 100, isFast ? 340 : 250, isFast);
      }
      // Guarantee immediate opening burst hit so fast checks & combos register instantly
      applyHit(f, opp, Math.max(6, Math.round(totalDmg * 0.25)), {
        kind: 'ultra',
        launch: isFast ? 720 : 520,
        push: isFast ? 620 : 480,
        guardDmg: 100,
        armorDmg: isFast ? 120 : 80,
        label: isFast ? '★★★ PERFECT ULTRA!' : '★ SUPER ART!'
      });
      state.flashAlpha = 0.36;
      state.flashColor = isFast ? '#fde047' : '#38bdf8';
      state.camShake = Math.max(state.camShake, isFast ? 18 : 11);
      state.hitStop = isFast ? 0.11 : 0.06;
    } else {
      applyHit(f, opp, Math.round(baseDmg * 0.35), { kind: 'ultra_miss', push: 220, guardDmg: 10, armorDmg: 15, label: 'PARRIED!' });
      showRuleToast(`ULTRA PARRIED! Correct: "${us.prompt.choices[us.prompt.answer]}" — ${us.prompt.ruleHint}`, 'bad');
      showAnnouncer('PARRIED!', 'Check the grammar rule!', '#f87171', 1.0);
      if (QF.Audio && QF.Audio.wrong) QF.Audio.wrong();
      f.state = 'idle';
      f.stateTimer = 0;
      state.flashAlpha = 0.32;
      state.flashColor = '#ef4444';
      state.camShake = Math.max(state.camShake, 10);
      state.hitStop = 0.08;
    }
    syncHudDom(true);
  }

  function triggerBurstAnswer(choiceIdx) {
    if (!state || state.phase !== 'burst_prompt' || !state.burstState) return;
    const bs = state.burstState;
    const isCorrect = Number(choiceIdx) === bs.prompt.answer;
    const f = state.fighters[bs.side];
    const opp = state.fighters[1 - bs.side];
    if (bs.side === 0) recordGrammarStat(isCorrect, bs.prompt, choiceIdx);
    state.burstState = null;
    state.phase = 'fight';
    state.timeScale = 1;
    state.camDim = 0;
    document.getElementById('brawlUltraOv')?.classList.remove('show');

    if (isCorrect) {
      f.state = 'idle';
      f.hitsTakenCombo = 0;
      f.invulnTimer = 0.7;
      f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.15));
      const pushDir = opp.x >= f.x ? 1 : -1;
      opp.vx = pushDir * 860;
      opp.vy = 540;
      opp.y = Math.max(12, opp.y);
      opp.state = 'launch';
      opp.stateTimer = 0.65;
      spawnRing(f.x, f.y + 95, '#38bdf8', 290);
      spawnBurst(f.x, f.y + 95, '#38bdf8', '#ffffff', 34, 680, 'spark');
      showAnnouncer('💥 GRAMMAR BURST!', '+15% HP • SHOCKWAVE ESCAPE!', '#38bdf8', 1.2);
      if (QF.Audio && QF.Audio.guardCrush) QF.Audio.guardCrush();
      if (bs.side === 0) addStyle(35);
    } else {
      showRuleToast(`BURST FAILED! Answer: "${bs.prompt.choices[bs.prompt.answer]}"`, 'bad');
      if (QF.Audio && QF.Audio.wrong) QF.Audio.wrong();
    }
    syncHudDom(true);
  }

  function openPerkPicker() {
    if (!state) return;
    const acc = state.roundGrammarTotal > 0 ? Math.round((state.roundGrammarCorrect / state.roundGrammarTotal) * 100) : 0;
    const pool = acc >= 70 ? PERK_POOL.filter(p => p.gold) : PERK_POOL;
    const shuffled = pool.slice();
    shuffleInPlace(shuffled);
    state.perkChoices = shuffled.slice(0, 2);
    state.phase = 'perk';
    const ov = document.getElementById('brawlPerkOv');
    if (!ov) return;
    ov.innerHTML = `
      <div class="bp-card">
        <div class="bp-head">${acc >= 70 ? '🌟 GOLD PERK UNLOCKED!' : '⚡ BETWEEN-ROUND PERK'}</div>
        <div class="bp-sub">Round ${state.round} Grammar Accuracy: <b>${acc}%</b> (${state.roundGrammarCorrect}/${state.roundGrammarTotal})</div>
        <div class="bp-grid">
          ${state.perkChoices.map(pk => `
            <button type="button" class="bp-pick ${pk.gold ? 'gold' : ''}" data-perk="${pk.id}">
              <span class="bp-ico">${pk.icon}</span>
              <b>${pk.title}</b>
              <small>${pk.desc}</small>
            </button>
          `).join('')}
        </div>
      </div>
    `;
    ov.querySelectorAll('.bp-pick').forEach(btn => {
      btn.addEventListener('pointerdown', ev => {
        ev.preventDefault();
        pickPerk(btn.dataset.perk);
      });
    });
    ov.classList.add('show');
  }

  function pickPerk(perkId) {
    if (!state || state.phase !== 'perk') return;
    const p0 = state.fighters[0];
    if (perkId) p0.perks.add(perkId);
    if (perkId === 'iron_guard') p0.maxGuard = 750;
    document.getElementById('brawlPerkOv')?.classList.remove('show');
    if (QF.Audio && QF.Audio.select) QF.Audio.select();
    startNextRound();
  }

  function startNextRound() {
    if (!state) return;
    hideAllOverlays();
    clearAllPadInputs();
    state.round += 1;
    state.timer = state.mode === 'dojo' ? 999 : ROUND_SEC;
    state.projectiles = [];
    state.hazards = [];
    state.grammarRune = null;
    state.runeCooldown = 5.0;
    state.roundGrammarCorrect = 0;
    state.roundGrammarTotal = 0;
    state.clashUsedThisRound = false;
    state.clashState = null;

    state.fighters.forEach((f, idx) => {
      f.x = idx === 0 ? 460 : 1060;
      f.y = 0;
      f.vx = 0;
      f.vy = 0;
      f.facing = idx === 0 ? 1 : -1;
      f.hp = f.maxHp;
      f.drainHp = f.maxHp;
      f.guard = f.maxGuard;
      f.burnoutTimer = 0;
      f.inBurnout = false;
      f.recentMoves = [];
      f.grammarStreak = 0;
      f.grammarAmmo = state.grammarLock ? 0 : MAX_GRAMMAR_AMMO;
      f.grammarLockout = 0;
      f.wrongChoiceIdx = -1;
      f.lastAtkAmmoCost = 0;
      f.lastEmptyWarnAt = 0;
      f.aiAmmoTimer = 4.2;
      f.diArmorHits = 0;
      f.walkingBack = false;
      if (f.isBoss) f.armor = f.maxArmor;
      f.state = 'idle';
      f.stateTimer = 0;
      f.atkKind = '';
      f.atkHitDone = false;
      f.atkHitResult = 'none';
      f.atkVfxSpawned = false;
      f.atkCancelable = false;
      f.atkQueued = '';
      f.atkGapCd = 0;
      f.blockstunTimer = 0;
      f.blockHoldTime = 0;
      f.vanishCd = 0;
      f.throwPressAt = 0;
      f.lastLightPressAt = 0;
      f.lastHeavyPressAt = 0;
      f.projPending = false;
      f.hitsTakenCombo = 0;
      f.comboCount = 0;
      f.comboChain = [];
      f.completedRoutesInCombo = new Set();
      f.driveRushedInCombo = false;
      f.walkDist = 0;
      f.burstUsed = false;
      f.overdriveHits = 0;
      f.overdriveTimer = 0;
      f.staggerTimer = 0;
      f.afterimages = [];
    });

    state.phase = 'intro';
    state.phaseTimer = 1.25;
    const label = state.round === state.roundMax ? 'FINAL ROUND' : `ROUND ${state.round}`;
    showAnnouncer(label, state.grammarLock ? 'ANSWER A / B / C TO LOAD ⚡ STRIKES!' : 'FIGHT!', '#fde047', 1.25);
    if (QF.Audio && QF.Audio.announce) QF.Audio.announce(`${label}! Fight!`);
    syncHudDom(true);
  }

  // ===== ACTIONS & COMBAT =====
  function startDash(f, dir) {
    if (!state || f.dashCd > 0 || f.blockstunTimer > 0 || f.atkGapCd > 0 || f.state === 'atk' || f.state === 'hitstun' || f.state === 'launch' || f.state === 'dizzy' || f.state === 'ko') return;
    const mult = f.perks.has('turbo_dash') ? 1.25 : 1.0;
    f.state = 'dash';
    f.stateTimer = 0.21;
    f.dashCd = f.perks.has('turbo_dash') ? 0.42 : 0.58;
    f.vx = dir * 920 * mult;
    if (dir !== f.facing) f.invulnTimer = 0.18; // generous backdash i-frames
    f.scaleX = 1.08;
    f.scaleY = 0.94;
    spawnDust(f.x, -dir, 6);
    addAfterimage(f, f.color);
    if (QF.Audio && QF.Audio.dash) QF.Audio.dash();
  }

  function getDirectionalIntent(f) {
    if (!state || !f) return { fwd: false, back: false, down: false };
    const is2p = isTwoPlayerMode();
    const pIn = padInput[f.side] || { left: false, right: false, block: false };
    const left = f.side === 0
      ? (touchInput.left || pIn.left || keyHeld['KeyA'] || (!is2p && keyHeld['ArrowLeft']))
      : (pIn.left || keyHeld['KeyJ'] || keyHeld['ArrowLeft']);
    const right = f.side === 0
      ? (touchInput.right || pIn.right || keyHeld['KeyD'] || (!is2p && keyHeld['ArrowRight']))
      : (pIn.right || keyHeld['KeyL'] || keyHeld['ArrowRight']);
    const down = f.side === 0
      ? (touchInput.block || pIn.block || keyHeld['KeyS'] || (!is2p && keyHeld['ArrowDown']))
      : (pIn.block || keyHeld['KeyK'] || keyHeld['ArrowDown']);
    const moveDir = (right ? 1 : 0) - (left ? 1 : 0);
    return {
      fwd: moveDir * f.facing > 0,
      back: moveDir * f.facing < 0,
      down: Boolean(down)
    };
  }

  function tryJump(f) {
    if (!state || state.phase !== 'fight' || !f) return false;
    if (f.state === 'ko' || f.state === 'hitstun' || f.state === 'launch' || f.state === 'dizzy' || f.blockstunTimer > 0) return false;
    // Jump-Cancel Air Rave out of a landed Heavy launcher!
    if (f.state === 'atk' && f.atkKind === 'heavy' && f.atkHitResult === 'hit') {
      f.state = 'jump';
      f.atkKind = '';
      f.atkHitResult = 'none';
      f.atkCancelable = false;
      f.atkQueued = '';
      f.atkGapCd = 0;
      f.vy = 940;
      f.vx = f.facing * 270;
      f.y = 6;
      f.scaleX = 0.95;
      f.scaleY = 1.05;
      spawnRing(f.x, f.y + 70, '#38bdf8', 110);
      spawnPopup(f.x, f.y + 210, 'JUMP CANCEL!', '#7dd3fc', 0.98);
      if (QF.Audio && QF.Audio.dash) QF.Audio.dash();
      return true;
    }
    if (f.y <= 2 && f.state !== 'atk') {
      f.state = 'jump';
      f.vy = 960;
      f.y = 4;
      f.scaleX = 0.95;
      f.scaleY = 1.05;
      spawnDust(f.x, 0, 5);
      return true;
    }
    return false;
  }

  function normalizeComboToken(atkKind) {
    if (atkKind === 'light1' || atkKind === 'light2' || atkKind === 'light3' || atkKind === 'light') return 'light';
    if (atkKind === 'heavy') return 'heavy';
    if (atkKind === 'overhead') return 'overhead';
    if (atkKind === 'sweep') return 'sweep';
    if (atkKind === 'air') return 'air';
    if (atkKind === 'shoryuken') return 'shoryuken';
    if (atkKind === 'tatsu') return 'tatsu';
    if (atkKind === 'special' || atkKind === 'ultra') return 'special';
    if (atkKind === 'drive_rush') return 'drive_rush';
    return '';
  }

  function matchesComboStep(actualTok, expectedTok) {
    if (expectedTok === actualTok) return true;
    if (expectedTok === 'special_any') {
      return actualTok === 'special' || actualTok === 'shoryuken' || actualTok === 'tatsu';
    }
    if (expectedTok === 'tatsu_or_spec') {
      return actualTok === 'tatsu' || actualTok === 'special';
    }
    return false;
  }

  function getRouteProgress(chain, route) {
    if (!chain || !chain.length || !route) return 0;
    const toks = route.tokens;
    // Best suffix prefix match length so partial chains light up live step-by-step
    let best = 0;
    for (let start = 0; start < chain.length; start++) {
      let k = 0;
      for (let j = start; j < chain.length && k < toks.length; j++) {
        if (matchesComboStep(chain[j], toks[k])) k++;
        else break;
      }
      if (k > best) best = k;
    }
    return best;
  }

  function recordComboToken(atk, rawKind, def) {
    if (!state || !atk || atk.isBoss) return;
    const tok = normalizeComboToken(rawKind);
    if (!tok) return;
    atk.comboChain = atk.comboChain || [];
    atk.comboChain.push(tok);
    if (atk.comboChain.length > 8) atk.comboChain.shift();
    if (!atk.completedRoutesInCombo) atk.completedRoutesInCombo = new Set();

    let completed = null;
    for (const r of COMBO_ROUTES) {
      if (atk.completedRoutesInCombo.has(r.id)) continue;
      if (getRouteProgress(atk.comboChain, r) >= r.tokens.length) {
        atk.completedRoutesInCombo.add(r.id);
        completed = r;
        break;
      }
    }
    if (completed) {
      atk.ex = clamp(atk.ex + completed.bonusEx, 0, 100);
      atk.comboMasterFlash = 1.4;
      atk.lastRouteCompleted = completed.name;
      if (atk.side === 0) {
        state.comboMasterCount = (state.comboMasterCount || 0) + 1;
        state.totalScore += completed.bonusDmg * 25;
        addStyle(completed.bonusStyle);
      }
      if (def && def.state !== 'ko' && def.hp > 0) {
        def.hp = Math.max(0, def.hp - completed.bonusDmg);
        spawnPopup(def.x, def.y + 238, `COMBO MASTER +${completed.bonusDmg}!`, '#fde047', 1.18);
      }
      showAnnouncer(`${completed.name}!`, `+${completed.bonusEx}% EX • +${completed.bonusDmg} DMG`, '#34d399', 1.15);
      if (QF.Audio && QF.Audio.parry) QF.Audio.parry();
      if (atk.side === 0 && state.mode === 'dojo') {
        const nextIdx = (atk.activeRouteIdx + 1) % COMBO_ROUTES.length;
        setTimeout(() => {
          if (state && state.fighters[0]) {
            state.fighters[0].activeRouteIdx = nextIdx;
            syncComboGuideDom();
          }
        }, 1100);
      }
    }
    if (atk.side === 0) syncComboGuideDom();
  }

  function cycleComboRoute(delta = 1) {
    if (!state || !state.fighters[0]) return;
    const p0 = state.fighters[0];
    p0.activeRouteIdx = (p0.activeRouteIdx + delta + COMBO_ROUTES.length) % COMBO_ROUTES.length;
    syncComboGuideDom();
  }

  function toggleComboGuide(forceOpen) {
    if (!state) return;
    state.comboGuideOpen = typeof forceOpen === 'boolean' ? forceOpen : !state.comboGuideOpen;
    syncComboGuideDom();
  }

  function startVanish(side) {
    if (!state || state.paused || state.phase !== 'fight') return false;
    const f = state.fighters[side];
    const opp = state.fighters[1 - side];
    if (!f || !opp || f.state === 'ko' || opp.state === 'ko' || f.ex < 25 || f.vanishCd > 0) return false;
    f.ex = Math.max(0, f.ex - 25);
    f.vanishCd = 1.5;
    f.atkGapCd = 0;
    f.blockstunTimer = 0;
    f.projPending = false;
    const oldX = f.x, oldY = f.y + 95;
    spawnDust(oldX, f.facing, 7);
    spawnImpactStar(oldX, oldY, '#38bdf8', 88);
    spawnRing(oldX, oldY, '#ffffff', 165);

    const destSide = opp.x > X_MAX - 170 ? -1 : (opp.x < X_MIN + 170 ? 1 : -opp.facing);
    f.x = clamp(opp.x + destSide * 108, X_MIN + 12, X_MAX - 12);
    f.y = Math.max(0, opp.y);
    f.facing = opp.x >= f.x ? 1 : -1;
    f.invulnTimer = 0.28;
    f.state = 'atk';
    f.atkKind = 'light3';
    f.stateTimer = 0.04;
    f.atkActiveStart = 0.05;
    f.atkActiveEnd = 0.22;
    f.atkDuration = 0.34;
    f.atkHitDone = true;
    f.atkHitResult = 'none';
    f.atkCancelable = false;
    f.scaleX = 1.18;
    f.scaleY = 0.88;
    addAfterimage(f, '#38bdf8');
    spawnRing(f.x, f.y + 95, '#38bdf8', 175);
    spawnImpactStar(opp.x, opp.y + 100, '#fde047', 110);
    spawnSlashArc(opp.x, opp.y + 100, f.facing, '#38bdf8', '#ffffff', 135, 24, -0.3);
    state.impactFlash = 0.048;
    state.impactX = opp.x;
    state.impactY = opp.y + 100;
    state.speedLines = 0.85;
    state.speedColor = '#38bdf8';
    state.camShake = Math.max(state.camShake, 14);
    if (QF.Audio && QF.Audio.dash) QF.Audio.dash();
    if (QF.Audio && QF.Audio.announce) QF.Audio.announce('Vanish!');
    applyHit(f, opp, 15, {
      kind: 'heavy',
      launch: 460,
      push: 760,
      hitstun: 0.38,
      blockstun: 0.16,
      pushBlkDef: 420,
      pushBlkAtk: 210,
      guardDmg: 42,
      armorDmg: 40,
      dir: f.facing,
      label: '⚡ Z-VANISH!'
    });
    if (side === 0) addStyle(34);
    syncHudDom(false);
    return true;
  }

  function startThrow(f) {
    if (!state || state.phase !== 'fight' || !f) return false;
    if (f.y > 14 || f.state === 'ko' || f.state === 'hitstun' || f.state === 'launch' || f.state === 'dizzy' || f.state === 'dash') return false;
    if (f.blockstunTimer > 0) return false;
    // Allow chord override from light1/heavy during first 75ms before hit lands
    const now = performance.now();
    const canChordOverride = f.state === 'atk' && !f.atkHitDone && f.stateTimer < 0.08 && (f.atkKind === 'light1' || f.atkKind === 'heavy');
    if (f.state === 'atk' && !canChordOverride) return false;
    if (!canChordOverride && f.atkGapCd > 0) return false;

    if (state.grammarLock) {
      const extraCost = canChordOverride ? Math.max(0, 2 - (f.lastAtkAmmoCost || 0)) : 2;
      if ((f.grammarAmmo || 0) < extraCost) {
        if (isHumanFighter(f)) triggerAmmoEmptyFeedback(f, 2);
        return false;
      }
      f.grammarAmmo = Math.max(0, (f.grammarAmmo || 0) - extraCost);
      f.lastAtkAmmoCost = 2;
      syncAmmoDom();
    }

    const d = ATTACK_DEFS.throw;
    f.state = 'atk';
    f.atkKind = 'throw';
    f.stateTimer = 0;
    f.atkDuration = d.dur;
    f.atkActiveStart = d.a0;
    f.atkActiveEnd = d.a1;
    f.atkHitDone = false;
    f.atkHitResult = 'none';
    f.atkVfxSpawned = false;
    f.atkCancelable = false;
    f.atkQueued = '';
    f.projPending = false;
    f.throwPressAt = now;
    f.vx = f.facing * d.lunge;
    spawnRing(f.x + f.facing * 42, f.y + 98, '#34d399', 64);
    if (QF.Audio && QF.Audio.dash) QF.Audio.dash();
    return true;
  }

  function startAttack(f, kind, forcedDir = null) {
    if (!state || state.phase !== 'fight' || f.state === 'ko' || f.state === 'hitstun' || f.state === 'launch' || f.state === 'dizzy' || f.state === 'dash') return;
    if (f.blockstunTimer > 0) return;
    const now = performance.now();
    if (kind === 'light') f.lastLightPressAt = now;
    if (kind === 'heavy') f.lastHeavyPressAt = now;

    // Classic Street Fighter Light + Heavy chord grab (within 75ms)
    if (f.y <= 14 && !forcedDir && ((kind === 'heavy' && (now - f.lastLightPressAt) < 75 && f.atkKind === 'light1' && !f.atkHitDone) ||
                      (kind === 'light' && (now - f.lastHeavyPressAt) < 75 && f.atkKind === 'heavy' && !f.atkHitDone))) {
      startThrow(f);
      return;
    }

    let isComboCancel = false;
    if (f.state === 'atk') {
      // Strictly hit-confirm only cancels! No free whiff cancels!
      if (f.atkCancelable && kind === 'light' && f.atkKind === 'light1' && f.atkHitResult !== 'none') {
        kind = 'light2'; isComboCancel = true;
      } else if (f.atkCancelable && kind === 'light' && f.atkKind === 'light2' && f.atkHitResult !== 'none') {
        kind = 'light3'; isComboCancel = true;
      } else if (f.atkCancelable && kind === 'light' && f.atkKind === 'overhead' && f.atkHitResult === 'hit') {
        kind = 'light2'; isComboCancel = true;
      } else if (f.atkCancelable && kind === 'heavy' && (f.atkKind === 'light1' || f.atkKind === 'light2' || f.atkKind === 'overhead') && f.atkHitResult !== 'none') {
        kind = 'heavy'; isComboCancel = true;
      } else if (f.atkCancelable && (kind === 'special' || kind === 'shoryuken' || kind === 'tatsu') && (
        ((f.atkKind === 'light1' || f.atkKind === 'light2') && f.atkHitResult !== 'none') ||
        ((f.atkKind === 'light3' || f.atkKind === 'heavy' || f.atkKind === 'overhead' || f.atkKind === 'sweep') && f.atkHitResult === 'hit')
      )) {
        isComboCancel = true;
      } else {
        // Tight input buffer only in last 0.09s of light1/light2
        const timeLeft = f.atkDuration - f.stateTimer;
        if ((f.atkKind === 'light1' || f.atkKind === 'light2') && timeLeft <= 0.09) {
          f.atkQueued = kind;
        }
        return;
      }
    } else if (f.atkGapCd > 0) {
      return;
    }

    const dir = forcedDir || getDirectionalIntent(f);
    if (f.y <= 14 && (kind === 'heavy' || kind === 'light')) {
      if (kind === 'heavy' && dir.down) kind = 'sweep';
      else if (kind === 'heavy' && dir.fwd && !isComboCancel) kind = 'overhead';
      else if (f.state === 'block' && kind !== 'light') return;
    }
    if (f.y > 14 && (kind === 'light' || kind === 'heavy')) kind = 'air';

    if (kind === 'light') kind = 'light1';

    if (kind === 'special') {
      if (f.y <= 14 && dir.down) kind = 'shoryuken';
      else if (f.y <= 14 && dir.back) kind = 'tatsu';
    }

    if (state.grammarLock) {
      const cost = getMoveAmmoCost(kind);
      if ((f.grammarAmmo || 0) < cost) {
        if (isHumanFighter(f)) triggerAmmoEmptyFeedback(f, cost);
        return;
      }
    }

    if (kind === 'special' || kind === 'shoryuken' || kind === 'tatsu') {
      // Canceling from a landed combo hit makes command specials crisp & free of cooldown penalty!
      if (!isComboCancel && f.specialCd > 0 && f.ex < 20) return;
      if (!isComboCancel && f.specialCd > 0) f.ex = Math.max(0, f.ex - 20);
      if (state.grammarLock) {
        const cost = getMoveAmmoCost(kind);
        f.grammarAmmo = Math.max(0, (f.grammarAmmo || 0) - cost);
        f.lastAtkAmmoCost = cost;
        syncAmmoDom();
      }
      f.specialCd = (kind === 'special') ? 2.4 : 1.5;
      if (kind === 'special') { executeSpecial(f); return; }
      const d = ATTACK_DEFS[kind];
      f.state = 'atk';
      f.atkKind = kind;
      f.stateTimer = 0;
      f.atkDuration = d.dur;
      f.atkActiveStart = d.a0;
      f.atkActiveEnd = d.a1;
      f.atkHitDone = false;
      f.atkHitResult = 'none';
      f.atkVfxSpawned = false;
      f.atkCancelable = false;
      f.atkQueued = '';
      f.projPending = false;
      f.recentMoves = f.recentMoves || [];
      f.recentMoves.push(kind);
      if (f.recentMoves.length > 5) f.recentMoves.shift();
      f.vx = f.facing * d.lunge;
      if (kind === 'shoryuken') {
        f.vy = 720;
        f.y = Math.max(f.y, 4);
        f.invulnTimer = 0.18;
        spawnPopup(f.x, f.y + 215, 'RISING DRAGON!', '#fde047', 0.96);
        spawnDust(f.x, -f.facing, 6);
        addAfterimage(f, f.color);
      } else {
        spawnPopup(f.x, f.y + 215, 'HURRICANE SPIN!', '#38bdf8', 0.92);
        spawnDust(f.x, -f.facing, 5);
        addAfterimage(f, f.color);
      }
      if (QF.Audio && QF.Audio.superMove) QF.Audio.superMove();
      return;
    }

    if (state.grammarLock) {
      const cost = getMoveAmmoCost(kind);
      f.grammarAmmo = Math.max(0, (f.grammarAmmo || 0) - cost);
      f.lastAtkAmmoCost = cost;
      syncAmmoDom();
    }

    const d = ATTACK_DEFS[kind] || ATTACK_DEFS.light1;
    f.state = 'atk';
    f.atkKind = kind;
    f.stateTimer = 0;
    f.atkDuration = d.dur;
    f.atkActiveStart = d.a0;
    f.atkActiveEnd = d.a1;
    f.atkHitDone = false;
    f.atkHitResult = 'none';
    f.atkVfxSpawned = false;
    f.atkCancelable = false;
    f.atkQueued = '';
    f.projPending = false;
    f.recentMoves = f.recentMoves || [];
    f.recentMoves.push(kind);
    if (f.recentMoves.length > 5) f.recentMoves.shift();
    if (kind === 'heavy') {
      f.vx = f.facing * d.lunge;
    } else if (kind === 'overhead') {
      f.vx = f.facing * d.lunge;
      spawnPopup(f.x, f.y + 205, 'OVERHEAD!', '#fb923c', 0.86);
    } else if (kind === 'sweep') {
      f.vx = f.facing * d.lunge;
      spawnDust(f.x, -f.facing, 5);
    } else if (kind === 'light3') {
      f.vx = f.facing * d.lunge;
    } else if (kind !== 'air') {
      f.vx = f.facing * d.lunge;
    }
    if (QF.Audio && QF.Audio.dash) QF.Audio.dash();
  }

  function executeSpecial(f) {
    const sp = f.spec;
    f.state = 'atk';
    f.atkKind = 'special';
    f.stateTimer = 0;
    f.atkDuration = 0.64;
    f.atkActiveStart = 0.16;
    f.atkActiveEnd = 0.34;
    f.atkHitDone = false;
    f.atkHitResult = 'none';
    f.atkVfxSpawned = false;
    f.atkCancelable = false;
    f.atkQueued = '';
    f.projPending = Boolean(sp.projKind);
    f.vx = 0;
    spawnPopup(f.x, f.y + 215, sp.name + '!', sp.color, 0.92);
    spawnRing(f.x + f.facing * 26, f.y + 100, sp.color, 84);
    if (QF.Audio && QF.Audio.superMove && sp.kind === 'power') QF.Audio.superMove();
    else if (QF.Audio && QF.Audio.dash) QF.Audio.dash();

    if (!sp.projKind) {
      f.vx = f.facing * (sp.speed || 900);
      if (sp.kind === 'rush') f.vy = Math.max(f.vy, 160);
      if (sp.armor) f.invulnTimer = 0.22;
      spawnDust(f.x, -f.facing, 6);
    }
  }

  function fireSpecialProjectile(f) {
    const sp = f.spec;
    const fire = (yOff, spdMult, dmgMult) => {
      state.projectiles.push({
        owner: f.side,
        x: f.x + f.facing * 72,
        y: f.y + 98 + yOff,
        vx: f.facing * (sp.speed || 820) * spdMult,
        vy: 0,
        r: sp.projKind === 'wave' || sp.projKind === 'tornado' ? 40 : 28,
        dmg: Math.round((sp.dmg || 19) * dmgMult * (f.overdriveHits > 0 ? 1.45 : 1.0)),
        color: sp.color,
        accent: sp.accent,
        kind: sp.projKind,
        life: 0,
        maxLife: sp.projKind === 'boom' ? 1.55 : 2.1,
        returned: false,
        guardDmg: f.perks.has('armor_break') ? 45 : 28,
        hitDone: false
      });
    };
    fire(0, 1.0, 1.0);
    if (sp.projKind === 'twin' || f.perks.has('double_proj')) {
      fire(38, 0.92, 0.65);
    }
    f.atkHitDone = true; // projectile owns the hitbox
    f.atkHitResult = 'none';
    spawnSlashArc(f.x + f.facing * 50, f.y + 98, f.facing, sp.color, sp.accent, 74, 16, 0);
  }

  function applyHit(atk, def, rawDmg, opts = {}) {
    if (!state || def.state === 'ko') return;
    if (def.invulnTimer > 0 && opts.kind !== 'ultra') return;

    const isParry = !opts.kind?.startsWith('ultra') && def.parryWindow > 0;
    if (isParry) {
      def.ex = clamp(def.ex + (def.perks.has('parry_heal') ? 35 : 25), 0, 100);
      def.guard = def.maxGuard;
      if (state.grammarLock) {
        def.grammarAmmo = Math.min(MAX_GRAMMAR_AMMO, (def.grammarAmmo || 0) + 1);
      }
      if (def.perks.has('parry_heal')) def.hp = Math.min(def.maxHp, def.hp + Math.round(def.maxHp * 0.12));
      atk.state = 'hitstun';
      atk.stateTimer = 0.56;
      atk.vx = -atk.facing * 320;
      atk.hitFlash = 0.2;
      atk.hitFlashColor = '#fde047';
      state.hitStop = 0.12;
      state.camHitZoom = 0.14;
      state.camShake = Math.max(state.camShake, 12);
      state.flashAlpha = 0.32;
      state.flashColor = '#fde047';
      state.impactFlash = 0.048;
      state.impactX = def.x + def.facing * 32;
      state.impactY = def.y + 95;
      spawnRing(def.x + def.facing * 32, def.y + 95, '#fde047', 195);
      spawnImpactStar(def.x + def.facing * 32, def.y + 95, '#fde047', 96);
      spawnBurst(def.x + def.facing * 32, def.y + 95, '#fde047', '#ffffff', 28, 620, 'spark');
      spawnPopup(def.x, def.y + 230, state.grammarLock ? '★ PERFECT PARRY! +1⚡ +25% EX' : '★ PERFECT PARRY! +25% EX', '#fde047', 1.2);
      showAnnouncer('PERFECT PARRY!', 'COUNTER OPENING!', '#fde047', 0.85);
      if (def.isBoss) def.armor = Math.max(0, def.armor - 40);
      if (atk.isBoss) {
        atk.armor = Math.max(0, atk.armor - 50);
        if (atk.armor <= 0) staggerBoss(atk);
      }
      if (def.side === 0) { state.parryCount++; addStyle(52); state.totalScore += 320; }
      if (QF.Audio && QF.Audio.parry) QF.Audio.parry();
      if (QF.Audio && QF.Audio.announce) QF.Audio.announce('Perfect parry!');
      return;
    }

    // SF6 Crimson Drive Impact Armor absorbs up to 2 normal hits!
    if (def.state === 'atk' && def.atkKind === 'drive_impact' && def.stateTimer < def.atkActiveStart && def.diArmorHits > 0 && opts.kind !== 'ultra' && opts.kind !== 'throw' && opts.kind !== 'clash') {
      def.diArmorHits -= 1;
      def.hitFlash = 0.08;
      def.hitFlashColor = '#ef4444';
      state.hitStop = Math.max(state.hitStop, 0.06);
      state.camShake = Math.max(state.camShake, 8);
      spawnRing(def.x, def.y + 98, '#ef4444', 145);
      spawnPopup(def.x, def.y + 215, '🛡 DI ARMOR!', '#f87171', 0.96);
      if (QF.Audio && QF.Audio.hit) QF.Audio.hit({ shielded: true });
      return;
    }

    const odBoost = atk.overdriveHits > 0 && opts.kind !== 'ultra' && opts.kind !== 'clash';
    const isGuardCrushTry = odBoost || opts.kind === 'heavy' || opts.kind === 'drive_impact' || atk.perks.has('armor_break');
    const overheadBreak = Boolean(opts.overhead && def.state === 'block' && !def.walkingBack);
    const blocking = !overheadBreak && !opts.unblockable && opts.kind !== 'throw' && opts.kind !== 'ultra' && opts.kind !== 'clash' && opts.kind !== 'hazard_low' && (def.state === 'block' || def.walkingBack);

    // SF6-style Counter & Punish Counter detection (only on non-ultra hits)
    let isPunishCounter = false;
    let isCounterHit = false;
    if (!blocking && opts.kind !== 'ultra' && opts.kind !== 'throw' && opts.kind !== 'clash' && def.state === 'atk') {
      if (def.stateTimer > def.atkActiveEnd) isPunishCounter = true;
      else if (def.stateTimer < def.atkActiveStart) isCounterHit = true;
    }

    let finalDmg = rawDmg;
    const isFullPower = odBoost || opts.kind === 'ultra' || opts.kind === 'clash' || opts.kind === 'throw' || opts.kind === 'drive_impact' || (def.isBoss && def.staggerTimer > 0) || def.state === 'dizzy';
    if (odBoost) {
      // Grammar Streak Tiers: Gold (1.55x) -> Blue (1.75x) -> Ultra Instinct (2.00x)
      const st = atk.grammarStreak || 1;
      const odMult = st >= 5 ? 2.00 : (st >= 3 ? 1.75 : (atk.perks.has('long_od') ? 1.65 : 1.55));
      finalDmg = Math.round(finalDmg * odMult);
      atk.overdriveHits = Math.max(0, atk.overdriveHits - 1);
    }

    // Lighter Anti-Mash Stale-Move Decay (still rewards variety, never kills raw punch feel!)
    let staleRepeats = 0;
    if (!isFullPower && atk.atkKind && Array.isArray(atk.recentMoves) && atk.recentMoves.length > 1) {
      const lookback = atk.recentMoves.slice(0, -1).slice(-3);
      staleRepeats = lookback.filter(m => m === atk.atkKind).length;
      if (staleRepeats === 1) finalDmg = Math.round(finalDmg * 0.85);
      else if (staleRepeats >= 2) finalDmg = Math.round(finalDmg * 0.72);
    }

    // Combo Proration (diminishing returns on long chains)
    if (atk.comboCount >= 1 && opts.kind !== 'ultra' && opts.kind !== 'clash') {
      const prorationTable = [1.0, 0.92, 0.82, 0.72, 0.62, 0.52];
      const pMult = prorationTable[Math.min(prorationTable.length - 1, atk.comboCount)] || 0.45;
      finalDmg = Math.max(1, Math.round(finalDmg * pMult));
    }

    if (atk.awakenTimer > 0 && opts.kind !== 'ultra' && opts.kind !== 'clash') {
      finalDmg = Math.round(finalDmg * 1.22);
    }
    if (def.isBoss && def.staggerTimer > 0) {
      finalDmg = Math.round(finalDmg * 1.8);
    }
    const isAntiAir = Boolean(opts.antiAir && def.y > 24);
    if (isAntiAir) {
      finalDmg = Math.round(finalDmg * 1.25);
    }
    if (isPunishCounter) {
      finalDmg = Math.round(finalDmg * 1.30);
    } else if (isCounterHit) {
      finalDmg = Math.round(finalDmg * 1.20);
    }

    if (blocking) {
      atk.atkHitResult = 'block';
      def.state = 'block';
      def.walkingBack = false;
      const chipRate = def.inBurnout ? 0.38 : (def.perks.has('iron_guard') ? 0.12 : 0.20);
      const gDmg = Math.round((opts.guardDmg || 40) * (odBoost ? 1.6 : 1.0) * (atk.perks.has('armor_break') ? 1.4 : 1.0));
      def.guard = Math.max(0, def.guard - gDmg);
      finalDmg = Math.max(1, Math.round(finalDmg * chipRate));
      // True blockstun (+0.07s penalty in Burnout) + dual pushback + corner recoil transfer
      const bstun = (opts.blockstun || 0.14) + (def.inBurnout ? 0.07 : 0);
      def.blockstunTimer = Math.max(def.blockstunTimer, bstun);
      const pushDef = opts.pushBlkDef || 220;
      const pushAtk = opts.pushBlkAtk || 120;
      const nearCorner = (atk.facing > 0 && def.x >= X_MAX - 24) || (atk.facing < 0 && def.x <= X_MIN + 24);
      def.vx = atk.facing * pushDef;
      atk.vx = -atk.facing * (nearCorner ? (pushAtk + pushDef * 0.65) : pushAtk);

      if ((opts.kind === 'drive_impact' && def.inBurnout) || (def.guard <= 0 && !def.inBurnout && isGuardCrushTry)) {
        const wasBurnout = def.inBurnout;
        if (!wasBurnout) triggerBurnout(def);
        if (wasBurnout || opts.kind === 'drive_impact') {
          def.state = 'dizzy';
          def.stateTimer = 1.25;
          def.blockstunTimer = 0;
          spawnPopup(def.x, def.y + 230, '💥 WALL-SPLAT STUN!', '#ef4444', 1.25);
          showAnnouncer('WALL-SPLAT!', 'FREE LAUNCH COMBO!', '#ef4444', 0.95);
        }
        state.hitStop = 0.14;
        state.camHitZoom = Math.max(state.camHitZoom, 0.14);
        state.camShake = Math.max(state.camShake, 16);
        if (atk.side === 0) addStyle(42);
      } else {
        if (def.guard <= 0 && !def.inBurnout) triggerBurnout(def);
        const unsafe = opts.kind === 'heavy' || opts.kind === 'special' || opts.kind === 'hazard_low' || opts.kind === 'drive_impact';
        spawnBurst(def.x - def.facing * 26, def.y + 95, def.inBurnout ? '#ef4444' : '#38bdf8', '#e0f2fe', 10, 360, 'spark');
        spawnPopup(def.x, def.y + 188, unsafe ? 'BLOCKED! PUNISH!' : 'BLOCK', unsafe ? '#67e8f9' : '#93c5fd', unsafe ? 0.94 : 0.8);
        if (QF.Audio && QF.Audio.hit) QF.Audio.hit({ shielded: true });
      }
      def.hp = Math.max(1, def.hp - finalDmg);
      return;
    }

    // Direct clean hit
    atk.atkHitResult = 'hit';
    def.hp = Math.max(0, def.hp - finalDmg);
    def.hitFlash = 0.11;
    def.hitFlashColor = isPunishCounter ? '#fb923c' : (isCounterHit || odBoost ? '#fde047' : '#ffffff');
    def.scaleX = 0.96;
    def.scaleY = 1.04;

    const bonusEx = isPunishCounter ? 10 : (isCounterHit ? 4 : 0);
    // Uncharged normals give minimal EX so Grammar powers your Super/Ultra!
    const baseExGain = odBoost || opts.kind === 'throw' || opts.kind === 'clash'
      ? (opts.kind === 'heavy' || opts.kind === 'throw' ? 12 : 8)
      : (opts.kind === 'heavy' ? 5 : 3);
    atk.ex = clamp(atk.ex + baseExGain + bonusEx, 0, 100);
    atk.comboCount += 1;
    atk.comboTimer = 1.35;
    atk.comboDmg += finalDmg;
    def.hitsTakenCombo += 1;
    if (isPunishCounter) {
      state.punishCount += 1;
      showAnnouncer('PUNISH COUNTER!', '1.3× DMG • +10% EX', '#fb923c', 0.72);
    } else if (isCounterHit) {
      state.counterCount += 1;
    }
    if (atk.side === 0) {
      state.maxCombo = Math.max(state.maxCombo, atk.comboCount);
      state.totalScore += finalDmg * 10 + atk.comboCount * 15;
      addStyle(opts.kind === 'ultra' ? 40 : (isPunishCounter ? 28 : (isCounterHit ? 16 : (opts.kind === 'heavy' ? 16 : (odBoost ? 18 : 10)))));
      state.dojoDpsWindow.push({ t: performance.now(), dmg: finalDmg });
    }

    // Boss Super Armor handling
    if (def.isBoss && def.staggerTimer <= 0) {
      const aDmg = Math.round((opts.armorDmg || (opts.kind === 'heavy' ? 28 : 10)) * (odBoost ? 1.8 : 1.0) * (atk.perks.has('armor_break') ? 1.45 : 1.0));
      def.armor = Math.max(0, def.armor - aDmg);
      if (def.armor <= 0) staggerBoss(def);
    } else {
      const dir = opts.dir || (def.x >= atk.x ? 1 : -1);
      def.vx = dir * (opts.push || (opts.kind === 'heavy' ? 460 : 210));
      const stunBonus = isPunishCounter ? 0.10 : (isCounterHit ? 0.05 : 0);
      def.blockstunTimer = 0;
      if ((opts.launch || 0) > 0 || def.y > 12) {
        def.vy = opts.launch || 520;
        def.y = Math.max(10, def.y);
        def.state = 'launch';
        def.stateTimer = 0.62 + stunBonus;
      } else {
        def.state = 'hitstun';
        def.stateTimer = (opts.hitstun || (opts.kind === 'heavy' ? 0.40 : 0.22)) + stunBonus;
      }
    }

    // Variable ArcSys / SF6 Hit-stop, Victim Vibration & Dynamic Impact Camera Zoom
    state.hitStop = Math.max(state.hitStop, (isPunishCounter || isCounterHit || opts.kind === 'drive_impact') ? 0.14 : (opts.kind === 'heavy' || opts.kind === 'special' || opts.kind === 'throw' ? 0.105 : 0.055));
    state.hitStopTarget = def.side;
    state.camShake = Math.max(state.camShake, isPunishCounter ? 14 : (opts.kind === 'heavy' || odBoost || opts.kind === 'drive_impact' ? 11 : 5));
    state.camHitZoom = Math.max(state.camHitZoom, (isPunishCounter || opts.kind === 'drive_impact') ? 0.14 : (opts.kind === 'heavy' || odBoost ? 0.08 : 0));
    state.camKickX = (def.x >= atk.x ? 1 : -1) * (opts.kind === 'heavy' || isPunishCounter ? 12 : 6);
    if (odBoost) state.flashAlpha = Math.max(state.flashAlpha, 0.16);

    const hitX = (atk.x + def.x) * 0.5;
    const hitY = def.y + 98;
    if (isPunishCounter || opts.kind === 'heavy' || opts.kind === 'ultra' || opts.kind === 'drive_impact' || odBoost) {
      state.impactFlash = Math.max(state.impactFlash, opts.kind === 'ultra' ? 0.055 : (isPunishCounter || opts.kind === 'drive_impact' ? 0.044 : 0.036));
      state.impactX = hitX;
      state.impactY = hitY;
    }
    spawnImpactStar(hitX, hitY, isPunishCounter ? '#fb923c' : (odBoost || isCounterHit ? '#fde047' : atk.color), isPunishCounter || opts.kind === 'heavy' || odBoost ? 84 : 60, Boolean(isPunishCounter || opts.kind === 'ultra' || opts.kind === 'drive_impact'));
    if (opts.kind === 'ultra' || (odBoost && opts.kind === 'heavy')) {
      spawnExplosionVfx(hitX, hitY, opts.kind === 'ultra' ? 280 : 185, false);
    }
    spawnBurst(hitX, hitY, isPunishCounter ? '#fb923c' : (odBoost ? '#fde047' : atk.color), '#ffffff', opts.kind === 'heavy' || isPunishCounter ? 14 : 8, opts.kind === 'heavy' ? 490 : 350, 'spark');
    const staleTag = staleRepeats >= 2 ? ' (STALE)' : '';
    const popLabel = overheadBreak ? `OVERHEAD BREAK! ${finalDmg}` : (isAntiAir ? `ANTI-AIR! ${finalDmg}` : (opts.label || (isPunishCounter ? `PUNISH! ${finalDmg}` : (isCounterHit ? `COUNTER! ${finalDmg}` : `${finalDmg}${odBoost ? '!' : staleTag}`))));
    const popColor = overheadBreak ? '#fb923c' : (isAntiAir ? '#fde047' : (isPunishCounter ? '#fb923c' : (isCounterHit || odBoost ? '#fde047' : (staleRepeats >= 2 ? '#94a3b8' : (atk.side === 0 ? '#ffffff' : '#fda4af')))));
    spawnPopup(def.x, def.y + 190, popLabel, popColor, overheadBreak || isAntiAir || isPunishCounter || opts.kind === 'heavy' || odBoost ? 1.16 : (isCounterHit ? 1.06 : 0.94));
    // Track authentic Street Fighter combo routes!
    if (opts.rawAtkKind) {
      recordComboToken(atk, opts.rawAtkKind, def);
    }

    // Mid-Round DBZ Dramatic Clash trigger when rival hits <= 50% HP!
    if (state.mode !== 'dojo' && state.phase === 'fight' && !state.clashUsedThisRound && (def.side === 1 || isTwoPlayerMode()) && def.hp > 0 && def.hp <= def.maxHp * 0.5 && atk.hp > 0) {
      startClash('HALF_HP');
    }

    if (QF.Audio && QF.Audio.hit) {
      QF.Audio.hit({
        isHeavy: opts.kind === 'heavy' || opts.kind === 'special' || odBoost,
        isCrit: odBoost || opts.kind === 'ultra',
        isSuper: opts.kind === 'ultra',
        fighterId: atk.isBoss ? 'brucelee' : atk.fighter.id,
        streak: atk.comboCount
      });
    }

    if (def.hp <= 0) {
      if (state.mode === 'dojo' && def.side === 1) {
        def.hp = def.maxHp;
        def.drainHp = def.maxHp;
        spawnPopup(def.x, def.y + 230, 'DOJO RESET', '#38bdf8', 0.9);
      } else {
        handleKo(atk, def);
      }
    }
  }

  function staggerBoss(boss) {
    boss.staggerTimer = 3.5;
    boss.state = 'dizzy';
    boss.stateTimer = 3.5;
    boss.armor = 0;
    state.hitStop = 0.14;
    state.camShake = 16;
    spawnRing(boss.x, boss.y + 110, '#fde047', 260);
    spawnBurst(boss.x, boss.y + 110, '#fde047', '#38bdf8', 36, 680, 'spark');
    showAnnouncer('ARMOR BROKEN!', '1.8× DMG STAGGER!', '#fde047', 1.25);
    if (QF.Audio && QF.Audio.guardCrush) QF.Audio.guardCrush();
    addStyle(48);
  }

  function handleKo(winner, loser) {
    loser.state = 'ko';
    loser.vy = 620;
    loser.vx = -loser.facing * 520;
    winner.state = 'victory';
    winner.roundsWon += 1;
    state.phase = 'round_end';
    state.phaseTimer = 2.15;
    state.timeScale = 0.25;
    state.hitStop = 0.16;
    state.camHitZoom = 0.22;
    state.camShake = 20;
    state.flashAlpha = 0.48;
    state.flashColor = '#fde047';
    state.speedLines = 1.0;
    state.speedColor = winner.color;
    const isPerfect = winner.hp >= winner.maxHp;
    showAnnouncer(isPerfect ? 'PERFECT K.O.!' : 'K.O.!', `${winner.name} WINS!`, '#fde047', 2.0);
    if (QF.Audio && QF.Audio.ko) QF.Audio.ko();
    if (QF.Audio && QF.Audio.announce) QF.Audio.announce(isPerfect ? 'Perfect knockout!' : 'Knockout!');
    state.impactFlash = 0.085;
    state.impactX = loser.x;
    state.impactY = loser.y + 100;
    spawnExplosionVfx(loser.x, loser.y + 100, 420, true);
    spawnBurst(loser.x, loser.y + 100, '#fde047', winner.color, 36, 760, 'spark');
    spawnRing(loser.x, loser.y + 100, '#fde047', 310);
  }

  // ===== BOSS TELEGRAPHED HAZARDS =====
  function updateBossAi(boss, player, dt) {
    boss.bossAttackTick -= dt;
    if (!boss.bossPhase2 && boss.hp <= boss.maxHp * 0.5) {
      boss.bossPhase2 = true;
      showAnnouncer(`${boss.name} ENRAGED!`, 'PHASE 2 BARRAGE!', '#f43f5e', 1.2);
      spawnRing(boss.x, 120, '#f43f5e', 260);
      state.camShake = 14;
    }

    const dx = player.x - boss.x;
    const abs = Math.abs(dx);
    boss.facing = dx >= 0 ? 1 : -1;

    if (boss.state === 'idle' || boss.state === 'walk') {
      if (abs > 260) {
        boss.state = 'walk';
        boss.vx = boss.facing * (boss.bossPhase2 ? 255 : 195);
      } else {
        boss.vx *= 0.8;
        boss.state = 'idle';
      }
    }

    if (boss.bossAttackTick <= 0 && boss.state !== 'dizzy' && boss.state !== 'ko' && boss.state !== 'hitstun') {
      const id = boss.bossDef.id;
      const roll = Math.random();
      boss.state = 'atk';
      boss.atkKind = 'special';
      boss.stateTimer = 0;
      boss.atkDuration = 0.55;
      boss.atkActiveStart = 0.22;
      boss.atkActiveEnd = 0.40;
      boss.atkHitDone = true;

      if (id === 'tense_rex') {
        if (roll < 0.42) {
          // Low volcanic shockwave (jump over!)
          state.hazards.push({ kind: 'shockwave', x: boss.x + boss.facing * 80, y: 0, vx: boss.facing * 520, w: 96, h: 68, warn: 0, maxWarn: 0, active: true, dmg: 16, color: '#f97316', hit: false, life: 0, maxLife: 2.2 });
          spawnPopup(boss.x, 260, 'JUMP THE WAVE!', '#fb923c', 1.0);
        } else if (roll < 0.72) {
          // Jaw rush
          boss.atkHitDone = false;
          boss.vx = boss.facing * 720;
          spawnRing(boss.x + boss.facing * 60, 110, '#f97316', 85);
        } else {
          // Magma meteor telegraphed circles
          const count = boss.bossPhase2 ? 3 : 2;
          for (let i = 0; i < count; i++) {
            const tx = clamp(player.x + (i === 0 ? 0 : rand(-260, 260)), X_MIN + 80, X_MAX - 80);
            state.hazards.push({ kind: 'pillar', x: tx, y: 0, w: 120, h: 360, warn: 0, maxWarn: 0.78, active: false, dmg: 20, color: '#ef4444', hit: false, life: 0, maxLife: 0.42 });
          }
        }
      } else if (id === 'tesla') {
        if (roll < 0.52) {
          const count = boss.bossPhase2 ? 4 : 3;
          for (let i = 0; i < count; i++) {
            const tx = clamp(player.x + (i - 1) * 190, X_MIN + 80, X_MAX - 80);
            state.hazards.push({ kind: 'pillar', x: tx, y: 0, w: 100, h: 460, warn: 0, maxWarn: 0.72, active: false, dmg: 18, color: '#38bdf8', hit: false, life: 0, maxLife: 0.38 });
          }
        } else {
          state.projectiles.push({ owner: 1, x: boss.x + boss.facing * 70, y: 78, vx: boss.facing * 660, vy: 0, r: 26, dmg: 15, color: '#38bdf8', accent: '#ffffff', kind: 'orb', life: 0, maxLife: 2.3, guardDmg: 22, hitDone: false });
          if (boss.bossPhase2) {
            state.projectiles.push({ owner: 1, x: boss.x + boss.facing * 70, y: 175, vx: boss.facing * 590, vy: 0, r: 24, dmg: 14, color: '#bae6fd', accent: '#38bdf8', kind: 'orb', life: 0, maxLife: 2.3, guardDmg: 22, hitDone: false });
          }
        }
      } else {
        // lord_null
        if (roll < 0.45) {
          state.hazards.push({ kind: 'shockwave', x: boss.x + boss.facing * 75, y: 0, vx: boss.facing * 620, w: 110, h: 86, warn: 0, maxWarn: 0, active: true, dmg: 19, color: '#f43f5e', hit: false, life: 0, maxLife: 2.2 });
        } else if (roll < 0.78) {
          const tx = clamp(player.x, X_MIN + 90, X_MAX - 90);
          state.hazards.push({ kind: 'pillar', x: tx, y: 0, w: 145, h: 440, warn: 0, maxWarn: 0.74, active: false, dmg: 22, color: '#f43f5e', hit: false, life: 0, maxLife: 0.4 });
          if (boss.bossPhase2) {
            state.hazards.push({ kind: 'pillar', x: clamp(player.x + 210 * boss.facing, X_MIN + 90, X_MAX - 90), y: 0, w: 130, h: 440, warn: 0, maxWarn: 0.85, active: false, dmg: 20, color: '#fda4af', hit: false, life: 0, maxLife: 0.4 });
          }
        } else {
          state.projectiles.push({ owner: 1, x: boss.x + boss.facing * 80, y: 105, vx: boss.facing * 780, vy: 0, r: 34, dmg: 18, color: '#f43f5e', accent: '#ffffff', kind: 'wave', life: 0, maxLife: 2.1, guardDmg: 28, hitDone: false });
        }
      }
      boss.bossAttackTick = boss.bossPhase2 ? rand(1.45, 2.15) : rand(2.15, 2.95);
    }
  }

  function updateFighterAi(ai, opp, dt) {
    if (state.mode === 'dojo') {
      if (state.dojoDummy === 'guard') {
        ai.state = 'block';
        ai.vx = 0;
        return;
      }
      if (state.dojoDummy !== 'fight') {
        ai.vx *= 0.8;
        if (ai.state === 'walk' || ai.state === 'block') ai.state = 'idle';
        return;
      }
    }

    const prof = state.aiProfile;
    const dx = opp.x - ai.x;
    const abs = Math.abs(dx);
    ai.facing = dx >= 0 ? 1 : -1;
    ai.aiTimer -= dt;
    ai.aiGrammarTimer -= dt;

    if (state.grammarLock) {
      ai.aiAmmoTimer = (ai.aiAmmoTimer || 4.2) - dt;
      if (ai.aiAmmoTimer <= 0) {
        ai.aiAmmoTimer = rand(3.8, 5.6);
        ai.grammarAmmo = Math.min(MAX_GRAMMAR_AMMO, (ai.grammarAmmo || 0) + 3);
        spawnPopup(ai.x, ai.y + 210, 'AI +3⚡', '#fda4af', 0.85);
      }
    }

    if (ai.aiGrammarTimer <= 0) {
      ai.aiGrammarTimer = rand(8, 13);
      if (Math.random() < prof.grammarRate * 4.5 && ai.overdriveHits === 0) {
        igniteOverdrive(ai.side, false);
      }
    }

    const incomingProj = state.projectiles.find(pr => pr.owner === 0 && Math.abs(pr.x - ai.x) < 230 && Math.abs(pr.y - ai.y) < 120);
    if (incomingProj && Math.random() < 0.14) {
      if (ai.y <= 2 && Math.random() < 0.55) {
        ai.vy = 840;
        ai.y = 4;
      } else {
        ai.state = 'block';
        ai.parryWindow = Math.random() < prof.parryRate ? 0.18 : 0;
        return;
      }
    }

    if (ai.state === 'block' && opp.state !== 'atk' && ai.blockstunTimer <= 0) ai.state = 'idle';
    if (ai.blockstunTimer > 0 || ai.atkGapCd > 0) return;

    // Hit-confirm follow-up when AI lands a clean hit with light1/light2
    if (ai.state === 'atk' && ai.atkCancelable && (ai.atkKind === 'light1' || ai.atkKind === 'light2') && ai.atkHitResult === 'hit' && Math.random() < prof.aggro * 0.78) {
      startAttack(ai, 'light');
      return;
    }
    if (ai.state !== 'idle' && ai.state !== 'walk') return;

    // Adaptive Anti-Spam read: if player repeats same move >= 2 in last 3, CPU blocks/parries aggressively!
    let spamPenalty = 0;
    if (Array.isArray(opp.recentMoves) && opp.recentMoves.length >= 2) {
      const last = opp.recentMoves[opp.recentMoves.length - 1];
      const reps = opp.recentMoves.slice(-3).filter(m => m === last).length;
      if (reps >= 2) spamPenalty = 0.35;
    }
    // Anti-Air Rising Dragon uppercut check!
    const aaChance = state.diff === 'grandmaster' ? 0.90 : (state.diff === 'champion' ? 0.76 : (state.diff === 'brawler' ? 0.52 : 0.25));
    if (opp.y > 42 && abs < 195 && ai.aiTimer <= 0.14 && Math.random() < aaChance * 0.35) {
      startAttack(ai, 'special', { fwd: false, back: false, down: true });
      ai.aiAction = 'wait';
      ai.aiTimer = rand(prof.neutralMin, prof.neutralMax);
      return;
    }

    // Defensive read vs incoming attack (boosted if player spams same button!)
    const effBlock = Math.min(0.88, prof.blockRate + spamPenalty);
    const effParry = Math.min(0.55, prof.parryRate + (spamPenalty > 0 ? 0.25 : 0));
    if (opp.state === 'atk' && opp.stateTimer <= opp.atkActiveEnd && abs < 195 && Math.random() < effBlock * 0.32) {
      ai.state = 'block';
      ai.walkingBack = false;
      ai.parryWindow = Math.random() < effParry ? 0.16 : 0;
      ai.vx = 0;
      return;
    }

    // Defensive Z-Vanish escape on Brawler+ when cornered/low HP with EX
    if (state.diff !== 'rookie' && ai.ex >= 50 && ai.vanishCd <= 0 && opp.state === 'atk' && abs < 150 && Math.random() < 0.04) {
      startVanish(ai.side);
      return;
    }

    // Punish Counter check: opponent stuck in recovery after whiff or block!
    if (opp.state === 'atk' && opp.stateTimer > opp.atkActiveEnd && abs < 210 && ai.aiTimer <= 0.14) {
      ai.aiTimer = rand(prof.neutralMin, prof.neutralMax);
      if (Math.random() < prof.punishRate) {
        startAttack(ai, abs < 150 ? 'light' : 'heavy');
        ai.aiAction = 'wait';
        return;
      }
    }

    // Anti-turtle Throw / Overhead / Sweep mixup when player holds block too long
    if (opp.blockHoldTime > 0.65 && abs < 150 && ai.aiTimer <= 0.1) {
      ai.aiTimer = rand(prof.neutralMin, prof.neutralMax);
      if (Math.random() < prof.throwRate) {
        const mr = Math.random();
        if (mr < 0.45) startThrow(ai);
        else if (mr < 0.75) startAttack(ai, 'heavy', { fwd: true, back: false, down: false });
        else startAttack(ai, 'sweep');
        ai.aiAction = 'wait';
        return;
      }
    }

    if (ai.aiTimer <= 0) {
      ai.aiTimer = (prof.reactMs / 1000) * rand(0.85, 1.35);
      if (abs > 360) {
        const r = Math.random();
        ai.aiAction = (ai.spec.projKind && ai.specialCd <= 0 && r < 0.42) ? 'special' : (r < 0.78 ? 'approach' : 'dash_in');
      } else if (abs > 165) {
        // Mid-range footsies / shimmy / spaced pokes + occasional SF6 Crimson Drive Impact!
        const r = Math.random();
        if (r < 0.26) ai.aiAction = 'approach';
        else if (r < 0.50) ai.aiAction = 'retreat';
        else if (r < 0.64) ai.aiAction = 'wait';
        else if (r < 0.75 && state.mode !== 'dojo') ai.aiAction = 'drive_impact';
        else if (r < 0.88 && ai.specialCd <= 0) ai.aiAction = 'special';
        else ai.aiAction = 'heavy';
      } else {
        const r = Math.random();
        if (r < prof.aggro * 0.42) ai.aiAction = 'light';
        else if (r < prof.aggro * 0.58) ai.aiAction = 'heavy';
        else if (r < prof.aggro * 0.72) ai.aiAction = 'throw';
        else if (r < prof.aggro * 0.80 && state.mode !== 'dojo') ai.aiAction = 'drive_impact';
        else if (r < prof.aggro * 0.90 && ai.specialCd <= 0) ai.aiAction = 'special';
        else ai.aiAction = 'retreat';
      }
    }

    if (ai.aiAction === 'dash_in') {
      ai.walkingBack = false;
      startDash(ai, ai.facing);
      ai.aiAction = 'wait';
    } else if (ai.aiAction === 'approach') {
      ai.state = 'walk';
      ai.walkingBack = false;
      ai.vx = ai.facing * 365 * prof.speedMult;
    } else if (ai.aiAction === 'retreat') {
      ai.state = 'walk';
      ai.walkingBack = true;
      ai.vx = -ai.facing * 270;
    } else if (ai.aiAction === 'drive_impact') {
      ai.walkingBack = false;
      startDriveImpact(ai);
      ai.aiAction = 'wait';
      ai.aiTimer = rand(prof.neutralMin + 0.2, prof.neutralMax + 0.3);
    } else if (ai.aiAction === 'light') {
      startAttack(ai, 'light');
      ai.aiAction = 'wait';
      ai.aiTimer = rand(prof.neutralMin, prof.neutralMax);
    } else if (ai.aiAction === 'heavy') {
      startAttack(ai, 'heavy');
      ai.aiAction = 'wait';
      ai.aiTimer = rand(prof.neutralMin + 0.12, prof.neutralMax + 0.16);
    } else if (ai.aiAction === 'throw') {
      startThrow(ai);
      ai.aiAction = 'wait';
      ai.aiTimer = rand(prof.neutralMin, prof.neutralMax);
    } else if (ai.aiAction === 'special') {
      startAttack(ai, 'special');
      ai.aiAction = 'wait';
      ai.aiTimer = rand(prof.neutralMin + 0.1, prof.neutralMax + 0.2);
    } else {
      ai.state = 'idle';
      ai.vx *= 0.8;
    }
  }

  // ===== INPUT =====
  function handleKeyDown(e) {
    if (!state || state.paused) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    const code = e.code || '';
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'BracketLeft', 'BracketRight', 'Backslash'].includes(code)) e.preventDefault();

    if (code === 'Escape') {
      if (state.paused) resume(); else pause();
      return;
    }
    const is2p = state.mode === 'local2p';
    if (state.phase === 'ultra_prompt' && state.ultraState) {
      const owner = state.ultraState.side;
      if (!is2p || owner === 0) {
        if (code === 'Digit1') triggerUltraAnswer(0);
        else if (code === 'Digit2') triggerUltraAnswer(1);
        else if (code === 'Digit3') triggerUltraAnswer(2);
      }
      if (is2p && owner === 1) {
        if (code === 'Digit8') triggerUltraAnswer(0);
        else if (code === 'Digit9') triggerUltraAnswer(1);
        else if (code === 'Digit0') triggerUltraAnswer(2);
      }
      return;
    }
    if (state.phase === 'burst_prompt' && state.burstState) {
      const owner = state.burstState.side;
      if (!is2p || owner === 0) {
        if (code === 'Digit1') triggerBurstAnswer(0);
        else if (code === 'Digit2') triggerBurstAnswer(1);
        else if (code === 'Digit3') triggerBurstAnswer(2);
      }
      if (is2p && owner === 1) {
        if (code === 'Digit8') triggerBurstAnswer(0);
        else if (code === 'Digit9') triggerBurstAnswer(1);
        else if (code === 'Digit0') triggerBurstAnswer(2);
      }
      return;
    }
    if (state.phase === 'clash_prompt') {
      if (code === 'Digit1') triggerClashAnswer(0, 0);
      else if (code === 'Digit2') triggerClashAnswer(1, 0);
      else if (code === 'Digit3') triggerClashAnswer(2, 0);
      else if (is2p && code === 'Digit8') triggerClashAnswer(0, 1);
      else if (is2p && code === 'Digit9') triggerClashAnswer(1, 1);
      else if (is2p && code === 'Digit0') triggerClashAnswer(2, 1);
      return;
    }
    if (state.phase !== 'fight') return;

    const already = keyHeld[code];
    keyHeld[code] = true;
    const p0 = state.fighters[0];
    const p1 = state.fighters[1];

    // Double-tap dash helper (240ms window!)
    const tryDoubleTap = (f, dir) => {
      const now = performance.now();
      if (f.lastTapDir === dir && (now - f.lastTapAt) < 240) {
        f.lastTapDir = 0;
        startDash(f, dir);
      } else {
        f.lastTapDir = dir;
        f.lastTapAt = now;
      }
    };

    // Grammar quick pills
    if (code === 'Digit1') { triggerGrammarAnswer(0, 0); return; }
    if (code === 'Digit2') { triggerGrammarAnswer(0, 1); return; }
    if (code === 'Digit3') { triggerGrammarAnswer(0, 2); return; }
    if (is2p && code === 'Digit8') { triggerGrammarAnswer(1, 0); return; }
    if (is2p && code === 'Digit9') { triggerGrammarAnswer(1, 1); return; }
    if (is2p && code === 'Digit0') { triggerGrammarAnswer(1, 2); return; }

    // P1 movement & actions (2P: WASD + ZXCV, 1P: WASD/Arrows + JKL/U/I/V)
    if (!already && (code === 'KeyA' || (!is2p && code === 'ArrowLeft'))) tryDoubleTap(p0, -1);
    if (!already && (code === 'KeyD' || (!is2p && code === 'ArrowRight'))) tryDoubleTap(p0, 1);
    if (!already && (code === 'KeyW' || (!is2p && code === 'ArrowUp'))) tryJump(p0);
    if (!already && code === 'ShiftLeft') {
      const dir = (keyHeld['KeyA'] || (!is2p && keyHeld['ArrowLeft'])) ? -1 : (keyHeld['KeyD'] || (!is2p && keyHeld['ArrowRight'])) ? 1 : p0.facing;
      startDash(p0, dir);
    }
    if (!already && !is2p && code === 'KeyQ') {
      activateBulletTime(false);
    }
    if (!already && (code === 'KeyS' || (!is2p && code === 'ArrowDown'))) p0.parryWindow = 0.18;

    if (is2p) {
      if (!already && code === 'KeyZ') startAttack(p0, 'light');
      if (!already && code === 'KeyX') startAttack(p0, 'heavy');
      if (!already && code === 'KeyC') startAttack(p0, 'special');
      if (!already && code === 'KeyQ') startThrow(p0);
      if (!already && code === 'KeyV') triggerSmartPower(0);
    } else {
      if (!already && code === 'KeyJ') startAttack(p0, 'light');
      if (!already && code === 'KeyK') startAttack(p0, 'heavy');
      if (!already && code === 'KeyL') startAttack(p0, 'special');
      if (!already && code === 'KeyU') startThrow(p0);
      if (!already && code === 'KeyI') tryStartUltra(0);
      if (!already && code === 'KeyV') startVanish(0);
      if (!already && code === 'Space') tryStartBurst(0);
    }

    // P2 movement & actions (2P: IJKL + P[]\ + optional Arrows mirror!)
    if (is2p) {
      if (!already && (code === 'KeyJ' || code === 'ArrowLeft')) tryDoubleTap(p1, -1);
      if (!already && (code === 'KeyL' || code === 'ArrowRight')) tryDoubleTap(p1, 1);
      if (!already && (code === 'KeyI' || code === 'ArrowUp')) tryJump(p1);
      if (!already && code === 'ShiftRight') {
        const dir = (keyHeld['KeyJ'] || keyHeld['ArrowLeft']) ? -1 : (keyHeld['KeyL'] || keyHeld['ArrowRight']) ? 1 : p1.facing;
        startDash(p1, dir);
      }
      if (!already && (code === 'KeyK' || code === 'ArrowDown')) p1.parryWindow = 0.18;
      if (!already && code === 'KeyP') startAttack(p1, 'light');
      if (!already && code === 'BracketLeft') startAttack(p1, 'heavy');
      if (!already && code === 'BracketRight') startAttack(p1, 'special');
      if (!already && code === 'KeyO') startThrow(p1);
      if (!already && code === 'Backslash') triggerSmartPower(1);
    }
  }

  function handleKeyUp(e) {
    keyHeld[e.code || ''] = false;
  }

  function bindControls() {
    if (controlsBound) return;
    controlsBound = true;

    const pad = document.getElementById('brawlControls');
    if (!pad) return;

    const stick = document.getElementById('brawlStick');
    const knob = document.getElementById('brawlStickKnob');
    if (stick && knob) {
      stick.addEventListener('pointerdown', ev => {
        ev.preventDefault();
        if (activeStickPointer !== null) return;
        activeStickPointer = ev.pointerId;
        try { stick.setPointerCapture(ev.pointerId); } catch (_) {}
        const r = stick.getBoundingClientRect();
        stickOrigin = { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
        updateStick(ev.clientX, ev.clientY, knob);
      });
      stick.addEventListener('pointermove', ev => {
        if (ev.pointerId !== activeStickPointer) return;
        ev.preventDefault();
        updateStick(ev.clientX, ev.clientY, knob);
      });
      const releaseStick = ev => {
        if (ev.pointerId !== activeStickPointer) return;
        activeStickPointer = null;
        touchInput.left = false;
        touchInput.right = false;
        touchInput.stickX = 0;
        knob.style.transform = 'translate(0px, 0px)';
      };
      stick.addEventListener('pointerup', releaseStick);
      stick.addEventListener('pointercancel', releaseStick);
    }

    const bindHold = (id, key, onDown) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', ev => {
        ev.preventDefault();
        try { el.setPointerCapture(ev.pointerId); } catch (_) {}
        el.classList.add('pressed');
        touchInput[key] = true;
        if (onDown) onDown();
      });
      const up = () => { el.classList.remove('pressed'); touchInput[key] = false; };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    };

    const bindTap = (id, fn) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', ev => {
        ev.preventDefault();
        el.classList.add('pressed');
        if (QF.Audio && QF.Audio.unlock) QF.Audio.unlock();
        fn();
        setTimeout(() => el.classList.remove('pressed'), 110);
      });
    };

    bindHold('bBtnBlock', 'block', () => {
      if (state && state.phase === 'fight') state.fighters[0].parryWindow = 0.18;
    });
    bindTap('bBtnJump', () => {
      if (!state || state.phase !== 'fight') return;
      tryJump(state.fighters[0]);
    });
    bindTap('bBtnDash', () => {
      if (!state || state.phase !== 'fight') return;
      const p0 = state.fighters[0];
      const dir = touchInput.left ? -1 : touchInput.right ? 1 : p0.facing;
      startDash(p0, dir);
    });
    bindTap('bBtnLight', () => state && (state.simplePad ? performAutoCombo(state.fighters[0]) : startAttack(state.fighters[0], 'light')));
    bindTap('bBtnHeavy', () => state && startAttack(state.fighters[0], 'heavy'));
    bindTap('bBtnSpec',  () => state && startAttack(state.fighters[0], 'special'));
    bindTap('bBtnGrab',  () => state && startThrow(state.fighters[0]));
    bindTap('bBtnVanish',() => state && startVanish(0));
    bindTap('bBtnUltra', () => {
      if (!state) return;
      const p0 = state.fighters[0];
      if (state.simplePad && p0 && (p0.state === 'hitstun' || p0.state === 'launch') && p0.hitsTakenCombo >= 2) {
        tryStartBurst(0);
      } else {
        tryStartUltra(0);
      }
    });
    bindTap('bBtnBurst', () => state && tryStartBurst(0));
    bindTap('brawlFocusBtn', () => activateBulletTime(false));
    const padModeEl = document.getElementById('brawlPadModeBtn');
    if (padModeEl) padModeEl.addEventListener('click', () => toggleSimplePad());

    // Top controls
    const bindClick = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };
    bindClick('brawlPauseBtn', () => state && (state.paused ? resume() : pause()));
    bindClick('brawlResumeBtn', () => resume());
    bindClick('brawlRetryBtn', () => retry());
    bindClick('brawlExitBtn', () => {
      stop();
      if (QF.UI && QF.UI.showScreen) QF.UI.showScreen('modeBrawl');
    });
    bindClick('brawlResRetryBtn', () => retry());
    bindClick('brawlResNextBtn', () => nextLadderStage());
    bindClick('brawlResExitBtn', () => {
      stop();
      if (QF.UI && QF.UI.showScreen) QF.UI.showScreen('modeBrawl');
    });
    bindClick('brawlDummyBtn', () => {
      if (!state) return;
      const order = ['stand', 'guard', 'fight'];
      setDojoDummy(order[(order.indexOf(state.dojoDummy) + 1) % order.length]);
    });
    bindClick('brawlInfExBtn', () => toggleInfiniteEx());
    bindClick('brawlCmbPrev', () => cycleComboRoute(-1));
    bindClick('brawlCmbNext', () => cycleComboRoute(1));
    bindClick('brawlComboToggle', () => toggleComboGuide());

    // Smartboard 2P Multi-Pointer Big-Button Arcade Pads
    const boardPads = document.getElementById('brawlBoardPads');
    if (boardPads) {
      boardPads.querySelectorAll('[data-hold]').forEach(btn => {
        const side = Number(btn.dataset.side) || 0;
        const key = btn.dataset.hold;
        const onDown = ev => {
          ev.preventDefault();
          if (QF.Audio && QF.Audio.unlock) QF.Audio.unlock();
          try { btn.setPointerCapture(ev.pointerId); } catch (_) {}
          activeHoldPointers.set(ev.pointerId, { side, key, el: btn });
          btn.classList.add('pressed');
          recomputePadHolds();
          if (state && state.phase === 'fight' && state.fighters[side]) {
            const f = state.fighters[side];
            if (key === 'block') f.parryWindow = 0.18;
            else if (key === 'left') tryDoubleTapDash(f, -1);
            else if (key === 'right') tryDoubleTapDash(f, 1);
          }
        };
        const onUp = ev => {
          if (activeHoldPointers.has(ev.pointerId)) {
            const entry = activeHoldPointers.get(ev.pointerId);
            if (entry && entry.el) entry.el.classList.remove('pressed');
            activeHoldPointers.delete(ev.pointerId);
            recomputePadHolds();
          } else {
            btn.classList.remove('pressed');
          }
        };
        btn.addEventListener('pointerdown', onDown);
        btn.addEventListener('pointerup', onUp);
        btn.addEventListener('pointercancel', onUp);
        btn.addEventListener('lostpointercapture', onUp);
      });
      boardPads.querySelectorAll('[data-tap]').forEach(btn => {
        const side = Number(btn.dataset.side) || 0;
        const act = btn.dataset.tap;
        btn.addEventListener('pointerdown', ev => {
          ev.preventDefault();
          btn.classList.add('pressed');
          if (QF.Audio && QF.Audio.unlock) QF.Audio.unlock();
          if (state && state.phase === 'fight' && state.fighters[side]) {
            const f = state.fighters[side];
            if (act === 'jump') tryJump(f);
            else if (act === 'power') triggerSmartPower(side);
            else if (act === 'light' || act === 'heavy' || act === 'special') startAttack(f, act);
          }
          setTimeout(() => btn.classList.remove('pressed'), 110);
        });
      });
      boardPads.querySelectorAll('[data-qidx]').forEach(btn => {
        const side = Number(btn.dataset.side) || 0;
        const qidx = Number(btn.dataset.qidx);
        btn.addEventListener('pointerdown', ev => {
          ev.preventDefault();
          if (QF.Audio && QF.Audio.unlock) QF.Audio.unlock();
          triggerGrammarAnswer(side, qidx);
        });
      });
    }
  }

  function updateStick(cx, cy, knob) {
    const maxR = 36;
    const dx = clamp(cx - stickOrigin.x, -maxR, maxR);
    const dy = clamp(cy - stickOrigin.y, -maxR, maxR);
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    touchInput.stickX = dx / maxR;
    touchInput.left = dx < -11;
    touchInput.right = dx > 11;
    if (dy < -24 && state && state.phase === 'fight') {
      tryJump(state.fighters[0]);
    }
  }

  // ===== SIMULATION TICK =====
  function update(rawDt) {
    if (!state || state.paused) return;
    const dt = Math.min(0.05, Math.max(0.001, rawDt || 0.016));

    // Visual decay always runs
    state.flashAlpha = Math.max(0, state.flashAlpha - dt * 2.2);
    state.impactFlash = Math.max(0, state.impactFlash - dt);
    state.speedLines = Math.max(0, state.speedLines - dt * 1.9);
    state.camShake = Math.max(0, state.camShake - dt * 36);
    state.camKickX *= Math.pow(0.02, dt);
    state.camKickY *= Math.pow(0.02, dt);
    state.camHitZoom = Math.max(0, state.camHitZoom - dt * 0.72);
    if (QF.AnimeVFX) QF.AnimeVFX.update(dt * (state.hitStop > 0 ? 0.35 : state.timeScale));
    if (state.announcer) {
      state.announcer.timer -= dt;
      if (state.announcer.timer <= 0) {
        state.announcer = null;
        document.getElementById('brawlAnnouncer')?.classList.remove('pop');
      }
    }

    // Ultra / Burst prompt countdown
    if (state.phase === 'ultra_prompt' && state.ultraState) {
      state.ultraState.elapsed += dt;
      state.ultraState.timeLeft -= dt;
      const bar = document.getElementById('buTimerFill');
      if (bar) bar.style.width = `${clamp((state.ultraState.timeLeft / state.ultraState.maxTime) * 100, 0, 100)}%`;
      if (state.ultraState.timeLeft <= 0) triggerUltraAnswer(-1);
      updateVfx(dt * 0.25);
      return;
    }
    if (state.phase === 'burst_prompt' && state.burstState) {
      state.burstState.elapsed += dt;
      state.burstState.timeLeft -= dt;
      const bar = document.getElementById('buTimerFill');
      if (bar) bar.style.width = `${clamp((state.burstState.timeLeft / state.burstState.maxTime) * 100, 0, 100)}%`;
      if (state.burstState.timeLeft <= 0) triggerBurstAnswer(-1);
      updateVfx(dt * 0.25);
      return;
    }
    if (state.phase === 'clash_prompt' && state.clashState) {
      state.clashState.elapsed += dt;
      state.clashState.timeLeft -= dt;
      if (state.clashState.lock) {
        state.clashState.lock[0] = Math.max(0, state.clashState.lock[0] - dt);
        state.clashState.lock[1] = Math.max(0, state.clashState.lock[1] - dt);
      }
      const bar = document.getElementById('buTimerFill');
      if (bar) bar.style.width = `${clamp((state.clashState.timeLeft / state.clashState.maxTime) * 100, 0, 100)}%`;
      if (state.clashState.timeLeft <= 0) triggerClashAnswer(-1, 0);
      updateVfx(dt * 0.25);
      return;
    }

    // Hit-stop freeze!
    if (state.hitStop > 0) {
      state.hitStop -= dt;
      updateVfx(dt * 0.35);
      return;
    }

    // Bullet-Time Focus Mode countdown (slows combat simulation to 0.22x!)
    if (state.bulletTime > 0) {
      state.bulletTime = Math.max(0, state.bulletTime - dt);
      if (state.bulletTime <= 0) {
        state.bulletTimeCd = Math.max(state.bulletTimeCd || 0, 4.0);
        document.getElementById('brawl')?.classList.remove('bullet-time');
        document.getElementById('brawlGrammarBar')?.classList.remove('bullet-time');
      }
    } else if (state.bulletTimeCd > 0) {
      state.bulletTimeCd = Math.max(0, state.bulletTimeCd - dt);
    }

    const effectiveTimeScale = state.bulletTime > 0 ? 0.22 : state.timeScale;
    const sDt = dt * effectiveTimeScale;
    updateVfx(dt);

    if (state.phase === 'intro') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) state.phase = 'fight';
      updateCamera(dt);
      syncHudDom(false);
      return;
    }

    if (state.phase === 'round_end') {
      state.phaseTimer -= dt;
      state.timeScale = Math.min(1, state.timeScale + dt * 0.8);
      state.fighters.forEach(f => updatePhysics(f, sDt));
      updateCamera(dt);
      if (state.phaseTimer <= 0) {
        const w0 = state.fighters[0].roundsWon;
        const w1 = state.fighters[1].roundsWon;
        const need = Math.ceil(state.roundMax / 2);
        if (w0 >= need || w1 >= need) {
          finishMatch(w0 >= need ? 0 : 1);
        } else if (state.round === 1) {
          openPerkPicker();
        } else {
          startNextRound();
        }
      }
      return;
    }

    if (state.phase !== 'fight') return;

    // Timer & Style decay
    if (state.mode !== 'dojo') {
      state.timer = Math.max(0, state.timer - sDt);
      if (state.timer <= 0) {
        const p0 = state.fighters[0], p1 = state.fighters[1];
        const winSide = (p0.hp / p0.maxHp) >= (p1.hp / p1.maxHp) ? 0 : 1;
        handleKo(state.fighters[winSide], state.fighters[1 - winSide]);
        return;
      }
    }
    if (state.styleDecayPause > 0) state.styleDecayPause -= sDt;
    else state.stylePoints = Math.max(0, state.stylePoints - sDt * 22);

    // Grammar prompt lock refresh
    if (state.promptLock > 0) {
      state.promptLock -= dt;
      if (state.promptLock <= 0) {
        state.promptFeedback = null;
        state.fighters.forEach(ff => { ff.wrongChoiceIdx = -1; });
        state.curPrompt = buildBrawlPrompt();
        state.curPromptShownAt = performance.now();
        syncGrammarDom();
      }
    }

    // Auto-trigger Bullet-Time once when Mandatory Grammar ammo hits 0 in solo mode
    if (state.grammarLock && !isTwoPlayerMode() && state.fighters[0]) {
      const sp0 = state.fighters[0];
      if ((sp0.grammarAmmo || 0) > 0) state.bulletTimeAutoTriggered = false;
      else if (!state.bulletTimeAutoTriggered && state.bulletTime <= 0 && state.bulletTimeCd <= 0 && state.promptLock <= 0 && (sp0.grammarLockout || 0) <= 0) {
        activateBulletTime(true);
      }
    }

    // Floating Grammar Rune spawn (disabled during Mandatory Grammar Lock so players must answer!)
    if (!state.grammarLock) {
      if (!state.grammarRune) {
        state.runeCooldown -= sDt;
        if (state.runeCooldown <= 0) {
          spawnGrammarRune();
          state.runeCooldown = 8.5;
        }
      } else {
        state.grammarRune.life += sDt;
        state.grammarRune.bob += sDt * 3.8;
        if (state.grammarRune.life >= state.grammarRune.maxLife) state.grammarRune = null;
      }
    } else {
      state.grammarRune = null;
    }

    // Player inputs
    const p0 = state.fighters[0];
    const p1 = state.fighters[1];
    applyPlayerInput(p0, 0, sDt);
    if (isTwoPlayerMode() && !(state.mode === 'tvpad2p' && state.tvP2Ai)) {
      applyPlayerInput(p1, 1, sDt);
    } else if (p1.isBoss) {
      updateBossAi(p1, p0, sDt);
    } else {
      updateFighterAi(p1, p0, sDt);
    }

    // Physics & combat resolution
    updateFighterState(p0, p1, sDt);
    updateFighterState(p1, p0, sDt);
    // DBZ Dramatic Clash if both fighters' heavy/special active frames collide!
    if (state.mode !== 'dojo' && state.phase === 'fight' && !state.clashUsedThisRound &&
        p0.state === 'atk' && p1.state === 'atk' &&
        (p0.atkKind === 'heavy' || p0.atkKind === 'special') &&
        (p1.atkKind === 'heavy' || p1.atkKind === 'special') &&
        p0.stateTimer >= p0.atkActiveStart && p0.stateTimer <= p0.atkActiveEnd &&
        p1.stateTimer >= p1.atkActiveStart && p1.stateTimer <= p1.atkActiveEnd &&
        Math.abs(p0.x - p1.x) < 175) {
      startClash('COLLIDE');
      return;
    }
    resolvePushbox(p0, p1);
    updateProjectiles(sDt);
    updateHazards(sDt);
    // Sustained Cinematic Drive Ultra Beam
    if (state.ultraBeam) {
      const ub = state.ultraBeam;
      ub.life += dt;
      ub.hitTick += dt;
      state.camShake = Math.max(state.camShake, 9);
      state.speedLines = Math.max(state.speedLines, 0.72);
      state.camDim = Math.max(state.camDim, 0.28);
      if (ub.hitsLeft > 0 && ub.hitTick >= 0.14) {
        ub.hitTick = 0;
        ub.hitsLeft--;
        const atk = state.fighters[ub.owner];
        const def = state.fighters[1 - ub.owner];
        if (def.state !== 'ko') {
          applyHit(atk, def, ub.perHitDmg, {
            kind: 'ultra',
            launch: ub.hitsLeft === 0 ? 680 : 120,
            push: ub.hitsLeft === 0 ? 650 : 160,
            guardDmg: 35,
            armorDmg: 28,
            label: ub.hitsLeft === 0 ? 'MAX BEAM!' : `${ub.perHitDmg}`
          });
        }
      }
      if (ub.life >= ub.maxLife) {
        state.ultraBeam = null;
        state.camDim = 0;
      }
    }
    // Sustained Cinematic 5-Hit Vanish Rush Barrage
    if (state.ultraRush) {
      const ur = state.ultraRush;
      ur.tick += dt;
      if (ur.hitsLeft > 0 && ur.tick >= 0.13) {
        ur.tick = 0;
        ur.hitsLeft--;
        const atk = state.fighters[ur.owner];
        const def = state.fighters[1 - ur.owner];
        const sideSign = ur.hitsLeft % 2 === 0 ? -1 : 1;
        atk.x = clamp(def.x + sideSign * 92, X_MIN + 15, X_MAX - 15);
        atk.y = ur.hitsLeft === 0 ? 12 : rand(0, 68);
        atk.facing = def.x >= atk.x ? 1 : -1;
        atk.atkKind = ur.hitsLeft === 0 ? 'heavy' : (ur.hitsLeft % 2 === 0 ? 'light2' : 'light3');
        addAfterimage(atk, ur.color);
        spawnSlashArc(def.x, def.y + 98, atk.facing, ur.color, '#ffffff', 145, 24, rand(-0.7, 0.7));
        if (def.state !== 'ko') {
          applyHit(atk, def, ur.perHitDmg, {
            kind: 'ultra',
            launch: ur.hitsLeft === 0 ? 740 : 210,
            push: ur.hitsLeft === 0 ? 720 : 140,
            guardDmg: 35,
            armorDmg: 28,
            label: ur.hitsLeft === 0 ? 'FINISHER!' : `${ur.perHitDmg}`
          });
        }
        if (ur.hitsLeft === 0) {
          spawnExplosionVfx(def.x, def.y + 95, 310, ur.isFast);
          state.ultraRush = null;
          state.camDim = 0;
        }
      }
    }
    updateCamera(dt);

    // Dojo Infinite EX
    if (state.infiniteEx) p0.ex = 100;

    // Drain HP tail
    state.fighters.forEach(f => {
      if (f.drainHp > f.hp) f.drainHp = Math.max(f.hp, f.drainHp - dt * 62);
      else f.drainHp = f.hp;
      if (f.pet) {
        const tx = f.x - f.facing * 68;
        const ty = Math.max(92, f.y + 132) + Math.sin(performance.now() * 0.005) * 10;
        f.pet.x += (tx - f.pet.x) * Math.min(1, dt * 8);
        f.pet.y += (ty - f.pet.y) * Math.min(1, dt * 8);
        if (f.pet.cheer > 0) f.pet.cheer -= dt;
      }
    });

    // Update HUD at ~20Hz cleanly
    state.lastTickSec += dt;
    if (state.lastTickSec >= 0.05) {
      state.lastTickSec = 0;
      syncHudDom(false);
    }
  }

  function applyPlayerInput(f, side, dt) {
    if (f.blockstunTimer > 0) {
      f.state = 'block';
      f.vx *= Math.pow(0.03, dt);
      return;
    }
    if (f.state === 'hitstun' || f.state === 'launch' || f.state === 'dizzy' || f.state === 'ko' || f.state === 'atk' || f.state === 'dash') return;
    const is2p = isTwoPlayerMode();
    const pIn = padInput[side] || { left: false, right: false, block: false };
    const left = side === 0
      ? (touchInput.left || pIn.left || keyHeld['KeyA'] || (!is2p && keyHeld['ArrowLeft']))
      : (pIn.left || keyHeld['KeyJ'] || keyHeld['ArrowLeft']);
    const right = side === 0
      ? (touchInput.right || pIn.right || keyHeld['KeyD'] || (!is2p && keyHeld['ArrowRight']))
      : (pIn.right || keyHeld['KeyL'] || keyHeld['ArrowRight']);
    const blk = side === 0
      ? (touchInput.block || pIn.block || keyHeld['KeyS'] || (!is2p && keyHeld['ArrowDown']))
      : (pIn.block || keyHeld['KeyK'] || keyHeld['ArrowDown']);

    if (blk && f.y <= 2) {
      f.state = 'block';
      f.walkingBack = false;
      f.blockHoldTime = (f.blockHoldTime || 0) + dt;
      f.vx *= Math.pow(0.015, dt);
      return;
    }
    f.blockHoldTime = 0;
    if (f.state === 'block' && !blk) f.state = 'idle';

    if (f.atkGapCd > 0) {
      f.walkingBack = false;
      f.vx *= Math.pow(0.02, dt);
      if (f.y <= 2) f.state = 'idle';
      return;
    }

    const opp = state.fighters[1 - side];
    f.facing = opp.x >= f.x ? 1 : -1;

    const moveDir = (right ? 1 : 0) - (left ? 1 : 0);
    if (moveDir !== 0) {
      f.state = f.y > 2 ? 'jump' : 'walk';
      const isBack = moveDir * f.facing < 0;
      f.walkingBack = (f.y <= 2) && isBack;
      const baseMax = isBack ? 330 : 475;
      const targetVx = moveDir * baseMax * (side === 0 && f.perks.has('turbo_dash') ? 1.12 : 1.0);
      // Turnaround skid dust when reversing direction at speed!
      if (f.y <= 2 && Math.abs(f.vx) > 220 && moveDir * f.vx < 0) {
        spawnDust(f.x, Math.sign(f.vx), 3);
      }
      const accel = isBack ? 3000 : 3800;
      if (f.vx < targetVx) f.vx = Math.min(targetVx, f.vx + accel * dt);
      else f.vx = Math.max(targetVx, f.vx - accel * dt);
      if (f.y <= 2) {
        f.dustTick += dt;
        if (f.dustTick > (isBack ? 0.22 : 0.13)) { f.dustTick = 0; spawnDust(f.x, -moveDir, isBack ? 1 : 2); }
      }
    } else {
      f.walkingBack = false;
      f.vx *= Math.pow(0.0008, dt);
      if (Math.abs(f.vx) < 12) f.vx = 0;
      if (f.y <= 2) f.state = 'idle';
    }
  }

  function updateFighterState(f, opp, dt) {
    f.hitFlash = Math.max(0, f.hitFlash - dt);
    f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    f.parryWindow = Math.max(0, f.parryWindow - dt);
    f.specialCd = Math.max(0, f.specialCd - dt);
    f.dashCd = Math.max(0, f.dashCd - dt);
    f.vanishCd = Math.max(0, f.vanishCd - dt);
    f.atkGapCd = Math.max(0, f.atkGapCd - dt);
    f.blockstunTimer = Math.max(0, f.blockstunTimer - dt);
    f.awakenTimer = Math.max(0, f.awakenTimer - dt);
    f.grammarLockout = Math.max(0, (f.grammarLockout || 0) - dt);
    if (f.overdriveTimer > 0) {
      f.overdriveTimer -= dt;
      if (f.overdriveTimer <= 0) f.overdriveHits = 0;
    }
    if (f.staggerTimer > 0) {
      f.staggerTimer -= dt;
      if (f.staggerTimer <= 0 && f.isBoss) f.armor = f.maxArmor;
    }
    if (f.comboTimer > 0) {
      f.comboTimer -= dt;
      if (f.comboTimer <= 0) {
        f.comboCount = 0;
        f.comboDmg = 0;
        f.comboChain = [];
        f.driveRushedInCombo = false;
        if (f.completedRoutesInCombo) f.completedRoutesInCombo.clear();
        opp.hitsTakenCombo = 0;
        if (f.side === 0) syncComboGuideDom();
      }
    }
    if (f.comboMasterFlash > 0) {
      f.comboMasterFlash = Math.max(0, f.comboMasterFlash - dt);
    }
    if (f.inBurnout) {
      f.burnoutTimer -= dt;
      if (Math.random() < 0.18) {
        state.particles.push({ x: f.x + rand(-24, 24), y: f.y + rand(40, 140), vx: rand(-25, 25), vy: rand(40, 95), size: rand(5, 10), color: '#64748b', kind: 'dust', life: 0, max: 0.45, grav: -30, rot: 0, vrot: 0 });
      }
      if (f.burnoutTimer <= 0) {
        f.inBurnout = false;
        f.burnoutTimer = 0;
        f.guard = f.maxGuard;
        spawnRing(f.x, f.y + 95, '#34d399', 150);
        spawnPopup(f.x, f.y + 215, 'DRIVE RESTORED!', '#34d399', 0.96);
      }
    } else if (f.state !== 'block' && !f.walkingBack && f.guard < f.maxGuard) {
      const regen = (f.state === 'walk' && f.vx * f.facing > 20) ? 36 : 26;
      f.guard = Math.min(f.maxGuard, f.guard + dt * regen);
    }

    // Spring scale back cleanly (crisp arcade proportions, zero balloon warping)
    f.scaleX += (1 - f.scaleX) * Math.min(1, dt * 18);
    f.scaleY += (1 - f.scaleY) * Math.min(1, dt * 18);
    f.rot *= Math.pow(0.01, dt);
    f.bobPhase += dt * (f.state === 'walk' ? 12 : 3.2);
    if (f.state === 'walk') {
      f.walkPhase = (f.walkPhase || 0) + dt * (f.walkingBack ? 10 : 14);
      f.walkDist = (f.walkDist || 0) + Math.abs(f.vx) * dt;
    }

    // Crisp selective afterimages ONLY on dash / Rising Dragon / Hurricane Spin (NEVER idle/walk/overdrive/normals!)
    if (f.state === 'dash' || f.atkKind === 'shoryuken' || f.atkKind === 'tatsu') {
      f.afterTick += dt;
      if (f.afterTick > 0.06) {
        f.afterTick = 0;
        addAfterimage(f, f.driveRushedInCombo ? '#10b981' : f.color);
      }
    }
    for (let i = f.afterimages.length - 1; i >= 0; i--) {
      f.afterimages[i].life += dt;
      if (f.afterimages[i].life >= f.afterimages[i].max) f.afterimages.splice(i, 1);
    }

    // State timers
    if (f.state === 'dash') {
      f.stateTimer -= dt;
      if (f.stateTimer <= 0) { f.state = 'idle'; f.vx *= 0.35; }
    } else if (f.state === 'hitstun' || f.state === 'dizzy') {
      f.stateTimer -= dt;
      f.vx *= Math.pow(0.04, dt);
      if (f.stateTimer <= 0) { f.state = 'idle'; opp.hitsTakenCombo = 0; }
    } else if (f.state === 'atk') {
      f.stateTimer += dt;
      // Bleed forward lunge quickly during recovery so fighters hold neutral spacing
      if (f.stateTimer > f.atkActiveEnd) f.vx *= Math.pow(0.015, dt);
      else if (f.atkKind !== 'special' && f.atkKind !== 'air') f.vx *= Math.pow(0.18, dt);

      // Delayed Special projectile release after startup wind-up!
      if (f.projPending && f.stateTimer >= f.atkActiveStart) {
        f.projPending = false;
        fireSpecialProjectile(f);
      }

      // Hit-confirm ONLY cancel windows!
      if (f.atkKind === 'light1' || f.atkKind === 'light2') {
        f.atkCancelable = f.atkHitResult !== 'none' && f.stateTimer >= f.atkActiveStart && f.stateTimer <= f.atkDuration * 0.88;
      } else if (f.atkKind === 'overhead') {
        f.atkCancelable = f.atkHitResult === 'hit' && f.stateTimer >= f.atkActiveStart && f.stateTimer <= f.atkDuration * 0.84;
      } else if (f.atkKind === 'light3' || f.atkKind === 'heavy' || f.atkKind === 'sweep') {
        f.atkCancelable = f.atkHitResult === 'hit' && f.stateTimer >= f.atkActiveStart && f.stateTimer <= f.atkDuration * 0.82;
      } else {
        f.atkCancelable = false;
      }

      // Active frames hitbox resolution
      if (!f.atkHitDone && f.stateTimer >= f.atkActiveStart && f.stateTimer <= f.atkActiveEnd) {
        const dist = Math.abs(opp.x - f.x);
        const yDiff = Math.abs((opp.y + 80) - (f.y + 80));

        if (f.atkKind === 'throw') {
          if (dist <= ATTACK_DEFS.throw.reach && opp.y <= 16 && opp.state !== 'ko' && opp.invulnTimer <= 0) {
            f.atkHitDone = true;
            const now = performance.now();
            if (!opp.isBoss && (opp.atkKind === 'throw' || (now - opp.throwPressAt) < 130)) {
              // Throw Tech escape!
              f.state = 'idle';
              f.atkKind = '';
              f.atkGapCd = 0.14;
              opp.state = 'idle';
              opp.atkKind = '';
              opp.atkGapCd = 0.14;
              opp.throwPressAt = 0;
              f.throwPressAt = 0;
              const pushSign = opp.x >= f.x ? 1 : -1;
              f.vx = -pushSign * 480;
              opp.vx = pushSign * 480;
              state.hitStop = 0.08;
              state.camShake = Math.max(state.camShake, 8);
              state.techCount += 1;
              spawnRing((f.x + opp.x) * 0.5, 100, '#34d399', 165);
              spawnPopup((f.x + opp.x) * 0.5, 200, '⚡ THROW TECH!', '#34d399', 1.1);
              showAnnouncer('THROW TECH!', 'NEUTRAL RESET', '#34d399', 0.7);
              if (QF.Audio && QF.Audio.parry) QF.Audio.parry();
            } else if (opp.isBoss) {
              // Boss grab = short-range Armor-Crack shove
              f.atkHitResult = 'hit';
              f.atkDuration = Math.min(f.atkDuration, f.stateTimer + 0.18);
              applyHit(f, opp, 12, { kind: 'throw', unblockable: true, push: 260, armorDmg: 35, label: '💥 ARMOR SHOVE!' });
            } else {
              // Clean Throw beats holding Block!
              f.atkHitResult = 'hit';
              f.atkDuration = Math.min(f.atkDuration, 0.34);
              state.throwCount += 1;
              applyHit(f, opp, ATTACK_DEFS.throw.dmg, {
                kind: 'throw',
                unblockable: true,
                launch: ATTACK_DEFS.throw.launch,
                push: ATTACK_DEFS.throw.pushHit,
                hitstun: ATTACK_DEFS.throw.hitstun,
                label: '💥 THROW!'
              });
            }
          }
        } else {
          const def = ATTACK_DEFS[f.atkKind];
          const reach = def ? def.reach : 180;
          if (dist <= reach && yDiff <= (f.atkKind === 'heavy' || f.atkKind === 'shoryuken' || f.atkKind === 'overhead' ? 172 : 128)) {
            f.atkHitDone = true;
            const dmg = def ? def.dmg : (f.spec.dmg || 20);
            const effKind = f.atkKind === 'sweep' ? 'hazard_low'
              : (f.atkKind === 'light1' || f.atkKind === 'light2' ? 'light'
              : (f.atkKind === 'light3' || f.atkKind === 'overhead' ? 'heavy'
              : (f.atkKind === 'shoryuken' || f.atkKind === 'tatsu' ? 'special' : f.atkKind)));
            applyHit(f, opp, dmg, {
              kind: effKind,
              rawAtkKind: f.atkKind,
              overhead: Boolean(def && def.overhead),
              antiAir: Boolean(def && def.antiAir),
              launch: (def && def.launch) ? def.launch : (f.atkKind === 'special' ? (f.spec.launch || 420) : (opp.y > 16 ? 410 : 0)),
              push: def ? def.pushHit : 540,
              hitstun: def ? def.hitstun : 0.34,
              blockstun: def ? def.blockstun : 0.16,
              pushBlkDef: def ? def.pushBlkDef : 440,
              pushBlkAtk: def ? def.pushBlkAtk : 210,
              guardDmg: def ? def.guardDmg : 38,
              label: f.atkKind === 'sweep' ? 'TRIP!' : undefined
            });
          }
          // Check Grammar Rune punch (BOTH P1 & P2 in 2P mode!)
          if (state.grammarRune && (f.side === 0 || isTwoPlayerMode())) {
            const r = state.grammarRune;
            const rx = f.x + f.facing * 92;
            const ry = f.y + 92;
            if (Math.hypot(rx - r.x, ry - r.y) < 110) {
              state.grammarRune = null;
              igniteOverdrive(f.side, true);
            }
          }
          // Spawn crisp single slash arc strictly ONCE per heavy/special/finisher swing (NEVER per-frame & NEVER on light1/light2 jabs!)
          if (!f.atkVfxSpawned && f.atkKind !== 'light1' && f.atkKind !== 'light2' && f.atkKind !== 'throw') {
            f.atkVfxSpawned = true;
            spawnSlashArc(
              f.x + f.facing * 86, f.y + 98, f.facing,
              f.overdriveHits > 0 ? '#fde047' : f.color, '#ffffff',
              (f.atkKind === 'heavy' || f.atkKind === 'shoryuken' || f.atkKind === 'tatsu') ? 104 : 84,
              18,
              f.atkKind === 'overhead' ? 0.55 : (f.atkKind === 'sweep' ? 0.95 : -0.35)
            );
          }
        }
      }

      if (f.stateTimer >= f.atkDuration) {
        const prevKind = f.atkKind;
        const prevHitResult = f.atkHitResult;
        const queued = f.atkQueued;
        const def = ATTACK_DEFS[prevKind];
        f.state = 'idle';
        f.atkKind = '';
        f.atkQueued = '';
        f.atkHitResult = 'none';
        f.atkCancelable = false;
        f.projPending = false;
        // Neutral recovery gap after finishing/whiffing! Never zero-gap loop!
        const gap = (prevKind === 'special') ? 0.16 : (def ? def.gap : 0.10);
        if (prevKind === 'air' && f.y > 4) {
          f.atkGapCd = 0;
        } else {
          f.atkGapCd = gap;
          // Only allow queued follow-up on light1/light2 IF the move actually connected
          if (queued && (prevKind === 'light1' || prevKind === 'light2') && prevHitResult !== 'none') {
            f.atkGapCd = 0;
            startAttack(f, queued);
          }
        }
      }
    }

    // Touching Grammar Rune with dash/jump also collects it (BOTH P1 & P2 in 2P!)
    if (state.grammarRune && (f.side === 0 || isTwoPlayerMode()) && (f.state === 'dash' || f.y > 30)) {
      const r = state.grammarRune;
      if (Math.hypot(f.x - r.x, (f.y + 85) - r.y) < 82) {
        state.grammarRune = null;
        igniteOverdrive(f.side, true);
      }
    }

    updatePhysics(f, dt);
  }

  function updatePhysics(f, dt) {
    f.x += f.vx * dt;
    if (f.y > 0 || f.vy > 0) {
      f.vy -= GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0;
        if (f.state === 'launch') {
          f.state = 'hitstun';
          f.stateTimer = 0.22;
          spawnDust(f.x, 0, 7);
          state.camShake = Math.max(state.camShake, 4);
        } else {
          f.scaleX = 1.06;
          f.scaleY = 0.94;
          spawnDust(f.x, 0, 4);
          if (f.state === 'jump') f.state = 'idle';
          if (f.state === 'atk' && f.atkKind === 'air') {
            const landedAirHit = f.atkHitResult === 'hit';
            f.state = 'idle';
            f.atkKind = '';
            // Air-to-ground combo cancel! Landed air strike links cleanly into Rising Dragon / Special!
            f.atkGapCd = landedAirHit ? 0 : ATTACK_DEFS.air.gap;
          } else if (f.state === 'atk' && f.atkKind === 'shoryuken' && f.stateTimer > f.atkActiveEnd) {
            f.state = 'idle';
            f.atkKind = '';
            f.atkGapCd = ATTACK_DEFS.shoryuken.gap;
          }
        }
        f.vy = 0;
      }
    }

    // Corner wall bounce!
    if (f.x < X_MIN) {
      f.x = X_MIN;
      if (f.state === 'launch' && f.vx < -400) {
        f.vx = Math.abs(f.vx) * 0.62;
        f.vy = Math.max(f.vy, 420);
        state.camShake = Math.max(state.camShake, 12);
        state.hitStop = 0.09;
        spawnPopup(X_MIN + 65, f.y + 150, 'WALL BOUNCE!', '#fde047', 1.08);
        spawnBurst(X_MIN, f.y + 95, '#fde047', '#ffffff', 16, 480, 'spark');
      } else {
        f.vx = 0;
      }
    } else if (f.x > X_MAX) {
      f.x = X_MAX;
      if (f.state === 'launch' && f.vx > 400) {
        f.vx = -Math.abs(f.vx) * 0.62;
        f.vy = Math.max(f.vy, 420);
        state.camShake = Math.max(state.camShake, 12);
        state.hitStop = 0.09;
        spawnPopup(X_MAX - 65, f.y + 150, 'WALL BOUNCE!', '#fde047', 1.08);
        spawnBurst(X_MAX, f.y + 95, '#fde047', '#ffffff', 16, 480, 'spark');
      } else {
        f.vx = 0;
      }
    }
  }

  function resolvePushbox(a, b) {
    if (Math.abs(a.y - b.y) > 95) return;
    const minSep = (a.isBoss || b.isBoss) ? 132 : 98;
    const dx = b.x - a.x;
    const dist = Math.abs(dx);
    if (dist < minSep) {
      const push = (minSep - dist) * 0.5;
      const sign = dx >= 0 ? 1 : -1;
      a.x = clamp(a.x - sign * push, X_MIN, X_MAX);
      b.x = clamp(b.x + sign * push, X_MIN, X_MAX);
    }
  }

  function updateProjectiles(dt) {
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const pr = state.projectiles[i];
      pr.life += dt;
      if (pr.kind === 'boom' && pr.life > 0.65 && !pr.returned) {
        pr.returned = true;
        pr.vx = -pr.vx;
        pr.hitDone = false;
      }
      if (pr.kind === 'homing') {
        const tgt = state.fighters[1 - pr.owner];
        const dy = (tgt.y + 90) - pr.y;
        pr.vy += clamp(dy * 5.0, -400, 400) * dt;
        pr.y = Math.max(20, pr.y + pr.vy * dt);
      }
      pr.x += pr.vx * dt;

      // Projectile vs Projectile clash!
      let clashed = false;
      for (let j = i - 1; j >= 0; j--) {
        const other = state.projectiles[j];
        if (other.owner !== pr.owner && Math.hypot(pr.x - other.x, pr.y - other.y) < pr.r + other.r) {
          spawnBurst((pr.x + other.x) * 0.5, (pr.y + other.y) * 0.5, '#fde047', '#38bdf8', 22, 520, 'spark');
          spawnRing((pr.x + other.x) * 0.5, (pr.y + other.y) * 0.5, '#ffffff', 120);
          spawnPopup((pr.x + other.x) * 0.5, (pr.y + other.y) * 0.5 + 35, 'CLASH!', '#fde047', 1.0);
          state.projectiles.splice(i, 1);
          state.projectiles.splice(j, 1);
          i--;
          clashed = true;
          break;
        }
      }
      if (clashed) continue;

      const opp = state.fighters[1 - pr.owner];
      if (!pr.hitDone && Math.abs(pr.x - opp.x) < pr.r + 52 && Math.abs(pr.y - (opp.y + 90)) < pr.r + 74) {
        pr.hitDone = true;
        applyHit(state.fighters[pr.owner], opp, pr.dmg, {
          kind: 'special',
          rawAtkKind: pr.kind === 'pet' ? '' : 'special',
          push: 360,
          blockstun: 0.16,
          pushBlkDef: 380,
          pushBlkAtk: 90,
          guardDmg: pr.guardDmg || 24,
          dir: pr.vx >= 0 ? 1 : -1
        });
        if (pr.kind !== 'boom' && pr.kind !== 'wave') {
          state.projectiles.splice(i, 1);
          continue;
        }
      }
      if (pr.life >= pr.maxLife || pr.x < X_MIN - 140 || pr.x > X_MAX + 140) {
        state.projectiles.splice(i, 1);
      }
    }
  }

  function updateHazards(dt) {
    const p0 = state.fighters[0];
    const boss = state.fighters[1];
    for (let i = state.hazards.length - 1; i >= 0; i--) {
      const hz = state.hazards[i];
      if (!hz.active) {
        hz.warn += dt;
        if (hz.warn >= hz.maxWarn) {
          hz.active = true;
          hz.life = 0;
          state.camShake = Math.max(state.camShake, 11);
          spawnBurst(hz.x, 45, hz.color, '#fde047', 24, 580, 'spark');
          spawnRing(hz.x, 30, hz.color, 130);
          if (QF.Audio && QF.Audio.hit) QF.Audio.hit({ isHeavy: true });
        }
        continue;
      }
      hz.life += dt;
      if (hz.kind === 'shockwave') hz.x += hz.vx * dt;
      if (!hz.hit && Math.abs(p0.x - hz.x) < hz.w * 0.5 + 32 && p0.y < hz.h) {
        hz.hit = true;
        applyHit(boss, p0, hz.dmg, { kind: hz.kind === 'shockwave' ? 'hazard_low' : 'special', launch: 520, push: 380, guardDmg: 35 });
      }
      if (hz.life >= hz.maxLife || hz.x < X_MIN - 180 || hz.x > X_MAX + 180) {
        state.hazards.splice(i, 1);
      }
    }
  }

  function updateVfx(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life += dt;
      p.vy -= p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      if (p.life >= p.max) state.particles.splice(i, 1);
    }
    for (let i = state.slashes.length - 1; i >= 0; i--) {
      state.slashes[i].life += dt;
      if (state.slashes[i].life >= state.slashes[i].max) state.slashes.splice(i, 1);
    }
    for (let i = state.rings.length - 1; i >= 0; i--) {
      const r = state.rings[i];
      r.life += dt;
      r.r = 16 + (r.maxR - 16) * (1 - Math.pow(1 - r.life / r.max, 3));
      if (r.life >= r.max) state.rings.splice(i, 1);
    }
    for (let i = state.stars.length - 1; i >= 0; i--) {
      state.stars[i].life += dt;
      if (state.stars[i].life >= state.stars[i].max) state.stars.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pp = state.popups[i];
      pp.life += dt;
      pp.y += pp.vy * dt;
      pp.vy *= Math.pow(0.08, dt);
      if (pp.life >= pp.max) state.popups.splice(i, 1);
    }
  }

  function updateCamera(dt) {
    const a = state.fighters[0];
    const b = state.fighters[1];
    const midX = (a.x + b.x) * 0.5;
    const dist = Math.abs(a.x - b.x);
    const maxY = Math.max(a.y, b.y);
    const isPort = window.innerHeight > window.innerWidth && window.innerWidth <= 560;
    const baseZ = isPort ? 0.94 : 1.20;
    const minZ = isPort ? 0.68 : 0.88;
    const targetZoom = clamp(baseZ - (dist / 1200) * 0.28 - (maxY / 650) * 0.14, minZ, baseZ) + state.camHitZoom;
    state.camX += (clamp(midX, 390, WORLD_W - 390) - state.camX) * Math.min(1, dt * 8.5);
    state.camZoom += (targetZoom - state.camZoom) * Math.min(1, dt * 7.0);
  }

  function finishMatch(winnerSide) {
    state.phase = 'match_end';
    state.winnerSide = winnerSide;
    state.timeScale = 1;
    const won = winnerSide === 0;
    const p0 = state.fighters[0];
    const p1 = state.fighters[1];
    const rank = getStyleTier(state.stylePoints);
    const acc = state.grammarTotal > 0 ? Math.round((state.grammarCorrect / state.grammarTotal) * 100) : 0;

    if (state.mode !== 'dojo' && !state.rewardSent) {
      state.rewardSent = true;
      try {
        if (QF.Net && QF.Net.recordMatchReward) {
          QF.Net.recordMatchReward({
            total: Math.max(1, state.grammarTotal),
            correct: state.grammarCorrect,
            maxCombo: state.maxCombo,
            won,
            isActionMode: true,
            bossCleared: Boolean(won && p1.isBoss),
            isBossRaid: Boolean(p1.isBoss),
            bossDamageDealt: p1.isBoss ? Math.round(p1.maxHp - p1.hp) : 0,
            fighterId: p0.fighter.id,
            missedItems: state.missedItems.slice(0, 20),
            masteredIds: state.masteredIds.slice(0, 30)
          });
        }
        if (QF.Net && QF.Net.submitScore) {
          const accObj = QF.Net.getAccount ? QF.Net.getAccount() : null;
          if (accObj && !accObj.isGuest && !accObj.isTeacher) {
            QF.Net.submitScore({
              name: accObj.username,
              classNo: accObj.classNo || '',
              className: accObj.className || 'Junior 1A',
              streamClass: accObj.streamClass || 'J1 Class 1',
              points: clamp(Math.round(state.totalScore * 0.28) + (won ? 280 : 90) + state.grammarCorrect * 35, 40, 1400),
              wins: won ? 1 : 0,
              correct: state.grammarCorrect,
              total: state.grammarTotal,
              bestCombo: state.maxCombo,
              bossCleared: won && p1.isBoss ? 1 : 0,
              fighterId: p0.fighter.id,
              fighterShort: p0.fighter.short || p0.name
            });
          }
        }
      } catch (_) {}
    }

    const canNext = state.mode === 'ladder' && won && (state.ladderStage + 1) < state.ladderTotal;
    const ov = document.getElementById('brawlResultOv');
    if (ov) {
      if (isTwoPlayerMode()) {
        document.getElementById('brResTitle').textContent = `🏆 PLAYER ${winnerSide + 1} (${state.fighters[winnerSide].name}) WINS!`;
        document.getElementById('brResSub').textContent = state.mode === 'smartboard2p' ? 'Best-of-3 Smartboard Duel Complete!' : 'Best-of-3 2-Player Duel Complete!';
      } else {
        document.getElementById('brResTitle').textContent = won
          ? (p1.isBoss ? '👑 BOSS VANQUISHED!' : '🏆 VICTORY!')
          : '💀 DEFEATED';
        document.getElementById('brResSub').textContent = state.mode === 'ladder'
          ? (canNext ? `Stage ${state.ladderStage + 1}/${state.ladderTotal} Cleared — Ready for Next Rival!` : (won ? 'ARCADE LADDER CHAMPION!' : `Fell at Stage ${state.ladderStage + 1}/${state.ladderTotal}`))
          : `${p0.name} vs ${p1.name}`;
      }
      document.getElementById('brResStats').innerHTML = `
        <div class="br-stat"><span>STYLE RANK</span><b style="color:${rank.color}">${rank.rank}</b></div>
        <div class="br-stat"><span>MAX COMBO</span><b>${state.maxCombo} HIT</b></div>
        <div class="br-stat"><span>PARRIES</span><b>${state.parryCount}</b></div>
        <div class="br-stat"><span>GRAMMAR</span><b>${acc}% (${state.grammarCorrect}/${state.grammarTotal})</b></div>
      `;
      const nextBtn = document.getElementById('brawlResNextBtn');
      if (nextBtn) nextBtn.style.display = canNext ? '' : 'none';
      ov.classList.add('show');
    }
    if (QF.Audio && QF.Audio.setMusicMode) QF.Audio.setMusicMode(won ? 'victory' : 'lobby');
  }

  // ===== 60 FPS CANVAS RENDERER =====
  function getDesiredPose(f) {
    if (f.state === 'ko') return f.isBoss ? 'ko' : 'hit';
    if (f.state === 'victory') return f.isBoss ? 'idle' : 'victory';
    if (f.state === 'hitstun' || f.state === 'launch' || f.state === 'dizzy') return f.isBoss ? 'idle' : 'hit';
    if (f.state === 'block') return f.isBoss ? 'idle' : 'guard';
    if (f.state === 'atk') {
      if (f.isBoss) return 'attack';
      if (f.atkKind === 'light3') return 'skill';
      if (f.atkKind === 'heavy' || f.atkKind === 'special' || f.atkKind === 'ultra') return 'super';
      if (f.atkKind === 'air') return 'attack';
      return 'attack';
    }
    if (f.state === 'walk' && f.walkingBack && !f.isBoss) return 'guard';
    if (f.awakenTimer > 0 && !f.isBoss && !(HD_ACTION_FIGHTERS.has(f.fighter.id) && (!f.skinId || f.skinId === 'default'))) return 'awakened';
    return 'idle';
  }

  // Unified 20-frame HD sheet resolver (ZERO fallback to mismatched single PNGs for default HD fighters!)
  function getFrameDrawSpec(f) {
    if (f.isBoss || !f.fighter || !HD_ACTION_FIGHTERS.has(f.fighter.id)) return null;
    if (f.skinId && f.skinId !== 'default') return null;
    const fid = f.fighter.id;
    const tNow = performance.now() * 0.001;
    let sheet = 'stance';
    let idx = 0;

    if (f.state === 'ko' || f.state === 'launch') {
      sheet = 'special'; idx = 2;
    } else if (f.state === 'victory') {
      sheet = 'stance'; idx = 0;
    } else if (f.state === 'hitstun' || f.state === 'dizzy') {
      sheet = 'stance'; idx = 3;
    } else if (f.state === 'block') {
      sheet = 'stance'; idx = 2;
    } else if (f.state === 'atk') {
      const a0 = f.atkActiveStart || 0.06;
      const a1 = f.atkActiveEnd || 0.16;
      const inStart = f.stateTimer < a0;
      const inLateRec = f.stateTimer > a1 + 0.09;
      if (f.atkKind === 'light1') {
        if (inStart) { sheet = 'stance'; idx = 1; }
        else if (inLateRec) { sheet = 'stance'; idx = 0; }
        else { sheet = 'combo'; idx = 0; }
      } else if (f.atkKind === 'light2') {
        if (inStart) { sheet = 'combo'; idx = 0; }
        else if (inLateRec) { sheet = 'stance'; idx = 1; }
        else { sheet = 'combo'; idx = 1; }
      } else if (f.atkKind === 'light3') {
        if (inStart) { sheet = 'combo'; idx = 1; }
        else if (inLateRec) { sheet = 'stance'; idx = 0; }
        else { sheet = 'combo'; idx = 2; }
      } else if (f.atkKind === 'heavy') {
        if (inStart) { sheet = 'special'; idx = 0; }
        else if (inLateRec) { sheet = 'stance'; idx = 1; }
        else { sheet = 'combo'; idx = 3; }
      } else if (f.atkKind === 'overhead') {
        if (inStart) { sheet = 'move'; idx = 2; }
        else if (inLateRec) { sheet = 'stance'; idx = 0; }
        else { sheet = 'combo'; idx = 2; }
      } else if (f.atkKind === 'sweep') {
        if (inStart) { sheet = 'stance'; idx = 1; }
        else if (inLateRec) { sheet = 'stance'; idx = 0; }
        else { sheet = 'special'; idx = 3; }
      } else if (f.atkKind === 'air') {
        sheet = 'move'; idx = 3;
      } else if (f.atkKind === 'throw') {
        sheet = 'combo'; idx = f.atkHitResult === 'hit' ? 3 : 0;
      } else if (f.atkKind === 'shoryuken') {
        if (inStart) { sheet = 'special'; idx = 0; }
        else if (f.vy > -80) { sheet = 'combo'; idx = 3; }
        else { sheet = 'move'; idx = 2; }
      } else if (f.atkKind === 'tatsu') {
        if (inStart) { sheet = 'special'; idx = 0; }
        else {
          const spin = Math.floor(f.stateTimer * 20) % 2;
          sheet = spin === 0 ? 'combo' : 'move';
          idx = spin === 0 ? 2 : 3;
        }
      } else if (f.atkKind === 'drive_impact') {
        sheet = 'special'; idx = inStart ? 0 : 1;
      } else {
        // special / ultra
        if (inStart) { sheet = 'special'; idx = 0; }
        else if (inLateRec) { sheet = 'stance'; idx = 0; }
        else { sheet = 'special'; idx = 1; }
      }
    } else if (f.state === 'dash') {
      sheet = 'move'; idx = Math.floor(tNow * 18) % 2;
    } else if (f.y > 12 || f.state === 'jump') {
      sheet = 'move'; idx = 2;
    } else if (f.state === 'walk') {
      const step = Math.floor(Math.abs(f.walkDist || 0) / 42) % 4;
      sheet = 'walk';
      idx = f.walkingBack ? ((3 - step + 4) % 4) : step;
    } else {
      sheet = 'stance'; idx = Math.floor(tNow * 3.4) % 2;
    }

    const url = `assets/brawl_sheets/${fid}_${sheet}.webp?v=${SHEET_VER}`;
    const im = loadImg(url);
    if (!readyImg(im)) return null;
    const fSc = SHEET_FRAME_SCALES[fid] && SHEET_FRAME_SCALES[fid][sheet];
    const scaleBoost = fSc ? (fSc[idx] || 1.0) : 1.0;
    const isAerial = (sheet === 'move' && idx >= 2) || (sheet === 'special' && idx === 2);
    return { url, idx, frames: 4, scaleBoost, isAerial, sheet };
  }

  function render() {
    if (!state || !ctx || !canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isLandPhone = w > h && h <= 460;
    const isPortPhone = h > w && w <= 560;
    const floorScreenY = isPortPhone ? h * 0.62 : (state.mode === 'smartboard2p' ? h * 0.68 : (isLandPhone ? h * 0.87 : h * 0.88));
    const unitScale = clamp(Math.min(w / 1080, h / 620), 0.56, 1.18) * state.camZoom;

    const sx = (Math.random() - 0.5) * state.camShake * 2 + state.camKickX;
    const sy = (Math.random() - 0.5) * state.camShake * 1.6 + state.camKickY;

    // Layer 0: Parallax HD Painted World
    const ws = (QF.Stage3D && QF.Stage3D.getWorldState) ? QF.Stage3D.getWorldState() : null;
    const bgImg = ws ? loadImg(ws.img) : null;
    ctx.fillStyle = '#070b18';
    ctx.fillRect(0, 0, w, h);
    if (readyImg(bgImg)) {
      const iw = bgImg.naturalWidth, ih = bgImg.naturalHeight;
      const cover = Math.max((w * 1.24) / iw, (h * 1.18) / ih);
      const dw = iw * cover, dh = ih * cover;
      const parallaxX = ((state.camX - WORLD_W * 0.5) / WORLD_W) * -w * 0.16;
      ctx.save();
      ctx.drawImage(bgImg, (w - dw) * 0.5 + parallaxX + sx * 0.35, (h - dh) * 0.45 + sy * 0.3, dw, dh);
      ctx.restore();
    }
    // Atmospheric tint & floor horizon
    const vig = ctx.createLinearGradient(0, 0, 0, h);
    vig.addColorStop(0, 'rgba(5,9,22,0.52)');
    vig.addColorStop(0.55, 'rgba(5,9,22,0.16)');
    vig.addColorStop(0.84, 'rgba(5,9,22,0.68)');
    vig.addColorStop(1, 'rgba(3,6,16,0.92)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    if (state.camDim > 0) {
      ctx.fillStyle = `rgba(2,6,18,${state.camDim})`;
      ctx.fillRect(0, 0, w, h);
    }

    const toScreenX = wx => w * 0.5 + (wx - state.camX) * unitScale + sx;
    const toScreenY = wy => floorScreenY - wy * unitScale + sy;

    // Layer 1: Grounded Atmospheric Floor Glow (ZERO grey grid lines!)
    ctx.save();
    const laneGrad = ctx.createLinearGradient(0, floorScreenY - 12, 0, h);
    laneGrad.addColorStop(0, 'rgba(7,12,26,0)');
    laneGrad.addColorStop(0.22, 'rgba(6,10,22,0.52)');
    laneGrad.addColorStop(1, 'rgba(3,5,12,0.88)');
    ctx.fillStyle = laneGrad;
    ctx.fillRect(0, floorScreenY - 12, w, h - floorScreenY + 24);
    ctx.restore();

    // Layer 2: Painted Anime Boss Floor Hazards (ground_wave & lightning_strike flipbooks!)
    for (const hz of state.hazards) {
      const hx = toScreenX(hz.x);
      const hw = hz.w * unitScale;
      const hh = hz.h * unitScale;
      const tNow = performance.now() * 0.001;
      ctx.save();
      if (!hz.active) {
        const pct = clamp(hz.warn / hz.maxWarn, 0, 1);
        const beamGrad = ctx.createLinearGradient(hx, floorScreenY - hh * 0.85, hx, floorScreenY);
        beamGrad.addColorStop(0, 'rgba(239,68,68,0)');
        beamGrad.addColorStop(1, `rgba(239,68,68,${0.12 + pct * 0.32})`);
        ctx.fillStyle = beamGrad;
        ctx.fillRect(hx - hw * 0.42, floorScreenY - hh * 0.85, hw * 0.84, hh * 0.85);
        if (QF.AnimeVFX && QF.AnimeVFX.isReady('parry_guard')) {
          QF.AnimeVFX.drawFrame(ctx, 'parry_guard', Math.floor(pct * 5), hx, floorScreenY, hw * 1.4, 48 * unitScale, {
            color: hz.color,
            alpha: 0.6 + pct * 0.35
          });
        }
        ctx.fillStyle = '#fef08a';
        ctx.font = `900 ${Math.round(13 * unitScale)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('⚠ DODGE!', hx, floorScreenY - 22 * unitScale);
      } else if (hz.kind === 'shockwave') {
        const dir = hz.vx >= 0 ? 1 : -1;
        if (QF.AnimeVFX && QF.AnimeVFX.isReady('ground_wave')) {
          QF.AnimeVFX.drawFrame(ctx, 'ground_wave', Math.floor(tNow * 16) % 8, hx, floorScreenY + 14 * unitScale, hw * 2.15, hh * 2.35, {
            facing: dir,
            color: hz.color === '#f97316' ? null : hz.color,
            anchorY: 1.0,
            alpha: 0.96,
            doubleHot: true
          });
        }
      } else {
        if (QF.AnimeVFX && QF.AnimeVFX.isReady('lightning_strike')) {
          const fidx = Math.min(7, Math.floor((hz.life / Math.max(0.1, hz.maxLife)) * 8));
          QF.AnimeVFX.drawFrame(ctx, 'lightning_strike', fidx, hx, floorScreenY + 18 * unitScale, hw * 2.6, hh * 1.38, {
            color: hz.color,
            anchorY: 1.0,
            alpha: 1.0,
            doubleHot: true
          });
        }
      }
      ctx.restore();
    }

    // Floating Grammar Rune
    if (state.grammarRune) {
      const r = state.grammarRune;
      const rx = toScreenX(r.x);
      const ry = toScreenY(r.y + Math.sin(r.bob) * 12);
      const rr = r.r * unitScale;
      ctx.save();
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 22;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rx, ry, rr * (1 + Math.sin(r.bob * 2) * 0.08), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(14,165,233,0.34)';
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.font = `900 ${Math.round(13 * unitScale)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚡ HIT!', rx, ry - 4);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = `800 ${Math.round(9 * unitScale)}px system-ui, sans-serif`;
      ctx.fillText('+55% EX', rx, ry + 11 * unitScale);
      ctx.restore();
    }

    // Painted Anime Flipbook VFX Layer (back)
    if (QF.AnimeVFX) QF.AnimeVFX.render(ctx, toScreenX, toScreenY, unitScale, 'back');

    // Fighters (draw attacking one on top)
    const order = state.fighters[0].state === 'atk' ? [state.fighters[1], state.fighters[0]] : [state.fighters[0], state.fighters[1]];
    for (const f of order) {
      drawFighter(f, toScreenX, toScreenY, unitScale);
    }

    // Roaring Dragon Ball Kamehameha Drive Ultra Beam!
    if (state.ultraBeam && QF.AnimeVFX) {
      const ub = state.ultraBeam;
      const atk = state.fighters[ub.owner];
      const def = state.fighters[1 - ub.owner];
      const x1 = toScreenX(atk.x + atk.facing * 56);
      const y1 = toScreenY(atk.y + 110);
      const targetX = clamp(def.x + atk.facing * 180, X_MIN - 40, X_MAX + 40);
      const x2 = toScreenX(targetX);
      const y2 = toScreenY(def.y + 100);
      const fadeOut = ub.life > ub.maxLife - 0.18 ? (ub.maxLife - ub.life) / 0.18 : 1;
      QF.AnimeVFX.drawBeam(ctx, x1, y1, x2, y2, ub.thickness * unitScale, ub.color, performance.now() * 0.001, fadeOut);
    }

    // Painted Anime Projectiles (ki_blast flipbook & mini kame_beam!)
    const projTime = performance.now() * 0.001;
    for (const pr of state.projectiles) {
      const px = toScreenX(pr.x);
      const py = toScreenY(pr.y);
      const r = pr.r * unitScale;
      const dir = pr.vx >= 0 ? 1 : -1;
      if (QF.AnimeVFX && pr.kind === 'beam' && QF.AnimeVFX.isReady('kame_beam')) {
        QF.AnimeVFX.drawBeam(ctx, px - dir * r * 3.8, py, px + dir * r * 1.4, py, r * 1.15, pr.color, projTime, 0.95);
      } else if (QF.AnimeVFX && QF.AnimeVFX.isReady('ki_blast')) {
        const sz = Math.max(96, r * 3.6);
        QF.AnimeVFX.drawFrame(ctx, 'ki_blast', Math.floor(projTime * 16) % 8, px, py, sz, sz, {
          facing: dir,
          color: pr.color,
          alpha: 0.98,
          doubleHot: true
        });
      }
    }

    // Painted Anime Flipbook VFX Layer (front — slash_arc, hit_spark, mega_explosion, parry_guard, dash_smoke, dramatic_ko!)
    if (QF.AnimeVFX) QF.AnimeVFX.render(ctx, toScreenX, toScreenY, unitScale, 'front');

    // Fallback sparks only if flipbook still loading
    for (const p of state.particles) {
      if (p.kind === 'dust' && QF.AnimeVFX && QF.AnimeVFX.isReady('dash_smoke')) continue;
      const a = clamp(1 - p.life / p.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.globalCompositeOperation = p.kind === 'spark' ? 'lighter' : 'source-over';
      const px = toScreenX(p.x), py = toScreenY(p.y);
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.5, p.size * unitScale * 0.52), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating Damage / Callout Popups (clamped cleanly inside viewport!)
    for (const pp of state.popups) {
      const a = clamp(1 - Math.pow(pp.life / pp.max, 2), 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `900 ${Math.round(22 * pp.scale * Math.max(0.8, unitScale * 0.92))}px "Arial Black", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(2,6,23,0.9)';
      const padX = Math.min(180, w * 0.16);
      const px = clamp(toScreenX(pp.x), padX, w - padX);
      const py = clamp(toScreenY(pp.y), 120, h - 60);
      ctx.strokeText(pp.text, px, py);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, px, py);
      ctx.restore();
    }

    // Speed Lines on Ultra / KO
    if (state.speedLines > 0) {
      ctx.save();
      ctx.globalAlpha = state.speedLines * 0.42;
      ctx.strokeStyle = state.speedColor;
      ctx.lineWidth = 3;
      const cx = w * 0.5, cy = h * 0.5;
      for (let k = 0; k < 28; k++) {
        const ang = (k / 28) * Math.PI * 2 + performance.now() * 0.008;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * w * 0.24, cy + Math.sin(ang) * h * 0.22);
        ctx.lineTo(cx + Math.cos(ang) * w * 0.72, cy + Math.sin(ang) * h * 0.72);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2-Frame SF6 / DBFZ High-Contrast Manga Impact Flash!
    if (state.impactFlash > 0) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      if (QF.AnimeVFX && QF.AnimeVFX.isReady('dramatic_ko')) {
        QF.AnimeVFX.drawFrame(ctx, 'dramatic_ko', 1, toScreenX(state.impactX), toScreenY(state.impactY), w * 0.95, w * 0.95, {
          color: '#020617',
          blend: 'source-over',
          alpha: 0.42
        });
      }
      ctx.restore();
    }

    if (state.flashAlpha > 0) {
      ctx.fillStyle = state.flashColor;
      ctx.globalAlpha = state.flashAlpha;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    if (state.bulletTime > 0) {
      ctx.save();
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      bg.addColorStop(0, 'rgba(14, 165, 233, 0.0)');
      bg.addColorStop(1, 'rgba(14, 116, 144, 0.42)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(12, 74, 110, 0.88)';
      ctx.fillRect(w * 0.5 - 150, h - 82, 300, 26);
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`⏱️ GRAMMAR FOCUS — 0.22× SLOW-MO (${state.bulletTime.toFixed(1)}s)`, w * 0.5, h - 65);
      ctx.restore();
    }
  }

  function getSpriteForFighter(f, pose) {
    if (f.isBoss) {
      const url = pose === 'attack' ? f.bossDef.attack : (pose === 'ko' ? f.bossDef.ko : f.bossDef.idle);
      return loadImg(url);
    }
    // Keep HD action fighters in consistent base outfit during active combat (ki_aura flames signal Awakened!)
    const isHdDefault = HD_ACTION_FIGHTERS.has(f.fighter.id) && (!f.skinId || f.skinId === 'default');
    const url = QF.Characters.getSpriteUrl(f.fighter.id, pose, isHdDefault ? false : (pose === 'awakened' || f.awakenTimer > 0), f.skinId);
    return loadImg(url);
  }

  function drawFighter(f, toScreenX, toScreenY, unitScale) {
    const fx = toScreenX(f.x);
    const fy = toScreenY(f.y);
    const baseH = (f.isBoss ? 225 * f.bossDef.scale : 216) * unitScale;
    const tNow = performance.now() * 0.001;

    // Grounded contact shadow + soft colored floor energy bounce (ZERO hard oval borders!)
    const shScale = clamp(1 - f.y / 420, 0.32, 1);
    ctx.save();
    const shGrad = ctx.createRadialGradient(fx, toScreenY(0) + 4, 4, fx, toScreenY(0) + 4, (f.isBoss ? 105 : 74) * unitScale * shScale);
    shGrad.addColorStop(0, 'rgba(0,0,0,0.68)');
    shGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(fx, toScreenY(0) + 4, (f.isBoss ? 105 : 74) * unitScale * shScale, 19 * unitScale * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    if (f.overdriveHits > 0 || f.awakenTimer > 0 || f.bossPhase2) {
      const auraCol = f.overdriveHits > 0 ? '#fde047' : f.color;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.48;
      const gPool = ctx.createRadialGradient(fx, toScreenY(0) + 2, 6, fx, toScreenY(0) + 2, 92 * unitScale);
      gPool.addColorStop(0, auraCol);
      gPool.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gPool;
      ctx.beginPath();
      ctx.ellipse(fx, toScreenY(0) + 2, 92 * unitScale, 20 * unitScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Subtle looping Ki Aura flames behind fighter so sprites stay razor sharp!
    if ((f.overdriveHits > 0 || f.awakenTimer > 0 || f.bossPhase2 || (f.state === 'atk' && f.atkKind === 'special' && f.stateTimer < f.atkActiveStart)) && QF.AnimeVFX && QF.AnimeVFX.isReady('ki_aura')) {
      const auraCol = f.overdriveHits > 0 ? '#fde047' : f.color;
      QF.AnimeVFX.drawAura(ctx, fx, fy + 10 * unitScale, baseH * 1.12, baseH * 1.28, auraCol, tNow, 0.36);
    }

    // Helper to draw either a 4-frame HD sheet slice or single 8-pose sprite
    const drawUnitImg = (im, spec, drawW, drawH) => {
      if (spec) {
        const sw = im.naturalWidth / spec.frames;
        const sh = im.naturalHeight;
        ctx.drawImage(im, spec.idx * sw, 0, sw, sh, -drawW * 0.5, -drawH, drawW, drawH);
      } else {
        ctx.drawImage(im, -drawW * 0.5, -drawH, drawW, drawH);
      }
    };

    // Crisp subtle afterimage trails (exact scale & ground baseline match!)
    for (const gh of f.afterimages) {
      const gSpec = gh.spec || null;
      const gim = gSpec ? loadImg(gSpec.url) : getSpriteForFighter(f, gh.pose);
      if (!readyImg(gim)) continue;
      const a = (1 - gh.life / gh.max) * 0.24;
      const gDrawH = gSpec ? baseH * 1.18 * (gh.scaleBoost || gSpec.scaleBoost || 1.0) : baseH;
      const gRatio = gSpec ? 1.0 : (gim.naturalWidth / gim.naturalHeight);
      const dw = gDrawH * gRatio;
      const gFootOff = (gSpec && !gSpec.isAerial) ? (gDrawH * SHEET_PAD_B_RATIO) : 0;
      ctx.save();
      ctx.translate(toScreenX(gh.x), toScreenY(gh.y) + gFootOff);
      ctx.scale(gh.facing * gh.scaleX, gh.scaleY);
      ctx.globalAlpha = a;
      drawUnitImg(gim, gSpec, dw, gDrawH);
      ctx.restore();
    }

    // Companion Pet
    if (f.pet) {
      const pUrl = `assets/pets/pet_${f.pet.key}_${f.pet.cheer > 0 ? 'cheer' : 'idle'}.webp`;
      const pim = loadImg(pUrl);
      if (readyImg(pim)) {
        const ps = 64 * unitScale;
        ctx.save();
        ctx.translate(toScreenX(f.pet.x), toScreenY(f.pet.y));
        ctx.scale(f.facing, 1);
        ctx.drawImage(pim, -ps * 0.5, -ps * 0.5, ps, ps);
        ctx.restore();
      }
    }

    // Main sprite (20-frame HD action sheet if available, else 8-pose sprite)
    const spec = getFrameDrawSpec(f);
    const pose = getDesiredPose(f);
    const im = spec ? loadImg(spec.url) : getSpriteForFighter(f, pose);
    if (!readyImg(im)) return;
    // Universal body-height normalization so Joan, Steven He, Zhuge Liang, etc. match eye-to-eye!
    const normMult = (!spec && !f.isBoss && QF.Characters && QF.Characters.getScaleMult)
      ? QF.Characters.getScaleMult(f.fighter.id, pose)
      : 1.0;
    const drawH = spec ? baseH * 1.18 * (spec.scaleBoost || 1.0) : baseH * normMult;
    const ratio = spec ? 1.0 : (im.naturalWidth / im.naturalHeight);
    const dw = drawH * ratio;
    const isBackWalk = f.state === 'walk' && f.walkingBack;
    // Pixel-locked foot baseline offset for unified HD sheets (GROUND_Y = 508 / 512)
    const footOffY = (spec && !spec.isAerial) ? (drawH * SHEET_PAD_B_RATIO) : 0;
    const bob = (f.y <= 2 && !spec)
      ? (isBackWalk ? -Math.abs(Math.sin(f.bobPhase * 0.95)) * 4.5 : Math.sin(f.bobPhase) * (f.state === 'walk' ? 6.5 : 2.5)) * unitScale
      : 0;
    const strideLean = (!spec && f.state === 'walk')
      ? (isBackWalk ? -f.facing * 0.055 : f.facing * (0.09 + Math.sin(f.bobPhase) * 0.04))
      : 0;

    // Crisp Street Fighter foot-planted micro-step (NO rubbery squash/stretch or rotation!)
    let atkOffX = 0;
    if (f.state === 'atk' && f.atkKind !== 'drive_impact' && f.atkKind !== 'ultra') {
      const a0 = f.atkActiveStart || 0.06;
      const a1 = f.atkActiveEnd || 0.16;
      if (f.stateTimer >= a0 && f.stateTimer <= a1) {
        const isBig = f.atkKind === 'heavy' || f.atkKind === 'light3' || f.atkKind === 'special' || f.atkKind === 'overhead';
        atkOffX = f.facing * (isBig ? 9 : 5) * unitScale;
      }
    }

    // Sharp victim vibration during hitstop freeze frames!
    const freezeVibe = (state.hitStop > 0 && state.hitStopTarget === f.side)
      ? Math.sin(performance.now() * 0.58) * 7 * unitScale
      : 0;
    const vibeX = (f.hitFlash > 0 ? (Math.random() - 0.5) * 6 : 0) + freezeVibe;

    ctx.save();
    ctx.translate(fx + vibeX + atkOffX, fy + bob + footOffY);
    const bossFlip = f.isBoss ? (pose === 'attack' ? (f.bossDef.attackFlip || 1) : (f.bossDef.idleFlip || 1)) : 1;
    const faceSign = f.facing * bossFlip;
    ctx.scale(faceSign * f.scaleX, f.scaleY);
    ctx.rotate(f.rot + strideLean);
    if (f.state === 'ko') ctx.rotate(-0.95);
    drawUnitImg(im, spec, dw, drawH);

    // Offscreen source-atop Hit-Flash Silhouette (100% OFFLINE_SAFE, pixel-read-free)
    if (f.hitFlash > 0) {
      const fw = Math.max(16, Math.round(dw));
      const fh = Math.max(16, Math.round(drawH));
      if (flashCanvas.width !== fw || flashCanvas.height !== fh) {
        flashCanvas.width = fw;
        flashCanvas.height = fh;
      }
      flashCtx.clearRect(0, 0, fw, fh);
      flashCtx.globalCompositeOperation = 'source-over';
      if (spec) {
        const sw = im.naturalWidth / spec.frames;
        flashCtx.drawImage(im, spec.idx * sw, 0, sw, im.naturalHeight, 0, 0, fw, fh);
      } else {
        flashCtx.drawImage(im, 0, 0, fw, fh);
      }
      flashCtx.globalCompositeOperation = 'source-atop';
      flashCtx.fillStyle = f.hitFlashColor || '#ffffff';
      flashCtx.fillRect(0, 0, fw, fh);
      ctx.globalAlpha = clamp(f.hitFlash * 6, 0, 0.78);
      ctx.drawImage(flashCanvas, -dw * 0.5, -drawH, dw, drawH);
    }
    ctx.restore();

    // Street Fighter 6 Parry / Guard Mandala Flipbook!
    if (f.state === 'block' && QF.AnimeVFX && QF.AnimeVFX.isReady('parry_guard')) {
      const pf = f.parryWindow > 0 ? Math.floor(tNow * 24) % 4 + 1 : 2;
      QF.AnimeVFX.drawFrame(ctx, 'parry_guard', pf, fx + f.facing * 32 * unitScale, fy - baseH * 0.48, 150 * unitScale, 150 * unitScale, {
        color: f.parryWindow > 0 ? '#fde047' : '#38bdf8',
        alpha: f.parryWindow > 0 ? 0.92 : 0.48
      });
    }

    // SF6 Crimson Drive Impact Telegraph (only telegraph ring shown — keeps normals clean!)
    if (f.state === 'atk' && f.atkKind === 'drive_impact' && f.stateTimer < f.atkActiveStart) {
      const pct = clamp(f.stateTimer / Math.max(0.05, f.atkActiveStart), 0, 1);
      ctx.save();
      ctx.strokeStyle = '#ef4444';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 6;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.arc(fx, fy - baseH * 0.5, (58 + (1 - pct) * 58) * unitScale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = `900 ${Math.round(13 * unitScale)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('COUNTER-PARRY!', fx, fy - baseH - 18);
      ctx.restore();
    }

    if (f.state === 'dizzy' || f.staggerTimer > 0) {
      ctx.save();
      ctx.font = `900 ${Math.round(14 * unitScale)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText(f.isBoss ? '★ STAGGERED • 1.8× DMG ★' : '★ DIZZY ★', fx, fy - baseH - 12);
      ctx.restore();
    }
  }

  // ===== DOM HUD SYNC =====
  function syncGrammarDom() {
    const bar = document.getElementById('brawlGrammarBar');
    if (!bar || !state || !state.curPrompt) return;
    const p = state.curPrompt;
    const fb = state.promptFeedback;
    const pEl = document.getElementById('bgPromptText');
    if (pEl) pEl.textContent = p.prompt;
    const row = document.getElementById('bgChoices');
    if (!row) return;
    const is2p = isTwoPlayerMode();
    const isBoard2p = state.mode === 'smartboard2p';
    const abc = ['A', 'B', 'C'];
    row.innerHTML = p.choices.map((c, idx) => {
      let cls = 'bg-pill';
      if (fb) {
        if (idx === fb.ans) cls += ' ok';
        else if (idx === fb.idx && !fb.ok) cls += ' bad';
      }
      if (isBoard2p) {
        const p0Bad = state.fighters[0] && (state.fighters[0].wrongChoiceIdx === idx || state.fighters[0].grammarLockout > 0);
        const p1Bad = state.fighters[1] && (state.fighters[1].wrongChoiceIdx === idx || state.fighters[1].grammarLockout > 0);
        return `<div class="${cls} split-2p" data-bidx="${idx}">
          <button type="button" class="bg-side-btn p1${p0Bad ? ' locked-wrong' : ''}" data-side="0" data-bidx="${idx}">P1</button>
          <span class="bg-split-txt" data-bidx="${idx}"><kbd class="bg-abc">${abc[idx] || idx + 1}</kbd>${escapeHtml(c)}</span>
          <button type="button" class="bg-side-btn p2${p1Bad ? ' locked-wrong' : ''}" data-side="1" data-bidx="${idx}">P2</button>
        </div>`;
      }
      if (is2p) {
        const p2k = idx === 2 ? 0 : idx + 8;
        return `<button type="button" class="${cls}" data-bidx="${idx}"><kbd class="k-p1">${idx + 1}</kbd><span>${escapeHtml(c)}</span><kbd class="k-p2">${p2k}</kbd></button>`;
      }
      return `<button type="button" class="${cls}" data-bidx="${idx}"><kbd>${idx + 1}</kbd><span>${escapeHtml(c)}</span></button>`;
    }).join('');
    if (isBoard2p) {
      [0, 1].forEach(s => {
        const qRow = document.getElementById(`bbpQuiz${s}`);
        const f = state.fighters[s];
        if (!qRow) return;
        qRow.querySelectorAll('.bbp-qbtn').forEach((btn, idx) => {
          const has = idx < p.choices.length;
          btn.style.display = has ? '' : 'none';
          const sp = btn.querySelector('span');
          const choice = p.choices[idx] || '';
          if (sp) sp.textContent = choice.length > 18 ? choice.slice(0, 16) + '…' : choice;
          btn.classList.remove('ok', 'bad');
          if (fb) {
            if (idx === fb.ans) btn.classList.add('ok');
            else if (idx === fb.idx && !fb.ok && (!fb.side && fb.side !== 0 ? true : fb.side === s)) btn.classList.add('bad');
          } else if (f && f.wrongChoiceIdx === idx) {
            btn.classList.add('bad');
          }
        });
      });
    }
    if (isBoard2p) {
      row.querySelectorAll('.bg-side-btn').forEach(btn => {
        btn.addEventListener('pointerdown', ev => {
          ev.preventDefault();
          if (QF.Audio && QF.Audio.unlock) QF.Audio.unlock();
          triggerGrammarAnswer(Number(btn.dataset.side) || 0, Number(btn.dataset.bidx));
        });
      });
      row.querySelectorAll('.bg-split-txt').forEach(sp => {
        sp.addEventListener('pointerdown', ev => {
          ev.preventDefault();
          if (QF.Audio && QF.Audio.unlock) QF.Audio.unlock();
          const r = sp.getBoundingClientRect();
          const side = (ev.clientX - r.left) < r.width * 0.5 ? 0 : 1;
          triggerGrammarAnswer(side, Number(sp.dataset.bidx));
        });
      });
    } else {
      row.querySelectorAll('.bg-pill').forEach(btn => {
        btn.addEventListener('pointerdown', ev => {
          ev.preventDefault();
          if (QF.Audio && QF.Audio.unlock) QF.Audio.unlock();
          triggerGrammarAnswer(0, Number(btn.dataset.bidx));
        });
      });
    }
  }

  function syncComboGuideDom() {
    const card = document.getElementById('brawlComboGuide');
    const toggle = document.getElementById('brawlComboToggle');
    if (!state || !card) return;
    const open = Boolean(state.comboGuideOpen);
    card.classList.toggle('collapsed', !open);
    card.classList.toggle('in-dojo', state.mode === 'dojo');
    if (toggle) toggle.textContent = open ? 'HIDE' : 'COMBOS';
    if (!open) return;
    const p0 = state.fighters[0];
    const r = COMBO_ROUTES[p0.activeRouteIdx % COMBO_ROUTES.length] || COMBO_ROUTES[0];
    const prog = getRouteProgress(p0.comboChain, r);
    const done = p0.comboMasterFlash > 0 && p0.lastRouteCompleted === r.name;
    card.classList.toggle('done', done);
    const nameEl = document.getElementById('bcgName');
    if (nameEl) nameEl.textContent = `${p0.activeRouteIdx + 1}/${COMBO_ROUTES.length} ${r.name}`;
    const stepsEl = document.getElementById('bcgSteps');
    if (stepsEl) {
      const keys = state.mode === 'local2p' ? r.keys2p : r.keys1p;
      stepsEl.innerHTML = r.labels.map((lbl, idx) => {
        const cls = done || idx < prog ? 'bcg-step hit' : (idx === prog ? 'bcg-step next' : 'bcg-step');
        return `<span class="${cls}"><kbd>${escapeHtml(keys[idx])}</kbd><small>${escapeHtml(lbl)}</small></span>`;
      }).join('<i class="bcg-arr">›</i>');
    }
    const rewardEl = document.getElementById('bcgReward');
    if (rewardEl) rewardEl.textContent = done ? `COMPLETE! +${r.bonusEx}% EX` : `REWARD: +${r.bonusEx}% EX • +${r.bonusDmg} DMG`;
  }

  function syncAmmoDom() {
    if (!state) return;
    const locked = Boolean(state.grammarLock);
    const boardPads = document.getElementById('brawlBoardPads');
    [0, 1].forEach(idx => {
      const f = state.fighters[idx];
      if (!f) return;
      const ammo = f.grammarAmmo || 0;
      const lockSec = f.grammarLockout || 0;
      const wrap = document.getElementById(`bhAmmoWrap${idx}`);
      const lbl = document.getElementById(`bhAmmoLbl${idx}`);
      const pips = document.getElementById(`bhAmmoPips${idx}`);
      if (wrap) {
        wrap.style.display = locked ? '' : 'none';
        wrap.classList.toggle('empty', locked && ammo <= 0);
      }
      if (lbl) lbl.textContent = lockSec > 0 ? `❌ ${lockSec.toFixed(1)}s` : (ammo <= 0 ? `🔒 0/${MAX_GRAMMAR_AMMO}` : `⚡ ${ammo}/${MAX_GRAMMAR_AMMO}`);
      if (pips) {
        Array.from(pips.children).forEach((el, k) => el.classList.toggle('on', k < ammo));
      }
      const bbpAmmo = document.getElementById(`bbpAmmo${idx}`);
      if (bbpAmmo) {
        if (!locked) {
          bbpAmmo.textContent = idx === 0 ? 'LEFT PAD • TAP OR HOLD' : 'RIGHT PAD • TAP OR HOLD';
          bbpAmmo.className = 'bbp-ammo';
        } else if (lockSec > 0) {
          bbpAmmo.textContent = `❌ LOCKED ${lockSec.toFixed(1)}s`;
          bbpAmmo.className = 'bbp-ammo lockout';
        } else if (ammo <= 0) {
          bbpAmmo.textContent = `🔒 0/${MAX_GRAMMAR_AMMO} • ANSWER A/B/C!`;
          bbpAmmo.className = 'bbp-ammo empty';
        } else {
          bbpAmmo.textContent = `⚡ ${ammo}/${MAX_GRAMMAR_AMMO} STRIKES`;
          bbpAmmo.className = 'bbp-ammo charged';
        }
      }
      const qRow = document.getElementById(`bbpQuiz${idx}`);
      if (qRow) {
        qRow.classList.toggle('urgent', locked && ammo <= 0 && lockSec <= 0);
        qRow.classList.toggle('locked-wrong', lockSec > 0);
      }
      if (boardPads) {
        ['light', 'heavy', 'special'].forEach(act => {
          const btn = boardPads.querySelector(`[data-side="${idx}"][data-tap="${act}"]`);
          if (btn) btn.classList.toggle('ammo-locked', locked && ammo < getMoveAmmoCost(act));
        });
      }
    });
    const p0Ammo = state.fighters[0] ? (state.fighters[0].grammarAmmo || 0) : 0;
    const soloLight = document.getElementById('bBtnLight');
    const soloHeavy = document.getElementById('bBtnHeavy');
    const soloSpec = document.getElementById('bBtnSpec');
    if (soloLight) soloLight.classList.toggle('ammo-locked', locked && p0Ammo < 1);
    if (soloHeavy) soloHeavy.classList.toggle('ammo-locked', locked && p0Ammo < 2);
    if (soloSpec) soloSpec.classList.toggle('ammo-locked', locked && p0Ammo < 2);
  }

  function syncHudDom(forceGrammar) {
    if (!state) return;
    if (forceGrammar) { syncGrammarDom(); syncComboGuideDom(); }
    syncAmmoDom();
    if (state.mode === 'tvpad2p') pushTvStateToPads(Boolean(forceGrammar));
    const p0 = state.fighters[0];
    const p1 = state.fighters[1];

    const setSide = (idx, f) => {
      const hpEl = document.getElementById(`bhHp${idx}`);
      const drEl = document.getElementById(`bhDrain${idx}`);
      const exEl = document.getElementById(`bhEx${idx}`);
      const gdEl = document.getElementById(`bhGuard${idx}`);
      const nmEl = document.getElementById(`bhName${idx}`);
      const odEl = document.getElementById(`bhOd${idx}`);
      const orbEl = document.getElementById(`bhOrbs${idx}`);
      const imgEl = document.getElementById(`bhPic${idx}`);
      if (hpEl) hpEl.style.width = `${clamp((f.hp / f.maxHp) * 100, 0, 100)}%`;
      if (drEl) drEl.style.width = `${clamp((f.drainHp / f.maxHp) * 100, 0, 100)}%`;
      if (exEl) exEl.style.width = `${clamp(f.ex, 0, 100)}%`;
      if (gdEl) {
        gdEl.style.width = f.inBurnout ? '100%' : `${clamp((f.guard / f.maxGuard) * 100, 0, 100)}%`;
        gdEl.parentElement?.classList.toggle('burnout', Boolean(f.inBurnout));
      }
      if (nmEl) nmEl.textContent = f.name;
      if (odEl) {
        if (f.overdriveHits > 0) {
          odEl.style.display = '';
          const st = f.grammarStreak || 1;
          odEl.textContent = st >= 5 ? `★ UI ×${f.overdriveHits}` : (st >= 3 ? `💎 BLUE ×${f.overdriveHits}` : `⚡ RUSH ×${f.overdriveHits}`);
        } else if (f.inBurnout) {
          odEl.style.display = '';
          odEl.textContent = '🔥 BURNOUT';
        } else {
          odEl.style.display = 'none';
        }
      }
      if (orbEl) {
        const need = Math.ceil(state.roundMax / 2);
        orbEl.innerHTML = Array.from({ length: need }, (_, k) => `<i class="${k < f.roundsWon ? 'on' : ''}"></i>`).join('');
      }
      if (imgEl && forceGrammar) {
        imgEl.src = f.isBoss ? f.bossDef.idle : QF.Characters.getSpriteUrl(f.fighter.id, 'idle', false, f.skinId);
      }
    };
    setSide(0, p0);
    setSide(1, p1);

    const armorWrap = document.getElementById('bhBossArmorWrap');
    const armorFill = document.getElementById('bhBossArmor');
    if (armorWrap) armorWrap.style.display = p1.isBoss ? '' : 'none';
    if (armorFill && p1.isBoss) armorFill.style.width = `${clamp((p1.armor / p1.maxArmor) * 100, 0, 100)}%`;

    const timerEl = document.getElementById('brawlTimer');
    if (timerEl) timerEl.textContent = state.mode === 'dojo' ? '∞' : String(Math.ceil(state.timer)).padStart(2, '0');

    const roundEl = document.getElementById('brawlRoundTag');
    if (roundEl) roundEl.textContent = p1.isBoss ? 'BOSS' : (state.mode === 'dojo' ? 'DOJO' : `R${state.round}`);

    // Style Rank
    const rank = getStyleTier(state.stylePoints);
    const stBadge = document.getElementById('brawlStyleBadge');
    if (stBadge) {
      stBadge.style.borderColor = rank.color;
      stBadge.innerHTML = `<b style="color:${rank.color}">${rank.rank}</b><small>${rank.label}</small>${p0.comboCount > 1 ? `<em>${p0.comboCount} HIT</em>` : ''}`;
      stBadge.classList.toggle('hot', state.stylePoints >= 82 || p0.comboCount >= 3);
    }

    // Ultra, Vanish & Burst readiness
    const uBtn = document.getElementById('bBtnUltra');
    if (uBtn) uBtn.classList.toggle('ready', p0.ex >= 100);
    const vBtn = document.getElementById('bBtnVanish');
    if (vBtn) vBtn.classList.toggle('ready', p0.ex >= 25 && p0.vanishCd <= 0);
    const bBtn = document.getElementById('bBtnBurst');
    if (bBtn) {
      const canBurst = !p0.burstUsed && (p0.hitsTakenCombo >= 4 || p0.hp <= p0.maxHp * 0.35);
      bBtn.classList.toggle('ready', canBurst);
      bBtn.style.display = canBurst ? '' : 'none';
    }
    const bp0 = document.getElementById('bbpPower0');
    if (bp0) bp0.classList.toggle('ready', p0.ex >= 100 || (!p0.burstUsed && (p0.hitsTakenCombo >= 4 || p0.hp <= p0.maxHp * 0.35)));
    const bp1 = document.getElementById('bbpPower1');
    if (bp1) bp1.classList.toggle('ready', p1.ex >= 100 || (!p1.burstUsed && (p1.hitsTakenCombo >= 4 || p1.hp <= p1.maxHp * 0.35)));

    // Urgent Grammar Counter-Parry alert when enemy charges Crimson Drive Impact!
    const gBar = document.getElementById('brawlGrammarBar');
    if (gBar) {
      const diAlert = p1.state === 'atk' && p1.atkKind === 'drive_impact' && p1.stateTimer < p1.atkActiveStart;
      gBar.classList.toggle('counter-alert', diAlert);
      const badge = gBar.querySelector('.bg-badge');
      if (badge) badge.textContent = diAlert ? '🛡 PARRY NOW!' : (state.grammarLock ? '🔒 ANSWER TO STRIKE (+3⚡)' : '⚡ OVERDRIVE');
    }

    // Dojo toolbar
    const dojoBar = document.getElementById('brawlDojoBar');
    if (dojoBar) {
      dojoBar.style.display = state.mode === 'dojo' ? '' : 'none';
      if (state.mode === 'dojo') {
        const now = performance.now();
        state.dojoDpsWindow = state.dojoDpsWindow.filter(e => now - e.t < 4000);
        const dps = Math.round(state.dojoDpsWindow.reduce((s, e) => s + e.dmg, 0) / 4);
        const stats = document.getElementById('brawlDojoStats');
        if (stats) stats.textContent = `COMBO ${p0.comboCount} (${p0.comboDmg}) • DPS ${dps}`;
        const db = document.getElementById('brawlDummyBtn');
        if (db) db.textContent = `DUMMY: ${state.dojoDummy.toUpperCase()}`;
        const exb = document.getElementById('brawlInfExBtn');
        if (exb) exb.textContent = `INF EX: ${state.infiniteEx ? 'ON' : 'OFF'}`;
      }
    }
  }

  return {
    start,
    stop,
    pause,
    resume,
    retry,
    nextLadderStage,
    update,
    render,
    handleKeyDown,
    handleKeyUp,
    getState: () => state,
    getSpecialSpec,
    BOSS_SPECS,
    HD_ACTION_FIGHTERS,
    ATTACK_DEFS,
    COMBO_ROUTES,
    SHEET_FRAME_SCALES,
    getDirectionalIntent,
    tryJump,
    cycleComboRoute,
    toggleComboGuide,
    startAttack,
    performAutoCombo,
    activateBulletTime,
    toggleSimplePad,
    startThrow,
    startVanish,
    startDriveImpact,
    startClash,
    triggerSmartPower,
    triggerGrammarAnswer,
    triggerUltraAnswer,
    triggerBurstAnswer,
    triggerClashAnswer,
    pickPerk,
    startTvFight,
    setTvP2Connected,
    setTvFighter,
    applyRemotePadInput,
    pushTvStateToPads,
    setDojoDummy,
    toggleInfiniteEx,
    bindControls
  };
})();
