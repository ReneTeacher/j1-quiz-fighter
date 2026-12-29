// Shared runtime-agnostic Quiz Fighter Hub Engine (runs on both Node.js and Cloudflare Durable Objects)
'use strict';

const crypto = require('crypto');

const TEACHER_KEY = '__teacher__';
const TEACHER_TOKEN_TTL_MS = 2 * 60 * 60 * 1000;
const ACCOUNT_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const GUEST_SESSION_TTL_MS = 12 * 3600 * 1000;

const DAILY_REWARDS = [
  { day: 1, coins: 30,  xp: 35,  label: 'Day 1 Welcome' },
  { day: 2, coins: 45,  xp: 50,  label: 'Day 2 Streak' },
  { day: 3, coins: 60,  xp: 65,  badge: 'streak_3', label: '3-Day Scholar' },
  { day: 4, coins: 80,  xp: 85,  label: 'Day 4 Bonus' },
  { day: 5, coins: 100, xp: 105, label: 'Day 5 Surge' },
  { day: 6, coins: 130, xp: 130, label: 'Day 6 Master' },
  { day: 7, coins: 220, xp: 200, badge: 'streak_7', unlockItem: 'aura_dragon', label: '7-Day Legend!' }
];

const DAILY_MISSIONS = [
  { id: 'play_match',  target: 1,  coins: 30, xp: 40 },
  { id: 'correct_10',  target: 15, coins: 45, xp: 65 },
  { id: 'exam_sprint', target: 1,  coins: 55, xp: 85 },
  { id: 'combo_5',      target: 5,  coins: 40, xp: 70 },
  { id: 'boss_raid',    target: 1,  coins: 45, xp: 80 },
  { id: 'action_brawl', target: 1,  coins: 45, xp: 75 }
];

const SHOP_ITEMS = [
  { id: 'aura_none',    kind: 'aura',  price: 0,   name: 'Standard Ring' },
  { id: 'aura_cyber',   kind: 'aura',  price: 220, name: 'Cyber Voltage' },
  { id: 'aura_flame',   kind: 'aura',  price: 360, name: 'Phoenix Blaze' },
  { id: 'aura_sakura',  kind: 'aura',  price: 420, name: 'Sakura Storm' },
  { id: 'aura_galaxy',  kind: 'aura',  price: 650, name: 'Cosmic Nebula' },
  { id: 'aura_dragon',  kind: 'aura',  price: 900, name: 'Golden Dragon' },
  { id: 'title_rookie', kind: 'title', price: 0,   name: 'Grammar Rookie' },
  { id: 'title_tense',  kind: 'title', price: 200, name: 'Tense Hunter' },
  { id: 'title_slayer', kind: 'title', price: 350, name: 'Boss Slayer' },
  { id: 'title_scholar',kind: 'title', price: 550, name: 'Honor Scholar' },
  { id: 'title_goat',   kind: 'title', price: 850, name: 'J1 Grammar GOAT' },
  { id: 'title_teacher',kind: 'title', price: 0,   name: 'Master Teacher', teacherOnly: true },
  { id: 'skin_classic',         kind: 'skin', price: 0,    name: 'Original Classic' },
  { id: 'skin_bruce_cyber',     kind: 'skin', price: 1400, fighterId: 'brucelee',   name: 'Cyber-Samurai Dragon' },
  { id: 'skin_elon_mech',       kind: 'skin', price: 1800, fighterId: 'elon',       name: 'Star-Titan Orbital Mech' },
  { id: 'skin_mrbeast_emperor', kind: 'skin', price: 1500, fighterId: 'mrbeast',    name: 'Golden Emperor Heist' },
  { id: 'skin_speed_racer',     kind: 'skin', price: 1200, fighterId: 'ishowspeed', name: 'Cyber-DJ Hyper Racer' },
  { id: 'skin_einstein_mage',   kind: 'skin', price: 1800, fighterId: 'einstein',   name: 'Cosmic Archmage' },
  { id: 'skin_steven_boss',     kind: 'skin', price: 1600, fighterId: 'stevenhe',   name: 'CEO of Emotional Damage' },
  { id: 'skin_taylor_goddess',  kind: 'skin', price: 1700, fighterId: 'taylor',     name: 'Starlight Eras Diva' },
  { id: 'skin_zhuge_cyber',     kind: 'skin', price: 1500, fighterId: 'zhugeliang', name: 'Cyber-Strategist Prime' },
  { id: 'skin_jensen_overlord', kind: 'skin', price: 1600, fighterId: 'jensen',     name: 'AI Titan Overlord' },
  { id: 'skin_beethoven_phantom', kind: 'skin', price: 1300, fighterId: 'beethoven', name: 'Phantom Symphony Maestro' },
  { id: 'skin_libai_immortal',      kind: 'skin', price: 1700, fighterId: 'libai',       name: 'Moonlit Sword Immortal' },
  { id: 'skin_shakespeare_monarch', kind: 'skin', price: 1600, fighterId: 'shakespeare', name: 'Phantom Globe Monarch' },
  { id: 'skin_jobs_visionary',      kind: 'skin', price: 1650, fighterId: 'stevejobs',   name: 'Holographic Visionary Prime' },
  { id: 'skin_churchill_dreadnought', kind: 'skin', price: 1500, fighterId: 'churchill', name: 'Iron Lion Dreadnought' },
  { id: 'skin_luther_paladin',      kind: 'skin', price: 1350, fighterId: 'luther',      name: 'Radiant Cathedral Paladin' },
  { id: 'skin_rene_sovereign',      kind: 'skin', price: 1650, fighterId: 'mrrene',      name: 'Rockstar Iron-Fist Sovereign' },
  { id: 'pet_none',     kind: 'pet',   price: 0,    name: 'No Companion' },
  { id: 'pet_drone',    kind: 'pet',   price: 450,  name: 'Cyber Mini-Drone' },
  { id: 'pet_cat',      kind: 'pet',   price: 550,  name: 'Lucky Maneki Cat' },
  { id: 'pet_note',     kind: 'pet',   price: 600,  name: 'Symphony Sprite' },
  { id: 'pet_owl',      kind: 'pet',   price: 680,  name: 'Einstein Spark Owl' },
  { id: 'pet_fox',      kind: 'pet',   price: 850,  name: 'Lightning Kitsune' },
  { id: 'pet_dragon',   kind: 'pet',   price: 1100, name: 'Pocket Dragon' },
  { id: 'fin_classic',  kind: 'finisher', price: 0,    name: 'Classic K.O.' },
  { id: 'fin_emotional',kind: 'finisher', price: 450,  name: 'Emotional Damage!' },
  { id: 'fin_aplus',    kind: 'finisher', price: 580,  name: 'A+ Annihilation' },
  { id: 'fin_bigbrain', kind: 'finisher', price: 760,  name: 'Big Brain Checkmate' },
  { id: 'fin_legend',   kind: 'finisher', price: 1050, name: 'Legendary Finish' },
  { id: 'frame_none',    kind: 'frame', price: 0,    name: 'Classic Frame' },
  { id: 'frame_hextech', kind: 'frame', price: 650,  name: 'Hextech Cyan Frame' },
  { id: 'frame_dragon',  kind: 'frame', price: 950,  name: 'Imperial Dragon Frame' },
  { id: 'frame_mythic',  kind: 'frame', price: 1400, name: 'Mythic Cosmic Crown' },
  { id: 'hero_mrrene',   kind: 'hero',  price: 0,    fighterId: 'mrrene',  name: 'MR. RENE' },
  { id: 'hero_mrbryan',  kind: 'hero',  price: 0,    fighterId: 'mrbryan', name: 'MR. BRYAN' }
];

const HERO_UNLOCK_DEFS = {
  mrrene: {
    itemId: 'hero_mrrene',
    grammarTarget: 10,
    answers: [1, 1, 0, 2, 1]
  },
  mrbryan: {
    itemId: 'hero_mrbryan',
    mode: 'boss_raid',
    bossClearsTarget: 1
  }
};

const STORM_PASS_TIERS = [
  { tier: 1, stars: 60,  coins: 80,  frameId: '' },
  { tier: 2, stars: 140, coins: 60,  frameId: 'frame_hextech' },
  { tier: 3, stars: 240, coins: 150, frameId: '' },
  { tier: 4, stars: 360, coins: 100, frameId: 'frame_dragon' },
  { tier: 5, stars: 500, coins: 250, frameId: 'frame_mythic' }
];

const STUDIO_THEMES = ['sakura', 'lavender', 'milktea'];
const STUDIO_MUSE_IDS = ['hana', 'luna', 'mochi', 'chloe'];
const STUDIO_OUTFIT_MODES = ['casual', 'couture'];
const STUDIO_PET_IDS = ['bp_capybara', 'bp_shiba', 'bp_bunny', 'bp_maltese'];
const STUDIO_STARTER_ITEMS = ['bg_sakura_boutique', 'bg_cloud_vanity', 'acc_ribbon', 'fx_sakura', 'prop_boba'];
const STUDIO_GACHA_POOL = [
  { id: 'couture_hana',      kind: 'couture', rarity: 'MYTHIC', name: 'Sakura Princess Gown' },
  { id: 'couture_luna',      kind: 'couture', rarity: 'MYTHIC', name: 'Celestial Starlight Gown' },
  { id: 'couture_mochi',     kind: 'couture', rarity: 'MYTHIC', name: 'Strawberry Patisserie Dress' },
  { id: 'couture_chloe',     kind: 'couture', rarity: 'MYTHIC', name: 'Prism World Tour Gown' },
  { id: 'bg_boba_cafe',      kind: 'bg',      rarity: 'EPIC',   name: 'Strawberry Boba Cafe' },
  { id: 'bg_crystal_runway', kind: 'bg',      rarity: 'MYTHIC', name: 'Pearl Crystal Runway' },
  { id: 'acc_tiara',         kind: 'head',    rarity: 'MYTHIC', name: 'Pearl Star Tiara' },
  { id: 'acc_catears',       kind: 'head',    rarity: 'EPIC',   name: 'Velvet Neko Ears' },
  { id: 'acc_halo',          kind: 'head',    rarity: 'MYTHIC', name: 'Angel Starlight Halo' },
  { id: 'acc_beret',         kind: 'head',    rarity: 'RARE',   name: 'Parisian Pink Beret' },
  { id: 'acc_butterfly',     kind: 'head',    rarity: 'EPIC',   name: 'Crystal Butterfly Clips' },
  { id: 'acc_headphones',    kind: 'head',    rarity: 'RARE',   name: 'Prism Idol Headphones' },
  { id: 'fx_sparkles',       kind: 'fx',      rarity: 'RARE',   name: 'Golden Twinkles' },
  { id: 'fx_hearts',         kind: 'fx',      rarity: 'RARE',   name: 'Floating Pastel Hearts' },
  { id: 'fx_prism',          kind: 'fx',      rarity: 'MYTHIC', name: 'Starlight Prism Beams' },
  { id: 'fx_butterflies',    kind: 'fx',      rarity: 'EPIC',   name: 'Golden Butterflies' },
  { id: 'prop_wand',         kind: 'prop',    rarity: 'MYTHIC', name: 'Starlight Dream Wand' },
  { id: 'prop_plushie',      kind: 'prop',    rarity: 'RARE',   name: 'Cozy Teddy Plushie' },
  { id: 'prop_polaroid',     kind: 'prop',    rarity: 'RARE',   name: 'Kawaii Polaroid Frame' },
  { id: 'prop_macaron',      kind: 'prop',    rarity: 'EPIC',   name: 'Pastel Macaron Stand' }
];
const STUDIO_ALL_ITEM_IDS = new Set([
  ...STUDIO_STARTER_ITEMS,
  ...STUDIO_GACHA_POOL.map(x => x.id),
  'acc_none', 'fx_none', 'prop_none'
]);

const DEFAULT_VOUCHERS = [
  { id: 'v_stamp',    icon: '⭐', title: '+1 Bonus Class Stamp',   cost: 600,  desc: 'Redeem for 1 bonus teacher stamp or sticker in class!' },
  { id: 'v_shoutout', icon: '📣', title: 'Hall of Fame Shout-Out', cost: 800,  desc: 'Special victory shout-out on the classroom board!' },
  { id: 'v_song',     icon: '🎵', title: 'Pick Class Break Song',  cost: 1200, desc: 'Choose 1 classroom-safe song during break time!' },
  { id: 'v_seat',     icon: '🪑', title: '1-Day Lucky Seat Pass',  cost: 2000, desc: 'Pick your seat for 1 English lesson (teacher approval)!' }
];

const WORLD_BOSS_ORDER = ['tense_rex', 'cleopatra', 'tesla', 'equation_hydra', 'leviathan', 'davinci', 'galileo', 'lord_null'];
const STORY_MAX_CHAPTER = 8;
const WORLD_BOSS_MAX_HP = 25000;

const DAILY_MATCH_COIN_CAP = 220;
const DAILY_MATCH_XP_CAP = 500;
const DAILY_PASS_XP_CAP = 100;
const DAILY_MASTERY_XP_CAP = 180;
const DAILY_REVENGE_COIN_CAP = 60;

const MASTERY_TIERS = [
  { id: 'mythic', minXp: 1000, bonusCoins: 100 },
  { id: 'gold',   minXp: 450,  bonusCoins: 50 },
  { id: 'silver', minXp: 160,  bonusCoins: 0 },
  { id: 'bronze', minXp: 40,   bonusCoins: 0 }
];

const SCHOOL_CLASSES = {
  original: ['Junior 1A', 'Junior 1B', 'Junior 1C', 'Junior 1D'],
  streaming: ['J1 Class 1', 'J1 Class 2', 'J1 Class 3', 'J1 Class 4']
};
const ALL_CLASSES = [...SCHOOL_CLASSES.original, ...SCHOOL_CLASSES.streaming];
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PRESENCE_RANK = { online: 0, in_lobby: 1, in_battle: 2, offline: 3 };
const UNSAFE_NAME_RE = /(fuck|fck|fuk|fack|fvck|phuck|shit|sh1t|bitch|asshole|dick|cock|pussy|cunt|nigger|nigga|faggot|slut|whore|bastard|wtf|stfu|porn|sex|penis|vagina|nazi|hitler|rape|kys|retard|dumbass|dllm|on9|diu|cnm|nmsl)/i;

const LB_BROADCAST_MIN_MS = 3000;

function clampInt(val, min, max) {
  const n = Math.round(Number(val) || 0);
  return Math.max(min, Math.min(max, n));
}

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

function cleanName(raw, fallback) {
  const s = sanitizeStudentName(raw, '', 16).toUpperCase();
  return s || fallback;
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

function csvCell(val) {
  const s = String(val === null || val === undefined ? '' : val);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function getSchoolDateStr(offsetDays = 0) {
  const ms = Date.now() + 8 * 3600 * 1000 + offsetDays * 86400 * 1000;
  return new Date(ms).toISOString().slice(0, 10);
}

function getSchoolWeekStr() {
  const d = new Date(Date.now() + 8 * 3600 * 1000);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 1 - day);
  return d.toISOString().slice(0, 10);
}

function hashAccountPin(pin, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pin || ''), salt, 32).toString('hex');
  return { salt, hash };
}

function verifyAccountPin(pin, user) {
  if (!user || !user.salt || !user.pinHash) return false;
  try {
    const derived = crypto.scryptSync(String(pin || ''), user.salt, 32);
    const stored = Buffer.from(user.pinHash, 'hex');
    return derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
  } catch (_) {
    return false;
  }
}

function xpNeededForLevel(level) {
  return 120 + Math.max(0, (Number(level) || 1) - 1) * 80;
}

function levelUpBonusCoins(newLevel) {
  if (newLevel <= 5) return 20;
  if (newLevel <= 10) return 30;
  return 40;
}

function getMasteryTier(xp) {
  const n = Math.max(0, Number(xp) || 0);
  for (const t of MASTERY_TIERS) {
    if (n >= t.minXp) return t.id;
  }
  return 'none';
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

function sanitizeRawQuestion(rq) {
  if (!rq || typeof rq !== 'object' || !Array.isArray(rq.choices) || rq.choices.length < 2 || rq.choices.length > 4) return null;
  const ans = Number(rq.answer);
  if (!Number.isInteger(ans) || ans < 0 || ans >= rq.choices.length) return null;
  const choices = rq.choices.map(c => String(c || '').trim().slice(0, 140));
  if (choices.some(c => !c)) return null;
  return {
    id: String(rq.id || '').trim().slice(0, 48),
    unit: String(rq.unit || '').trim().slice(0, 16),
    part: String(rq.part || '').trim().slice(0, 16),
    partName: String(rq.partName || '').trim().slice(0, 64),
    pageTag: String(rq.pageTag || '').trim().slice(0, 48),
    book: String(rq.book || '').trim().slice(0, 48),
    exno: String(rq.exno || '').trim().slice(0, 16),
    wprompt: String(rq.wprompt || '').trim().slice(0, 180),
    hintTag: String(rq.hintTag || '').trim().slice(0, 64),
    wordbank: Array.isArray(rq.wordbank) ? rq.wordbank.map(w => String(w).slice(0, 40)).slice(0, 16) : undefined,
    esent: rq.esent ? String(rq.esent).slice(0, 320) : undefined,
    question: rq.question ? String(rq.question).slice(0, 320) : undefined,
    choices,
    answer: ans
  };
}

function sanitizeMistakeItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const rq = sanitizeRawQuestion(raw.rawQuestion);
  if (!rq) return null;
  const prompt = String(raw.prompt || rq.esent || rq.question || '').trim().slice(0, 320);
  if (!prompt) return null;
  return {
    id: String(raw.id || rq.id || '').trim().slice(0, 48),
    part: String(raw.part || rq.part || '').trim().slice(0, 16),
    partName: String(raw.partName || rq.partName || '').trim().slice(0, 64),
    pageTag: String(raw.pageTag || rq.pageTag || '').trim().slice(0, 48),
    prompt,
    correctText: String(raw.correctText || rq.choices[rq.answer] || '').trim().slice(0, 140),
    chosenText: String(raw.chosenText || 'Missed').trim().slice(0, 140),
    ruleHint: String(raw.ruleHint || '').trim().slice(0, 180),
    missCount: clampInt(raw.missCount || 1, 1, 999),
    lastMissedAt: Number(raw.lastMissedAt) || Date.now(),
    rawQuestion: rq
  };
}

function normalizeQuestionStatsState(rawQs) {
  const out = {};
  if (!rawQs || typeof rawQs !== 'object') return out;
  for (const [k, v] of Object.entries(rawQs)) {
    const key = String(k || '').trim().slice(0, 80);
    if (!key || !v || typeof v !== 'object') continue;
    const total = Math.max(0, Math.round(Number(v.total) || 0));
    const wrong = Math.max(0, Math.min(total || 99999, Math.round(Number(v.wrong) || 0)));
    if (total <= 0 && wrong <= 0) continue;
    const byClass = {};
    if (v.byClass && typeof v.byClass === 'object') {
      for (const cls of ALL_CLASSES) {
        const cv = v.byClass[cls];
        if (!cv || typeof cv !== 'object') continue;
        const ct = Math.max(0, Math.round(Number(cv.total) || 0));
        const cw = Math.max(0, Math.min(ct || 99999, Math.round(Number(cv.wrong) || 0)));
        if (ct > 0) byClass[cls] = { wrong: cw, total: ct };
      }
    }
    const cleanRq = sanitizeRawQuestion(v.rawQuestion);
    out[key] = {
      id: String(v.id || '').slice(0, 48),
      part: String(v.part || '').slice(0, 16),
      pageTag: String(v.pageTag || '').slice(0, 48),
      prompt: String(v.prompt || '').slice(0, 280),
      correctText: String(v.correctText || '').slice(0, 140),
      wrong,
      total: Math.max(wrong, total),
      byClass,
      rawQuestion: cleanRq || undefined
    };
  }
  return out;
}

function normalizeWorldBossState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const maxHp = clampInt(raw.maxHp || WORLD_BOSS_MAX_HP, 5000, 200000);
  const bossId = WORLD_BOSS_ORDER.includes(raw.bossId) ? raw.bossId : WORLD_BOSS_ORDER[0];
  return {
    cycle: Math.max(1, clampInt(raw.cycle || 1, 1, 9999)),
    bossId,
    hp: clampInt(raw.hp !== undefined ? raw.hp : maxHp, 0, maxHp),
    maxHp,
    totalDefeats: Math.max(0, clampInt(raw.totalDefeats || 0, 0, 99999)),
    contributors: (raw.contributors && typeof raw.contributors === 'object') ? raw.contributors : {},
    recentHits: Array.isArray(raw.recentHits) ? raw.recentHits.slice(0, 10) : [],
    lastClearedCycle: Math.max(0, clampInt(raw.lastClearedCycle || 0, 0, 9999)),
    lastClearedBossId: WORLD_BOSS_ORDER.includes(raw.lastClearedBossId) ? raw.lastClearedBossId : '',
    lastClearedContributors: Array.isArray(raw.lastClearedContributors) ? raw.lastClearedContributors.slice(0, 300) : [],
    claimedCycleByUser: (raw.claimedCycleByUser && typeof raw.claimedCycleByUser === 'object') ? raw.claimedCycleByUser : {},
    updatedAt: Number(raw.updatedAt) || Date.now()
  };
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

function buildTopMissedList(qsMap, clsFilter = 'all', limit = 15) {
  if (!qsMap || typeof qsMap !== 'object') return [];
  const out = [];
  for (const [key, q] of Object.entries(qsMap)) {
    if (!q || typeof q !== 'object') continue;
    const src = clsFilter === 'all' ? q : (q.byClass && q.byClass[clsFilter]);
    if (!src) continue;
    const wrong = Math.max(0, Number(src.wrong) || 0);
    const total = Math.max(wrong, Number(src.total) || 0);
    if (wrong <= 0 || total <= 0) continue;
    out.push({
      key,
      id: q.id || '',
      part: q.part || '',
      pageTag: q.pageTag || '',
      prompt: q.prompt || '',
      correctText: q.correctText || '',
      wrong,
      total,
      missRate: Math.round((wrong / total) * 100),
      rawQuestion: q.rawQuestion || null
    });
  }
  return out
    .sort((a, b) => (b.wrong - a.wrong) || (b.missRate - a.missRate) || (b.total - a.total))
    .slice(0, limit);
}

function buildPartMatrix(byClassMap) {
  const partSet = new Set();
  const byCls = (byClassMap && typeof byClassMap === 'object') ? byClassMap : {};
  ALL_CLASSES.forEach(cls => {
    Object.keys(byCls[cls] || {}).forEach(p => partSet.add(p));
  });
  const parts = Array.from(partSet).sort();
  const buildRows = classList => parts.map(part => {
    const cells = {};
    classList.forEach(cls => {
      const st = byCls[cls] && byCls[cls][part];
      cells[cls] = (st && st.total > 0) ? Math.round((Math.min(st.total, st.correct || 0) / st.total) * 100) : null;
    });
    return { part, cells };
  });
  return {
    parts,
    original: buildRows(SCHOOL_CLASSES.original),
    streaming: buildRows(SCHOOL_CLASSES.streaming)
  };
}

function createHubEngine(adapter = {}) {
  const cfg = adapter.config || {};
  const TEACHER_USER = String(cfg.teacherUser || 'Teacher').trim() || 'Teacher';
  const TEACHER_PIN = String(cfg.teacherPin || 'J1TEACHER').trim();
  const GUEST_DEMO_CODE = String(cfg.guestDemoCode || 'J1DEMO').trim();
  const VAULT_SECRET = crypto.createHash('sha256').update('qf-vault-v1:' + (cfg.vaultSecret || TEACHER_PIN)).digest();
  const REWARD_COOLDOWN_MS = cfg.rewardCooldownMs !== undefined ? Math.max(0, Number(cfg.rewardCooldownMs) || 0) : 15000;
  const RESERVED_TEACHER_NAMES = new Set(['teacher', 'admin', 'reneteacher', 'mrleong', 'msleong', 'moderator', TEACHER_USER.toLowerCase()]);

  const getStorageMode = () => (typeof cfg.storageMode === 'function' ? cfg.storageMode() : String(cfg.storageMode || 'ephemeral'));
  const sendJson = (client, obj) => { if (adapter.sendJson) adapter.sendJson(client, obj); };
  const broadcastJson = obj => {
    if (adapter.broadcastJson) {
      adapter.broadcastJson(obj);
      return;
    }
    for (const c of clients) sendJson(c, obj);
  };
  const closeClient = client => { if (adapter.closeClient) adapter.closeClient(client); };
  const notifyClientChanged = client => { if (adapter.onClientStateChanged) adapter.onClientStateChanged(client); };
  const saveStore = (kind, data) => { if (adapter.saveStore) adapter.saveStore(kind, data); };

  const teacherTokens = new Map();
  const guestSessions = new Map();
  const clients = new Set();
  const rooms = new Map();
  const padSessions = new Map();
  const activeInvites = new Map();
  const quickQueue = [];
  let classroomFocus = null;
  let liveBlitz = null;

  let lbLastBroadcastAt = 0;
  let lbNextBroadcastAt = 0;

  let leaderboardState = {
    players: {},
    totalMatches: 0,
    partStats: { all: {}, byClass: {} },
    questionStats: {},
    updatedAt: Date.now()
  };
  let accountsState = {
    users: {},
    sessions: {},
    vouchers: DEFAULT_VOUCHERS.map(v => ({ ...v })),
    redemptions: [],
    updatedAt: Date.now()
  };
  let worldBossState = {
    cycle: 1,
    bossId: WORLD_BOSS_ORDER[0],
    hp: WORLD_BOSS_MAX_HP,
    maxHp: WORLD_BOSS_MAX_HP,
    totalDefeats: 0,
    contributors: {},
    recentHits: [],
    lastClearedCycle: 0,
    lastClearedBossId: '',
    lastClearedContributors: [],
    claimedCycleByUser: {},
    updatedAt: Date.now()
  };

  function getSnapshot(kind) {
    if (kind === 'leaderboard') return leaderboardState;
    if (kind === 'accounts') return accountsState;
    if (kind === 'worldboss') return worldBossState;
    if (kind === 'runtime_sessions') return serializeRuntimeSessions();
    return null;
  }

  function serializeRuntimeSessions() {
    pruneTeacherTokens();
    pruneGuestSessions();
    const tt = [];
    for (const [tok, exp] of teacherTokens.entries()) tt.push([tok, exp]);
    const gs = [];
    for (const [tok, sess] of guestSessions.entries()) gs.push([tok, sess]);
    const roomsMeta = [];
    for (const r of rooms.values()) {
      if (!r) continue;
      roomsMeta.push({
        code: r.code,
        hostId: r.host && r.host.id ? r.host.id : '',
        guestId: r.guest && r.guest.id ? r.guest.id : '',
        hostToken: r.hostToken || '',
        guestToken: r.guestToken || '',
        hostName: r.hostName || 'PLAYER 1',
        guestName: r.guestName || '',
        hostAccountKey: r.hostAccountKey || (r.host && r.host.accountKey) || '',
        guestAccountKey: r.guestAccountKey || (r.guest && r.guest.accountKey) || '',
        hostDisconnectedAt: r.hostDisconnectedAt || 0,
        guestDisconnectedAt: r.guestDisconnectedAt || 0,
        disconnectDeadline: r.disconnectDeadline || 0,
        pendingFor: r.pendingFor || { 0: [], 1: [] },
        teamMode: r.teamMode || '1v1',
        bossMode: Boolean(r.bossMode),
        bossIndex: Number(r.bossIndex) || 0,
        createdAt: r.createdAt || Date.now()
      });
    }
    let blitzMeta = null;
    if (liveBlitz && liveBlitz.status !== 'ended') {
      blitzMeta = {
        id: liveBlitz.id,
        hostKey: liveBlitz.hostKey,
        status: liveBlitz.status,
        deckName: liveBlitz.deckName,
        qDurationMs: liveBlitz.qDurationMs,
        questions: liveBlitz.questions,
        qIdx: liveBlitz.qIdx,
        qStartedAt: liveBlitz.qStartedAt,
        revealDeadline: liveBlitz.revealDeadline || 0,
        players: Array.from(liveBlitz.players.entries())
      };
    }
    pruneActiveInvites();
    return {
      teacherTokens: tt,
      guestSessions: gs,
      classroomFocus,
      rooms: roomsMeta,
      liveBlitz: blitzMeta,
      activeInvites: Array.from(activeInvites.entries()),
      updatedAt: Date.now()
    };
  }

  function saveRuntimeSessions() {
    saveStore('runtime_sessions', serializeRuntimeSessions());
  }

  function getEarliestDeadline() {
    let earliest = 0;
    const consider = ts => {
      if (ts && ts > 0 && (!earliest || ts < earliest)) earliest = ts;
    };
    consider(lbNextBroadcastAt);
    if (liveBlitz && liveBlitz.status === 'question' && liveBlitz.revealDeadline) {
      consider(liveBlitz.revealDeadline);
    }
    for (const r of rooms.values()) {
      if (r && r.disconnectDeadline) consider(r.disconnectDeadline);
    }
    return earliest || null;
  }

  function syncTimers() {
    const next = getEarliestDeadline();
    if (next && adapter.scheduleNextTimer) {
      adapter.scheduleNextTimer(next);
    }
    return next;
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
    saveRuntimeSessions();
    return tok;
  }

  function isValidTeacherToken(tok) {
    if (!tok || typeof tok !== 'string') return false;
    pruneTeacherTokens();
    const exp = teacherTokens.get(tok);
    return Boolean(exp && exp > Date.now());
  }

  function isValidTeacherPin(pin) {
    if (!pin || typeof pin !== 'string') return false;
    return verifyPin(pin);
  }

  function saveLeaderboard() {
    leaderboardState.updatedAt = Date.now();
    saveStore('leaderboard', leaderboardState);
  }

  function saveAccounts() {
    accountsState.updatedAt = Date.now();
    saveStore('accounts', accountsState);
  }

  function saveWorldBoss() {
    worldBossState.updatedAt = Date.now();
    saveStore('worldboss', worldBossState);
  }

  function sendLeaderboardBroadcastNow(explicitReset) {
    lbLastBroadcastAt = Date.now();
    lbNextBroadcastAt = 0;
    const packet = { t: 'leaderboard', data: buildLeaderboardPayload() };
    if (explicitReset) packet.explicitReset = true;
    broadcastJson(packet);
  }

  function broadcastLeaderboard(opts = {}) {
    if (opts && opts.explicitReset) {
      lbNextBroadcastAt = 0;
      sendLeaderboardBroadcastNow(true);
      return;
    }
    if (lbNextBroadcastAt) return;
    const now = Date.now();
    const wait = LB_BROADCAST_MIN_MS - (now - lbLastBroadcastAt);
    if (wait <= 0) {
      sendLeaderboardBroadcastNow(false);
      return;
    }
    lbNextBroadcastAt = now + wait;
    syncTimers();
  }

  function applyRemoteLeaderboard(remote, saveImmediately = false) {
    if (!remote || !remote.players || typeof remote.players !== 'object') return false;
    if ((Number(remote.totalMatches) || 0) >= leaderboardState.totalMatches || Object.keys(remote.players).length > Object.keys(leaderboardState.players || {}).length) {
      leaderboardState = {
        players: remote.players,
        totalMatches: Number(remote.totalMatches) || 0,
        partStats: normalizePartStatsState(remote.partStats),
        questionStats: normalizeQuestionStatsState(remote.questionStats),
        updatedAt: Number(remote.updatedAt) || Date.now()
      };
      if (saveImmediately) saveStore('leaderboard', leaderboardState);
      return true;
    }
    return false;
  }

  function applyRemoteAccounts(remote, saveImmediately = false) {
    if (!remote || !remote.users || typeof remote.users !== 'object') return false;
    if (Object.keys(remote.users).length >= Object.keys(accountsState.users || {}).length) {
      accountsState = {
        users: remote.users,
        sessions: (remote.sessions && typeof remote.sessions === 'object') ? remote.sessions : {},
        vouchers: (Array.isArray(remote.vouchers) && remote.vouchers.length) ? remote.vouchers : DEFAULT_VOUCHERS.map(v => ({ ...v })),
        redemptions: Array.isArray(remote.redemptions) ? remote.redemptions : [],
        updatedAt: Number(remote.updatedAt) || Date.now()
      };
      if (saveImmediately) saveStore('accounts', accountsState);
      return true;
    }
    return false;
  }

  function applyRemoteWorldBoss(remote, saveImmediately = false) {
    const norm = normalizeWorldBossState(remote);
    if (!norm) return false;
    const shouldUse = (norm.totalDefeats > (worldBossState.totalDefeats || 0)) ||
      (norm.cycle > (worldBossState.cycle || 1)) ||
      (norm.cycle === (worldBossState.cycle || 1) && norm.hp < (worldBossState.hp || WORLD_BOSS_MAX_HP)) ||
      (Object.keys(norm.contributors || {}).length > Object.keys(worldBossState.contributors || {}).length);
    if (shouldUse) {
      worldBossState = norm;
      if (saveImmediately) saveStore('worldboss', worldBossState);
      return true;
    }
    return false;
  }

  function hydrateState({ leaderboard, accounts, worldboss, runtimeSessions } = {}) {
    if (leaderboard && leaderboard.players && typeof leaderboard.players === 'object') {
      leaderboardState = {
        players: leaderboard.players,
        totalMatches: Number(leaderboard.totalMatches) || 0,
        partStats: normalizePartStatsState(leaderboard.partStats),
        questionStats: normalizeQuestionStatsState(leaderboard.questionStats),
        updatedAt: Number(leaderboard.updatedAt) || Date.now()
      };
    }
    if (accounts && accounts.users && typeof accounts.users === 'object') {
      accountsState = {
        users: accounts.users,
        sessions: (accounts.sessions && typeof accounts.sessions === 'object') ? accounts.sessions : {},
        vouchers: (Array.isArray(accounts.vouchers) && accounts.vouchers.length) ? accounts.vouchers : DEFAULT_VOUCHERS.map(v => ({ ...v })),
        redemptions: Array.isArray(accounts.redemptions) ? accounts.redemptions : [],
        updatedAt: Number(accounts.updatedAt) || Date.now()
      };
    }
    if (worldboss && typeof worldboss === 'object') {
      const norm = normalizeWorldBossState(worldboss);
      if (norm) worldBossState = norm;
    }
    if (runtimeSessions && typeof runtimeSessions === 'object') {
      const now = Date.now();
      if (Array.isArray(runtimeSessions.teacherTokens)) {
        for (const entry of runtimeSessions.teacherTokens) {
          if (Array.isArray(entry) && entry[0] && Number(entry[1]) > now) {
            teacherTokens.set(entry[0], Number(entry[1]));
          }
        }
      }
      if (Array.isArray(runtimeSessions.guestSessions)) {
        for (const entry of runtimeSessions.guestSessions) {
          if (Array.isArray(entry) && entry[0] && entry[1] && Number(entry[1].exp) > now) {
            guestSessions.set(entry[0], entry[1]);
          }
        }
      }
      if (runtimeSessions.classroomFocus && typeof runtimeSessions.classroomFocus === 'object') {
        classroomFocus = runtimeSessions.classroomFocus;
      }
      if (Array.isArray(runtimeSessions.rooms)) {
        for (const rm of runtimeSessions.rooms) {
          if (!rm || !rm.code) continue;
          rooms.set(rm.code, {
            code: rm.code,
            host: null,
            guest: null,
            hostId: rm.hostId || '',
            guestId: rm.guestId || '',
            hostToken: rm.hostToken || '',
            guestToken: rm.guestToken || '',
            hostName: rm.hostName || 'PLAYER 1',
            guestName: rm.guestName || '',
            hostAccountKey: rm.hostAccountKey || '',
            guestAccountKey: rm.guestAccountKey || '',
            hostDisconnectedAt: Number(rm.hostDisconnectedAt) || 0,
            guestDisconnectedAt: Number(rm.guestDisconnectedAt) || 0,
            disconnectDeadline: Number(rm.disconnectDeadline) || 0,
            pendingFor: (rm.pendingFor && typeof rm.pendingFor === 'object') ? rm.pendingFor : { 0: [], 1: [] },
            teamMode: rm.teamMode || '1v1',
            bossMode: Boolean(rm.bossMode),
            bossIndex: Number(rm.bossIndex) || 0,
            createdAt: Number(rm.createdAt) || Date.now()
          });
        }
      }
      if (runtimeSessions.liveBlitz && typeof runtimeSessions.liveBlitz === 'object' && runtimeSessions.liveBlitz.status !== 'ended') {
        const b = runtimeSessions.liveBlitz;
        liveBlitz = {
          id: b.id,
          hostKey: b.hostKey,
          status: b.status,
          deckName: b.deckName,
          qDurationMs: b.qDurationMs,
          questions: Array.isArray(b.questions) ? b.questions : [],
          qIdx: Number(b.qIdx),
          qStartedAt: Number(b.qStartedAt) || 0,
          revealDeadline: Number(b.revealDeadline) || 0,
          players: new Map(Array.isArray(b.players) ? b.players : [])
        };
      }
      if (Array.isArray(runtimeSessions.activeInvites)) {
        for (const entry of runtimeSessions.activeInvites) {
          if (!Array.isArray(entry) || !entry[0] || !entry[1]) continue;
          const inv = entry[1];
          if (Number(inv.expiresAt) > now && inv.code && rooms.has(inv.code)) {
            activeInvites.set(entry[0], inv);
          }
        }
      }
    }
  }

  function mergeQuestionStats(rawList, origCls, streamCls) {
    if (!Array.isArray(rawList) || !rawList.length) return;
    if (!leaderboardState.questionStats || typeof leaderboardState.questionStats !== 'object') {
      leaderboardState.questionStats = {};
    }
    const map = leaderboardState.questionStats;
    for (const item of rawList.slice(0, 45)) {
      if (!item || typeof item !== 'object') continue;
      const id = String(item.id || '').trim().slice(0, 48);
      const prompt = String(item.prompt || '').trim().slice(0, 280);
      const key = (id || prompt).slice(0, 80);
      if (!key || !prompt) continue;
      const addTotal = clampInt(item.total !== undefined ? item.total : ((Number(item.correct) || 0) + (Number(item.wrong) || 0)), 0, 50);
      const addWrong = clampInt(item.wrong || 0, 0, addTotal);
      if (addTotal <= 0) continue;
      const cleanRq = sanitizeRawQuestion(item.rawQuestion);
      const cur = map[key] || {
        id,
        part: String(item.part || '').trim().slice(0, 16),
        pageTag: String(item.pageTag || '').trim().slice(0, 48),
        prompt,
        correctText: String(item.correctText || '').trim().slice(0, 140),
        wrong: 0,
        total: 0,
        byClass: {},
        rawQuestion: cleanRq || undefined
      };
      if (!cur.rawQuestion && cleanRq) cur.rawQuestion = cleanRq;
      if (!cur.correctText && item.correctText) cur.correctText = String(item.correctText).trim().slice(0, 140);
      if (!cur.part && item.part) cur.part = String(item.part).trim().slice(0, 16);
      if (!cur.pageTag && item.pageTag) cur.pageTag = String(item.pageTag).trim().slice(0, 48);
      cur.wrong += addWrong;
      cur.total += addTotal;
      if (!cur.byClass) cur.byClass = {};
      [origCls, streamCls].filter(Boolean).forEach((cls, idx, arr) => {
        if (idx > 0 && cls === arr[0]) return;
        const cCur = cur.byClass[cls] || { wrong: 0, total: 0 };
        cCur.wrong += addWrong;
        cCur.total += addTotal;
        cur.byClass[cls] = cCur;
      });
      map[key] = cur;
    }
    const keys = Object.keys(map);
    if (keys.length > 120) {
      keys.sort((a, b) => (map[b].wrong - map[a].wrong) || ((map[b].total ? map[b].wrong / map[b].total : 0) - (map[a].total ? map[a].wrong / map[a].total : 0)));
      keys.slice(120).forEach(k => delete map[k]);
    }
  }

  function buildWorldBossPayload(userKey = '') {
    const contributorsList = Object.entries(worldBossState.contributors || {})
      .map(([k, v]) => ({
        userKey: k,
        name: (v && v.name) || 'HERO',
        className: (v && v.className) || 'Junior 1A',
        damage: (v && v.damage) || 0,
        hits: (v && v.hits) || 1
      }))
      .sort((a, b) => b.damage - a.damage)
      .slice(0, 10);
    const canClaimChest = Boolean(
      userKey &&
      worldBossState.lastClearedCycle > 0 &&
      Array.isArray(worldBossState.lastClearedContributors) &&
      worldBossState.lastClearedContributors.includes(userKey) &&
      Number((worldBossState.claimedCycleByUser || {})[userKey] || 0) < worldBossState.lastClearedCycle
    );
    return {
      cycle: worldBossState.cycle || 1,
      bossId: worldBossState.bossId || WORLD_BOSS_ORDER[0],
      hp: Math.max(0, Number(worldBossState.hp) || 0),
      maxHp: Math.max(1000, Number(worldBossState.maxHp) || WORLD_BOSS_MAX_HP),
      totalDefeats: worldBossState.totalDefeats || 0,
      topContributors: contributorsList,
      contributorCount: Object.keys(worldBossState.contributors || {}).length,
      recentHits: (worldBossState.recentHits || []).slice(0, 8),
      lastClearedCycle: worldBossState.lastClearedCycle || 0,
      lastClearedBossId: worldBossState.lastClearedBossId || '',
      canClaimChest
    };
  }

  function broadcastWorldBoss() {
    for (const c of clients) {
      sendJson(c, { t: 'world_boss_state', data: buildWorldBossPayload(c.accountKey || '') });
    }
  }

  function damageWorldBoss(user, userKey, dmgAmount) {
    const worldDmg = clampInt(dmgAmount, 10, 4000);
    if (worldDmg <= 0) return null;
    worldBossState.hp = Math.max(0, (Number(worldBossState.hp) || WORLD_BOSS_MAX_HP) - worldDmg);
    if (!worldBossState.contributors) worldBossState.contributors = {};
    const uName = (user && user.username) || 'HERO';
    const uCls = (user && user.className) || 'Junior 1A';
    const prev = (userKey && worldBossState.contributors[userKey]) || { name: uName, className: uCls, damage: 0, hits: 0 };
    prev.name = uName;
    prev.className = uCls;
    prev.damage = (Number(prev.damage) || 0) + worldDmg;
    prev.hits = (Number(prev.hits) || 0) + 1;
    if (userKey) worldBossState.contributors[userKey] = prev;
    if (!Array.isArray(worldBossState.recentHits)) worldBossState.recentHits = [];
    worldBossState.recentHits.unshift({ name: uName, className: uCls, damage: worldDmg, ts: Date.now() });
    if (worldBossState.recentHits.length > 8) worldBossState.recentHits.length = 8;

    let worldDefeated = false;
    if (worldBossState.hp <= 0) {
      worldDefeated = true;
      worldBossState.totalDefeats = (Number(worldBossState.totalDefeats) || 0) + 1;
      worldBossState.lastClearedCycle = worldBossState.cycle || 1;
      worldBossState.lastClearedBossId = worldBossState.bossId || WORLD_BOSS_ORDER[0];
      worldBossState.lastClearedContributors = Object.keys(worldBossState.contributors).slice(0, 300);
      worldBossState.cycle = (Number(worldBossState.cycle) || 1) + 1;
      const idx = WORLD_BOSS_ORDER.indexOf(worldBossState.bossId);
      worldBossState.bossId = WORLD_BOSS_ORDER[(idx + 1) % WORLD_BOSS_ORDER.length];
      worldBossState.hp = worldBossState.maxHp || WORLD_BOSS_MAX_HP;
      worldBossState.contributors = {};
    }
    saveWorldBoss();
    broadcastWorldBoss();
    return { worldDmg, worldDefeated, cycle: worldBossState.cycle };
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
    let pts = clampInt(raw.points, 0, 5000);
    let wins = clampInt(raw.wins, 0, 1);
    const correct = clampInt(raw.correct, 0, 200);
    const total = clampInt(raw.total, 0, 200);
    if (total >= 5 && (correct / total) < 0.45) {
      pts = Math.round(pts * 0.25);
      wins = 0;
    }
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
    if (Number(raw.level) > 0) cur.level = clampInt(raw.level, 1, 999);
    if (raw.title && typeof raw.title === 'string') {
      cur.title = String(raw.title).replace(/[\r\n\t]+/g, ' ').trim().slice(0, 28);
    }
    cur.updatedAt = Date.now();
    leaderboardState.players[key] = cur;
    leaderboardState.totalMatches = (leaderboardState.totalMatches || 0) + 1;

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
    if (Array.isArray(raw.questionStats) && raw.questionStats.length) {
      mergeQuestionStats(raw.questionStats, cls, streamCls);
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
          level: p.level || 0,
          title: p.title || '',
          accuracy: p.total > 0 ? Math.round((p.correct / p.total) * 100) : 0
        };
      })
      .sort((a, b) => (b.points - a.points) || (b.wins - a.wins) || (b.bossClears - a.bossClears))
      .slice(0, 100);

    const ps = leaderboardState.partStats || { all: {}, byClass: {} };
    const qs = leaderboardState.questionStats || {};
    const byClassAnalytics = {};
    const topMissedByClass = {};
    for (const c of ALL_CLASSES) {
      byClassAnalytics[c] = buildAnalyticsList(ps.byClass && ps.byClass[c]);
      topMissedByClass[c] = buildTopMissedList(qs, c, 10);
    }

    return {
      classes: {
        original: buildClassList(SCHOOL_CLASSES.original),
        streaming: buildClassList(SCHOOL_CLASSES.streaming)
      },
      players,
      analytics: {
        all: buildAnalyticsList(ps.all),
        byClass: byClassAnalytics,
        topMissed: buildTopMissedList(qs, 'all', 15),
        topMissedByClass,
        matrix: buildPartMatrix(ps.byClass)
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
    saveLeaderboard();
    return true;
  }

  function teacherDeletePlayer(key) {
    if (!key || typeof key !== 'string') return false;
    if (!leaderboardState.players[key]) return false;
    delete leaderboardState.players[key];
    saveLeaderboard();
    return true;
  }

  function teacherResetLeaderboard() {
    leaderboardState = { players: {}, totalMatches: 0, partStats: { all: {}, byClass: {} }, questionStats: {}, updatedAt: Date.now() };
    saveLeaderboard();
    return true;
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

  function buildStudentsReportCsv() {
    const rows = ['Username,ClassNo,OriginalClass,StreamingClass,Level,XP,Coins,LoginStreak,Matches,Wins,WinRatePct,BossClears,BestTowerFloor,CorrectAnswers,BestCombo,MistakeBankCount,TopHero,SkinsOwned,LastActive'];
    const users = Object.entries(accountsState.users || {})
      .filter(([k, u]) => k !== TEACHER_KEY && u && !u.isTeacher)
      .map(([, u]) => u)
      .sort((a, b) => (Number(b.level) || 1) - (Number(a.level) || 1) || (Number(b.xp) || 0) - (Number(a.xp) || 0));
    for (const u of users) {
      const st = u.stats || {};
      const matches = Number(st.matches) || 0;
      const wins = Number(st.wins) || 0;
      const winPct = matches > 0 ? Math.round((wins / matches) * 100) : 0;
      const mEntries = Object.entries(u.mastery || {}).filter(([, m]) => m && (m.xp > 0 || m.matches > 0));
      mEntries.sort((a, b) => (Number(b[1].xp) || 0) - (Number(a[1].xp) || 0));
      const topHero = mEntries.length ? `${mEntries[0][0].toUpperCase()} (${(mEntries[0][1].tier || 'rookie').toUpperCase()})` : 'NONE';
      const ownedSkins = (Array.isArray(u.ownedItems) ? u.ownedItems : []).filter(id => String(id).startsWith('skin_') && id !== 'skin_classic').length;
      const lastActive = u.updatedAt ? new Date(Number(u.updatedAt)).toISOString() : '';
      rows.push([
        csvCell(u.username || ''),
        csvCell(u.classNo || ''),
        csvCell(u.className || 'Junior 1A'),
        csvCell(u.streamClass || 'J1 Class 1'),
        Number(u.level) || 1,
        Number(u.xp) || 0,
        Number(u.coins) || 0,
        Number(u.loginStreak) || 1,
        matches,
        wins,
        `${winPct}%`,
        Number(st.bossClears) || 0,
        Number(st.bestTowerFloor) || 0,
        Number(st.correct) || 0,
        Number(st.bestCombo) || 0,
        Array.isArray(u.mistakes) ? u.mistakes.length : 0,
        csvCell(topHero),
        ownedSkins,
        csvCell(lastActive)
      ].join(','));
    }
    return rows.join('\r\n');
  }

  function applyAccountXp(user, addXp) {
    const xpGain = Math.max(0, Math.round(Number(addXp) || 0));
    user.xp = (Number(user.xp) || 0) + xpGain;
    user.level = Math.max(1, Number(user.level) || 1);
    let levelsGained = 0;
    let bonusCoins = 0;
    while (user.xp >= xpNeededForLevel(user.level)) {
      user.xp -= xpNeededForLevel(user.level);
      user.level += 1;
      levelsGained += 1;
      bonusCoins += levelUpBonusCoins(user.level);
    }
    user.coins = (Number(user.coins) || 0) + bonusCoins;
    return { xpGain, levelsGained, bonusCoins };
  }

  function awardFighterMastery(user, fighterId, xpGain, won) {
    const fId = String(fighterId || '').replace(/[^a-z0-9_]/gi, '').slice(0, 24);
    if (!user || !fId || xpGain <= 0) return null;
    if (!user.mastery || typeof user.mastery !== 'object') user.mastery = {};
    const cur = user.mastery[fId] || { xp: 0, wins: 0, matches: 0, tier: 'none' };
    const prevTier = getMasteryTier(cur.xp || 0);
    cur.xp = Math.min(99999, Math.max(0, Number(cur.xp) || 0) + xpGain);
    cur.matches = (Number(cur.matches) || 0) + 1;
    if (won) cur.wins = (Number(cur.wins) || 0) + 1;
    const newTier = getMasteryTier(cur.xp);
    cur.tier = newTier;
    let tierUpBonusCoins = 0;
    if (prevTier !== newTier) {
      const order = ['none', 'bronze', 'silver', 'gold', 'mythic'];
      const pIdx = order.indexOf(prevTier);
      const nIdx = order.indexOf(newTier);
      if (nIdx > pIdx) {
        const tierDef = MASTERY_TIERS.find(t => t.id === newTier);
        if (tierDef && tierDef.bonusCoins > 0) tierUpBonusCoins = tierDef.bonusCoins;
      }
    }
    if (tierUpBonusCoins > 0) user.coins = (user.coins || 0) + tierUpBonusCoins;
    user.mastery[fId] = cur;
    return {
      fighterId: fId,
      xpGain,
      totalXp: cur.xp,
      prevTier,
      newTier,
      tierUpBonusCoins
    };
  }

  function ensureUserStudio(user) {
    const today = getSchoolDateStr(0);
    if (!user.studio || typeof user.studio !== 'object') {
      user.studio = {
        theme: 'sakura',
        treats: 4,
        ribbons: 3,
        petBonds: { bp_capybara: { lv: 1, xp: 0, happy: 100, lastFed: 0 } },
        unlockedAccessories: STUDIO_STARTER_ITEMS.slice(),
        outfit: {
          heroId: 'hana',
          outfitId: 'casual',
          petId: 'bp_capybara',
          bgId: 'bg_sakura_boutique',
          headId: 'acc_ribbon',
          fxId: 'fx_sakura',
          propId: 'prop_boba'
        },
        runwayRuns: 0,
        bestRunwayScore: 0,
        heartsReceived: 0,
        dailyStudioQuizzes: 0,
        dailyStudioDate: today,
        dailyHeartBonus: 0,
        dailyVoteTreat: 0,
        votedLooks: {}
      };
    }
    const st = user.studio;
    if (!STUDIO_THEMES.includes(st.theme)) st.theme = 'sakura';
    st.treats = Math.max(0, Math.min(9999, Math.round(Number(st.treats) || 0)));
    st.ribbons = Math.max(0, Math.min(9999, Math.round(Number(st.ribbons) || 0)));
    if (!st.petBonds || typeof st.petBonds !== 'object') st.petBonds = {};
    if (!st.petBonds.bp_capybara) st.petBonds.bp_capybara = { lv: 1, xp: 0, happy: 100, lastFed: 0 };
    if (!Array.isArray(st.unlockedAccessories)) st.unlockedAccessories = STUDIO_STARTER_ITEMS.slice();
    STUDIO_STARTER_ITEMS.forEach(id => {
      if (!st.unlockedAccessories.includes(id)) st.unlockedAccessories.push(id);
    });
    if (!st.outfit || typeof st.outfit !== 'object') st.outfit = {};
    const o = st.outfit;
    if (!STUDIO_MUSE_IDS.includes(o.heroId)) o.heroId = 'hana';
    if (!STUDIO_OUTFIT_MODES.includes(o.outfitId)) o.outfitId = 'casual';
    if (o.outfitId === 'couture' && !st.unlockedAccessories.includes('couture_' + o.heroId)) o.outfitId = 'casual';
    if (!STUDIO_PET_IDS.includes(o.petId)) o.petId = 'bp_capybara';
    if (!STUDIO_ALL_ITEM_IDS.has(o.bgId)) o.bgId = 'bg_sakura_boutique';
    if (!STUDIO_ALL_ITEM_IDS.has(o.headId)) o.headId = 'acc_ribbon';
    if (!STUDIO_ALL_ITEM_IDS.has(o.fxId)) o.fxId = 'fx_sakura';
    if (!STUDIO_ALL_ITEM_IDS.has(o.propId)) o.propId = 'prop_boba';
    st.runwayRuns = Math.max(0, Math.round(Number(st.runwayRuns) || 0));
    st.bestRunwayScore = Math.max(0, Math.round(Number(st.bestRunwayScore) || 0));
    st.heartsReceived = Math.max(0, Math.round(Number(st.heartsReceived) || 0));
    if (!st.votedLooks || typeof st.votedLooks !== 'object') st.votedLooks = {};
    if (st.dailyStudioDate !== today) {
      st.dailyStudioDate = today;
      st.dailyStudioQuizzes = 0;
      st.dailyHeartBonus = 0;
      st.dailyVoteTreat = 0;
    } else {
      st.dailyStudioQuizzes = Math.max(0, Math.round(Number(st.dailyStudioQuizzes) || 0));
      st.dailyHeartBonus = Math.max(0, Math.round(Number(st.dailyHeartBonus) || 0));
      st.dailyVoteTreat = Math.max(0, Math.round(Number(st.dailyVoteTreat) || 0));
    }
    return st;
  }

  function ensureLookbookState() {
    if (!Array.isArray(accountsState.lookbook)) accountsState.lookbook = [];
    return accountsState.lookbook;
  }

  function broadcastLookbook() {
    ensureLookbookState();
    const payload = { t: 'studio_lookbook', looks: accountsState.lookbook.slice(0, 60) };
    for (const c of clients) {
      if (c && !c.closed) sendJson(c, payload);
    }
  }

  function ensureDailyState(user) {
    const today = getSchoolDateStr(0);
    const yesterday = getSchoolDateStr(-1);
    if (user.lastLoginDate !== today) {
      if (user.dailyClaimedDate === yesterday) {
        user.loginStreak = (Number(user.loginStreak) || 0) >= 7 ? 1 : (Number(user.loginStreak) || 0) + 1;
      } else if (user.dailyClaimedDate !== today) {
        if (user.lastLoginDate !== yesterday) {
          user.loginStreak = Math.max(1, user.dailyClaimedDate ? 1 : (Number(user.loginStreak) || 1));
        }
      }
      user.lastLoginDate = today;
    }
    user.loginStreak = Math.max(1, Math.min(7, Number(user.loginStreak) || 1));
    if (user.missionsDate !== today || !user.missions || typeof user.missions !== 'object') {
      user.missionsDate = today;
      user.dailyMatchesCount = 0;
      user.dailyCoinsEarned = 0;
      user.dailyXpEarned = 0;
      user.dailyPassXpEarned = 0;
      user.dailyMasteryXpEarned = 0;
      user.dailyRevengeCoinsEarned = 0;
      user.missions = {};
      DAILY_MISSIONS.forEach(m => {
        user.missions[m.id] = { progress: 0, claimed: false };
      });
    } else {
      user.dailyMatchesCount = Math.max(0, Number(user.dailyMatchesCount) || 0);
      DAILY_MISSIONS.forEach(m => {
        if (!user.missions[m.id]) user.missions[m.id] = { progress: 0, claimed: false };
      });
      user.dailyCoinsEarned = Math.max(0, Number(user.dailyCoinsEarned) || 0);
      user.dailyXpEarned = Math.max(0, Number(user.dailyXpEarned) || 0);
      user.dailyPassXpEarned = Math.max(0, Number(user.dailyPassXpEarned) || 0);
      user.dailyMasteryXpEarned = Math.max(0, Number(user.dailyMasteryXpEarned) || 0);
      user.dailyRevengeCoinsEarned = Math.max(0, Number(user.dailyRevengeCoinsEarned) || 0);
      DAILY_MISSIONS.forEach(m => {
        if (!user.missions[m.id]) user.missions[m.id] = { progress: 0, claimed: false };
      });
    }
    if (!Array.isArray(user.ownedItems)) user.ownedItems = ['aura_none', 'title_rookie', 'skin_classic', 'pet_none', 'fin_classic', 'frame_none'];
    ['aura_none', 'title_rookie', 'skin_classic', 'pet_none', 'fin_classic', 'frame_none'].forEach(defId => {
      if (!user.ownedItems.includes(defId)) user.ownedItems.push(defId);
    });
    if (!Array.isArray(user.badges)) user.badges = [];
    if (!Array.isArray(user.mistakes)) user.mistakes = [];
    if (!user.mastery || typeof user.mastery !== 'object') user.mastery = {};
    if (!user.equippedAura) user.equippedAura = 'aura_none';
    if (!user.equippedTitle) user.equippedTitle = 'title_rookie';
    if (!user.equippedSkin) user.equippedSkin = 'skin_classic';
    if (!user.equippedPet) user.equippedPet = 'pet_none';
    if (!user.equippedFinisher) user.equippedFinisher = 'fin_classic';
    if (!user.equippedFrame) user.equippedFrame = 'frame_none';
    const weekStr = getSchoolWeekStr();
    if (user.passWeek !== weekStr) {
      user.passWeek = weekStr;
      user.passXp = 0;
      user.passClaimed = [];
    } else {
      user.passXp = Math.max(0, Number(user.passXp) || 0);
      if (!Array.isArray(user.passClaimed)) user.passClaimed = [];
    }
    return today;
  }

  function isTeacherUsername(rawName) {
    const key = String(rawName || '').trim().toLowerCase();
    return Boolean(key && (key === TEACHER_USER.toLowerCase() || key === 'teacher' || key === 'reneteacher'));
  }

  function ensureTeacherAccount() {
    const today = getSchoolDateStr(0);
    const prev = accountsState.users[TEACHER_KEY];
    const allItemIds = SHOP_ITEMS.map(x => x.id);
    const allBadges = ['first_win', 'perfect_sprint', 'boss_slayer', 'combo_king', 'streak_3', 'streak_7', 'mistake_crusher', 'world_boss_hero'];
    const user = prev || {
      username: TEACHER_USER,
      role: 'teacher',
      isTeacher: true,
      classNo: '',
      className: 'Junior 1A',
      streamClass: 'J1 Class 1',
      level: 99,
      xp: 0,
      coins: 9999,
      loginStreak: 7,
      lastLoginDate: today,
      dailyClaimedDate: today,
      missionsDate: today,
      missions: {},
      ownedItems: allItemIds.slice(),
      equippedAura: 'aura_dragon',
      equippedTitle: 'title_teacher',
      equippedSkin: 'skin_classic',
      equippedSkins: {},
      equippedPet: 'pet_dragon',
      equippedFinisher: 'fin_legend',
      badges: allBadges.slice(),
      stats: { matches: 0, wins: 0, bossClears: 0, correct: 0, bestCombo: 0 },
      createdAt: Date.now()
    };
    user.username = TEACHER_USER;
    user.role = 'teacher';
    user.isTeacher = true;
    user.level = 99;
    user.coins = Math.max(9999, Number(user.coins) || 9999);
    user.loginStreak = 7;
    user.lastLoginDate = today;
    user.dailyClaimedDate = today;
    user.ownedItems = allItemIds.slice();
    user.badges = allBadges.slice();
    if (!user.equippedAura || !allItemIds.includes(user.equippedAura)) user.equippedAura = 'aura_dragon';
    if (!user.equippedTitle || !allItemIds.includes(user.equippedTitle)) user.equippedTitle = 'title_teacher';
    if (!user.equippedSkins || typeof user.equippedSkins !== 'object') user.equippedSkins = {};
    if (!user.equippedSkin || !allItemIds.includes(user.equippedSkin)) user.equippedSkin = 'skin_classic';
    if (!user.equippedPet || !allItemIds.includes(user.equippedPet)) user.equippedPet = 'pet_dragon';
    if (!user.equippedFinisher || !allItemIds.includes(user.equippedFinisher)) user.equippedFinisher = 'fin_legend';
    ensureDailyState(user);
    accountsState.users[TEACHER_KEY] = user;
    return user;
  }

  function grantTeacherSessionToClient(client) {
    if (!client) return '';
    client.isTeacher = true;
    client.teacherToken = issueTeacherToken();
    notifyClientChanged(client);
    return client.teacherToken;
  }

  function buildTeacherAccountsPayload() {
    return Object.entries(accountsState.users || {})
      .filter(([k, u]) => k !== TEACHER_KEY && u && u.role !== 'teacher')
      .map(([userKey, u]) => {
        const resolved = resolvePlayerClasses(u);
        return {
          userKey,
          username: u.username,
          classNo: sanitizeClassNo(u.classNo),
          className: resolved.orig,
          streamClass: resolved.stream,
          level: Math.max(1, Number(u.level) || 1),
          coins: Math.max(0, Number(u.coins) || 0),
          loginStreak: Math.max(1, Math.min(7, Number(u.loginStreak) || 1)),
          matches: (u.stats && u.stats.matches) || 0,
          wins: (u.stats && u.stats.wins) || 0,
          bossClears: (u.stats && u.stats.bossClears) || 0,
          createdAt: Number(u.createdAt) || 0
        };
      })
      .sort((a, b) =>
        a.className.localeCompare(b.className) ||
        ((Number(a.classNo) || 999) - (Number(b.classNo) || 999)) ||
        String(a.username || '').localeCompare(String(b.username || ''))
      );
  }

  function ensureUserStory(user) {
    if (!user || typeof user !== 'object') return user;
    if (user.role === 'teacher') {
      const allCh = Array.from({ length: STORY_MAX_CHAPTER }, (_, i) => i + 1);
      user.storyProgress = {
        maxUnlockedChapter: STORY_MAX_CHAPTER,
        clearedChapters: allCh,
        totalStoryClears: Math.max(STORY_MAX_CHAPTER, Number(user.storyProgress && user.storyProgress.totalStoryClears) || STORY_MAX_CHAPTER)
      };
      return user;
    }
    if (user.role === 'guest') {
      const curG = (user.storyProgress && typeof user.storyProgress === 'object') ? user.storyProgress : {};
      const clearedG = Array.isArray(curG.clearedChapters)
        ? Array.from(new Set(curG.clearedChapters.map(n => clampInt(n, 1, STORY_MAX_CHAPTER)).filter(n => n >= 1 && n <= STORY_MAX_CHAPTER))).sort((a, b) => a - b)
        : [];
      user.storyProgress = {
        maxUnlockedChapter: STORY_MAX_CHAPTER,
        clearedChapters: clearedG,
        totalStoryClears: Math.max(clearedG.length, Number(curG.totalStoryClears) || 0)
      };
      return user;
    }
    const legacyClears = Math.max(0, Number(user.stats && user.stats.bossClears) || 0);
    const cur = (user.storyProgress && typeof user.storyProgress === 'object') ? user.storyProgress : {};
    const cleared = Array.isArray(cur.clearedChapters)
      ? Array.from(new Set(cur.clearedChapters.map(n => clampInt(n, 1, STORY_MAX_CHAPTER)).filter(n => n >= 1 && n <= STORY_MAX_CHAPTER))).sort((a, b) => a - b)
      : [];
    const isLegacyUnmigrated = !(user.storyProgress && typeof user.storyProgress === 'object' && Array.isArray(user.storyProgress.clearedChapters));
    if (isLegacyUnmigrated && cleared.length === 0 && legacyClears > 0) {
      const creditCount = Math.min(4, legacyClears);
      for (let ch = 1; ch <= creditCount; ch++) cleared.push(ch);
    }
    const highestCleared = cleared.length ? Math.max(...cleared) : 0;
    const maxUnlocked = Math.min(STORY_MAX_CHAPTER, Math.max(1, Number(cur.maxUnlockedChapter) || 1, highestCleared + 1));
    user.storyProgress = {
      maxUnlockedChapter: maxUnlocked,
      clearedChapters: cleared,
      totalStoryClears: Math.max(cleared.length, Number(cur.totalStoryClears) || 0)
    };
    return user;
  }

  function serializeAccount(user) {
    if (!user) return null;
    const today = ensureDailyState(user);
    ensureUserStory(user);
    const isTeacher = user.role === 'teacher';
    const isGuest = user.role === 'guest';
    if (isTeacher || isGuest) {
      const allIds = SHOP_ITEMS.map(x => x.id);
      allIds.forEach(id => {
        if (!user.ownedItems.includes(id)) user.ownedItems.push(id);
      });
    }
    const titleObj = SHOP_ITEMS.find(x => x.id === user.equippedTitle);
    return {
      username: user.username,
      role: isTeacher ? 'teacher' : (isGuest ? 'guest' : 'student'),
      isTeacher,
      isGuest,
      guestDemoCode: isTeacher ? GUEST_DEMO_CODE : undefined,
      classNo: (isTeacher || isGuest) ? '' : (user.classNo || ''),
      className: isGuest ? 'Visitor Demo' : (user.className || 'Junior 1A'),
      streamClass: isGuest ? 'Sandbox' : (user.streamClass || 'J1 Class 1'),
      level: user.level || 1,
      xp: user.xp || 0,
      xpNext: xpNeededForLevel(user.level || 1),
      coins: user.coins || 0,
      loginStreak: user.loginStreak || 1,
      dailyMatchesCount: Math.max(0, Number(user.dailyMatchesCount) || 0),
      dailyCoinsEarned: Math.max(0, Number(user.dailyCoinsEarned) || 0),
      dailyCoinCap: DAILY_MATCH_COIN_CAP,
      dailyPassXpEarned: Math.max(0, Number(user.dailyPassXpEarned) || 0),
      dailyPassCap: DAILY_PASS_XP_CAP,
      dailyClaimedDate: (isTeacher || isGuest) ? today : (user.dailyClaimedDate || ''),
      canClaimDaily: (isTeacher || isGuest) ? false : (user.dailyClaimedDate !== today),
      today,
      missions: user.missions,
      ownedItems: user.ownedItems.slice(),
      equippedAura: user.equippedAura || 'aura_none',
      equippedTitle: user.equippedTitle || (isTeacher ? 'title_teacher' : 'title_rookie'),
      equippedSkin: user.equippedSkin || 'skin_classic',
      equippedSkins: (user.equippedSkins && typeof user.equippedSkins === 'object') ? { ...user.equippedSkins } : {},
      equippedPet: user.equippedPet || 'pet_none',
      equippedFinisher: user.equippedFinisher || 'fin_classic',
      equippedFrame: user.equippedFrame || 'frame_none',
      passWeek: user.passWeek || getSchoolWeekStr(),
      passXp: Math.max(0, Number(user.passXp) || 0),
      passClaimed: Array.isArray(user.passClaimed) ? user.passClaimed.slice() : [],
      titleName: titleObj ? titleObj.name : (isTeacher ? 'Master Teacher' : isGuest ? 'Visitor Demo' : 'Grammar Rookie'),
      badges: user.badges.slice(),
      mistakes: Array.isArray(user.mistakes) ? user.mistakes.slice(0, 40) : [],
      mistakeCount: Array.isArray(user.mistakes) ? user.mistakes.length : 0,
      mastery: (user.mastery && typeof user.mastery === 'object') ? user.mastery : {},
      heroQuizzes: (user.heroQuizzes && typeof user.heroQuizzes === 'object') ? user.heroQuizzes : {},
      storyProgress: ensureUserStory(user).storyProgress,
      studio: ensureUserStudio(user),
      stats: user.stats || { matches: 0, wins: 0, bossClears: 0, correct: 0, bestCombo: 0 }
    };
  }

  function ensureVouchersState() {
    if (!Array.isArray(accountsState.vouchers) || !accountsState.vouchers.length) {
      accountsState.vouchers = DEFAULT_VOUCHERS.map(v => ({ ...v }));
    }
    if (!Array.isArray(accountsState.redemptions)) accountsState.redemptions = [];
  }

  function getStudentRedemptions(userKey) {
    ensureVouchersState();
    return accountsState.redemptions.filter(r => r && r.userKey === userKey).slice(0, 40);
  }

  function broadcastVouchersToStudents() {
    ensureVouchersState();
    for (const c of clients) {
      const myRedemptions = c.accountKey ? getStudentRedemptions(c.accountKey) : [];
      sendJson(c, { t: 'vouchers_state', vouchers: accountsState.vouchers, myRedemptions });
    }
  }

  function pushTeacherVouchersToAdmins() {
    ensureVouchersState();
    for (const c of clients) {
      if (c.isTeacher && isValidTeacherToken(c.teacherToken)) {
        sendJson(c, { t: 'teacher_vouchers', vouchers: accountsState.vouchers, redemptions: accountsState.redemptions.slice(0, 120) });
      }
    }
  }

  function canonicalVaultPayload(u, ts, version = 2) {
    const ver = version === 1 ? 1 : 2;
    const body = {
      username: String(u.username || ''),
      salt: String(u.salt || ''),
      pinHash: String(u.pinHash || ''),
      classNo: sanitizeClassNo(u.classNo),
      className: String(u.className || 'Junior 1A'),
      streamClass: String(u.streamClass || 'J1 Class 1'),
      level: Math.max(1, Number(u.level) || 1),
      xp: Math.max(0, Number(u.xp) || 0),
      coins: Math.max(0, Number(u.coins) || 0),
      loginStreak: Math.max(1, Number(u.loginStreak) || 1),
      lastLoginDate: String(u.lastLoginDate || ''),
      dailyClaimedDate: String(u.dailyClaimedDate || ''),
      dailyMatchesCount: Math.max(0, Number(u.dailyMatchesCount) || 0),
      missionsDate: String(u.missionsDate || ''),
      missions: (u.missions && typeof u.missions === 'object') ? u.missions : {},
      ownedItems: Array.isArray(u.ownedItems) ? u.ownedItems.slice() : ['aura_none', 'title_rookie', 'skin_classic', 'pet_none', 'fin_classic'],
      equippedAura: String(u.equippedAura || 'aura_none'),
      equippedTitle: String(u.equippedTitle || 'title_rookie'),
      equippedSkin: String(u.equippedSkin || 'skin_classic'),
      equippedSkins: (u.equippedSkins && typeof u.equippedSkins === 'object') ? { ...u.equippedSkins } : {},
      equippedPet: String(u.equippedPet || 'pet_none'),
      equippedFinisher: String(u.equippedFinisher || 'fin_classic'),
      badges: Array.isArray(u.badges) ? u.badges.slice() : []
    };
    if (ver === 2) {
      body.mistakes = Array.isArray(u.mistakes) ? u.mistakes.slice(0, 40) : [];
      body.mastery = (u.mastery && typeof u.mastery === 'object') ? u.mastery : {};
    }
    body.stats = (u.stats && typeof u.stats === 'object') ? u.stats : { matches: 0, wins: 0, bossClears: 0, correct: 0, bestCombo: 0 };
    body.createdAt = Number(u.createdAt) || Date.now();
    return {
      v: ver,
      u: body,
      ts: Number(ts) || Date.now()
    };
  }

  function buildAccountVault(user) {
    if (!user || user.role === 'teacher' || user.role === 'guest') return null;
    const payload = canonicalVaultPayload(user, Date.now(), 2);
    const sig = crypto.createHmac('sha256', VAULT_SECRET).update(JSON.stringify(payload)).digest('hex');
    return { ...payload, sig };
  }

  function verifyAccountVault(vault) {
    if (!vault || typeof vault !== 'object' || (vault.v !== 1 && vault.v !== 2) || !vault.u || typeof vault.u !== 'object' || typeof vault.sig !== 'string') {
      return false;
    }
    const payload = canonicalVaultPayload(vault.u, vault.ts, vault.v);
    const expected = crypto.createHmac('sha256', VAULT_SECRET).update(JSON.stringify(payload)).digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(vault.sig, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  function pruneAccountSessions() {
    const now = Date.now();
    for (const [tok, sess] of Object.entries(accountsState.sessions || {})) {
      if (!sess || (sess.exp || 0) <= now) delete accountsState.sessions[tok];
    }
  }

  function issueAccountSession(userKey) {
    pruneAccountSessions();
    const token = crypto.randomBytes(24).toString('hex');
    accountsState.sessions[token] = { userKey, exp: Date.now() + ACCOUNT_TOKEN_TTL_MS };
    return token;
  }

  function pruneGuestSessions() {
    const now = Date.now();
    for (const [tok, sess] of guestSessions.entries()) {
      if (!sess || (sess.exp || 0) <= now) guestSessions.delete(tok);
    }
  }

  function createGuestUser(rawNickname) {
    const cleaned = cleanName(rawNickname, '');
    const lower = cleaned.toLowerCase();
    const safeName = (!cleaned || isTeacherUsername(lower) || isUnsafeName(cleaned))
      ? 'Guest_' + String(Math.floor(1000 + Math.random() * 9000))
      : cleaned;
    const user = {
      username: safeName,
      role: 'guest',
      isGuest: true,
      classNo: '',
      className: 'Visitor Demo',
      streamClass: 'Sandbox',
      level: 10,
      xp: 0,
      coins: 2500,
      loginStreak: 1,
      ownedItems: SHOP_ITEMS.map(x => x.id),
      equippedAura: 'aura_none',
      equippedTitle: 'title_rookie',
      equippedSkin: 'skin_classic',
      equippedSkins: {},
      equippedPet: 'pet_none',
      equippedFinisher: 'fin_classic',
      equippedFrame: 'frame_hextech',
      badges: [],
      mistakes: [],
      mastery: {},
      heroQuizzes: {},
      storyProgress: { maxUnlockedChapter: STORY_MAX_CHAPTER, clearedChapters: [], totalStoryClears: 0 },
      stats: { matches: 0, wins: 0, bossClears: 0, bestTowerFloor: 0, correct: 0, bestCombo: 0 }
    };
    ensureDailyState(user);
    return user;
  }

  function getAuthenticatedUser(msg, client) {
    const tok = String((msg && msg.token) || (client && client.accountToken) || '').trim();
    if (!tok) return null;
    pruneAccountSessions();
    const sess = accountsState.sessions[tok];
    if (sess && sess.userKey) {
      const user = accountsState.users[sess.userKey];
      if (user) {
        if (client) {
          const changed = client.accountToken !== tok || client.accountKey !== sess.userKey || client.isGuest !== false;
          client.accountToken = tok;
          client.accountKey = sess.userKey;
          client.accountName = user.username || client.accountName;
          client.isGuest = false;
          if (changed) notifyClientChanged(client);
        }
        return user;
      }
    }
    pruneGuestSessions();
    const gs = guestSessions.get(tok);
    if (gs && gs.user) {
      if (client) {
        const changed = client.accountToken !== tok || client.accountKey !== gs.key || client.isGuest !== true;
        client.accountToken = tok;
        client.accountKey = gs.key;
        client.accountName = gs.user.username || client.accountName;
        client.isGuest = true;
        if (changed) notifyClientChanged(client);
      }
      return gs.user;
    }
    return null;
  }

  function ensureUserSocial(user) {
    if (!user || typeof user !== 'object') return user;
    if (!Array.isArray(user.friends)) user.friends = [];
    if (!Array.isArray(user.friendRequestsIn)) user.friendRequestsIn = [];
    if (!Array.isArray(user.friendRequestsOut)) user.friendRequestsOut = [];
    return user;
  }

  function getUserTitleName(user) {
    if (!user) return 'Grammar Rookie';
    const titleObj = SHOP_ITEMS.find(x => x.id === user.equippedTitle);
    return titleObj ? titleObj.name : (user.role === 'teacher' ? 'Master Teacher' : 'Grammar Rookie');
  }

  function getUserPresence(userKey) {
    if (!userKey) return { status: 'offline', roomCode: '' };
    let status = 'offline';
    let roomCode = '';
    for (const c of clients) {
      if (!c || c.closed || c.accountKey !== userKey) continue;
      if (c.roomCode) {
        const rm = rooms.get(c.roomCode);
        if (rm && rm.host && rm.guest) {
          return { status: 'in_battle', roomCode: c.roomCode };
        }
        if (status !== 'in_battle') {
          status = 'in_lobby';
          roomCode = c.roomCode;
        }
      } else if (status === 'offline') {
        status = 'online';
      }
    }
    return { status, roomCode };
  }

  function formatFriendCard(userKey, user) {
    if (!user) return null;
    const resolved = resolvePlayerClasses(user);
    const pres = getUserPresence(userKey);
    return {
      key: userKey,
      username: user.username,
      role: user.role === 'teacher' ? 'teacher' : 'student',
      classNo: user.role === 'teacher' ? '' : sanitizeClassNo(user.classNo),
      className: user.role === 'teacher' ? 'Staff' : resolved.orig,
      streamClass: user.role === 'teacher' ? 'Teacher' : resolved.stream,
      level: Math.max(1, Number(user.level) || 1),
      titleName: getUserTitleName(user),
      status: pres.status,
      roomCode: pres.roomCode
    };
  }

  function buildFriendsPayload(userKey) {
    const user = userKey ? accountsState.users[userKey] : null;
    if (!user) return { friends: [], incoming: [], outgoing: [], onlineCount: 0, pendingCount: 0 };
    ensureUserSocial(user);
    const friends = [];
    for (const fk of user.friends) {
      const fu = accountsState.users[fk];
      if (!fu || fk === userKey) continue;
      const card = formatFriendCard(fk, fu);
      if (card) friends.push(card);
    }
    friends.sort((a, b) =>
      (PRESENCE_RANK[a.status] - PRESENCE_RANK[b.status]) ||
      (b.level - a.level) ||
      String(a.username || '').localeCompare(String(b.username || ''))
    );
    const incoming = [];
    for (const req of user.friendRequestsIn) {
      if (!req || !req.fromKey) continue;
      const fu = accountsState.users[req.fromKey];
      if (!fu) continue;
      const card = formatFriendCard(req.fromKey, fu);
      if (card) incoming.push({ ...card, createdAt: Number(req.createdAt) || 0 });
    }
    const outgoing = [];
    for (const req of user.friendRequestsOut) {
      if (!req || !req.toKey) continue;
      const fu = accountsState.users[req.toKey];
      if (!fu) continue;
      const card = formatFriendCard(req.toKey, fu);
      if (card) outgoing.push({ ...card, createdAt: Number(req.createdAt) || 0 });
    }
    const onlineCount = friends.filter(f => f.status !== 'offline').length;
    return {
      friends,
      incoming,
      outgoing,
      onlineCount,
      pendingCount: incoming.length
    };
  }

  function sendToUserSockets(userKey, payload) {
    if (!userKey) return 0;
    let count = 0;
    for (const c of clients) {
      if (c && !c.closed && c.accountKey === userKey) {
        sendJson(c, payload);
        count++;
      }
    }
    return count;
  }

  function pushFriendsState(userKey) {
    if (!userKey || !accountsState.users[userKey]) return;
    const data = buildFriendsPayload(userKey);
    sendToUserSockets(userKey, { t: 'friends_state', data });
  }

  function notifyFriendsPresence(userKey) {
    if (!userKey) return;
    const user = accountsState.users[userKey];
    if (!user) return;
    ensureUserSocial(user);
    pushFriendsState(userKey);
    for (const fk of user.friends) {
      if (fk && fk !== userKey) pushFriendsState(fk);
    }
  }

  function pruneActiveInvites() {
    const now = Date.now();
    for (const [id, inv] of activeInvites.entries()) {
      if (!inv || inv.expiresAt <= now || !rooms.has(inv.code)) {
        activeInvites.delete(id);
      }
    }
  }

  function broadcastStats() {
    broadcastJson({ t: 'stats', online: clients.size });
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

  function makeReconnectToken() {
    return crypto.randomBytes(12).toString('hex');
  }

  function queuePendingRelay(room, targetSide, data) {
    if (!room || !data) return;
    if (!room.pendingFor) room.pendingFor = { 0: [], 1: [] };
    const list = room.pendingFor[targetSide] || (room.pendingFor[targetSide] = []);
    if (data.ev === 'snap') {
      const filtered = list.filter(item => item && item.ev !== 'snap');
      filtered.push(data);
      room.pendingFor[targetSide] = filtered.slice(-16);
      return;
    }
    list.push(data);
    if (list.length > 16) room.pendingFor[targetSide] = list.slice(-16);
  }

  function detachFromRoom(client, notifyPeer = true) {
    removeFromQueue(client);
    const code = client.roomCode;
    if (!code) return;
    const room = rooms.get(code);
    client.roomCode = null;
    client.side = null;
    notifyClientChanged(client);
    if (!room) return;
    room.disconnectDeadline = 0;
    const peer = room.host === client ? room.guest : (room.guest === client ? room.host : null);
    if (room.host === client) room.host = null;
    if (room.guest === client) room.guest = null;
    if (peer && notifyPeer) {
      peer.roomCode = null;
      peer.side = null;
      notifyClientChanged(peer);
      sendJson(peer, { t: 'peer_left', code });
    }
    rooms.delete(code);
    saveRuntimeSessions();
    broadcastOpenRooms();
    if (client.accountKey) notifyFriendsPresence(client.accountKey);
    if (peer && peer.accountKey) notifyFriendsPresence(peer.accountKey);
  }

  function holdRoomSeat(client) {
    removeFromQueue(client);
    const code = client.roomCode;
    if (!code) return;
    const room = rooms.get(code);
    const droppedSide = client.side;
    if (!room) {
      client.roomCode = null;
      client.side = null;
      notifyClientChanged(client);
      return;
    }
    if (!room.hostToken || !room.guestToken) {
      detachFromRoom(client, true);
      return;
    }
    client.roomCode = null;
    client.side = null;
    notifyClientChanged(client);
    const droppedKey = client.accountKey;
    if (room.host === client) {
      room.host = null;
      room.hostDisconnectedAt = Date.now();
    } else if (room.guest === client) {
      room.guest = null;
      room.guestDisconnectedAt = Date.now();
    } else {
      return;
    }
    const peer = room.host || room.guest;
    if (!peer) {
      room.disconnectDeadline = 0;
      rooms.delete(code);
      saveRuntimeSessions();
      broadcastOpenRooms();
      return;
    }
    if (droppedKey) notifyFriendsPresence(droppedKey);
    sendJson(peer, { t: 'peer_reconnecting', code, side: droppedSide === 1 ? 1 : 0, graceMs: 20000 });
    room.disconnectDeadline = Date.now() + 20000;
    saveRuntimeSessions();
    syncTimers();
  }

  function serializeBlitz(b) {
    if (!b) return null;
    const curQ = (b.qIdx >= 0 && b.questions[b.qIdx]) ? b.questions[b.qIdx] : null;
    const showAns = b.status === 'reveal' || b.status === 'ended';
    const playerArr = Array.from(b.players.values());
    const leaderboard = playerArr
      .slice()
      .sort((a, x) => x.score - a.score || x.streak - a.streak || a.name.localeCompare(x.name))
      .slice(0, 8);
    const choiceCounts = [0, 0, 0, 0];
    let answeredCount = 0;
    playerArr.forEach(p => {
      if (p.answered) {
        answeredCount++;
        if (p.lastChoice >= 0 && p.lastChoice < 4) choiceCounts[p.lastChoice]++;
      }
    });
    return {
      id: b.id,
      status: b.status,
      deckName: b.deckName,
      totalQ: b.questions.length,
      qIdx: b.qIdx,
      qDurationMs: b.qDurationMs,
      qStartedAt: b.qStartedAt,
      playerCount: playerArr.length,
      answeredCount,
      roster: playerArr.slice(0, 28).map(p => ({ key: p.key, name: p.name, className: p.className, score: p.score, streak: p.streak, answered: p.answered })),
      leaderboard,
      choiceCounts: showAns ? choiceCounts : [0, 0, 0, 0],
      question: curQ ? {
        prompt: curQ.prompt,
        unit: curQ.unit || '',
        part: curQ.part || '',
        choices: curQ.choices.slice(0, 4),
        answer: showAns ? curQ.answer : -1,
        ruleHint: showAns ? (curQ.ruleHint || '') : ''
      } : null
    };
  }

  function broadcastBlitz() {
    const payload = serializeBlitz(liveBlitz);
    for (const c of clients) sendJson(c, { t: 'blitz_state', blitz: payload });
  }

  function triggerReveal(b) {
    if (!b || b.status !== 'question') return;
    b.revealDeadline = 0;
    b.status = 'reveal';
    saveRuntimeSessions();
    broadcastBlitz();
  }

  function processTimers(now = Date.now()) {
    if (lbNextBroadcastAt && now >= lbNextBroadcastAt) {
      sendLeaderboardBroadcastNow(false);
    }

    if (liveBlitz && liveBlitz.status === 'question' && liveBlitz.revealDeadline && now >= liveBlitz.revealDeadline) {
      triggerReveal(liveBlitz);
    }

    let roomsChanged = false;
    for (const [code, liveRoom] of rooms.entries()) {
      if (!liveRoom || !liveRoom.disconnectDeadline || now < liveRoom.disconnectDeadline) continue;
      liveRoom.disconnectDeadline = 0;
      if (liveRoom.host && liveRoom.guest) continue;
      const survivor = liveRoom.host || liveRoom.guest;
      if (survivor) {
        survivor.roomCode = null;
        survivor.side = null;
        notifyClientChanged(survivor);
        sendJson(survivor, { t: 'peer_left', code });
      }
      rooms.delete(code);
      roomsChanged = true;
      if (survivor && survivor.accountKey) notifyFriendsPresence(survivor.accountKey);
    }
    if (roomsChanged) {
      saveRuntimeSessions();
      broadcastOpenRooms();
    }
    return syncTimers();
  }

  function onConnect(client) {
    clients.add(client);
    sendJson(client, { t: 'welcome', online: clients.size });
    sendJson(client, { t: 'open_rooms', rooms: getOpenRoomsPayload() });
    if (classroomFocus) {
      sendJson(client, { t: 'class_focus', focus: classroomFocus });
    }
    if (liveBlitz && liveBlitz.status !== 'ended') {
      sendJson(client, { t: 'blitz_state', blitz: serializeBlitz(liveBlitz) });
    }
    broadcastStats();
  }

  function rehydrateClient(client) {
    if (!client) return;
    clients.add(client);
    if (client.roomCode) {
      const rm = rooms.get(client.roomCode);
      if (rm) {
        if (client.side === 0) rm.host = client;
        else if (client.side === 1) rm.guest = client;
      }
    }
  }

  function buildPadSlotsPayload(session) {
    return [0, 1].map(side => {
      const p = session.pads[side];
      return p ? { connected: true, name: p.playerName || `P${side + 1}` } : { connected: false, name: '' };
    });
  }

  function makePadCode() {
    let code = makeRoomCode();
    let tries = 0;
    while ((padSessions.has(code) || rooms.has(code)) && tries < 30) {
      code = makeRoomCode();
      tries++;
    }
    return code;
  }

  function notifyPadSessionSlots(session) {
    if (!session) return;
    const payload = { t: 'pad_slot_update', code: session.code, slots: buildPadSlotsPayload(session) };
    if (session.host && !session.host.closed) sendJson(session.host, payload);
    for (let s = 0; s < 2; s++) {
      const p = session.pads[s];
      if (p && !p.closed) sendJson(p, { ...payload, yourSide: s });
    }
  }

  function detachFromPad(client, notify = true) {
    if (!client || !client.padCode) return;
    const code = client.padCode;
    const role = client.padRole;
    const side = client.padSide;
    client.padCode = null;
    client.padRole = null;
    client.padSide = null;
    const session = padSessions.get(code);
    if (!session) return;
    if (role === 'host' && session.host === client) {
      session.host = null;
      padSessions.delete(code);
      if (notify) {
        for (let s = 0; s < 2; s++) {
          const p = session.pads[s];
          if (p) {
            p.padCode = null; p.padRole = null; p.padSide = null;
            if (!p.closed) sendJson(p, { t: 'pad_host_closed', code });
          }
        }
      }
    } else if (role === 'pad' && (side === 0 || side === 1) && session.pads[side] === client) {
      session.pads[side] = null;
      if (notify) {
        // Release held inputs automatically on phone disconnect!
        if (session.host && !session.host.closed) {
          sendJson(session.host, { t: 'pad_input', side, kind: 'release_all' });
        }
        notifyPadSessionSlots(session);
      }
    }
  }

  function onDisconnect(client) {
    if (!client || client.closed) return;
    client.closed = true;
    const prevKey = client.accountKey;
    clients.delete(client);
    holdRoomSeat(client);
    detachFromPad(client, true);
    if (prevKey) notifyFriendsPresence(prevKey);
    broadcastStats();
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
      sendJson(client, { t: 'pong', ts: Number(msg.ts) || 0, online: clients.size });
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

    if (msg.t === 'auth_register') {
      const rawName = String(msg.username || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (!rawName || rawName.length < 2 || rawName.length > 20 || !/[a-z0-9]/i.test(rawName) || isUnsafeName(rawName)) {
        sendJson(client, { t: 'auth_err', message: 'Please enter a classroom-safe username (2–20 chars).' });
        return;
      }
      const pin = String(msg.pin || '').trim();
      if (pin.length < 4 || pin.length > 16) {
        sendJson(client, { t: 'auth_err', message: 'PIN must be 4–16 characters.' });
        return;
      }
      const userKey = rawName.toLowerCase();
      if (RESERVED_TEACHER_NAMES.has(userKey)) {
        sendJson(client, { t: 'auth_err', message: 'That username is reserved for the Teacher Account.' });
        return;
      }
      if (accountsState.users[userKey]) {
        sendJson(client, { t: 'auth_err', message: `Account "${rawName}" already exists — switch to Login!` });
        return;
      }
      const classNo = sanitizeClassNo(msg.classNo);
      if (!classNo) {
        sendJson(client, { t: 'auth_err', message: 'Please enter your Class Number (1–38).' });
        return;
      }
      const { orig: cls, stream: streamCls } = resolvePlayerClasses(msg);
      const { salt, hash } = hashAccountPin(pin);
      const today = getSchoolDateStr(0);
      const user = {
        username: rawName,
        salt,
        pinHash: hash,
        classNo,
        className: cls,
        streamClass: streamCls,
        level: 1,
        xp: 0,
        coins: 50,
        loginStreak: 1,
        lastLoginDate: today,
        dailyClaimedDate: '',
        dailyMatchesCount: 0,
        missionsDate: '',
        missions: {},
        ownedItems: ['aura_none', 'title_rookie', 'skin_classic', 'pet_none', 'fin_classic'],
        equippedAura: 'aura_none',
        equippedTitle: 'title_rookie',
        equippedSkin: 'skin_classic',
        equippedSkins: {},
        equippedPet: 'pet_none',
        equippedFinisher: 'fin_classic',
        heroQuizzes: {},
        badges: [],
        stats: { matches: 0, wins: 0, bossClears: 0, correct: 0, bestCombo: 0 },
        createdAt: Date.now()
      };
      ensureDailyState(user);
      accountsState.users[userKey] = user;
      const token = issueAccountSession(userKey);
      client.accountToken = token;
      client.accountKey = userKey;
      client.accountName = user.username;
      notifyClientChanged(client);
      saveAccounts();
      sendJson(client, { t: 'auth_ok', token, account: serializeAccount(user), vault: buildAccountVault(user), isNew: true });
      notifyFriendsPresence(userKey);
      return;
    }

    if (msg.t === 'auth_login') {
      const now = Date.now();
      if ((client.accLockUntil || 0) > now) {
        sendJson(client, { t: 'auth_err', message: 'Too many login tries — wait 20 seconds.' });
        return;
      }
      const rawName = String(msg.username || '').replace(/\s+/g, ' ').trim();
      const pin = String(msg.pin || '').trim();
      if (Boolean(msg.asTeacher) || isTeacherUsername(rawName)) {
        if (!verifyPin(pin)) {
          client.accFails = (client.accFails || 0) + 1;
          if (client.accFails >= 5) {
            client.accLockUntil = now + 20000;
            client.accFails = 0;
          }
          sendJson(client, { t: 'auth_err', message: 'Incorrect Teacher PIN.' });
          return;
        }
        client.accFails = 0;
        const tUser = ensureTeacherAccount();
        const token = issueAccountSession(TEACHER_KEY);
        client.accountToken = token;
        client.accountKey = TEACHER_KEY;
        client.accountName = tUser.username;
        client.isGuest = false;
        const teacherToken = grantTeacherSessionToClient(client);
        notifyClientChanged(client);
        saveAccounts();
        sendJson(client, { t: 'auth_ok', token, teacherToken, guestDemoCode: GUEST_DEMO_CODE, storage: getStorageMode(), account: serializeAccount(tUser), isNew: false });
        notifyFriendsPresence(TEACHER_KEY);
        return;
      }
      const userKey = rawName.toLowerCase();
      const user = accountsState.users[userKey];
      if (!user || !verifyAccountPin(pin, user)) {
        client.accFails = (client.accFails || 0) + 1;
        if (client.accFails >= 5) {
          client.accLockUntil = now + 20000;
          client.accFails = 0;
        }
        sendJson(client, { t: 'auth_err', message: 'Wrong username or PIN.' });
        return;
      }
      client.accFails = 0;
      ensureDailyState(user);
      const token = issueAccountSession(userKey);
      client.accountToken = token;
      client.accountKey = userKey;
      client.accountName = user.username;
      client.isGuest = false;
      notifyClientChanged(client);
      saveAccounts();
      sendJson(client, { t: 'auth_ok', token, account: serializeAccount(user), vault: buildAccountVault(user), isNew: false });
      notifyFriendsPresence(userKey);
      return;
    }

    if (msg.t === 'auth_guest_demo') {
      const now = Date.now();
      if ((client.accLockUntil || 0) > now) {
        sendJson(client, { t: 'auth_err', message: 'Too many demo tries — wait 20 seconds.' });
        return;
      }
      const inputCode = String(msg.code || '').trim();
      if (!GUEST_DEMO_CODE || inputCode.toLowerCase() !== GUEST_DEMO_CODE.toLowerCase()) {
        client.accFails = (client.accFails || 0) + 1;
        if (client.accFails >= 5) {
          client.accLockUntil = now + 20000;
          client.accFails = 0;
        }
        sendJson(client, { t: 'auth_err', message: 'Invalid Visitor Demo code. Ask Mr. Rene for the Friend Demo link!' });
        return;
      }
      client.accFails = 0;
      pruneGuestSessions();
      const gUser = createGuestUser(msg.nickname);
      const gTok = 'guest_' + crypto.randomBytes(18).toString('hex');
      const gKey = '__guest_' + crypto.randomBytes(8).toString('hex') + '__';
      guestSessions.set(gTok, { key: gKey, user: gUser, exp: Date.now() + GUEST_SESSION_TTL_MS });
      client.accountToken = gTok;
      client.accountKey = gKey;
      client.accountName = gUser.username;
      client.isGuest = true;
      notifyClientChanged(client);
      saveRuntimeSessions();
      sendJson(client, { t: 'auth_ok', token: gTok, account: serializeAccount(gUser), vault: null, isNew: true, isGuestDemo: true });
      return;
    }

    if (msg.t === 'auth_resume') {
      const user = getAuthenticatedUser(msg, client);
      if (!user) {
        sendJson(client, { t: 'auth_invalid' });
        return;
      }
      if (user.role === 'teacher' || client.accountKey === TEACHER_KEY) {
        const tUser = ensureTeacherAccount();
        const teacherToken = grantTeacherSessionToClient(client);
        client.accountName = tUser.username;
        notifyClientChanged(client);
        saveAccounts();
        sendJson(client, { t: 'auth_ok', token: client.accountToken, teacherToken, guestDemoCode: GUEST_DEMO_CODE, storage: getStorageMode(), account: serializeAccount(tUser), resumed: true });
        notifyFriendsPresence(TEACHER_KEY);
        return;
      }
      if (user.role === 'guest') {
        notifyClientChanged(client);
        sendJson(client, { t: 'auth_ok', token: client.accountToken, account: serializeAccount(user), vault: null, resumed: true, isGuestDemo: true });
        return;
      }
      ensureDailyState(user);
      notifyClientChanged(client);
      saveAccounts();
      sendJson(client, { t: 'auth_ok', token: client.accountToken, account: serializeAccount(user), vault: buildAccountVault(user), resumed: true });
      notifyFriendsPresence(client.accountKey);
      return;
    }

    if (msg.t === 'auth_restore_vault') {
      if (!verifyAccountVault(msg.vault)) {
        sendJson(client, { t: 'auth_invalid' });
        return;
      }
      const vu = canonicalVaultPayload(msg.vault.u, msg.vault.ts, msg.vault.v).u;
      const userKey = String(vu.username || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
      if (!userKey || userKey === TEACHER_KEY || RESERVED_TEACHER_NAMES.has(userKey) || !vu.salt || !vu.pinHash) {
        sendJson(client, { t: 'auth_invalid' });
        return;
      }
      let user = accountsState.users[userKey];
      if (!user) {
        user = vu;
        ensureDailyState(user);
        accountsState.users[userKey] = user;
      } else if (user.salt === vu.salt && user.pinHash === vu.pinHash) {
        if ((Number(vu.level) || 1) > (Number(user.level) || 1) || ((Number(vu.level) || 1) === (Number(user.level) || 1) && (Number(vu.xp) || 0) > (Number(user.xp) || 0))) {
          user.level = vu.level;
          user.xp = vu.xp;
        }
        user.coins = Math.max(Number(user.coins) || 0, Number(vu.coins) || 0);
        user.loginStreak = Math.max(Number(user.loginStreak) || 1, Number(vu.loginStreak) || 1);
        user.dailyMatchesCount = Math.max(Number(user.dailyMatchesCount) || 0, Number(vu.dailyMatchesCount) || 0);
        const itemSet = new Set([...(user.ownedItems || []), ...(vu.ownedItems || [])]);
        user.ownedItems = Array.from(itemSet);
        const badgeSet = new Set([...(user.badges || []), ...(vu.badges || [])]);
        user.badges = Array.from(badgeSet);
        if (Array.isArray(vu.mistakes) && vu.mistakes.length) {
          const curIds = new Set((user.mistakes || []).map(m => m && (m.id || m.prompt)));
          const mergedM = Array.isArray(user.mistakes) ? user.mistakes.slice() : [];
          for (const m of vu.mistakes) {
            const cleanM = sanitizeMistakeItem(m);
            if (cleanM && !curIds.has(cleanM.id || cleanM.prompt)) {
              mergedM.push(cleanM);
              curIds.add(cleanM.id || cleanM.prompt);
            }
          }
          user.mistakes = mergedM.slice(0, 40);
        }
        if (vu.mastery && typeof vu.mastery === 'object') {
          if (!user.mastery || typeof user.mastery !== 'object') user.mastery = {};
          for (const [fid, vm] of Object.entries(vu.mastery)) {
            if (!vm || typeof vm !== 'object') continue;
            const curM = user.mastery[fid] || { xp: 0, wins: 0, matches: 0, tier: 'none' };
            const bestXp = Math.max(Number(curM.xp) || 0, Number(vm.xp) || 0);
            user.mastery[fid] = {
              xp: bestXp,
              wins: Math.max(Number(curM.wins) || 0, Number(vm.wins) || 0),
              matches: Math.max(Number(curM.matches) || 0, Number(vm.matches) || 0),
              tier: getMasteryTier(bestXp)
            };
          }
        }
        user.stats = {
          matches: Math.max(Number(user.stats && user.stats.matches) || 0, Number(vu.stats && vu.stats.matches) || 0),
          wins: Math.max(Number(user.stats && user.stats.wins) || 0, Number(vu.stats && vu.stats.wins) || 0),
          bossClears: Math.max(Number(user.stats && user.stats.bossClears) || 0, Number(vu.stats && vu.stats.bossClears) || 0),
          correct: Math.max(Number(user.stats && user.stats.correct) || 0, Number(vu.stats && vu.stats.correct) || 0),
          bestCombo: Math.max(Number(user.stats && user.stats.bestCombo) || 0, Number(vu.stats && vu.stats.bestCombo) || 0)
        };
        ensureDailyState(user);
        ensureUserStory(user);
      } else {
        sendJson(client, { t: 'auth_invalid' });
        return;
      }
      const token = issueAccountSession(userKey);
      client.accountToken = token;
      client.accountKey = userKey;
      client.accountName = user.username;
      notifyClientChanged(client);
      saveAccounts();
      sendJson(client, { t: 'auth_ok', token, account: serializeAccount(user), vault: buildAccountVault(user), resumed: true, restored: true });
      notifyFriendsPresence(userKey);
      return;
    }

    if (msg.t === 'auth_restore_legacy') {
      const profile = (msg.profile && typeof msg.profile === 'object') ? msg.profile : {};
      const rawName = String(profile.username || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (!rawName || rawName.length < 2 || rawName.length > 20 || !/[a-z0-9]/i.test(rawName) || isUnsafeName(rawName)) {
        sendJson(client, { t: 'auth_err', message: 'Saved profile name is invalid — please sign up again.' });
        return;
      }
      const userKey = rawName.toLowerCase();
      if (userKey === TEACHER_KEY || RESERVED_TEACHER_NAMES.has(userKey) || profile.isTeacher || profile.role === 'teacher') {
        sendJson(client, { t: 'auth_err', message: 'Teacher accounts must log in via the Teacher tab.' });
        return;
      }
      const pin = String(msg.pin || '').trim();
      if (pin.length < 4 || pin.length > 16) {
        sendJson(client, { t: 'auth_err', message: 'Please enter a 4–16 character PIN to restore your account.' });
        return;
      }
      const existing = accountsState.users[userKey];
      if (existing) {
        if (verifyAccountPin(pin, existing)) {
          ensureDailyState(existing);
          const token = issueAccountSession(userKey);
          client.accountToken = token;
          client.accountKey = userKey;
          client.accountName = existing.username;
          notifyClientChanged(client);
          saveAccounts();
          sendJson(client, { t: 'auth_ok', token, account: serializeAccount(existing), vault: buildAccountVault(existing), isNew: false, restored: true });
          notifyFriendsPresence(userKey);
        } else {
          sendJson(client, { t: 'auth_err', message: 'Account already exists — enter your original PIN or use Log In.' });
        }
        return;
      }
      const classNo = sanitizeClassNo(profile.classNo) || '1';
      const { orig: cls, stream: streamCls } = resolvePlayerClasses(profile);
      const { salt, hash } = hashAccountPin(pin);
      const allowedShopIds = new Set(SHOP_ITEMS.filter(x => !x.teacherOnly).map(x => x.id));
      const baseOwned = new Set(['aura_none', 'title_rookie', 'skin_classic', 'pet_none', 'fin_classic']);
      if (Array.isArray(profile.ownedItems)) {
        for (const id of profile.ownedItems) {
          if (typeof id === 'string' && allowedShopIds.has(id)) baseOwned.add(id);
        }
      }
      const ownedItems = Array.from(baseOwned);
      const eqSkins = {};
      if (profile.equippedSkins && typeof profile.equippedSkins === 'object') {
        for (const [fid, sid] of Object.entries(profile.equippedSkins)) {
          if (typeof fid === 'string' && typeof sid === 'string' && baseOwned.has(sid)) {
            eqSkins[fid.slice(0, 24)] = sid;
          }
        }
      }
      const pStats = (profile.stats && typeof profile.stats === 'object') ? profile.stats : {};
      const badges = Array.isArray(profile.badges)
        ? profile.badges.filter(b => typeof b === 'string' && b.length <= 32).slice(0, 24)
        : [];
      const user = {
        username: rawName,
        salt,
        pinHash: hash,
        classNo,
        className: cls,
        streamClass: streamCls,
        level: clampInt(profile.level, 1, 50),
        xp: clampInt(profile.xp, 0, 9999),
        coins: clampInt(profile.coins, 50, 25000),
        loginStreak: clampInt(profile.loginStreak, 1, 30),
        lastLoginDate: getSchoolDateStr(0),
        dailyClaimedDate: typeof profile.dailyClaimedDate === 'string' ? profile.dailyClaimedDate.slice(0, 12) : '',
        dailyMatchesCount: clampInt(profile.dailyMatchesCount, 0, 200),
        missionsDate: '',
        missions: {},
        ownedItems,
        equippedAura: baseOwned.has(profile.equippedAura) ? profile.equippedAura : 'aura_none',
        equippedTitle: baseOwned.has(profile.equippedTitle) ? profile.equippedTitle : 'title_rookie',
        equippedSkin: baseOwned.has(profile.equippedSkin) ? profile.equippedSkin : 'skin_classic',
        equippedSkins: eqSkins,
        equippedPet: baseOwned.has(profile.equippedPet) ? profile.equippedPet : 'pet_none',
        equippedFinisher: baseOwned.has(profile.equippedFinisher) ? profile.equippedFinisher : 'fin_classic',
        badges,
        stats: {
          matches: clampInt(pStats.matches, 0, 5000),
          wins: clampInt(pStats.wins, 0, 5000),
          bossClears: clampInt(pStats.bossClears, 0, 5000),
          correct: clampInt(pStats.correct, 0, 50000),
          bestCombo: clampInt(pStats.bestCombo, 0, 500)
        },
        createdAt: Date.now()
      };
      ensureDailyState(user);
      accountsState.users[userKey] = user;
      const token = issueAccountSession(userKey);
      client.accountToken = token;
      client.accountKey = userKey;
      client.accountName = user.username;
      notifyClientChanged(client);
      saveAccounts();
      sendJson(client, { t: 'auth_ok', token, account: serializeAccount(user), vault: buildAccountVault(user), isNew: false, restored: true });
      notifyFriendsPresence(userKey);
      return;
    }

    if (msg.t === 'auth_logout') {
      const tok = String(msg.token || client.accountToken || '').trim();
      const wasGuest = Boolean(client.isGuest || (tok && guestSessions.has(tok)));
      if (tok && guestSessions.has(tok)) guestSessions.delete(tok);
      if (tok && accountsState.sessions[tok]) delete accountsState.sessions[tok];
      let teacherCleared = false;
      if (client.teacherToken || client.isTeacher) {
        if (client.teacherToken) teacherTokens.delete(client.teacherToken);
        client.isTeacher = false;
        client.teacherToken = null;
        teacherCleared = true;
      }
      const prevKey = client.accountKey;
      client.accountToken = null;
      client.accountKey = null;
      client.accountName = null;
      client.isGuest = false;
      notifyClientChanged(client);
      if (!wasGuest) saveAccounts();
      if (wasGuest || teacherCleared) saveRuntimeSessions();
      sendJson(client, { t: 'auth_logged_out', teacherCleared });
      if (prevKey && !wasGuest) notifyFriendsPresence(prevKey);
      return;
    }

    if (msg.t === 'account_update_profile') {
      const user = getAuthenticatedUser(msg, client);
      if (!user) {
        sendJson(client, { t: 'err', message: 'Please log in first.' });
        return;
      }
      if (user.role === 'guest') {
        sendJson(client, { t: 'err', message: 'Visitor Demo accounts use an isolated sandbox profile!' });
        return;
      }
      const classNo = sanitizeClassNo(msg.classNo);
      if (!classNo) {
        sendJson(client, { t: 'err', message: 'Please enter Class Number (1–38).' });
        return;
      }
      const { orig: cls, stream: streamCls } = resolvePlayerClasses(msg);
      user.classNo = classNo;
      user.className = cls;
      user.streamClass = streamCls;
      saveAccounts();
      sendJson(client, { t: 'account_state', account: serializeAccount(user), vault: buildAccountVault(user) });
      return;
    }

    if (msg.t === 'submit_hero_quiz') {
      const user = getAuthenticatedUser(msg, client);
      if (!user) {
        sendJson(client, { t: 'err', message: 'Log in to take hero unlock quizzes!' });
        return;
      }
      const heroId = String(msg.heroId || '').trim().toLowerCase();
      const def = HERO_UNLOCK_DEFS[heroId];
      if (!def || !Array.isArray(def.answers)) return;
      const rawAns = Array.isArray(msg.answers) ? msg.answers : [];
      const correctFlags = def.answers.map((expected, idx) => Number(rawAns[idx]) === expected);
      const score = correctFlags.filter(Boolean).length;
      const total = def.answers.length;
      if (!user.heroQuizzes || typeof user.heroQuizzes !== 'object') user.heroQuizzes = {};
      const prev = user.heroQuizzes[heroId] || { bestScore: 0, attempts: 0, passed: false };
      const bestScore = Math.max(Number(prev.bestScore) || 0, score);
      const passed = Boolean(prev.passed) || bestScore >= total;
      user.heroQuizzes[heroId] = {
        bestScore,
        attempts: (Number(prev.attempts) || 0) + 1,
        passed,
        lastScore: score,
        updatedAt: Date.now()
      };
      if (user.role !== 'guest') saveAccounts();
      else saveRuntimeSessions();
      sendJson(client, {
        t: 'hero_quiz_result',
        heroId,
        score,
        total,
        passed: score >= total,
        bestScore,
        correctFlags,
        account: serializeAccount(user),
        vault: buildAccountVault(user)
      });
      return;
    }

    if (msg.t === 'claim_hero_unlock') {
      const user = getAuthenticatedUser(msg, client);
      if (!user) {
        sendJson(client, { t: 'err', message: 'Log in to unlock heroes!' });
        return;
      }
      const heroId = String(msg.heroId || '').trim().toLowerCase();
      const def = HERO_UNLOCK_DEFS[heroId];
      if (!def) return;
      if (!Array.isArray(user.ownedItems)) user.ownedItems = [];
      if (user.ownedItems.includes(def.itemId)) {
        sendJson(client, { t: 'account_state', account: serializeAccount(user), vault: buildAccountVault(user), message: 'Hero already unlocked!' });
        return;
      }
      if (user.role !== 'teacher') {
        if (def.mode === 'boss_raid') {
          const bossClears = Math.max(0, Number(user.stats && user.stats.bossClears) || 0);
          const target = Math.max(1, Number(def.bossClearsTarget) || 1);
          if (bossClears < target) {
            sendJson(client, {
              t: 'err',
              message: `Complete ${target} Boss Raid first (${bossClears}/${target})!`
            });
            return;
          }
        } else {
          const correctTotal = Math.max(0, Number(user.stats && user.stats.correct) || 0);
          const quizPassed = Boolean(user.heroQuizzes && user.heroQuizzes[heroId] && user.heroQuizzes[heroId].passed);
          if (correctTotal < def.grammarTarget || !quizPassed) {
            sendJson(client, {
              t: 'err',
              message: `Need ${def.grammarTarget} grammar Qs (${correctTotal}/${def.grammarTarget}) & 5/5 Hero Quiz!`
            });
            return;
          }
        }
      }
      user.ownedItems.push(def.itemId);
      const xpRes = applyAccountXp(user, 50);
      if (user.role !== 'guest') saveAccounts();
      else saveRuntimeSessions();
      sendJson(client, {
        t: 'reward_claimed',
        kind: 'hero_unlock',
        heroId,
        itemId: def.itemId,
        delta: { coins: xpRes.bonusCoins, xp: 50, levelsGained: xpRes.levelsGained },
        account: serializeAccount(user),
        vault: buildAccountVault(user)
      });
      return;
    }

    if (msg.t === 'claim_daily') {
      const user = getAuthenticatedUser(msg, client);
      if (!user) {
        sendJson(client, { t: 'err', message: 'Log in to claim daily rewards!' });
        return;
      }
      if (user.role === 'guest') {
        sendJson(client, { t: 'account_state', account: serializeAccount(user), vault: null, message: 'Visitor Demo starts with all showcase items unlocked!' });
        return;
      }
      const today = ensureDailyState(user);
      if (user.dailyClaimedDate === today) {
        sendJson(client, { t: 'account_state', account: serializeAccount(user), vault: buildAccountVault(user), message: 'Today reward already claimed!' });
        return;
      }
      const dayIdx = Math.max(0, Math.min(6, (user.loginStreak || 1) - 1));
      const reward = DAILY_REWARDS[dayIdx] || DAILY_REWARDS[0];
      user.coins = (user.coins || 0) + reward.coins;
      const xpRes = applyAccountXp(user, reward.xp);
      user.dailyClaimedDate = today;
      if (reward.badge && !user.badges.includes(reward.badge)) user.badges.push(reward.badge);
      if (reward.unlockItem && !user.ownedItems.includes(reward.unlockItem)) user.ownedItems.push(reward.unlockItem);
      saveAccounts();
      sendJson(client, {
        t: 'reward_claimed',
        kind: 'daily',
        day: reward.day,
        delta: { coins: reward.coins + xpRes.bonusCoins, xp: reward.xp, levelsGained: xpRes.levelsGained, unlockItem: reward.unlockItem || '' },
        account: serializeAccount(user),
        vault: buildAccountVault(user)
      });
      return;
    }

    if (msg.t === 'claim_mission') {
      const user = getAuthenticatedUser(msg, client);
      if (!user) return;
      ensureDailyState(user);
      const mId = String(msg.missionId || '').trim();
      const def = DAILY_MISSIONS.find(m => m.id === mId);
      const st = def && user.missions && user.missions[mId];
      if (!def || !st || st.claimed || (st.progress || 0) < def.target) {
        sendJson(client, { t: 'account_state', account: serializeAccount(user), vault: buildAccountVault(user) });
        return;
      }
      st.claimed = true;
      user.coins = (user.coins || 0) + def.coins;
      const xpRes = applyAccountXp(user, def.xp);
      if (user.role !== 'guest') saveAccounts();
      else saveRuntimeSessions();
      sendJson(client, {
        t: 'reward_claimed',
        kind: 'mission',
        missionId: mId,
        delta: { coins: def.coins + xpRes.bonusCoins, xp: def.xp, levelsGained: xpRes.levelsGained },
        account: serializeAccount(user),
        vault: buildAccountVault(user)
      });
      return;
    }

    if (msg.t === 'buy_item' || msg.t === 'equip_item') {
      const user = getAuthenticatedUser(msg, client);
      if (!user) {
        sendJson(client, { t: 'err', message: 'Log in to unlock & equip items!' });
        return;
      }
      ensureDailyState(user);
      const itemId = String(msg.itemId || '').trim();
      const item = SHOP_ITEMS.find(x => x.id === itemId);
      if (!item) return;
      if (item.teacherOnly && user.role !== 'teacher') return;
      if (item.kind === 'hero' && msg.t === 'buy_item' && !user.ownedItems.includes(itemId) && user.role !== 'teacher' && user.role !== 'guest') {
        sendJson(client, { t: 'err', message: 'Complete the hero tasks in Shop → HEROES to unlock FREE!' });
        return;
      }
      if (msg.t === 'buy_item' && !user.ownedItems.includes(itemId)) {
        if ((user.coins || 0) < item.price) {
          sendJson(client, { t: 'err', message: `Need ${item.price - (user.coins || 0)} more Coins!` });
          return;
        }
        user.coins -= item.price;
        user.ownedItems.push(itemId);
      }
      if (user.ownedItems.includes(itemId)) {
        if (item.kind === 'aura') user.equippedAura = itemId;
        else if (item.kind === 'title') user.equippedTitle = itemId;
        else if (item.kind === 'skin') {
          if (!user.equippedSkins || typeof user.equippedSkins !== 'object') user.equippedSkins = {};
          if (item.fighterId) {
            if (msg.t === 'equip_item' && user.equippedSkins[item.fighterId] === itemId) {
              delete user.equippedSkins[item.fighterId];
            } else {
              user.equippedSkins[item.fighterId] = itemId;
            }
          } else {
            user.equippedSkins = {};
            user.equippedSkin = 'skin_classic';
          }
        }
        else if (item.kind === 'pet') user.equippedPet = itemId;
        else if (item.kind === 'finisher') user.equippedFinisher = itemId;
        else if (item.kind === 'frame') user.equippedFrame = itemId;
      }
      if (user.role !== 'guest') saveAccounts();
      else saveRuntimeSessions();
      sendJson(client, { t: 'account_state', account: serializeAccount(user), vault: buildAccountVault(user) });
      return;
    }

    if (msg.t === 'get_vouchers') {
      ensureVouchersState();
      const user = getAuthenticatedUser(msg, client);
      const myRedemptions = (user && user.role !== 'guest' && client.accountKey) ? getStudentRedemptions(client.accountKey) : [];
      sendJson(client, { t: 'vouchers_state', vouchers: accountsState.vouchers, myRedemptions });
      return;
    }

    if (msg.t === 'redeem_voucher') {
      ensureVouchersState();
      const user = getAuthenticatedUser(msg, client);
      if (!user || user.role === 'teacher' || user.role === 'guest' || client.accountKey === TEACHER_KEY) {
        sendJson(client, { t: 'err', message: user && user.role === 'guest' ? 'Visitor Demo accounts cannot redeem classroom perks!' : 'Log in with a student account to redeem classroom perks!' });
        return;
      }
      const vId = String(msg.voucherId || '').trim();
      const voucher = accountsState.vouchers.find(v => v && v.id === vId);
      if (!voucher) {
        sendJson(client, { t: 'err', message: 'Voucher no longer available.' });
        return;
      }
      if ((user.coins || 0) < voucher.cost) {
        sendJson(client, { t: 'err', message: `Need ${voucher.cost - (user.coins || 0)} more Coins to redeem!` });
        return;
      }
      user.coins -= voucher.cost;
      const ticket = {
        id: crypto.randomBytes(6).toString('hex'),
        voucherId: voucher.id,
        icon: voucher.icon || '🎟️',
        title: voucher.title,
        cost: voucher.cost,
        userKey: client.accountKey,
        username: user.username,
        classNo: sanitizeClassNo(user.classNo),
        className: user.className || 'Junior 1A',
        streamClass: user.streamClass || 'J1 Class 1',
        status: 'pending',
        createdAt: Date.now()
      };
      accountsState.redemptions.unshift(ticket);
      if (accountsState.redemptions.length > 200) accountsState.redemptions.length = 200;
      saveAccounts();
      sendJson(client, { t: 'account_state', account: serializeAccount(user), vault: buildAccountVault(user) });
      sendJson(client, { t: 'vouchers_state', vouchers: accountsState.vouchers, myRedemptions: getStudentRedemptions(client.accountKey) });
      sendJson(client, { t: 'voucher_redeemed', ticket });
      pushTeacherVouchersToAdmins();
      return;
    }

    if (msg.t === 'record_match_reward') {
      const user = getAuthenticatedUser(msg, client);
      if (!user || !msg.summary || typeof msg.summary !== 'object') return;
      ensureDailyState(user);
      const sm = msg.summary;
      const total = clampInt(sm.total, 0, 100);
      if (total <= 0) return;
      const correct = clampInt(sm.correct, 0, total);
      const maxCombo = clampInt(sm.maxCombo, 0, 100);
      const won = Boolean(sm.won);
      const bossCleared = Boolean(sm.bossCleared);
      const isBossRaid = Boolean(sm.isBossRaid);
      const isExamSprint = Boolean(sm.isExamSprint);
      const isTowerMode = Boolean(sm.isTowerMode);
      const isActionMode = Boolean(sm.isActionMode);
      const towerCleared = clampInt(sm.towerCleared || 0, 0, 200);
      const acc = Math.round((correct / Math.max(1, total)) * 100);
      const lowAccuracyBlocked = total >= 5 && acc < 45;

      const nowTs = Date.now();
      const cooldownActive = Boolean(REWARD_COOLDOWN_MS > 0 && user.lastRewardAt && (nowTs - user.lastRewardAt) < REWARD_COOLDOWN_MS);
      if (!cooldownActive) user.lastRewardAt = nowTs;

      if (!cooldownActive) {
        user.dailyMatchesCount = (Number(user.dailyMatchesCount) || 0) + 1;
      }
      const coinMult = user.dailyMatchesCount <= 5 ? 1.0 : (user.dailyMatchesCount <= 10 ? 0.5 : 0.2);
      const ratePct = Math.round(coinMult * 100);
      let rawCoins = isExamSprint
        ? (total < 5 ? Math.max(3, Math.round(correct * 1.2)) : clampInt(6 + Math.round(correct * 1.5) + (won ? 8 : 3), 5, 55))
        : (total < 5 ? Math.max(4, correct * 2) : clampInt(10 + correct * 2 + (won ? 16 : 5) + (bossCleared ? 30 : 0) + Math.min(80, towerCleared * 8), 8, 120));
      if (total >= 5 && acc < 40) rawCoins = Math.max(4, Math.round(rawCoins * 0.5));
      const remainMatchCoins = Math.max(0, DAILY_MATCH_COIN_CAP - (Number(user.dailyCoinsEarned) || 0));
      let earnCoins = (cooldownActive || lowAccuracyBlocked) ? 0 : Math.min(remainMatchCoins, Math.max(4, Math.round(rawCoins * coinMult)));
      let luckyCatBonus = 0;
      if (!cooldownActive && !lowAccuracyBlocked && earnCoins > 0 && user.equippedPet === 'pet_cat' && remainMatchCoins > earnCoins) {
        luckyCatBonus = Math.min(remainMatchCoins - earnCoins, Math.max(2, Math.round(earnCoins * 0.15)));
        earnCoins += luckyCatBonus;
      }
      user.dailyCoinsEarned = (Number(user.dailyCoinsEarned) || 0) + earnCoins;

      const rawXp = isExamSprint
        ? clampInt(10 + correct * 2 + (won ? 12 : 5), 10, 90)
        : clampInt(15 + correct * 3 + (won ? 24 : 10) + (bossCleared ? 45 : 0) + (towerCleared * 12), 12, 220);
      const remainXp = Math.max(0, DAILY_MATCH_XP_CAP - (Number(user.dailyXpEarned) || 0));
      const earnXp = cooldownActive
        ? 0
        : (lowAccuracyBlocked
            ? Math.min(remainXp, Math.max(2, Math.round(rawXp * 0.25)))
            : Math.min(remainXp, Math.max(4, Math.round(rawXp * coinMult))));
      user.dailyXpEarned = (Number(user.dailyXpEarned) || 0) + earnXp;

      const rawPass = isExamSprint
        ? clampInt(8 + Math.round(correct * 1.2) + (won ? 8 : 3), 8, 45)
        : clampInt(12 + correct * 2 + (won ? 16 : 6) + (towerCleared * 4), 10, 75);
      const remainPass = Math.max(0, DAILY_PASS_XP_CAP - (Number(user.dailyPassXpEarned) || 0));
      const passGain = (cooldownActive || lowAccuracyBlocked) ? 0 : Math.min(remainPass, rawPass);
      user.dailyPassXpEarned = (Number(user.dailyPassXpEarned) || 0) + passGain;
      user.passXp = Math.max(0, Number(user.passXp) || 0) + passGain;

      if (!Array.isArray(user.mistakes)) user.mistakes = [];
      const missedIn = Array.isArray(sm.missedItems) ? sm.missedItems.slice(0, 25) : [];
      for (const rawM of missedIn) {
        const m = sanitizeMistakeItem(rawM);
        if (!m) continue;
        const mKey = m.id || m.prompt;
        const idx = user.mistakes.findIndex(x => (x && (x.id || x.prompt)) === mKey);
        if (idx !== -1) {
          user.mistakes[idx].missCount = Math.min(999, (Number(user.mistakes[idx].missCount) || 1) + 1);
          user.mistakes[idx].lastMissedAt = Date.now();
          user.mistakes[idx].chosenText = m.chosenText;
        } else {
          user.mistakes.unshift(m);
        }
      }
      const masteredSet = new Set(
        (Array.isArray(sm.masteredIds) ? sm.masteredIds : [])
          .map(x => String(x || '').trim())
          .filter(Boolean)
          .slice(0, 50)
      );
      let revengeCleared = 0;
      if (masteredSet.size > 0 && user.mistakes.length) {
        const kept = [];
        for (const m of user.mistakes) {
          const k1 = m && m.id ? String(m.id) : '';
          const k2 = m && m.prompt ? String(m.prompt) : '';
          if ((k1 && masteredSet.has(k1)) || (k2 && masteredSet.has(k2))) {
            revengeCleared++;
          } else {
            kept.push(m);
          }
        }
        user.mistakes = kept;
      }
      if (user.mistakes.length > 40) user.mistakes.length = 40;

      let revengeBonusCoins = 0;
      let revengeBonusXp = 0;
      if (!cooldownActive && Boolean(sm.isMistakeRetry) && revengeCleared > 0) {
        const remainRevCoins = Math.max(0, DAILY_REVENGE_COIN_CAP - (Number(user.dailyRevengeCoinsEarned) || 0));
        revengeBonusCoins = Math.min(remainRevCoins, revengeCleared * 8);
        revengeBonusXp = Math.min(Math.max(0, DAILY_MATCH_XP_CAP - (Number(user.dailyXpEarned) || 0)), revengeCleared * 12);
        user.dailyRevengeCoinsEarned = (Number(user.dailyRevengeCoinsEarned) || 0) + revengeBonusCoins;
        user.dailyXpEarned = (Number(user.dailyXpEarned) || 0) + revengeBonusXp;
        earnCoins += revengeBonusCoins;
      }

      user.coins = (user.coins || 0) + earnCoins;

      ensureUserStory(user);
      let storyFirstClear = 0;
      let storyBonusCoins = 0;
      let storyBonusXp = 0;
      if (bossCleared) {
        let chNum = clampInt(sm.storyChapter || 0, 0, STORY_MAX_CHAPTER);
        if (chNum === 0 && sm.bossId) {
          const bIdx = WORLD_BOSS_ORDER.indexOf(String(sm.bossId).trim());
          if (bIdx >= 0) chNum = bIdx + 1;
        }
        if (chNum >= 1 && chNum <= STORY_MAX_CHAPTER) {
          const sp = user.storyProgress;
          if (!sp.clearedChapters.includes(chNum)) {
            sp.clearedChapters.push(chNum);
            sp.clearedChapters.sort((a, b) => a - b);
            storyFirstClear = chNum;
            storyBonusCoins = chNum >= 8 ? 150 : (chNum >= 5 ? 100 : 80);
            storyBonusXp = chNum >= 8 ? 120 : (chNum >= 5 ? 80 : 60);
            user.coins += storyBonusCoins;
            if (chNum === 8 && Array.isArray(user.badges) && !user.badges.includes('eclipse_breaker')) {
              user.badges.push('eclipse_breaker');
            }
          }
          if (chNum === 8 && sm.storyGauntlet) {
            user.coins += 60;
            storyBonusCoins += 60;
          }
          sp.totalStoryClears = (Number(sp.totalStoryClears) || 0) + 1;
          sp.maxUnlockedChapter = Math.min(STORY_MAX_CHAPTER, Math.max(Number(sp.maxUnlockedChapter) || 1, chNum + 1));
        }
      }

      const totalAwardXp = earnXp + revengeBonusXp + storyBonusXp;
      const xpRes = applyAccountXp(user, totalAwardXp);

      const rawMastery = isExamSprint
        ? clampInt(10 + Math.round(correct * 1.5) + (won ? 10 : 4), 8, 50)
        : clampInt(14 + correct * 2 + (won ? 18 : 6) + (bossCleared ? 20 : 0), 10, 80);
      const remainMastery = Math.max(0, DAILY_MASTERY_XP_CAP - (Number(user.dailyMasteryXpEarned) || 0));
      const masteryXpGain = cooldownActive ? 0 : Math.min(remainMastery, rawMastery);
      user.dailyMasteryXpEarned = (Number(user.dailyMasteryXpEarned) || 0) + masteryXpGain;
      const masteryDelta = (sm.fighterId && masteryXpGain > 0) ? awardFighterMastery(user, sm.fighterId, masteryXpGain, won) : null;

      let worldBossHit = null;
      if (isBossRaid && Number(sm.bossDamageDealt) > 0 && user.role !== 'teacher' && user.role !== 'guest') {
        worldBossHit = damageWorldBoss(user, client.accountKey || '', Math.round(Number(sm.bossDamageDealt) * 10));
      }

      user.stats = user.stats || { matches: 0, wins: 0, bossClears: 0, bestTowerFloor: 0, correct: 0, bestCombo: 0 };
      user.stats.matches += 1;
      if (won) user.stats.wins += 1;
      if (bossCleared) user.stats.bossClears += 1;
      if (isTowerMode && towerCleared > (user.stats.bestTowerFloor || 0)) {
        user.stats.bestTowerFloor = towerCleared;
      }
      user.stats.correct += correct;
      user.stats.bestCombo = Math.max(user.stats.bestCombo || 0, maxCombo);

      const bumpMission = (id, add, setMax = false) => {
        const def = DAILY_MISSIONS.find(m => m.id === id);
        const st = def && user.missions && user.missions[id];
        if (!def || !st) return;
        st.progress = setMax
          ? Math.min(def.target, Math.max(st.progress || 0, add))
          : Math.min(def.target, (st.progress || 0) + add);
      };
      if (!lowAccuracyBlocked) bumpMission('play_match', 1);
      bumpMission('correct_10', correct);
      if (isExamSprint && !lowAccuracyBlocked) bumpMission('exam_sprint', 1);
      bumpMission('combo_5', maxCombo, true);
      if (isBossRaid && !lowAccuracyBlocked) bumpMission('boss_raid', 1);
      if (isActionMode && !lowAccuracyBlocked) bumpMission('action_brawl', 1);

      const newBadges = [];
      const grantBadge = bId => {
        if (!user.badges.includes(bId)) {
          user.badges.push(bId);
          newBadges.push(bId);
        }
      };
      if (won) grantBadge('first_win');
      if (isExamSprint && acc >= 90 && total >= 10) grantBadge('perfect_sprint');
      if (bossCleared) grantBadge('boss_slayer');
      if (maxCombo >= 8) grantBadge('combo_king');
      if (Boolean(sm.isMistakeRetry) && revengeCleared >= 5) grantBadge('mistake_crusher');

      if (user.role !== 'guest') saveAccounts();
      else saveRuntimeSessions();
      sendJson(client, {
        t: 'match_reward',
        delta: {
          coins: earnCoins + storyBonusCoins + xpRes.bonusCoins + ((masteryDelta && masteryDelta.tierUpBonusCoins) || 0),
          luckyCatBonus,
          revengeBonusCoins,
          storyFirstClear,
          storyBonusCoins,
          revengeCleared,
          passGain,
          levelBonusCoins: xpRes.bonusCoins,
          xp: totalAwardXp,
          levelsGained: xpRes.levelsGained,
          masteryDelta,
          worldBossHit,
          newBadges,
          ratePct,
          dailyMatches: user.dailyMatchesCount,
          dailyCoinsEarned: user.dailyCoinsEarned,
          dailyCoinCap: DAILY_MATCH_COIN_CAP,
          dailyCoinCapHit: user.dailyCoinsEarned >= DAILY_MATCH_COIN_CAP,
          dailyPassCapHit: user.dailyPassXpEarned >= DAILY_PASS_XP_CAP,
          cooldownActive,
          lowAccuracyBlocked,
          accuracy: acc
        },
        account: serializeAccount(user),
        vault: buildAccountVault(user)
      });
      return;
    }

    if (msg.t === 'teacher_set_focus') {
      if (!client.isTeacher || !isValidTeacherToken(client.teacherToken)) {
        sendJson(client, { t: 'err', message: 'Teacher login required.' });
        return;
      }
      if (msg.clear) {
        classroomFocus = null;
      } else {
        classroomFocus = {
          topicIndex: clampInt(msg.topicIndex !== undefined ? msg.topicIndex : 0, 0, 30),
          topicName: String(msg.topicName || 'Active Grammar Deck').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 64),
          selectedParts: Array.isArray(msg.selectedParts) ? msg.selectedParts.slice(0, 20).map(x => String(x).slice(0, 24)) : [],
          message: String(msg.message || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 90),
          updatedAt: Date.now(),
          by: client.accountName || 'Teacher'
        };
      }
      saveRuntimeSessions();
      const notice = classroomFocus ? `📡 Pushed focus deck: ${classroomFocus.topicName}` : 'Cleared live classroom focus deck.';
      for (const c of clients) {
        sendJson(c, { t: 'class_focus', focus: classroomFocus });
      }
      sendJson(client, { t: 'teacher_action_ok', message: notice });
      return;
    }

    if (msg.t === 'claim_pass_tier') {
      const user = getAuthenticatedUser(msg, client);
      if (!user) return;
      ensureDailyState(user);
      const tierNum = clampInt(msg.tier, 1, 5);
      const tierDef = STORM_PASS_TIERS.find(t => t.tier === tierNum);
      if (!tierDef) return;
      if ((Number(user.passXp) || 0) < tierDef.stars) {
        sendJson(client, { t: 'err', message: `Need ${tierDef.stars - (user.passXp || 0)} more Pass Stars!` });
        return;
      }
      if (user.passClaimed.includes(tierNum)) {
        sendJson(client, { t: 'account_state', account: serializeAccount(user), vault: buildAccountVault(user) });
        return;
      }
      user.passClaimed.push(tierNum);
      user.coins = (Number(user.coins) || 0) + tierDef.coins;
      if (tierDef.frameId) {
        if (!user.ownedItems.includes(tierDef.frameId)) user.ownedItems.push(tierDef.frameId);
        user.equippedFrame = tierDef.frameId;
      }
      if (user.role !== 'guest') saveAccounts();
      else saveRuntimeSessions();
      sendJson(client, {
        t: 'reward_claimed',
        kind: 'pass',
        tier: tierNum,
        delta: { coins: tierDef.coins, xp: 0, levelsGained: 0, frameId: tierDef.frameId || '' },
        account: serializeAccount(user),
        vault: buildAccountVault(user)
      });
      return;
    }

    if (msg.t === 'teacher_blitz_create' || msg.t === 'teacher_blitz_next' || msg.t === 'teacher_blitz_reveal' || msg.t === 'teacher_blitz_end' || msg.t === 'blitz_join' || msg.t === 'blitz_answer') {
      if (msg.t === 'teacher_blitz_create') {
        if (!client.isTeacher || !isValidTeacherToken(client.teacherToken)) {
          sendJson(client, { t: 'err', message: 'Teacher login required to host Storm Blitz.' });
          return;
        }
        const rawQs = Array.isArray(msg.questions) ? msg.questions.slice(0, 20) : [];
        const cleanQs = rawQs.map(q => ({
          prompt: String((q && q.prompt) || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 260),
          unit: String((q && q.unit) || '').slice(0, 32),
          part: String((q && q.part) || '').slice(0, 16),
          choices: Array.isArray(q && q.choices) ? q.choices.slice(0, 4).map(c => String(c).slice(0, 90)) : [],
          answer: clampInt(q && q.answer, 0, 3),
          ruleHint: String((q && q.ruleHint) || '').slice(0, 180)
        })).filter(q => q.prompt && q.choices.length >= 2);
        if (!cleanQs.length) {
          sendJson(client, { t: 'err', message: 'Select a deck with questions first.' });
          return;
        }
        liveBlitz = {
          id: 'bz_' + crypto.randomBytes(4).toString('hex'),
          hostKey: client.teacherToken,
          status: 'lobby',
          deckName: String(msg.deckName || 'Grammar Blitz').slice(0, 60),
          qDurationMs: clampInt((Number(msg.qDurationSec) || 15) * 1000, 8000, 30000),
          questions: cleanQs,
          qIdx: -1,
          qStartedAt: 0,
          revealDeadline: 0,
          players: new Map()
        };
        saveRuntimeSessions();
        broadcastBlitz();
        return;
      }

      if (msg.t === 'blitz_join') {
        if (!liveBlitz || liveBlitz.status === 'ended') {
          sendJson(client, { t: 'blitz_state', blitz: null });
          return;
        }
        const pName = String(msg.name || client.accountName || 'STUDENT').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 20) || 'STUDENT';
        const pKey = String(client.accountKey || ('g_' + pName.toLowerCase()));
        client.blitzKey = pKey;
        if (!liveBlitz.players.has(pKey)) {
          liveBlitz.players.set(pKey, {
            key: pKey,
            accountKey: client.accountKey || '',
            name: pName,
            className: String(msg.className || 'Junior 1A').slice(0, 20),
            fighterId: String(msg.fighterId || 'elon').slice(0, 20),
            score: 0,
            streak: 0,
            answered: false,
            lastChoice: -1,
            lastCorrect: false,
            lastDelta: 0
          });
        }
        saveRuntimeSessions();
        broadcastBlitz();
        return;
      }

      if (msg.t === 'teacher_blitz_next') {
        if (!client.isTeacher || !isValidTeacherToken(client.teacherToken) || !liveBlitz) return;
        liveBlitz.revealDeadline = 0;
        const nextIdx = liveBlitz.qIdx + 1;
        if (nextIdx >= liveBlitz.questions.length) {
          liveBlitz.status = 'ended';
          saveRuntimeSessions();
          broadcastBlitz();
          return;
        }
        liveBlitz.qIdx = nextIdx;
        liveBlitz.status = 'question';
        liveBlitz.qStartedAt = Date.now();
        for (const p of liveBlitz.players.values()) {
          p.answered = false;
          p.lastChoice = -1;
          p.lastCorrect = false;
          p.lastDelta = 0;
        }
        liveBlitz.revealDeadline = liveBlitz.qStartedAt + liveBlitz.qDurationMs;
        saveRuntimeSessions();
        syncTimers();
        broadcastBlitz();
        return;
      }

      if (msg.t === 'blitz_answer') {
        if (!liveBlitz || liveBlitz.status !== 'question') return;
        const pKey = client.blitzKey || client.accountKey;
        const player = pKey ? liveBlitz.players.get(pKey) : null;
        const curQ = liveBlitz.questions[liveBlitz.qIdx];
        if (!player || !curQ || player.answered) return;
        const choiceIdx = clampInt(msg.choiceIdx, 0, curQ.choices.length - 1);
        const isCorrect = choiceIdx === curQ.answer;
        player.answered = true;
        player.lastChoice = choiceIdx;
        player.lastCorrect = isCorrect;
        if (isCorrect) {
          player.streak += 1;
          const elapsed = Math.max(0, Date.now() - liveBlitz.qStartedAt);
          const timeRatio = Math.max(0, Math.min(1, 1 - (elapsed / Math.max(1000, liveBlitz.qDurationMs))));
          const pts = Math.round(600 + 400 * timeRatio) + Math.min(400, (player.streak - 1) * 80);
          player.score += pts;
          player.lastDelta = pts;
        } else {
          player.streak = 0;
          player.lastDelta = 0;
        }
        let allAnswered = liveBlitz.players.size > 0;
        for (const p of liveBlitz.players.values()) {
          if (!p.answered) { allAnswered = false; break; }
        }
        if (allAnswered) {
          triggerReveal(liveBlitz);
        } else {
          saveRuntimeSessions();
          broadcastBlitz();
        }
        return;
      }

      if (msg.t === 'teacher_blitz_reveal') {
        if (!client.isTeacher || !isValidTeacherToken(client.teacherToken) || !liveBlitz) return;
        triggerReveal(liveBlitz);
        return;
      }

      if (msg.t === 'teacher_blitz_end') {
        if (!client.isTeacher || !isValidTeacherToken(client.teacherToken) || !liveBlitz) return;
        liveBlitz.revealDeadline = 0;
        if (msg.clear) {
          liveBlitz = null;
          saveRuntimeSessions();
          broadcastBlitz();
          return;
        }
        if (liveBlitz.status !== 'ended') {
          liveBlitz.status = 'ended';
          const ranked = Array.from(liveBlitz.players.values()).sort((a, b) => b.score - a.score);
          let rewardedAny = false;
          ranked.forEach((p, idx) => {
            const u = p.accountKey && p.accountKey !== TEACHER_KEY ? accountsState.users[p.accountKey] : null;
            if (u && !u.isTeacher) {
              ensureDailyState(u);
              const bonusCoins = idx === 0 ? 75 : idx <= 2 ? 50 : 25;
              const bonusXp = idx === 0 ? 110 : idx <= 2 ? 80 : 45;
              u.coins = (Number(u.coins) || 0) + bonusCoins;
              applyAccountXp(u, bonusXp);
              u.passXp = (Number(u.passXp) || 0) + 35;
              rewardedAny = true;
              for (const c of clients) {
                if (c.accountKey === p.accountKey) {
                  sendJson(c, { t: 'account_state', account: serializeAccount(u), message: `⚡ Storm Blitz finished (#${idx + 1})! +${bonusCoins} 🪙 & +35 ⭐ Pass!` });
                }
              }
            }
          });
          if (rewardedAny) saveAccounts();
        }
        saveRuntimeSessions();
        broadcastBlitz();
        return;
      }
    }

    if (msg.t === 'teacher_get_vouchers' || msg.t === 'teacher_upsert_voucher' || msg.t === 'teacher_delete_voucher' || msg.t === 'teacher_resolve_redemption') {
      if (!client.isTeacher || !isValidTeacherToken(client.teacherToken)) {
        sendJson(client, { t: 'err', message: 'Teacher login required.' });
        return;
      }
      ensureVouchersState();
      if (msg.t === 'teacher_get_vouchers') {
        sendJson(client, { t: 'teacher_vouchers', vouchers: accountsState.vouchers, redemptions: accountsState.redemptions.slice(0, 120) });
        return;
      }
      if (msg.t === 'teacher_upsert_voucher') {
        const v = msg.voucher || {};
        const title = String(v.title || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 40);
        if (!title) {
          sendJson(client, { t: 'err', message: 'Voucher title is required.' });
          return;
        }
        const icon = String(v.icon || '🎟️').trim().slice(0, 6) || '🎟️';
        const cost = clampInt(v.cost !== undefined ? v.cost : 500, 50, 10000);
        const desc = String(v.desc || 'Teacher-approved classroom reward!').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 90);
        const id = String(v.id || '').trim() || ('v_' + crypto.randomBytes(4).toString('hex'));
        const idx = accountsState.vouchers.findIndex(x => x.id === id);
        const item = { id, icon, title, cost, desc };
        if (idx !== -1) accountsState.vouchers[idx] = item;
        else accountsState.vouchers.push(item);
        saveAccounts();
        broadcastVouchersToStudents();
        sendJson(client, { t: 'teacher_vouchers', vouchers: accountsState.vouchers, redemptions: accountsState.redemptions.slice(0, 120) });
        sendJson(client, { t: 'teacher_action_ok', message: `Saved voucher "${title}" (${cost} Coins).` });
        return;
      }
      if (msg.t === 'teacher_delete_voucher') {
        const vId = String(msg.voucherId || '').trim();
        accountsState.vouchers = accountsState.vouchers.filter(x => x.id !== vId);
        saveAccounts();
        broadcastVouchersToStudents();
        sendJson(client, { t: 'teacher_vouchers', vouchers: accountsState.vouchers, redemptions: accountsState.redemptions.slice(0, 120) });
        sendJson(client, { t: 'teacher_action_ok', message: 'Removed classroom voucher.' });
        return;
      }
      if (msg.t === 'teacher_resolve_redemption') {
        const tId = String(msg.ticketId || '').trim();
        const action = msg.action === 'refund' ? 'refund' : 'approve';
        const ticket = accountsState.redemptions.find(r => r && r.id === tId);
        if (!ticket) {
          sendJson(client, { t: 'err', message: 'Ticket not found.' });
          return;
        }
        if (action === 'approve') {
          ticket.status = 'approved';
          ticket.resolvedAt = Date.now();
          saveAccounts();
          sendJson(client, { t: 'teacher_vouchers', vouchers: accountsState.vouchers, redemptions: accountsState.redemptions.slice(0, 120) });
          sendJson(client, { t: 'teacher_action_ok', message: `Approved "${ticket.title}" for ${ticket.username}!` });
          for (const c of clients) {
            if (c.accountKey === ticket.userKey) {
              sendJson(c, { t: 'vouchers_state', vouchers: accountsState.vouchers, myRedemptions: getStudentRedemptions(ticket.userKey) });
            }
          }
        } else if (ticket.status === 'pending') {
          ticket.status = 'refunded';
          ticket.resolvedAt = Date.now();
          const stu = accountsState.users[ticket.userKey];
          if (stu) stu.coins = (Number(stu.coins) || 0) + (Number(ticket.cost) || 0);
          saveAccounts();
          sendJson(client, { t: 'teacher_vouchers', vouchers: accountsState.vouchers, redemptions: accountsState.redemptions.slice(0, 120) });
          sendJson(client, { t: 'teacher_action_ok', message: `Refunded +${ticket.cost} Coins to ${ticket.username}.` });
          for (const c of clients) {
            if (c.accountKey === ticket.userKey) {
              if (stu) sendJson(c, { t: 'account_state', account: serializeAccount(stu), message: `Voucher refunded (+${ticket.cost} Coins).` });
              sendJson(c, { t: 'vouchers_state', vouchers: accountsState.vouchers, myRedemptions: getStudentRedemptions(ticket.userKey) });
            }
          }
        }
        return;
      }
    }

    if (msg.t === 'submit_score') {
      if (client.accountKey === TEACHER_KEY || client.isGuest) return;
      recordScore(msg.entry);
      broadcastLeaderboard();
      return;
    }

    if (msg.t === 'teacher_list_accounts' || msg.t === 'teacher_reset_student_pin' || msg.t === 'teacher_grant_coins' || msg.t === 'teacher_delete_account') {
      if (!client.isTeacher || !isValidTeacherToken(client.teacherToken)) {
        sendJson(client, { t: 'err', message: 'Teacher login required.' });
        return;
      }
      if (msg.t === 'teacher_list_accounts') {
        sendJson(client, { t: 'teacher_accounts', accounts: buildTeacherAccountsPayload() });
        return;
      }
      const targetKey = String(msg.userKey || '').trim().toLowerCase();
      const targetUser = targetKey && targetKey !== TEACHER_KEY ? accountsState.users[targetKey] : null;
      if (!targetUser || targetUser.role === 'teacher') {
        sendJson(client, { t: 'err', message: 'Student account not found.' });
        return;
      }
      if (msg.t === 'teacher_reset_student_pin') {
        const newPin = String(msg.newPin || '').trim();
        if (newPin.length < 4 || newPin.length > 16) {
          sendJson(client, { t: 'err', message: 'New PIN must be 4–16 characters.' });
          return;
        }
        const { salt, hash } = hashAccountPin(newPin);
        targetUser.salt = salt;
        targetUser.pinHash = hash;
        for (const [tok, sess] of Object.entries(accountsState.sessions || {})) {
          if (sess && sess.userKey === targetKey) delete accountsState.sessions[tok];
        }
        saveAccounts();
        sendJson(client, { t: 'teacher_accounts', accounts: buildTeacherAccountsPayload() });
        sendJson(client, { t: 'teacher_action_ok', message: `Reset PIN for ${targetUser.username} successfully.` });
        return;
      }
      if (msg.t === 'teacher_grant_coins') {
        const amount = clampInt(msg.amount !== undefined ? msg.amount : 100, 1, 5000);
        targetUser.coins = (Number(targetUser.coins) || 0) + amount;
        saveAccounts();
        sendJson(client, { t: 'teacher_accounts', accounts: buildTeacherAccountsPayload() });
        sendJson(client, { t: 'teacher_action_ok', message: `Awarded +${amount} Coins to ${targetUser.username}!` });
        const liveAcc = serializeAccount(targetUser);
        for (const c of clients) {
          if (c.accountKey === targetKey) {
            sendJson(c, { t: 'account_state', account: liveAcc, message: `Teacher awarded you +${amount} Coins!` });
          }
        }
        return;
      }
      if (msg.t === 'teacher_delete_account') {
        const delName = targetUser.username || targetKey;
        delete accountsState.users[targetKey];
        for (const [tok, sess] of Object.entries(accountsState.sessions || {})) {
          if (sess && sess.userKey === targetKey) delete accountsState.sessions[tok];
        }
        saveAccounts();
        for (const c of clients) {
          if (c.accountKey === targetKey) {
            c.accountToken = null;
            c.accountKey = null;
            c.accountName = null;
            sendJson(c, { t: 'auth_logged_out' });
          }
        }
        sendJson(client, { t: 'teacher_accounts', accounts: buildTeacherAccountsPayload() });
        sendJson(client, { t: 'teacher_action_ok', message: `Deleted student account "${delName}".` });
        return;
      }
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
        sendJson(client, { t: 'teacher_auth_ok', token: client.teacherToken, guestDemoCode: GUEST_DEMO_CODE, storage: getStorageMode() });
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
      saveRuntimeSessions();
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
        broadcastLeaderboard({ explicitReset: true });
        return;
      }
      broadcastLeaderboard();
      return;
    }

    if (msg.t === 'teacher_merge_leaderboard') {
      if (!client.isTeacher || !isValidTeacherToken(client.teacherToken)) {
        sendJson(client, { t: 'err', message: 'Teacher login required to recover cached records.' });
        return;
      }
      const incoming = msg.data && Array.isArray(msg.data.players) ? msg.data.players : [];
      let merged = 0;
      for (const raw of incoming) {
        if (!raw || typeof raw !== 'object' || !raw.name) continue;
        const cleanStudent = sanitizeStudentName(raw.name, '', 20);
        if (!cleanStudent) continue;
        const { orig: cls, stream: streamCls } = resolvePlayerClasses(raw);
        const classNo = sanitizeClassNo(raw.classNo);
        const key = raw.key || (classNo ? `${cleanStudent.toLowerCase()}|${cls}|${streamCls}|${classNo}` : `${cleanStudent.toLowerCase()}|${cls}|${streamCls}`);
        const pts = clampInt(raw.points, 0, 999999);
        const wins = clampInt(raw.wins, 0, 9999);
        const matches = clampInt(raw.matches || 1, 0, 99999);
        const bossClears = clampInt(raw.bossClears, 0, 9999);
        const bestCombo = clampInt(raw.bestCombo, 0, 500);
        const acc = clampInt(raw.accuracy, 0, 100);
        const cur = leaderboardState.players[key];
        if (!cur) {
          leaderboardState.players[key] = {
            name: cleanStudent,
            classNo,
            className: cls,
            streamClass: streamCls,
            fighterId: String(raw.fighterId || 'elon').replace(/[^a-z0-9_]/gi, '').slice(0, 24) || 'elon',
            fighterShort: String(raw.fighterShort || 'ELON').slice(0, 16) || 'ELON',
            points: pts,
            wins,
            matches,
            correct: acc,
            total: 100,
            bestCombo,
            bossClears,
            level: clampInt(raw.level, 0, 50),
            title: String(raw.title || '').slice(0, 32),
            updatedAt: Date.now()
          };
          merged++;
        } else if (pts > (cur.points || 0) || wins > (cur.wins || 0)) {
          cur.points = Math.max(cur.points || 0, pts);
          cur.wins = Math.max(cur.wins || 0, wins);
          cur.matches = Math.max(cur.matches || 0, matches);
          cur.bestCombo = Math.max(cur.bestCombo || 0, bestCombo);
          cur.bossClears = Math.max(cur.bossClears || 0, bossClears);
          cur.updatedAt = Date.now();
          merged++;
        }
      }
      if (msg.data && Number(msg.data.totalMatches) > (leaderboardState.totalMatches || 0)) {
        leaderboardState.totalMatches = clampInt(msg.data.totalMatches, 0, 9999999);
      }
      saveLeaderboard();
      broadcastLeaderboard();
      sendJson(client, { t: 'teacher_action_ok', message: `Recovered ${merged} cached Hall of Fame records!` });
      return;
    }

    if (msg.t === 'teacher_restore_backup') {
      if (!client.isTeacher || !isValidTeacherToken(client.teacherToken)) {
        sendJson(client, { t: 'err', message: 'Teacher login required to restore backup.' });
        return;
      }
      const res = importBackup(msg.backup, { mergeMode: true });
      if (!res.ok) {
        sendJson(client, { t: 'err', message: res.error || 'Invalid backup JSON file.' });
        return;
      }
      sendJson(client, { t: 'teacher_accounts', accounts: buildTeacherAccountsPayload() });
      sendJson(client, { t: 'teacher_action_ok', message: `Restored ${res.accRestored} student accounts & ${res.lbRestored} Hall of Fame records!` });
      return;
    }

    if (msg.t === 'get_world_boss') {
      const user = getAuthenticatedUser(msg, client);
      sendJson(client, { t: 'world_boss_state', data: buildWorldBossPayload(user ? client.accountKey : '') });
      return;
    }

    if (msg.t === 'claim_world_boss_reward') {
      const user = getAuthenticatedUser(msg, client);
      if (!user || user.role === 'teacher' || user.role === 'guest' || !client.accountKey) {
        sendJson(client, { t: 'err', message: 'Log in as a student to claim World Boss chest!' });
        return;
      }
      ensureDailyState(user);
      const cyc = worldBossState.lastClearedCycle || 0;
      const claimed = Number((worldBossState.claimedCycleByUser || {})[client.accountKey] || 0);
      const eligible = cyc > 0 && Array.isArray(worldBossState.lastClearedContributors) && worldBossState.lastClearedContributors.includes(client.accountKey) && claimed < cyc;
      if (!eligible) {
        sendJson(client, { t: 'world_boss_state', data: buildWorldBossPayload(client.accountKey) });
        return;
      }
      if (!worldBossState.claimedCycleByUser) worldBossState.claimedCycleByUser = {};
      worldBossState.claimedCycleByUser[client.accountKey] = cyc;
      user.coins = (user.coins || 0) + 150;
      const xpRes = applyAccountXp(user, 150);
      if (!user.badges.includes('world_boss_hero')) user.badges.push('world_boss_hero');
      saveWorldBoss();
      saveAccounts();
      sendJson(client, {
        t: 'reward_claimed',
        kind: 'world_boss',
        delta: { coins: 150 + xpRes.bonusCoins, xp: 150, levelsGained: xpRes.levelsGained },
        account: serializeAccount(user),
        vault: buildAccountVault(user)
      });
      sendJson(client, { t: 'world_boss_state', data: buildWorldBossPayload(client.accountKey) });
      return;
    }

    if (msg.t === 'teacher_reset_world_boss') {
      if (!client.isTeacher || !isValidTeacherToken(client.teacherToken)) {
        sendJson(client, { t: 'err', message: 'Teacher login required.' });
        return;
      }
      worldBossState.cycle = (Number(worldBossState.cycle) || 1) + 1;
      const idx = WORLD_BOSS_ORDER.indexOf(worldBossState.bossId);
      worldBossState.bossId = WORLD_BOSS_ORDER[(idx + 1) % WORLD_BOSS_ORDER.length];
      worldBossState.hp = worldBossState.maxHp || WORLD_BOSS_MAX_HP;
      worldBossState.contributors = {};
      saveWorldBoss();
      broadcastWorldBoss();
      sendJson(client, { t: 'teacher_action_ok', message: 'Summoned next School-Wide World Boss!' });
      return;
    }

    if (msg.t === 'get_friends') {
      const user = getAuthenticatedUser(msg, client);
      if (!user || user.role === 'guest') {
        sendJson(client, { t: 'friends_state', data: { friends: [], incoming: [], outgoing: [], onlineCount: 0, pendingCount: 0 } });
        return;
      }
      ensureUserSocial(user);
      sendJson(client, { t: 'friends_state', data: buildFriendsPayload(client.accountKey) });
      return;
    }

    if (msg.t === 'search_players') {
      const user = getAuthenticatedUser(msg, client);
      if (!user || user.role === 'guest') {
        sendJson(client, { t: 'player_search_results', players: [] });
        return;
      }
      ensureUserSocial(user);
      const myKey = client.accountKey;
      const myResolved = resolvePlayerClasses(user);
      const q = String(msg.query || '').trim().toLowerCase();
      const classFilter = String(msg.classFilter || 'all').trim();
      const friendSet = new Set(user.friends);
      const sentSet = new Set(user.friendRequestsOut.map(r => r && r.toKey).filter(Boolean));
      const inSet = new Set(user.friendRequestsIn.map(r => r && r.fromKey).filter(Boolean));

      const results = [];
      for (const [uKey, u] of Object.entries(accountsState.users || {})) {
        if (!u || uKey === myKey) continue;
        if (u.role === 'teacher' && uKey === TEACHER_KEY && (!q || !String(u.username || '').toLowerCase().includes(q))) continue;
        const card = formatFriendCard(uKey, u);
        if (!card) continue;
        if (classFilter === 'my_class' && user.role !== 'teacher') {
          if (card.className !== myResolved.orig && card.streamClass !== myResolved.stream) continue;
        } else if (classFilter !== 'all' && classFilter !== 'my_class') {
          if (card.className !== classFilter && card.streamClass !== classFilter) continue;
        }
        if (q) {
          const hay = `${card.username} ${card.className} ${card.streamClass} ${card.classNo}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        const relation = friendSet.has(uKey) ? 'friend' : inSet.has(uKey) ? 'incoming' : sentSet.has(uKey) ? 'sent' : 'none';
        results.push({ ...card, relation });
      }
      results.sort((a, b) =>
        (PRESENCE_RANK[a.status] - PRESENCE_RANK[b.status]) ||
        (b.level - a.level) ||
        String(a.username || '').localeCompare(String(b.username || ''))
      );
      sendJson(client, { t: 'player_search_results', players: results.slice(0, 30) });
      return;
    }

    if (msg.t === 'friend_request') {
      const user = getAuthenticatedUser(msg, client);
      if (!user || user.role === 'guest') {
        sendJson(client, { t: 'err', message: user && user.role === 'guest' ? 'Friend list is for J1 student accounts — use a 4-letter Online Room code to duel friends!' : 'Log in to add friends!' });
        return;
      }
      const myKey = client.accountKey;
      const targetKey = String(msg.targetKey || '').trim().toLowerCase();
      if (!targetKey || targetKey === myKey) return;
      const target = accountsState.users[targetKey];
      if (!target) {
        sendJson(client, { t: 'err', message: 'Player account not found.' });
        return;
      }
      ensureUserSocial(user);
      ensureUserSocial(target);
      if (user.friends.includes(targetKey)) {
        pushFriendsState(myKey);
        return;
      }
      if (user.friends.length >= 60) {
        sendJson(client, { t: 'err', message: 'Friends list is full (max 60).' });
        return;
      }
      const mutualIdx = user.friendRequestsIn.findIndex(r => r && r.fromKey === targetKey);
      if (mutualIdx !== -1) {
        user.friendRequestsIn.splice(mutualIdx, 1);
        target.friendRequestsOut = target.friendRequestsOut.filter(r => r && r.toKey !== myKey);
        if (!user.friends.includes(targetKey)) user.friends.push(targetKey);
        if (!target.friends.includes(myKey)) target.friends.push(myKey);
        saveAccounts();
        pushFriendsState(myKey);
        pushFriendsState(targetKey);
        sendToUserSockets(targetKey, { t: 'friend_accepted', byKey: myKey, byName: user.username });
        sendToUserSockets(myKey, { t: 'friend_accepted', byKey: targetKey, byName: target.username });
        return;
      }
      if (!user.friendRequestsOut.some(r => r && r.toKey === targetKey)) {
        user.friendRequestsOut.unshift({ toKey: targetKey, createdAt: Date.now() });
        user.friendRequestsOut = user.friendRequestsOut.slice(0, 40);
      }
      if (!target.friendRequestsIn.some(r => r && r.fromKey === myKey)) {
        target.friendRequestsIn.unshift({ fromKey: myKey, createdAt: Date.now() });
        target.friendRequestsIn = target.friendRequestsIn.slice(0, 40);
      }
      saveAccounts();
      pushFriendsState(myKey);
      pushFriendsState(targetKey);
      const card = formatFriendCard(myKey, user);
      sendToUserSockets(targetKey, {
        t: 'friend_request_received',
        fromKey: myKey,
        fromName: user.username,
        fromClass: card ? card.className : '',
        fromLevel: card ? card.level : 1
      });
      return;
    }

    if (msg.t === 'friend_respond') {
      const user = getAuthenticatedUser(msg, client);
      if (!user) return;
      const myKey = client.accountKey;
      const fromKey = String(msg.fromKey || '').trim().toLowerCase();
      const accept = Boolean(msg.accept);
      if (!fromKey || fromKey === myKey) return;
      const fromUser = accountsState.users[fromKey];
      ensureUserSocial(user);
      user.friendRequestsIn = user.friendRequestsIn.filter(r => r && r.fromKey !== fromKey);
      if (fromUser) {
        ensureUserSocial(fromUser);
        fromUser.friendRequestsOut = fromUser.friendRequestsOut.filter(r => r && r.toKey !== myKey);
        if (accept) {
          if (user.friends.length >= 60) {
            sendJson(client, { t: 'err', message: 'Friends list is full (max 60).' });
            return;
          }
          if (!user.friends.includes(fromKey)) user.friends.push(fromKey);
          if (!fromUser.friends.includes(myKey)) fromUser.friends.push(myKey);
        }
      }
      saveAccounts();
      pushFriendsState(myKey);
      if (fromUser) {
        pushFriendsState(fromKey);
        if (accept) sendToUserSockets(fromKey, { t: 'friend_accepted', byKey: myKey, byName: user.username });
      }
      return;
    }

    if (msg.t === 'friend_cancel') {
      const user = getAuthenticatedUser(msg, client);
      if (!user) return;
      const myKey = client.accountKey;
      const targetKey = String(msg.targetKey || '').trim().toLowerCase();
      ensureUserSocial(user);
      user.friendRequestsOut = user.friendRequestsOut.filter(r => r && r.toKey !== targetKey);
      const target = accountsState.users[targetKey];
      if (target) {
        ensureUserSocial(target);
        target.friendRequestsIn = target.friendRequestsIn.filter(r => r && r.fromKey !== myKey);
        pushFriendsState(targetKey);
      }
      saveAccounts();
      pushFriendsState(myKey);
      return;
    }

    if (msg.t === 'friend_remove') {
      const user = getAuthenticatedUser(msg, client);
      if (!user) return;
      const myKey = client.accountKey;
      const targetKey = String(msg.targetKey || '').trim().toLowerCase();
      ensureUserSocial(user);
      user.friends = user.friends.filter(k => k !== targetKey);
      const target = accountsState.users[targetKey];
      if (target) {
        ensureUserSocial(target);
        target.friends = target.friends.filter(k => k !== myKey);
        pushFriendsState(targetKey);
      }
      saveAccounts();
      pushFriendsState(myKey);
      return;
    }

    if (msg.t === 'invite_friend') {
      const user = getAuthenticatedUser(msg, client);
      if (!user || user.role === 'guest') {
        sendJson(client, { t: 'err', message: user && user.role === 'guest' ? 'Visitor Demo uses 4-letter Online Room codes to duel!' : 'Log in to invite friends!' });
        return;
      }
      pruneActiveInvites();
      const myKey = client.accountKey;
      const targetKey = String(msg.targetKey || '').trim().toLowerCase();
      const target = accountsState.users[targetKey];
      if (!target || targetKey === myKey) {
        sendJson(client, { t: 'err', message: 'Friend account not found.' });
        return;
      }
      ensureUserSocial(user);
      if (user.role !== 'teacher' && !user.friends.includes(targetKey)) {
        sendJson(client, { t: 'err', message: 'Add this player as a friend first to send direct invites!' });
        return;
      }
      const pres = getUserPresence(targetKey);
      if (pres.status === 'offline') {
        sendJson(client, { t: 'err', message: `${target.username} is currently offline.` });
        return;
      }
      if (pres.status === 'in_battle') {
        sendJson(client, { t: 'err', message: `${target.username} is currently in a battle!` });
        return;
      }

      const reqBossMode = Boolean(msg.bossMode);
      const reqBossIdx = clampInt(msg.bossIndex, 0, 3);
      const reqTeamMode = reqBossMode ? '1v1' : (msg.teamMode === '3v3' ? '3v3' : msg.teamMode === '2v2' ? '2v2' : '1v1');
      const existingCode = String(msg.existingCode || '').trim().toUpperCase();

      let code = '';
      let room = existingCode ? rooms.get(existingCode) : null;
      if (room && room.host === client && !room.guest && !room.guestToken) {
        code = existingCode;
      } else {
        detachFromRoom(client, true);
        client.playerName = cleanName(user.username, 'PLAYER 1');
        client.teamMode = reqTeamMode;
        client.bossMode = reqBossMode;
        client.bossIndex = reqBossIdx;
        code = makeRoomCode();
        const hostToken = makeReconnectToken();
        client.roomCode = code;
        client.side = 0;
        room = {
          code,
          host: client,
          guest: null,
          hostId: client.id || '',
          guestId: '',
          hostToken,
          guestToken: '',
          hostName: client.playerName,
          guestName: '',
          hostAccountKey: client.accountKey || '',
          guestAccountKey: '',
          hostDisconnectedAt: 0,
          guestDisconnectedAt: 0,
          disconnectDeadline: 0,
          pendingFor: { 0: [], 1: [] },
          teamMode: reqTeamMode,
          bossMode: reqBossMode,
          bossIndex: reqBossIdx,
          createdAt: Date.now()
        };
        rooms.set(code, room);
        notifyClientChanged(client);
        saveRuntimeSessions();
        sendJson(client, { t: 'room_created', code, side: 0, reconnectToken: hostToken, bossMode: reqBossMode, bossIndex: reqBossIdx, online: clients.size });
        broadcastOpenRooms();
        notifyFriendsPresence(myKey);
      }

      const inviteId = crypto.randomBytes(6).toString('hex');
      const fromCard = formatFriendCard(myKey, user);
      const expiresAt = Date.now() + 30000;
      const inv = {
        id: inviteId,
        inviteId,
        code,
        fromKey: myKey,
        fromName: user.username,
        fromClass: fromCard ? fromCard.className : '',
        fromLevel: fromCard ? fromCard.level : 1,
        fromTitle: fromCard ? fromCard.titleName : '',
        toKey: targetKey,
        teamMode: room.teamMode || reqTeamMode,
        bossMode: Boolean(room.bossMode),
        bossIndex: Number(room.bossIndex) || 0,
        createdAt: Date.now(),
        expiresAt
      };
      activeInvites.set(inviteId, inv);
      saveRuntimeSessions();
      sendJson(client, {
        t: 'invite_sent',
        inviteId,
        code,
        toKey: targetKey,
        toName: target.username,
        teamMode: inv.teamMode,
        bossMode: inv.bossMode,
        bossIndex: inv.bossIndex,
        expiresAt
      });
      sendToUserSockets(targetKey, { t: 'battle_invite', ...inv });
      return;
    }

    if (msg.t === 'respond_invite') {
      const user = getAuthenticatedUser(msg, client);
      if (!user) {
        sendJson(client, { t: 'err', message: 'Log in to accept battle invites!' });
        return;
      }
      pruneActiveInvites();
      const myKey = client.accountKey;
      const inviteId = String(msg.inviteId || '').trim();
      const accept = Boolean(msg.accept);
      const inv = activeInvites.get(inviteId);
      if (!inv || inv.toKey !== myKey) {
        sendJson(client, { t: 'invite_dismissed', inviteId });
        if (accept) sendJson(client, { t: 'err', message: 'Invite expired or room closed.' });
        return;
      }
      activeInvites.delete(inviteId);
      saveRuntimeSessions();
      sendToUserSockets(myKey, { t: 'invite_dismissed', inviteId });
      if (!accept) {
        sendToUserSockets(inv.fromKey, { t: 'invite_declined', inviteId, byKey: myKey, byName: user.username, code: inv.code });
        return;
      }
      const room = rooms.get(inv.code);
      if (!room || !room.host) {
        sendJson(client, { t: 'err', message: 'Match room expired.' });
        return;
      }
      if (room.guest || room.guestToken) {
        sendJson(client, { t: 'err', message: `Room ${inv.code} is already full.` });
        return;
      }
      if (room.host === client) return;
      detachFromRoom(client, true);
      client.playerName = cleanName(user.username, 'PLAYER 2');
      client.roomCode = inv.code;
      client.side = 1;
      room.guest = client;
      room.guestId = client.id || '';
      room.guestName = client.playerName;
      room.guestAccountKey = myKey || '';
      if (!room.hostToken) room.hostToken = makeReconnectToken();
      room.guestToken = makeReconnectToken();
      notifyClientChanged(client);
      saveRuntimeSessions();

      sendJson(room.host, {
        t: 'room_ready',
        code: inv.code,
        side: 0,
        reconnectToken: room.hostToken,
        hostName: room.host.playerName,
        guestName: client.playerName,
        hostAccountKey: room.host.accountKey || '',
        guestAccountKey: myKey,
        teamMode: room.teamMode,
        bossMode: Boolean(room.bossMode),
        bossIndex: Number(room.bossIndex) || 0,
        quick: false
      });
      sendJson(client, {
        t: 'room_ready',
        code: inv.code,
        side: 1,
        reconnectToken: room.guestToken,
        hostName: room.host.playerName,
        guestName: client.playerName,
        hostAccountKey: room.host.accountKey || '',
        guestAccountKey: myKey,
        teamMode: room.teamMode,
        bossMode: Boolean(room.bossMode),
        bossIndex: Number(room.bossIndex) || 0,
        quick: false
      });
      broadcastOpenRooms();
      if (room.host.accountKey) notifyFriendsPresence(room.host.accountKey);
      notifyFriendsPresence(myKey);
      return;
    }

    if (msg.t === 'create_room') {
      detachFromRoom(client, true);
      client.playerName = cleanName(msg.name, 'PLAYER 1');
      client.teamMode = msg.teamMode === '3v3' ? '3v3' : msg.teamMode === '2v2' ? '2v2' : '1v1';
      client.bossMode = Boolean(msg.bossMode);
      client.bossIndex = clampInt(msg.bossIndex, 0, 3);
      const code = makeRoomCode();
      const hostToken = makeReconnectToken();
      client.roomCode = code;
      client.side = 0;
      rooms.set(code, {
        code,
        host: client,
        guest: null,
        hostId: client.id || '',
        guestId: '',
        hostToken,
        guestToken: '',
        hostName: client.playerName,
        guestName: '',
        hostAccountKey: client.accountKey || '',
        guestAccountKey: '',
        hostDisconnectedAt: 0,
        guestDisconnectedAt: 0,
        disconnectDeadline: 0,
        pendingFor: { 0: [], 1: [] },
        teamMode: client.bossMode ? '1v1' : client.teamMode,
        bossMode: client.bossMode,
        bossIndex: client.bossIndex,
        createdAt: Date.now()
      });
      saveRuntimeSessions();
      sendJson(client, { t: 'room_created', code, side: 0, reconnectToken: hostToken, bossMode: client.bossMode, bossIndex: client.bossIndex, online: clients.size });
      broadcastOpenRooms();
      if (client.accountKey) notifyFriendsPresence(client.accountKey);
      return;
    }

    if (msg.t === 'join_room') {
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room || !room.host) {
        sendJson(client, { t: 'err', message: `Room ${code || '????'} not found.` });
        return;
      }
      if (room.guest || room.guestToken) {
        sendJson(client, { t: 'err', message: `Room ${code} is already full.` });
        return;
      }
      if (room.host === client) return;
      detachFromRoom(client, true);
      client.playerName = cleanName(msg.name, 'PLAYER 2');
      client.roomCode = code;
      client.side = 1;
      room.guest = client;
      room.guestId = client.id || '';
      room.guestName = client.playerName;
      room.guestAccountKey = client.accountKey || '';
      if (!room.hostToken) room.hostToken = makeReconnectToken();
      room.guestToken = makeReconnectToken();
      notifyClientChanged(client);
      saveRuntimeSessions();

      sendJson(room.host, {
        t: 'room_ready',
        code,
        side: 0,
        reconnectToken: room.hostToken,
        hostName: room.host.playerName,
        guestName: client.playerName,
        hostAccountKey: room.host.accountKey || '',
        guestAccountKey: client.accountKey || '',
        teamMode: room.teamMode,
        bossMode: Boolean(room.bossMode),
        bossIndex: Number(room.bossIndex) || 0,
        quick: false
      });
      sendJson(client, {
        t: 'room_ready',
        code,
        side: 1,
        reconnectToken: room.guestToken,
        hostName: room.host.playerName,
        guestName: client.playerName,
        hostAccountKey: room.host.accountKey || '',
        guestAccountKey: client.accountKey || '',
        teamMode: room.teamMode,
        bossMode: Boolean(room.bossMode),
        bossIndex: Number(room.bossIndex) || 0,
        quick: false
      });
      broadcastOpenRooms();
      if (room.host.accountKey) notifyFriendsPresence(room.host.accountKey);
      if (client.accountKey) notifyFriendsPresence(client.accountKey);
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
      const hostToken = makeReconnectToken();
      const guestToken = makeReconnectToken();
      host.roomCode = code;
      host.side = 0;
      client.roomCode = code;
      client.side = 1;
      notifyClientChanged(host);
      rooms.set(code, {
        code,
        host,
        guest: client,
        hostId: host.id || '',
        guestId: client.id || '',
        hostToken,
        guestToken,
        hostName: host.playerName,
        guestName: client.playerName,
        hostAccountKey: host.accountKey || '',
        guestAccountKey: client.accountKey || '',
        hostDisconnectedAt: 0,
        guestDisconnectedAt: 0,
        disconnectDeadline: 0,
        pendingFor: { 0: [], 1: [] },
        teamMode: host.bossMode ? '1v1' : host.teamMode,
        bossMode: Boolean(host.bossMode),
        bossIndex: Number(host.bossIndex) || 0,
        createdAt: Date.now()
      });
      saveRuntimeSessions();

      sendJson(host, {
        t: 'room_ready',
        code,
        side: 0,
        reconnectToken: hostToken,
        hostName: host.playerName,
        guestName: client.playerName,
        hostAccountKey: host.accountKey || '',
        guestAccountKey: client.accountKey || '',
        teamMode: host.bossMode ? '1v1' : host.teamMode,
        bossMode: Boolean(host.bossMode),
        bossIndex: Number(host.bossIndex) || 0,
        quick: true
      });
      sendJson(client, {
        t: 'room_ready',
        code,
        side: 1,
        reconnectToken: guestToken,
        hostName: host.playerName,
        guestName: client.playerName,
        hostAccountKey: host.accountKey || '',
        guestAccountKey: client.accountKey || '',
        teamMode: host.bossMode ? '1v1' : host.teamMode,
        bossMode: Boolean(host.bossMode),
        bossIndex: Number(host.bossIndex) || 0,
        quick: true
      });
      if (host.accountKey) notifyFriendsPresence(host.accountKey);
      if (client.accountKey) notifyFriendsPresence(client.accountKey);
      return;
    }

    if (msg.t === 'rejoin_room') {
      const code = String(msg.code || '').trim().toUpperCase();
      const tok = String(msg.reconnectToken || '').trim();
      const room = rooms.get(code);
      if (!room || !tok) {
        sendJson(client, { t: 'rejoin_failed', code, message: 'Match room expired.' });
        return;
      }
      let side = -1;
      if (tok === room.hostToken) side = 0;
      else if (tok === room.guestToken) side = 1;
      if (side === -1) {
        sendJson(client, { t: 'rejoin_failed', code, message: 'Match session expired.' });
        return;
      }
      room.disconnectDeadline = 0;
      const existing = side === 0 ? room.host : room.guest;
      if (existing && existing !== client) {
        existing.roomCode = null;
        existing.side = null;
        notifyClientChanged(existing);
        closeClient(existing);
      }
      detachFromRoom(client, false);
      client.roomCode = code;
      client.side = side;
      client.playerName = side === 0 ? (room.hostName || client.playerName || 'PLAYER 1') : (room.guestName || client.playerName || 'PLAYER 2');
      if (side === 0) {
        room.host = client;
        room.hostId = client.id || '';
        room.hostDisconnectedAt = 0;
      } else {
        room.guest = client;
        room.guestId = client.id || '';
        room.guestDisconnectedAt = 0;
      }
      saveRuntimeSessions();
      sendJson(client, {
        t: 'room_rejoined',
        code,
        side,
        reconnectToken: tok,
        hostName: room.hostName || (room.host ? room.host.playerName : 'PLAYER 1'),
        guestName: room.guestName || (room.guest ? room.guest.playerName : 'PLAYER 2'),
        teamMode: room.teamMode || '1v1',
        bossMode: Boolean(room.bossMode),
        bossIndex: Number(room.bossIndex) || 0
      });
      const peer = side === 0 ? room.guest : room.host;
      if (peer) {
        sendJson(peer, { t: 'peer_reconnected', code, side });
      }
      const queued = (room.pendingFor && room.pendingFor[side]) ? room.pendingFor[side].splice(0) : [];
      for (const qData of queued) {
        sendJson(client, { t: 'relay', from: 1 - side, data: qData });
      }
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
      const targetSide = room.host === client ? 1 : 0;
      const peer = targetSide === 1 ? room.guest : room.host;
      if (peer) {
        sendJson(peer, { t: 'relay', from: client.side, data: msg.data });
      } else {
        queuePendingRelay(room, targetSide, msg.data);
      }
      return;
    }

    // ===== Wireless Phone/iPad Gamepad Hub (AirConsole Mode — TV Arena) =====
    if (msg.t === 'pad_host_create') {
      detachFromPad(client, true);
      const code = makePadCode();
      const session = { code, host: client, pads: [null, null], createdAt: Date.now() };
      padSessions.set(code, session);
      client.padCode = code;
      client.padRole = 'host';
      client.padSide = null;
      sendJson(client, { t: 'pad_hosted', code, slots: buildPadSlotsPayload(session) });
      return;
    }
    if (msg.t === 'pad_host_close') {
      detachFromPad(client, true);
      return;
    }
    if (msg.t === 'pad_join') {
      const code = String(msg.code || '').trim().toUpperCase().slice(0, 6);
      const session = padSessions.get(code);
      if (!session || !session.host || session.host.closed) {
        sendJson(client, { t: 'pad_join_err', message: `TV code "${code || '?'}" not found. Check the TV screen!` });
        return;
      }
      detachFromPad(client, true);
      let reqSlot = (msg.slot === 0 || msg.slot === 1) ? msg.slot : -1;
      let side = -1;
      if (reqSlot === 0 || reqSlot === 1) {
        side = reqSlot;
        const old = session.pads[side];
        if (old && old !== client) {
          old.padCode = null; old.padRole = null; old.padSide = null;
          if (!old.closed) sendJson(old, { t: 'pad_host_closed', code, message: 'Replaced by another player on this slot.' });
        }
      } else {
        if (!session.pads[0]) side = 0;
        else if (!session.pads[1]) side = 1;
        else {
          sendJson(client, { t: 'pad_join_err', message: 'Both P1 and P2 pads are full! Ask the teacher to kick/swap.' });
          return;
        }
      }
      const cleanName = String(msg.name || (client.accountName || `PLAYER ${side + 1}`)).replace(/[\r\n\t]+/g, ' ').trim().slice(0, 16) || `PLAYER ${side + 1}`;
      client.playerName = cleanName;
      client.padCode = code;
      client.padRole = 'pad';
      client.padSide = side;
      session.pads[side] = client;
      sendJson(client, { t: 'pad_joined', code, side, name: cleanName, slots: buildPadSlotsPayload(session) });
      notifyPadSessionSlots(session);
      return;
    }
    if (msg.t === 'pad_leave') {
      detachFromPad(client, true);
      return;
    }
    if (msg.t === 'pad_swap_slots') {
      const session = client.padCode && padSessions.get(client.padCode);
      if (!session || session.host !== client) return;
      const tmp = session.pads[0];
      session.pads[0] = session.pads[1];
      session.pads[1] = tmp;
      for (let s = 0; s < 2; s++) {
        if (session.pads[s]) {
          session.pads[s].padSide = s;
          sendJson(session.pads[s], { t: 'pad_joined', code: session.code, side: s, name: session.pads[s].playerName, slots: buildPadSlotsPayload(session) });
        }
      }
      notifyPadSessionSlots(session);
      return;
    }
    if (msg.t === 'pad_kick_slot') {
      const session = client.padCode && padSessions.get(client.padCode);
      if (!session || session.host !== client) return;
      const side = msg.side === 1 ? 1 : 0;
      const target = session.pads[side];
      if (target) {
        session.pads[side] = null;
        target.padCode = null; target.padRole = null; target.padSide = null;
        if (!target.closed) sendJson(target, { t: 'pad_host_closed', code: session.code, message: 'Teacher freed your slot — thanks for playing!' });
      }
      if (session.host && !session.host.closed) sendJson(session.host, { t: 'pad_input', side, kind: 'release_all' });
      notifyPadSessionSlots(session);
      return;
    }
    if (msg.t === 'pad_input') {
      const session = client.padCode && padSessions.get(client.padCode);
      if (!session || client.padRole !== 'pad' || !session.host || session.host.closed) return;
      sendJson(session.host, {
        t: 'pad_input',
        side: client.padSide === 1 ? 1 : 0,
        kind: String(msg.kind || '').slice(0, 16),
        act: String(msg.act || '').slice(0, 16),
        on: Boolean(msg.on),
        idx: Number.isFinite(Number(msg.idx)) ? Number(msg.idx) : -1,
        fid: String(msg.fid || '').slice(0, 20)
      });
      return;
    }
    if (msg.t === 'pad_tv_state') {
      const session = client.padCode && padSessions.get(client.padCode);
      if (!session || session.host !== client) return;
      const payload = { t: 'pad_tv_state', code: session.code, data: msg.data || {} };
      for (let s = 0; s < 2; s++) {
        const p = session.pads[s];
        if (p && !p.closed) sendJson(p, payload);
      }
      return;
    }

    // ===== Starlight Studio (Pet Nursery, Dress-Up, Gacha, Runway & Lookbook) =====
    if (msg.t === 'studio_save') {
      const user = getAuthenticatedUser(msg, client);
      if (!user) return;
      ensureDailyState(user);
      const st = ensureUserStudio(user);
      if (msg.theme && STUDIO_THEMES.includes(String(msg.theme))) {
        st.theme = String(msg.theme);
      }
      if (msg.outfit && typeof msg.outfit === 'object') {
        const oIn = msg.outfit;
        const unlocked = new Set(st.unlockedAccessories);
        if (STUDIO_MUSE_IDS.includes(String(oIn.heroId || ''))) {
          st.outfit.heroId = String(oIn.heroId);
        }
        if (STUDIO_OUTFIT_MODES.includes(String(oIn.outfitId || ''))) {
          const wantCouture = String(oIn.outfitId) === 'couture';
          st.outfit.outfitId = (!wantCouture || unlocked.has('couture_' + st.outfit.heroId)) ? String(oIn.outfitId) : 'casual';
        }
        if (STUDIO_PET_IDS.includes(String(oIn.petId || ''))) {
          st.outfit.petId = String(oIn.petId);
        }
        if (oIn.bgId && unlocked.has(String(oIn.bgId))) st.outfit.bgId = String(oIn.bgId);
        if (oIn.headId && (oIn.headId === 'acc_none' || unlocked.has(String(oIn.headId)))) st.outfit.headId = String(oIn.headId);
        if (oIn.fxId && (oIn.fxId === 'fx_none' || unlocked.has(String(oIn.fxId)))) st.outfit.fxId = String(oIn.fxId);
        if (oIn.propId && (oIn.propId === 'prop_none' || unlocked.has(String(oIn.propId)))) st.outfit.propId = String(oIn.propId);
      }
      if (user.role !== 'guest') saveAccounts();
      else saveRuntimeSessions();
      sendJson(client, { t: 'account_state', account: serializeAccount(user), vault: buildAccountVault(user) });
      return;
    }

    if (msg.t === 'studio_feed_pet') {
      const user = getAuthenticatedUser(msg, client);
      if (!user) {
        sendJson(client, { t: 'err', message: 'Log in to feed and bond with your pets!' });
        return;
      }
      ensureDailyState(user);
      const st = ensureUserStudio(user);
      const petId = STUDIO_PET_IDS.includes(String(msg.petId || '')) ? String(msg.petId) : st.outfit.petId;
      if (st.treats < 1) {
        sendJson(client, { t: 'err', message: 'No Treats left! Play a 5-question Grammar Quiz to earn Treats.' });
        return;
      }
      st.treats -= 1;
      if (!st.petBonds[petId]) st.petBonds[petId] = { lv: 1, xp: 0, happy: 80, lastFed: 0 };
      const b = st.petBonds[petId];
      b.xp = (Number(b.xp) || 0) + 25;
      b.happy = 100;
      b.lastFed = Date.now();
      let leveledUp = false;
      while ((Number(b.lv) || 1) < 10 && b.xp >= (Number(b.lv) || 1) * 40) {
        b.xp -= (Number(b.lv) || 1) * 40;
        b.lv = (Number(b.lv) || 1) + 1;
        leveledUp = true;
      }
      if (b.lv >= 10) b.xp = Math.min(b.xp, 400);
      if (user.role !== 'guest') saveAccounts();
      else saveRuntimeSessions();
      sendJson(client, { t: 'studio_pet_fed', petId, bond: { ...b }, leveledUp });
      sendJson(client, { t: 'account_state', account: serializeAccount(user), vault: buildAccountVault(user) });
      return;
    }

    if (msg.t === 'studio_gacha') {
      const user = getAuthenticatedUser(msg, client);
      if (!user) {
        sendJson(client, { t: 'err', message: 'Log in to open Starlight Wish Capsules!' });
        return;
      }
      ensureDailyState(user);
      const st = ensureUserStudio(user);
      const useCoins = Boolean(msg.useCoins);
      if (useCoins) {
        if ((user.coins || 0) < 80) {
          sendJson(client, { t: 'err', message: 'Need 80 Storm Coins to wish!' });
          return;
        }
        user.coins -= 80;
      } else {
        if (st.ribbons < 3) {
          sendJson(client, { t: 'err', message: 'Need 3 Ribbons (or 80 Storm Coins) to wish!' });
          return;
        }
        st.ribbons -= 3;
      }
      const locked = STUDIO_GACHA_POOL.filter(it => !st.unlockedAccessories.includes(it.id));
      let item = null;
      let duplicateBonus = false;
      if (locked.length > 0) {
        item = locked[Math.floor(Math.random() * locked.length)];
        st.unlockedAccessories.push(item.id);
      } else {
        duplicateBonus = true;
        item = STUDIO_GACHA_POOL[Math.floor(Math.random() * STUDIO_GACHA_POOL.length)];
        st.ribbons += 1;
        const pid = st.outfit.petId || 'bp_capybara';
        if (!st.petBonds[pid]) st.petBonds[pid] = { lv: 1, xp: 0, happy: 100, lastFed: 0 };
        st.petBonds[pid].xp = (Number(st.petBonds[pid].xp) || 0) + 25;
      }
      if (user.role !== 'guest') saveAccounts();
      else saveRuntimeSessions();
      sendJson(client, { t: 'studio_gacha_result', item, duplicateBonus });
      sendJson(client, { t: 'account_state', account: serializeAccount(user), vault: buildAccountVault(user) });
      return;
    }

    if (msg.t === 'studio_quiz_complete') {
      const user = getAuthenticatedUser(msg, client);
      if (!user) return;
      ensureDailyState(user);
      const st = ensureUserStudio(user);
      const total = clampInt(msg.total, 1, 20);
      const correct = clampInt(msg.correct, 0, total);
      const acc = Math.round((correct / Math.max(1, total)) * 100);
      const isRunway = Boolean(msg.isRunway);
      const runwayScore = isRunway ? clampInt(msg.runwayScore, 0, 1000) : 0;

      const underCap = st.dailyStudioQuizzes < 8;
      st.dailyStudioQuizzes += 1;
      const meetsMin = correct >= 2;
      const treatsGain = !meetsMin ? correct : (underCap ? correct : 1);
      const ribbonsGain = (underCap && meetsMin) ? (acc >= 80 ? 2 : 1) : 0;
      st.treats = Math.min(9999, st.treats + treatsGain);
      st.ribbons = Math.min(9999, st.ribbons + ribbonsGain);
      if (isRunway) {
        st.runwayRuns += 1;
        if (runwayScore > st.bestRunwayScore) st.bestRunwayScore = runwayScore;
      }
      const remainCoins = Math.max(0, DAILY_MATCH_COIN_CAP - (Number(user.dailyCoinsEarned) || 0));
      const rawCoins = meetsMin ? clampInt(8 + correct * 2 + (isRunway ? 6 : 0), 4, 40) : 0;
      const coinsGain = Math.min(remainCoins, rawCoins);
      user.dailyCoinsEarned = (Number(user.dailyCoinsEarned) || 0) + coinsGain;
      user.coins = (user.coins || 0) + coinsGain;

      const remainXp = Math.max(0, DAILY_MATCH_XP_CAP - (Number(user.dailyXpEarned) || 0));
      const xpGain = Math.min(remainXp, clampInt(12 + correct * 3, 8, 60));
      user.dailyXpEarned = (Number(user.dailyXpEarned) || 0) + xpGain;
      user.xp = (user.xp || 0) + xpGain;
      while (user.xp >= xpNeededForLevel(user.level || 1)) {
        user.xp -= xpNeededForLevel(user.level || 1);
        user.level = (user.level || 1) + 1;
      }
      if (!user.stats) user.stats = { matches: 0, wins: 0, bossClears: 0, correct: 0, bestCombo: 0 };
      user.stats.correct = (Number(user.stats.correct) || 0) + correct;

      if (user.role !== 'guest') saveAccounts();
      else saveRuntimeSessions();
      sendJson(client, { t: 'studio_quiz_reward', treatsGain, ribbonsGain, coinsGain, xpGain, acc, isRunway, runwayScore });
      sendJson(client, { t: 'account_state', account: serializeAccount(user), vault: buildAccountVault(user) });
      return;
    }

    if (msg.t === 'studio_get_lookbook') {
      ensureLookbookState();
      sendJson(client, { t: 'studio_lookbook', looks: accountsState.lookbook.slice(0, 60) });
      return;
    }

    if (msg.t === 'studio_publish_look') {
      const user = getAuthenticatedUser(msg, client);
      if (!user || user.role === 'guest' || !client.accountKey) {
        sendJson(client, { t: 'err', message: 'Log in with your Student Account to publish to the Class Lookbook!' });
        return;
      }
      ensureDailyState(user);
      const st = ensureUserStudio(user);
      ensureLookbookState();
      const rawCap = String(msg.caption || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 40);
      const safeCap = isUnsafeName(rawCap) ? 'My Starlight Look!' : (rawCap || 'My Starlight Look!');
      const rawTag = String(msg.themeTag || 'Free Style').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 32);
      const safeTag = isUnsafeName(rawTag) ? 'Free Style' : rawTag;
      const petId = st.outfit.petId || 'pet_cat';
      const petLv = (st.petBonds && st.petBonds[petId] && Number(st.petBonds[petId].lv)) || 1;
      const existing = accountsState.lookbook.find(x => x && x.id === client.accountKey);
      const entry = {
        id: client.accountKey,
        username: user.username,
        className: user.className || 'Junior 1A',
        streamClass: user.streamClass || 'J1 Class 1',
        classNo: sanitizeClassNo(user.classNo),
        outfit: { ...st.outfit },
        petLv,
        themeTag: safeTag,
        caption: safeCap,
        score: clampInt(msg.score || st.bestRunwayScore || 0, 0, 1000),
        hearts: existing ? (Number(existing.hearts) || 0) : 0,
        updatedAt: Date.now()
      };
      accountsState.lookbook = accountsState.lookbook.filter(x => x && x.id !== client.accountKey);
      accountsState.lookbook.push(entry);
      accountsState.lookbook.sort((a, b) => ((Number(b.hearts) || 0) - (Number(a.hearts) || 0)) || ((Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0)));
      if (accountsState.lookbook.length > 80) accountsState.lookbook.length = 80;
      saveAccounts();
      broadcastLookbook();
      return;
    }

    if (msg.t === 'studio_vote_look') {
      const user = getAuthenticatedUser(msg, client);
      if (!user || user.role === 'guest' || !client.accountKey) {
        sendJson(client, { t: 'err', message: 'Log in with your Student Account to send Stars!' });
        return;
      }
      ensureDailyState(user);
      const st = ensureUserStudio(user);
      ensureLookbookState();
      const lookId = String(msg.lookId || '').trim();
      const look = accountsState.lookbook.find(x => x && x.id === lookId);
      if (!look) {
        sendJson(client, { t: 'err', message: 'Look not found.' });
        return;
      }
      if (look.id === client.accountKey) {
        sendJson(client, { t: 'err', message: 'You cannot vote for your own look!' });
        return;
      }
      const today = getSchoolDateStr(0);
      if (st.votedLooks[lookId] === today) {
        sendJson(client, { t: 'err', message: 'Already sent a Star to this look today!' });
        return;
      }
      st.votedLooks[lookId] = today;
      look.hearts = (Number(look.hearts) || 0) + 1;
      if (st.dailyVoteTreat < 5) {
        st.dailyVoteTreat += 1;
        st.treats += 1;
      }
      const creator = accountsState.users && accountsState.users[look.id];
      if (creator) {
        const cst = ensureUserStudio(creator);
        cst.heartsReceived += 1;
        if (cst.dailyHeartBonus < 5) {
          cst.dailyHeartBonus += 1;
          cst.ribbons += 1;
          creator.coins = (creator.coins || 0) + 5;
        }
        for (const c of clients) {
          if (c && c.accountKey === look.id) {
            sendJson(c, { t: 'account_state', account: serializeAccount(creator), vault: buildAccountVault(creator) });
          }
        }
      }
      accountsState.lookbook.sort((a, b) => ((Number(b.hearts) || 0) - (Number(a.hearts) || 0)) || ((Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0)));
      saveAccounts();
      sendJson(client, { t: 'account_state', account: serializeAccount(user), vault: buildAccountVault(user) });
      broadcastLookbook();
      return;
    }
  }

  function onMessage(client, rawText) {
    handleWsMessage(client, rawText);
    notifyClientChanged(client);
  }

  function getHealthPayload() {
    return {
      ok: true,
      online: clients.size,
      rooms: rooms.size,
      matches: leaderboardState.totalMatches || 0,
      accounts: Object.keys(accountsState.users || {}).filter(k => k !== TEACHER_KEY).length,
      storage: getStorageMode()
    };
  }

  function getBackupPayload() {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      storage: getStorageMode(),
      leaderboard: leaderboardState,
      worldBoss: worldBossState,
      accounts: {
        users: Object.fromEntries(Object.entries(accountsState.users || {}).filter(([k]) => k !== TEACHER_KEY)),
        vouchers: accountsState.vouchers || [],
        redemptions: accountsState.redemptions || [],
        teacherSocial: (() => {
          const t = accountsState.users && accountsState.users[TEACHER_KEY];
          if (!t) return { friends: [], friendRequestsIn: [], friendRequestsOut: [] };
          ensureUserSocial(t);
          return {
            friends: t.friends.slice(),
            friendRequestsIn: t.friendRequestsIn.slice(),
            friendRequestsOut: t.friendRequestsOut.slice()
          };
        })(),
        updatedAt: accountsState.updatedAt || Date.now()
      }
    };
  }

  function mergeSocialLists(dst, src) {
    ensureUserSocial(dst);
    const fSet = new Set(dst.friends || []);
    if (Array.isArray(src && src.friends)) {
      for (const fk of src.friends) {
        if (typeof fk === 'string' && fk.trim()) fSet.add(fk.trim().toLowerCase());
      }
    }
    dst.friends = Array.from(fSet).slice(0, 60);

    const inMap = new Map();
    for (const r of dst.friendRequestsIn || []) if (r && r.fromKey) inMap.set(r.fromKey, r);
    if (Array.isArray(src && src.friendRequestsIn)) {
      for (const r of src.friendRequestsIn) {
        if (r && r.fromKey && !dst.friends.includes(r.fromKey) && !inMap.has(r.fromKey)) inMap.set(r.fromKey, r);
      }
    }
    dst.friendRequestsIn = Array.from(inMap.values()).slice(0, 40);

    const outMap = new Map();
    for (const r of dst.friendRequestsOut || []) if (r && r.toKey) outMap.set(r.toKey, r);
    if (Array.isArray(src && src.friendRequestsOut)) {
      for (const r of src.friendRequestsOut) {
        if (r && r.toKey && !dst.friends.includes(r.toKey) && !outMap.has(r.toKey)) outMap.set(r.toKey, r);
      }
    }
    dst.friendRequestsOut = Array.from(outMap.values()).slice(0, 40);
  }

  function mergeUserAccountMonotonic(cur, inc) {
    const curLv = Number(cur.level) || 1;
    const incLv = Number(inc.level) || 1;
    if (incLv > curLv || (incLv === curLv && (Number(inc.xp) || 0) > (Number(cur.xp) || 0))) {
      cur.level = incLv;
      cur.xp = Number(inc.xp) || 0;
    }
    cur.coins = Math.max(Number(cur.coins) || 0, Number(inc.coins) || 0);
    cur.passXp = Math.max(Number(cur.passXp) || 0, Number(inc.passXp) || 0);
    cur.loginStreak = Math.max(Number(cur.loginStreak) || 1, Number(inc.loginStreak) || 1);
    cur.dailyMatchesCount = Math.max(Number(cur.dailyMatchesCount) || 0, Number(inc.dailyMatchesCount) || 0);
    if (inc.classNo) cur.classNo = cur.classNo || inc.classNo;
    if (inc.className && (!cur.className || cur.className === 'Junior 1A')) cur.className = inc.className;
    if (inc.streamClass && (!cur.streamClass || cur.streamClass === 'J1 Class 1')) cur.streamClass = inc.streamClass;
    if (inc.salt && inc.pinHash && (!cur.salt || !cur.pinHash)) { cur.salt = inc.salt; cur.pinHash = inc.pinHash; }

    // Stats monotonic max
    const cs = (cur.stats && typeof cur.stats === 'object') ? cur.stats : {};
    const is = (inc.stats && typeof inc.stats === 'object') ? inc.stats : {};
    cur.stats = {
      ...cs,
      matches: Math.max(Number(cs.matches) || 0, Number(is.matches) || 0),
      wins: Math.max(Number(cs.wins) || 0, Number(is.wins) || 0),
      bossClears: Math.max(Number(cs.bossClears) || 0, Number(is.bossClears) || 0),
      bestTowerFloor: Math.max(Number(cs.bestTowerFloor) || 0, Number(is.bestTowerFloor) || 0),
      correct: Math.max(Number(cs.correct) || 0, Number(is.correct) || 0),
      bestCombo: Math.max(Number(cs.bestCombo) || 0, Number(is.bestCombo) || 0)
    };

    // Union ownedItems, badges, passClaimed
    cur.ownedItems = Array.from(new Set([...(cur.ownedItems || []), ...(inc.ownedItems || [])]));
    cur.badges = Array.from(new Set([...(cur.badges || []), ...(inc.badges || [])]));
    cur.passClaimed = Array.from(new Set([...(cur.passClaimed || []), ...(inc.passClaimed || [])]));

    // Union mistakes (dedup by id || prompt, cap 40)
    const mIds = new Set();
    const mMerged = [];
    for (const m of [...(cur.mistakes || []), ...(inc.mistakes || [])]) {
      const clean = sanitizeMistakeItem(m);
      if (!clean) continue;
      const mk = clean.id || clean.prompt;
      if (mk && !mIds.has(mk)) {
        mIds.add(mk);
        mMerged.push(clean);
      }
    }
    cur.mistakes = mMerged.slice(0, 40);

    // Merge mastery per fighter
    if (inc.mastery && typeof inc.mastery === 'object') {
      if (!cur.mastery || typeof cur.mastery !== 'object') cur.mastery = {};
      for (const [fid, vm] of Object.entries(inc.mastery)) {
        if (!vm || typeof vm !== 'object') continue;
        const cm = cur.mastery[fid] || { xp: 0, wins: 0, matches: 0, tier: 'none' };
        const bestXp = Math.max(Number(cm.xp) || 0, Number(vm.xp) || 0);
        cur.mastery[fid] = {
          xp: bestXp,
          wins: Math.max(Number(cm.wins) || 0, Number(vm.wins) || 0),
          matches: Math.max(Number(cm.matches) || 0, Number(vm.matches) || 0),
          tier: getMasteryTier(bestXp)
        };
      }
    }

    // Merge heroQuizzes
    if (inc.heroQuizzes && typeof inc.heroQuizzes === 'object') {
      if (!cur.heroQuizzes || typeof cur.heroQuizzes !== 'object') cur.heroQuizzes = {};
      for (const [hid, hq] of Object.entries(inc.heroQuizzes)) {
        if (!hq || typeof hq !== 'object') continue;
        const prev = cur.heroQuizzes[hid] || {};
        cur.heroQuizzes[hid] = {
          ...prev,
          ...hq,
          passed: Boolean(prev.passed || hq.passed),
          bestScore: Math.max(Number(prev.bestScore) || 0, Number(hq.bestScore) || 0)
        };
      }
    }

    // Merge storyProgress
    const csp = (cur.storyProgress && typeof cur.storyProgress === 'object') ? cur.storyProgress : { maxUnlockedChapter: 1, clearedChapters: [], totalStoryClears: 0 };
    const isp = (inc.storyProgress && typeof inc.storyProgress === 'object') ? inc.storyProgress : { maxUnlockedChapter: 1, clearedChapters: [], totalStoryClears: 0 };
    cur.storyProgress = {
      maxUnlockedChapter: Math.min(STORY_MAX_CHAPTER, Math.max(Number(csp.maxUnlockedChapter) || 1, Number(isp.maxUnlockedChapter) || 1)),
      clearedChapters: Array.from(new Set([...(Array.isArray(csp.clearedChapters) ? csp.clearedChapters : []), ...(Array.isArray(isp.clearedChapters) ? isp.clearedChapters : [])])),
      totalStoryClears: Math.max(Number(csp.totalStoryClears) || 0, Number(isp.totalStoryClears) || 0)
    };

    // Merge friends & friend requests
    mergeSocialLists(cur, inc);
    // Preserve equipped cosmetics if incoming has non-default and current is default
    ['equippedAura', 'equippedTitle', 'equippedSkin', 'equippedPet', 'equippedFinisher', 'equippedFrame'].forEach(ek => {
      if (!cur[ek] && inc[ek]) cur[ek] = inc[ek];
    });
    if (inc.equippedSkins && typeof inc.equippedSkins === 'object') {
      cur.equippedSkins = { ...(inc.equippedSkins || {}), ...(cur.equippedSkins || {}) };
    }
    ensureDailyState(cur);
    return cur;
  }

  function importBackup(bk, opts = {}) {
    if (!bk || typeof bk !== 'object') {
      return { ok: false, error: 'Invalid backup JSON payload.' };
    }
    const hasLb = Boolean(bk.leaderboard && typeof bk.leaderboard === 'object' && bk.leaderboard.players && typeof bk.leaderboard.players === 'object');
    const hasWb = Boolean(bk.worldBoss && typeof bk.worldBoss === 'object');
    const hasAcc = Boolean(bk.accounts && typeof bk.accounts === 'object' && bk.accounts.users && typeof bk.accounts.users === 'object');
    const hasTeacherSocial = Boolean(bk.accounts && bk.accounts.teacherSocial && typeof bk.accounts.teacherSocial === 'object');
    if (!hasLb && !hasWb && !hasAcc && !hasTeacherSocial) {
      return { ok: false, error: 'Backup JSON contains no recognized leaderboard, worldBoss, or accounts sections.' };
    }

    let lbRestored = 0;
    let accRestored = 0;
    if (hasLb) {
      if (!opts.mergeMode) {
        leaderboardState = {
          players: {},
          totalMatches: 0,
          partStats: { all: {}, byClass: {} },
          questionStats: {},
          updatedAt: Date.now()
        };
      }
      for (const [k, p] of Object.entries(bk.leaderboard.players)) {
        if (!k || !p || typeof p !== 'object' || !p.name) continue;
        if (opts.mergeMode && leaderboardState.players[k]) {
          const cur = leaderboardState.players[k];
          leaderboardState.players[k] = {
            ...cur,
            ...p,
            classNo: p.classNo || cur.classNo || '',
            className: p.className || cur.className || '',
            streamClass: p.streamClass || cur.streamClass || '',
            fighterId: p.fighterId || cur.fighterId || '',
            points: Math.max(Number(cur.points) || 0, Number(p.points) || 0),
            wins: Math.max(Number(cur.wins) || 0, Number(p.wins) || 0),
            correct: Math.max(Number(cur.correct) || 0, Number(p.correct) || 0),
            total: Math.max(Number(cur.total) || 0, Number(p.total) || 0),
            bestCombo: Math.max(Number(cur.bestCombo) || 0, Number(p.bestCombo) || 0),
            bossCleared: Math.max(Number(cur.bossCleared) || 0, Number(p.bossCleared) || 0),
            updatedAt: Math.max(Number(cur.updatedAt) || 0, Number(p.updatedAt) || 0)
          };
        } else {
          leaderboardState.players[k] = p;
        }
        lbRestored++;
      }
      leaderboardState.totalMatches = Math.max(leaderboardState.totalMatches || 0, Number(bk.leaderboard.totalMatches) || 0);
      if (bk.leaderboard.partStats) {
        const ps = normalizePartStatsState(bk.leaderboard.partStats);
        mergePartStats(leaderboardState.partStats.all, ps.all);
        for (const [cls, cmap] of Object.entries(ps.byClass || {})) {
          if (!leaderboardState.partStats.byClass[cls]) leaderboardState.partStats.byClass[cls] = {};
          mergePartStats(leaderboardState.partStats.byClass[cls], cmap);
        }
      }
      if (bk.leaderboard.questionStats) {
        leaderboardState.questionStats = {
          ...(leaderboardState.questionStats || {}),
          ...normalizeQuestionStatsState(bk.leaderboard.questionStats)
        };
      }
      saveLeaderboard();
      broadcastLeaderboard();
    }

    if (hasWb) {
      const norm = normalizeWorldBossState(bk.worldBoss);
      if (norm) {
        if (opts.mergeMode) {
          applyRemoteWorldBoss(norm, false);
        } else {
          worldBossState = norm;
        }
        saveWorldBoss();
        broadcastWorldBoss();
      }
    }

    if (hasAcc || hasTeacherSocial) {
      if (!opts.mergeMode && hasAcc) {
        const prevTeacher = accountsState.users[TEACHER_KEY];
        accountsState.users = prevTeacher ? { [TEACHER_KEY]: prevTeacher } : {};
      }
      if (hasAcc) {
        for (const [k, u] of Object.entries(bk.accounts.users)) {
          if (!k || k === TEACHER_KEY || !u || typeof u !== 'object' || u.role === 'teacher' || !u.username) continue;
          if (opts.mergeMode && accountsState.users[k]) {
            accountsState.users[k] = mergeUserAccountMonotonic(accountsState.users[k], u);
          } else {
            ensureUserSocial(u);
            accountsState.users[k] = u;
          }
          accRestored++;
        }
        if (Array.isArray(bk.accounts.vouchers) && bk.accounts.vouchers.length) {
          if (opts.mergeMode) {
            const vMap = new Map();
            for (const v of accountsState.vouchers || []) if (v && v.id) vMap.set(v.id, v);
            for (const v of bk.accounts.vouchers) if (v && v.id && !vMap.has(v.id)) vMap.set(v.id, v);
            accountsState.vouchers = Array.from(vMap.values());
          } else {
            accountsState.vouchers = bk.accounts.vouchers;
          }
        }
        if (Array.isArray(bk.accounts.redemptions)) {
          if (opts.mergeMode) {
            const rMap = new Map();
            for (const r of accountsState.redemptions || []) if (r && r.id) rMap.set(r.id, r);
            for (const r of bk.accounts.redemptions) if (r && r.id && !rMap.has(r.id)) rMap.set(r.id, r);
            accountsState.redemptions = Array.from(rMap.values())
              .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))
              .slice(0, 200);
          } else {
            accountsState.redemptions = bk.accounts.redemptions.slice(0, 200);
          }
        }
      }
      if (hasTeacherSocial) {
        const tUser = ensureTeacherAccount();
        ensureUserSocial(tUser);
        if (opts.mergeMode) {
          mergeSocialLists(tUser, bk.accounts.teacherSocial);
        } else {
          tUser.friends = Array.isArray(bk.accounts.teacherSocial.friends) ? bk.accounts.teacherSocial.friends.slice(0, 60) : [];
          tUser.friendRequestsIn = Array.isArray(bk.accounts.teacherSocial.friendRequestsIn) ? bk.accounts.teacherSocial.friendRequestsIn.slice(0, 40) : [];
          tUser.friendRequestsOut = Array.isArray(bk.accounts.teacherSocial.friendRequestsOut) ? bk.accounts.teacherSocial.friendRequestsOut.slice(0, 40) : [];
        }
      }
      saveAccounts();
      broadcastVouchersToStudents();
      pushTeacherVouchersToAdmins();
    }

    const tUserNow = accountsState.users[TEACHER_KEY];
    return {
      ok: true,
      mergeMode: Boolean(opts.mergeMode),
      accRestored,
      lbRestored,
      accounts: Object.keys(accountsState.users || {}).filter(k => k !== TEACHER_KEY).length,
      matches: leaderboardState.totalMatches || 0,
      players: Object.keys(leaderboardState.players || {}).length,
      worldBossCycle: worldBossState.cycle || 1,
      teacherFriends: tUserNow && Array.isArray(tUserNow.friends) ? tUserNow.friends.length : 0,
      teacherReqIn: tUserNow && Array.isArray(tUserNow.friendRequestsIn) ? tUserNow.friendRequestsIn.length : 0,
      teacherReqOut: tUserNow && Array.isArray(tUserNow.friendRequestsOut) ? tUserNow.friendRequestsOut.length : 0
    };
  }

  return {
    hydrateState,
    applyRemoteLeaderboard,
    applyRemoteAccounts,
    applyRemoteWorldBoss,
    onConnect,
    rehydrateClient,
    onMessage,
    onDisconnect,
    processTimers,
    getHealthPayload,
    getBackupPayload,
    importBackup,
    isValidTeacherToken,
    isValidTeacherPin,
    buildLeaderboardCsv,
    buildStudentsReportCsv,
    getSnapshot,
    clients,
    rooms
  };
}

module.exports = {
  TEACHER_KEY,
  createHubEngine,
  normalizeWorldBossState,
  normalizePartStatsState,
  normalizeQuestionStatsState
};
