// Global namespace, 4 Archetypes, 13 Asymmetric Fighters, 3 Stages, and Tag-Team State
window.QF = window.QF || {};

QF.ARCHETYPES = {
  attack:  { id: 'attack',  label: 'ATTACK',  icon: '⚔️', color: '#ef4444', soft: 'rgba(239, 68, 68, .28)',  desc: 'High DMG & Speed Burst • Lower HP' },
  defense: { id: 'defense', label: 'DEFENSE', icon: '🛡️', color: '#3b82f6', soft: 'rgba(59, 130, 246, .28)', desc: 'High HP Tank • Guard, Counter & Heal' },
  balance: { id: 'balance', label: 'BALANCE', icon: '⚖️', color: '#10b981', soft: 'rgba(16, 185, 129, .26)', desc: 'All-Rounder • Timer, Hints & Cleanse' },
  trick:   { id: 'trick',   label: 'TRICK',   icon: '🎲', color: '#a855f7', soft: 'rgba(168, 85, 247, .28)', desc: 'Disruptor • Fog, Steal & Curse' }
};

QF.getAttributeMatchup = function (atkArch, defArch) {
  const a = atkArch || 'balance';
  const d = defArch || 'balance';
  if ((a === 'attack' && d === 'trick') || (a === 'trick' && d === 'defense') || (a === 'defense' && d === 'attack')) {
    return { relation: 'adv', mult: 1.20, chakraBonus: 1.0, label: 'SUPER EFFECTIVE +20%' };
  }
  if ((a === 'trick' && d === 'attack') || (a === 'defense' && d === 'trick') || (a === 'attack' && d === 'defense')) {
    return { relation: 'weak', mult: 0.85, chakraBonus: 1.0, label: 'RESISTED -15%' };
  }
  if (a === 'balance' && d !== 'balance') {
    return { relation: 'steady', mult: 1.0, chakraBonus: 1.10, label: 'STEADY +10% ⚡' };
  }
  return { relation: 'neutral', mult: 1.0, chakraBonus: 1.0, label: 'EVEN' };
};

QF.FIGHTERS = [
  {
    id: 'brucelee',
    name: 'BRUCE LEE',
    short: 'BRUCE LEE',
    seal: 'BL',
    element: 'KUNG FU',
    archetype: 'attack',
    hpMult: 0.88,
    atkMult: 1.05,
    spdBonusMult: 1.6,
    chakraMult: 1.0,
    superDmg: 30,
    lockoutMult: 1.0,
    passiveIcon: '🐉',
    passiveName: 'ONE-INCH FLOW',
    passiveDesc: 'Fast hits (<4.5s) stack +3 combo DMG (up to +12)',
    title: 'The Little Dragon',
    color: '#eab308',
    accent: '#fef08a',
    glow: '#fbbf24',
    facePos: '50% 12%',
    faceSize: '240%',
    faceX: '51%',
    faceY: '10.5%',
    faceZoom: '400%',
    sprites: {
      idle: 'assets/characters/brucelee_idle.webp',
      attack: 'assets/characters/brucelee_attack.webp',
      skill: 'assets/characters/brucelee_skill.webp',
      hit: 'assets/characters/brucelee_hit.webp',
      awakened: 'assets/characters/brucelee_awakened.webp',
      guard: 'assets/characters/brucelee_guard.webp',
      super: 'assets/characters/brucelee_super.webp',
      victory: 'assets/characters/brucelee_victory.webp'
    },
    awaken: {
      name: 'ENTER THE DRAGON',
      short: 'DRAGON MODE',
      kind: 'mecha_dragon',
      type: 'mecha',
      duration: 14,
      callout: 'DRAGON SPIRIT UNLEASHED — BE WATER!',
      desc: 'Guard-Piercing Strikes • Escalating +3/Streak Combo DMG!',
      color: '#ca8a04',
      glow: '#fde047',
      badge: '🐉 FORM'
    },
    attackName: 'ONE-INCH PUNCH',
    attackDesc: 'Blazing golden dragon chi shockwave',
    skillName: 'BE WATER',
    skillIcon: '🥋',
    skillShort: 'BE WATER',
    skillDesc: 'Guard-Piercing +10 Instant Dash & +4s Timer (+6 Next Hit)',
    skillType: 'surge_blitz',
    superName: "DRAGON'S FURY",
    superIcon: '🐉',
    superShort: "DRAGON'S FURY",
    superDesc: 'Soaring golden fire dragon strike!',
    quote: 'Be water, my friend.',
    winQuote: 'Knowing is not enough, we must apply.',
    callouts: ['Be water!', 'Jeet Kune Do!', 'Watchaah!!'],
    skillCallout: 'Water crashes through every guard!',
    stats: { hp: 72, atk: 96, spd: 99 }
  },
  {
    id: 'libai',
    name: 'LI BAI',
    short: 'LI BAI',
    seal: 'LB',
    element: 'TANG POET',
    archetype: 'attack',
    hpMult: 0.90,
    atkMult: 1.12,
    spdBonusMult: 1.4,
    chakraMult: 1.05,
    superDmg: 32,
    lockoutMult: 1.0,
    passiveIcon: '🍶',
    passiveName: 'DRUNKEN GENIUS',
    passiveDesc: '+12% DMG & +12% Awaken charge; misses cost -10% extra Chakra',
    title: 'Immortal of Poetry & Sword',
    color: '#0ea5e9',
    glow: '#bae6fd',
    accent: '#fde047',
    facePos: '41% 14%',
    faceSize: '245%',
    faceX: '37.5%',
    faceY: '11%',
    faceZoom: '440%',
    sprites: {
      idle: 'assets/characters/libai_idle.webp',
      attack: 'assets/characters/libai_attack.webp',
      skill: 'assets/characters/libai_skill.webp',
      hit: 'assets/characters/libai_hit.webp',
      awakened: 'assets/characters/libai_awakened.webp',
      guard: 'assets/characters/libai_guard.webp',
      super: 'assets/characters/libai_super.webp',
      victory: 'assets/characters/libai_victory.webp'
    },
    awaken: {
      name: 'DOMAIN: MOONLIT SWORD REALM',
      short: 'SWORD REALM',
      kind: 'domain_moon',
      type: 'domain',
      duration: 14,
      callout: 'DOMAIN EXPANSION — MOONLIT SWORD REALM!',
      desc: '3 Spirit Swords +7 DMG • +1.5s/Hit',
      color: '#0284c7',
      glow: '#bae6fd',
      badge: '🌙 DOMAIN'
    },
    attackName: 'MOONLIGHT SLASH',
    attackDesc: 'Crescent moonlight sword & ink arc',
    skillName: 'CELESTIAL WINE SURGE',
    skillIcon: '🍶',
    skillShort: 'WINE SURGE',
    skillDesc: '+30% Instant Chakra & +6 Next-Hit DMG (All-Out!)',
    skillType: 'wine_gamble',
    superName: 'SILVER WATERFALL',
    superIcon: '🌙',
    superShort: 'WATERFALL',
    superDesc: 'Full moon & cascading sword waterfall!',
    quote: 'Heaven made us with talent — every strike shines beneath the moon!',
    winQuote: 'Raise a cup to the bright moon — poetry and blade unmatched!',
    callouts: ['Moonlit blade!', 'Strike like the wind!', 'Unmatched verse!'],
    skillCallout: 'Drink deep — strike without fear!',
    stats: { hp: 75, atk: 98, spd: 94 }
  },
  {
    id: 'jensen',
    name: 'JENSEN HUANG',
    short: 'JENSEN',
    seal: 'AI',
    element: 'NVIDIA AI',
    archetype: 'attack',
    hpMult: 0.96,
    atkMult: 1.06,
    spdBonusMult: 1.25,
    chakraMult: 1.0,
    superDmg: 32,
    lockoutMult: 1.0,
    passiveIcon: '🟩',
    passiveName: 'CUDA OVERCLOCK',
    passiveDesc: 'Answers under 4s score guaranteed +25% Overclock CRIT!',
    title: 'Architect of AI Computing',
    color: '#76b900',
    glow: '#a3e635',
    accent: '#ecfccb',
    facePos: '50% 14%',
    faceSize: '230%',
    faceX: '48%',
    faceY: '10.5%',
    faceZoom: '440%',
    sprites: {
      idle: 'assets/characters/jensen_idle.webp',
      attack: 'assets/characters/jensen_attack.webp',
      skill: 'assets/characters/jensen_skill.webp',
      hit: 'assets/characters/jensen_hit.webp',
      awakened: 'assets/characters/jensen_awakened.webp',
      guard: 'assets/characters/jensen_guard.webp',
      super: 'assets/characters/jensen_super.webp',
      victory: 'assets/characters/jensen_victory.webp'
    },
    awaken: {
      name: 'BLACKWELL OVERCLOCK',
      short: 'AI TITAN',
      kind: 'mecha_blackwell',
      type: 'mecha',
      duration: 14,
      callout: 'BLACKWELL OVERCLOCK — FULL RAYTRACE!',
      desc: 'DLSS Ghost Double-Hit • <5s 1.4× Crit',
      color: '#76b900',
      glow: '#bef264',
      badge: '🟩 MECHA'
    },
    attackName: 'CUDA TENSOR SURGE',
    attackDesc: 'Green GPU matrix cores & raytrace beam',
    skillName: 'OVERCLOCK TAX',
    skillIcon: '🟩',
    skillShort: 'OVERCLOCK',
    skillDesc: 'Drains 35% of Rival Timer + +8 Next-Hit DMG',
    skillType: 'sabotage_overclock',
    superName: 'BLACKWELL RAYTRACE',
    superIcon: '⚡',
    superShort: 'BLACKWELL',
    superDesc: 'AI supercluster green laser grid!',
    quote: 'The more you buy, the more you save!',
    winQuote: 'Accelerated computing wins — full raytracing victory!',
    callouts: ['CUDA cores online!', 'Full raytracing!', 'AI hyperspeed!'],
    skillCallout: 'Thermal limit pushed — overclock!',
    stats: { hp: 80, atk: 96, spd: 92 }
  },
  {
    id: 'elon',
    name: 'ELON MUSK',
    short: 'ELON',
    seal: 'X',
    element: 'ORBITAL TECH',
    archetype: 'attack',
    hpMult: 0.92,
    atkMult: 1.00,
    spdBonusMult: 1.25,
    chakraMult: 1.15,
    superDmg: 32,
    lockoutMult: 0.70,
    passiveIcon: '🚀',
    passiveName: 'RAPID ITERATION',
    passiveDesc: '30% shorter miss lockout & +15% faster Chakra gain',
    title: 'Mars & Rocket Pioneer',
    color: '#ff5a26',
    glow: '#38d6ff',
    accent: '#ffe066',
    facePos: '53% 11%',
    faceSize: '235%',
    faceX: '54%',
    faceY: '10.5%',
    faceZoom: '440%',
    sprites: {
      idle: 'assets/characters/elon_idle.webp',
      attack: 'assets/characters/elon_attack.webp',
      skill: 'assets/characters/elon_skill.webp',
      hit: 'assets/characters/elon_hit.webp',
      awakened: 'assets/characters/elon_awakened.webp',
      guard: 'assets/characters/elon_guard.webp',
      super: 'assets/characters/elon_super.webp',
      victory: 'assets/characters/elon_victory.webp'
    },
    awaken: {
      name: 'STARSHIP MECHA MK-X',
      short: 'MECHA MK-X',
      kind: 'mecha_elon',
      type: 'mecha',
      duration: 14,
      callout: 'ROADSTER DOCKED — STARSHIP MECHA ON!',
      desc: '+5s Timer • 1st Miss Guard • +6 Rocket DMG',
      color: '#ff4a1c',
      glow: '#38d6ff',
      badge: '🤖 MECHA'
    },
    attackName: 'STARLINK BEAM',
    attackDesc: 'Orbital satellite laser strike',
    skillName: 'TESLA SELF-DRIVE',
    skillIcon: '🚗',
    skillShort: 'SELF-DRIVE',
    skillDesc: '50% Guard + +4s Timer + 9s Turbo Chakra',
    skillType: 'shield_speed',
    superName: 'SPACEX FALCON HEAVY',
    superIcon: '🚀',
    superShort: 'SPACEX',
    superDesc: 'Twin orbital rocket barrage!',
    quote: 'When something is important enough, you do it even if the odds are not in your favor.',
    winQuote: 'We are going to Mars — one right answer at a time!',
    callouts: ['Starlink online!', 'Occupy Mars!', 'Full thrust!'],
    skillCallout: 'Autopilot engaged!',
    stats: { hp: 78, atk: 90, spd: 95 }
  },
  {
    id: 'churchill',
    name: 'WINSTON CHURCHILL',
    short: 'CHURCHILL',
    seal: 'V',
    element: 'STATESMAN',
    archetype: 'defense',
    hpMult: 1.16,
    atkMult: 0.92,
    spdBonusMult: 0.85,
    chakraMult: 0.95,
    superDmg: 26,
    lockoutMult: 1.0,
    passiveIcon: '✌️',
    passiveName: 'FINEST HOUR RESOLVE',
    passiveDesc: 'Below 35% HP: take 15% less DMG & deal +3 extra DMG',
    title: 'Champion of Victory',
    color: '#dc2626',
    glow: '#fbbf24',
    accent: '#fde047',
    facePos: '50% 13%',
    faceSize: '225%',
    faceX: '47%',
    faceY: '10.5%',
    faceZoom: '415%',
    sprites: {
      idle: 'assets/characters/churchill_idle.webp',
      attack: 'assets/characters/churchill_attack.webp',
      skill: 'assets/characters/churchill_skill.webp',
      hit: 'assets/characters/churchill_hit.webp',
      awakened: 'assets/characters/churchill_awakened.webp',
      guard: 'assets/characters/churchill_guard.webp',
      super: 'assets/characters/churchill_super.webp',
      victory: 'assets/characters/churchill_victory.webp'
    },
    awaken: {
      name: 'IRON BULLDOG FORTRESS',
      short: 'IRON FORTRESS',
      kind: 'mecha_fortress',
      type: 'mecha',
      duration: 14,
      callout: 'FINEST HOUR — IRON FORTRESS ENGAGED!',
      desc: '40% DMG Guard • Auto-Counter 5 (max 2×) • +5 Low-HP',
      color: '#b91c1c',
      glow: '#fbbf24',
      badge: '🛡️ ARMOR'
    },
    attackName: 'BULLDOG BARRAGE',
    attackDesc: 'Blazing golden V-for-Victory wave',
    skillName: 'NEVER SURRENDER',
    skillIcon: '🛡️',
    skillShort: 'IRON COUNTER',
    skillDesc: '65% Guard + 6 Counter DMG + Cleanses Sabotage',
    skillType: 'shield_counter',
    superName: 'FINEST HOUR',
    superIcon: '✌️',
    superShort: 'FINEST HOUR',
    superDesc: 'Twin sky searchlights & Victory crest!',
    quote: 'We shall never surrender!',
    winQuote: 'Success is going from failure to failure with no loss of enthusiasm.',
    callouts: ['Never surrender!', 'V for Victory!', 'Stand fast!'],
    skillCallout: 'Iron resolve — cleanse the fog!',
    stats: { hp: 94, atk: 84, spd: 72 }
  },
  {
    id: 'luther',
    name: 'MARTIN LUTHER',
    short: 'LUTHER',
    seal: '95',
    element: 'REFORMATION',
    archetype: 'defense',
    hpMult: 1.18,
    atkMult: 0.92,
    spdBonusMult: 0.85,
    chakraMult: 1.0,
    superDmg: 26,
    lockoutMult: 1.0,
    passiveIcon: '🔨',
    passiveName: 'UNSHAKEABLE STAND',
    passiveDesc: 'Immune to rival sabotage at 2+ streak; 3-streak cleanses all debuffs',
    title: 'Voice of the 95 Theses',
    color: '#f59e0b',
    glow: '#fde68a',
    accent: '#fef3c7',
    facePos: '51% 12%',
    faceSize: '235%',
    faceX: '47%',
    faceY: '11%',
    faceZoom: '415%',
    sprites: {
      idle: 'assets/characters/luther_idle.webp',
      attack: 'assets/characters/luther_attack.webp',
      skill: 'assets/characters/luther_skill.webp',
      hit: 'assets/characters/luther_hit.webp',
      awakened: 'assets/characters/luther_awakened.webp',
      guard: 'assets/characters/luther_guard.webp',
      super: 'assets/characters/luther_super.webp',
      victory: 'assets/characters/luther_victory.webp'
    },
    awaken: {
      name: 'CATHEDRAL OF TRUTH',
      short: 'CATHEDRAL',
      kind: 'domain_cathedral',
      type: 'domain',
      duration: 14,
      callout: 'DOMAIN EXPANSION — 95 THESES CATHEDRAL!',
      desc: '50% Slower Timer • 40% Shield/Hit • +5 DMG',
      color: '#d97706',
      glow: '#fef08a',
      badge: '⛪ DOMAIN'
    },
    attackName: '95 THESES STRIKE',
    attackDesc: 'Sealed parchment scrolls wave',
    skillName: 'PRINTING PRESS',
    skillIcon: '⏳',
    skillShort: 'PRESS FREEZE',
    skillDesc: '6s Timer Freeze + 60% Guard + Cleanses Sabotage',
    skillType: 'shield_freeze',
    superName: 'HERE I STAND',
    superIcon: '🔨',
    superShort: 'HERE I STAND',
    superDesc: 'Cathedral light pillar & golden hammer!',
    quote: 'Here I stand, I can do no other.',
    winQuote: 'Truth rings louder than any hammer on the door!',
    callouts: ['Ninety-Five Theses!', 'Stand firm!', 'Let truth ring!'],
    skillCallout: 'Presses rolling — stand unshaken!',
    stats: { hp: 94, atk: 82, spd: 76 }
  },
  {
    id: 'beethoven',
    name: 'LUDWIG VAN BEETHOVEN',
    short: 'BEETHOVEN',
    seal: 'IX',
    element: 'SYMPHONY',
    archetype: 'defense',
    hpMult: 1.15,
    atkMult: 0.88,
    spdBonusMult: 0.9,
    chakraMult: 1.0,
    superDmg: 30,
    lockoutMult: 1.0,
    passiveIcon: '🎼',
    passiveName: 'CRESCENDO',
    passiveDesc: 'Gains +2 permanent DMG every 12s of battle (up to +10)',
    title: 'Titan of the Ninth',
    color: '#4f46e5',
    accent: '#fde047',
    glow: '#818cf8',
    facePos: '50% 13%',
    faceSize: '240%',
    faceX: '47%',
    faceY: '10.5%',
    faceZoom: '420%',
    sprites: {
      idle: 'assets/characters/beethoven_idle.webp',
      attack: 'assets/characters/beethoven_attack.webp',
      skill: 'assets/characters/beethoven_skill.webp',
      hit: 'assets/characters/beethoven_hit.webp',
      awakened: 'assets/characters/beethoven_awakened.webp',
      guard: 'assets/characters/beethoven_guard.webp',
      super: 'assets/characters/beethoven_super.webp',
      victory: 'assets/characters/beethoven_victory.webp'
    },
    awaken: {
      name: 'DOMAIN: NINTH SYMPHONY',
      short: '9TH SYMPHONY',
      kind: 'domain_symphony',
      type: 'domain',
      duration: 14,
      callout: 'DOMAIN EXPANSION — NINTH SYMPHONY!',
      desc: '+5 HP Per Right Answer • +6 Fortissimo Resonance DMG!',
      color: '#4338ca',
      glow: '#fde047',
      badge: '🎹 DOMAIN'
    },
    attackName: 'FATE CHORD WAVE',
    attackDesc: 'Resonant golden music-staff shockwave',
    skillName: 'ODE TO JOY',
    skillIcon: '🎵',
    skillShort: 'ODE HEAL +16',
    skillDesc: 'Restores +16 HP Immediately & Cleanses Sabotage',
    skillType: 'pure_heal',
    superName: 'MOONLIGHT CRESCENDO',
    superIcon: '🎼',
    superShort: 'CRESCENDO',
    superDesc: 'Storm-crowned symphony lightning finale!',
    quote: 'Music is the electrical soil in which the spirit lives.',
    winQuote: 'I will seize fate by the throat!',
    callouts: ['Fortissimo!', 'Hear the thunder!', 'Ode to Joy!'],
    skillCallout: 'Symphony of healing!',
    stats: { hp: 92, atk: 88, spd: 78 }
  },
  {
    id: 'mrbeast',
    name: 'MRBEAST',
    short: 'MRBEAST',
    seal: 'MB',
    element: 'CHALLENGE',
    archetype: 'defense',
    hpMult: 1.22,
    atkMult: 0.95,
    spdBonusMult: 0.95,
    chakraMult: 1.0,
    superDmg: 28,
    lockoutMult: 1.0,
    passiveIcon: '💵',
    passiveName: 'LAST TO LEAVE',
    passiveDesc: 'Starts with 35% Guard; every 3rd right hit heals +6 HP & 40% Guard',
    title: 'King of Mega Challenges',
    color: '#0284c7',
    glow: '#38bdf8',
    accent: '#fde047',
    facePos: '56% 11%',
    faceSize: '235%',
    faceX: '55.5%',
    faceY: '10.5%',
    faceZoom: '415%',
    sprites: {
      idle: 'assets/characters/mrbeast_idle.webp',
      attack: 'assets/characters/mrbeast_attack.webp',
      skill: 'assets/characters/mrbeast_skill.webp',
      hit: 'assets/characters/mrbeast_hit.webp',
      awakened: 'assets/characters/mrbeast_awakened.webp',
      guard: 'assets/characters/mrbeast_guard.webp',
      super: 'assets/characters/mrbeast_super.webp',
      victory: 'assets/characters/mrbeast_victory.webp'
    },
    awaken: {
      name: 'DOMAIN: $1,000,000 DOME',
      short: '$1M DOME',
      kind: 'domain_beast',
      type: 'domain',
      duration: 14,
      callout: 'LAST TO LEAVE WINS $1,000,000!!',
      desc: '+6 HP Heal/Hit • 45% Dome Guard • +6 Jackpot DMG',
      color: '#0284c7',
      glow: '#fde047',
      badge: '💵 DOMAIN'
    },
    attackName: 'GOLDEN CASE STRIKE',
    attackDesc: 'Flying golden cash briefcase & panther shockwave',
    skillName: '$100,000 VAULT',
    skillIcon: '💰',
    skillShort: '$100K VAULT',
    skillDesc: '+14 HP Heal + 65% Guard + Cleanses Sabotage',
    skillType: 'beast_vault',
    superName: 'MILLION DOLLAR DROP',
    superIcon: '💸',
    superShort: '$1M DROP',
    superDesc: 'Emerald-gold vault slam & prize storm!',
    quote: 'Last player standing in this challenge wins everything!',
    winQuote: 'Challenge complete — enjoy the grand prize!',
    callouts: ['Hold the circle!', '$100,000 challenge!', 'Grand prize drop!'],
    skillCallout: 'Opening the $100K prize vault!',
    stats: { hp: 96, atk: 86, spd: 82 }
  },
  {
    id: 'einstein',
    name: 'ALBERT EINSTEIN',
    short: 'EINSTEIN',
    seal: 'E',
    element: 'SPACETIME',
    archetype: 'balance',
    hpMult: 1.00,
    atkMult: 0.96,
    spdBonusMult: 0.4,
    chakraMult: 1.0,
    superDmg: 30,
    lockoutMult: 1.0,
    passiveIcon: '🌌',
    passiveName: 'TIME RELATIVITY',
    passiveDesc: '25% slower timer & +5 Gravity DMG on any 3+ streak',
    title: 'Master of Relativity',
    color: '#7c3aed',
    accent: '#c4b5fd',
    glow: '#a78bfa',
    facePos: '50% 12%',
    faceSize: '235%',
    faceX: '52%',
    faceY: '13.5%',
    faceZoom: '345%',
    sprites: {
      idle: 'assets/characters/einstein_idle.webp',
      attack: 'assets/characters/einstein_attack.webp',
      skill: 'assets/characters/einstein_skill.webp',
      hit: 'assets/characters/einstein_hit.webp',
      awakened: 'assets/characters/einstein_awakened.webp',
      guard: 'assets/characters/einstein_guard.webp',
      super: 'assets/characters/einstein_super.webp',
      victory: 'assets/characters/einstein_victory.webp'
    },
    awaken: {
      name: 'DOMAIN: EVENT HORIZON',
      short: 'EVENT HORIZON',
      kind: 'domain_relativity',
      type: 'domain',
      duration: 14,
      callout: 'DOMAIN EXPANSION — EVENT HORIZON!',
      desc: '50% Slower Timer • <5s Fast Hits 1.45× Gravity CRIT!',
      color: '#6d28d9',
      glow: '#c4b5fd',
      badge: '🌌 DOMAIN'
    },
    attackName: 'E = MC² BEAM',
    attackDesc: 'Warped violet-gold spacetime relativity burst',
    skillName: 'TIME WARP',
    skillIcon: '⏳',
    skillShort: 'TIME WARP',
    skillDesc: 'Freezes Own Timer 6s & Speeds Rival Timer 1.65× (6s)',
    skillType: 'time_warp',
    superName: 'BLACK HOLE SINGULARITY',
    superIcon: '🕳️',
    superShort: 'SINGULARITY',
    superDesc: 'Gravitational singularity implosion!',
    quote: 'Imagination is more important than knowledge.',
    winQuote: 'In the middle of difficulty lies opportunity.',
    callouts: ['Spacetime bends!', 'Time is relative!', 'E equals mc²!'],
    skillCallout: 'Your clock accelerates — mine halts!',
    stats: { hp: 84, atk: 89, spd: 82 }
  },
  {
    id: 'stevejobs',
    name: 'STEVE JOBS',
    short: 'STEVE JOBS',
    seal: 'OS',
    element: 'KEYNOTE',
    archetype: 'balance',
    hpMult: 1.00,
    atkMult: 0.98,
    spdBonusMult: 1.0,
    chakraMult: 1.10,
    superDmg: 28,
    lockoutMult: 1.0,
    passiveIcon: '📱',
    passiveName: 'ONE MORE THING',
    passiveDesc: 'Once per life below 30% HP: +14 HP, 50/50 Hint & +25% Chakra',
    title: 'Reality Distortion Pioneer',
    color: '#0284c7',
    accent: '#67e8f9',
    glow: '#38bdf8',
    facePos: '50% 12%',
    faceSize: '235%',
    faceX: '44%',
    faceY: '10.5%',
    faceZoom: '410%',
    sprites: {
      idle: 'assets/characters/stevejobs_idle.webp',
      attack: 'assets/characters/stevejobs_attack.webp',
      skill: 'assets/characters/stevejobs_skill.webp',
      hit: 'assets/characters/stevejobs_hit.webp',
      awakened: 'assets/characters/stevejobs_awakened.webp',
      guard: 'assets/characters/stevejobs_guard.webp',
      super: 'assets/characters/stevejobs_super.webp',
      victory: 'assets/characters/stevejobs_victory.webp'
    },
    awaken: {
      name: 'REALITY DISTORTION FIELD',
      short: 'KEYNOTE FIELD',
      kind: 'domain_keynote',
      type: 'domain',
      duration: 14,
      callout: 'ONE MORE THING — REALITY DISTORTION FIELD!',
      desc: 'Auto 50/50 Hint • +25% Faster Chakra Gain!',
      color: '#0369a1',
      glow: '#67e8f9',
      badge: '📱 DOMAIN'
    },
    attackName: 'RETINA PULSE',
    attackDesc: 'Razor-sharp cyan holographic beam',
    skillName: 'THINK DIFFERENT',
    skillIcon: '💡',
    skillShort: 'THINK 50/50',
    skillDesc: 'Instant 50/50 Hint + +20% Chakra + 45% Guard',
    skillType: 'hint_focus',
    superName: 'ONE MORE THING...',
    superIcon: '📱',
    superShort: 'ONE MORE THING',
    superDesc: 'Stage-shattering holographic keynote barrage!',
    quote: 'Stay hungry, stay foolish.',
    winQuote: 'The people crazy enough to change the world are the ones who do.',
    callouts: ['One more thing!', 'Think different!', 'It just works!'],
    skillCallout: 'Clarity unlocked — think different!',
    stats: { hp: 84, atk: 88, spd: 90 }
  },
  {
    id: 'taylor',
    name: 'TAYLOR SWIFT',
    short: 'TAYLOR',
    seal: 'T',
    element: 'POP SUPERSTAR',
    archetype: 'balance',
    hpMult: 0.98,
    atkMult: 0.98,
    spdBonusMult: 1.15,
    chakraMult: 1.12,
    superDmg: 28,
    lockoutMult: 1.0,
    passiveIcon: '🎤',
    passiveName: 'ENCORE RHYTHM',
    passiveDesc: 'Every 2-streak heals +4 HP & boosts Chakra +15%',
    title: 'Queen of the Eras',
    color: '#ec4899',
    glow: '#ffd23f',
    accent: '#fde047',
    facePos: '57% 13%',
    faceSize: '235%',
    faceX: '55%',
    faceY: '10.5%',
    faceZoom: '425%',
    sprites: {
      idle: 'assets/characters/taylor_idle.webp',
      attack: 'assets/characters/taylor_attack.webp',
      skill: 'assets/characters/taylor_skill.webp',
      hit: 'assets/characters/taylor_hit.webp',
      awakened: 'assets/characters/taylor_awakened.webp',
      guard: 'assets/characters/taylor_guard.webp',
      super: 'assets/characters/taylor_super.webp',
      victory: 'assets/characters/taylor_victory.webp'
    },
    awaken: {
      name: 'DOMAIN: ERAS STADIUM',
      short: 'ERAS STADIUM',
      kind: 'domain_eras',
      type: 'domain',
      duration: 14,
      callout: 'DOMAIN EXPANSION — ERAS WORLD TOUR!',
      desc: '+5 HP Heal/Hit • 2× Combo • Half Lockout',
      color: '#ec4899',
      glow: '#fde047',
      badge: '🎤 DOMAIN'
    },
    attackName: 'ACOUSTIC WAVE',
    attackDesc: 'Harmonic chord wave & starlight burst',
    skillName: 'SHAKE & SWAP',
    skillIcon: '💃',
    skillShort: 'SHAKE & SWAP',
    skillDesc: 'Scrambles Rival A/B/C/D Buttons + +25% Chakra',
    skillType: 'sabotage_shuffle',
    superName: 'ERAS TOUR ENCORE',
    superIcon: '🎤',
    superShort: 'ERAS ENCORE',
    superDesc: 'Twin stadium prism beams & note burst!',
    quote: 'No matter what happens in life, be good to people.',
    winQuote: 'Long live the walls we crashed through — what an encore!',
    callouts: ['Speak now!', 'Acoustic blast!', 'Are you ready for it?'],
    skillCallout: 'Shake it off — switch the beat!',
    stats: { hp: 82, atk: 88, spd: 93 }
  },
  {
    id: 'zhugeliang',
    name: 'ZHUGE LIANG',
    short: 'ZHUGE LIANG',
    seal: 'ZL',
    element: 'STRATEGIST',
    archetype: 'trick',
    hpMult: 1.02,
    atkMult: 0.95,
    spdBonusMult: 0.95,
    chakraMult: 1.0,
    superDmg: 28,
    lockoutMult: 1.0,
    passiveIcon: '🪭',
    passiveName: 'MASTER PLAN',
    passiveDesc: 'Every 3rd right answer grants a free 50/50 Hint on the next question',
    title: 'Sleeping Dragon Strategist',
    color: '#0d9488',
    accent: '#99f6e4',
    glow: '#2dd4bf',
    facePos: '48% 12%',
    faceSize: '235%',
    faceX: '44.5%',
    faceY: '11.5%',
    faceZoom: '415%',
    sprites: {
      idle: 'assets/characters/zhugeliang_idle.webp',
      attack: 'assets/characters/zhugeliang_attack.webp',
      skill: 'assets/characters/zhugeliang_skill.webp',
      hit: 'assets/characters/zhugeliang_hit.webp',
      awakened: 'assets/characters/zhugeliang_awakened.webp',
      guard: 'assets/characters/zhugeliang_guard.webp',
      super: 'assets/characters/zhugeliang_super.webp',
      victory: 'assets/characters/zhugeliang_victory.webp'
    },
    awaken: {
      name: 'DOMAIN: EIGHT TRIGRAM ARRAY',
      short: '8-TRIGRAM',
      kind: 'domain_trigram',
      type: 'domain',
      duration: 14,
      callout: 'DOMAIN EXPANSION — EIGHT TRIGRAM ARRAY!',
      desc: 'Auto 40% Guard + 50/50 Hint • +5 Strategist DMG!',
      color: '#0f766e',
      glow: '#5eead4',
      badge: '🪭 DOMAIN'
    },
    attackName: 'FEATHER FAN GALE',
    attackDesc: 'Whirling jade-emerald wind blade fan',
    skillName: 'FOG OF WAR',
    skillIcon: '🪭',
    skillShort: 'FOG OF WAR',
    skillDesc: 'Mists Rival Answer Text 5.5s + Sets 8 DMG Ambush Counter',
    skillType: 'sabotage_fog',
    superName: 'BORROWING THE EAST WIND',
    superIcon: '🌪️',
    superShort: 'EAST WIND',
    superDesc: 'Cataclysmic emerald fire-wind tempest!',
    quote: 'Calmness overcomes motion; strategy triumphs over force.',
    winQuote: 'All winds align for the true strategist.',
    callouts: ['All according to plan!', 'East wind rises!', 'Checkmate!'],
    skillCallout: 'Enter the mist — Empty Fort ambush set!',
    stats: { hp: 85, atk: 86, spd: 85 }
  },
  {
    id: 'stevenhe',
    name: 'STEVEN HE',
    short: 'STEVEN HE',
    seal: 'A+',
    element: 'EMOTIONAL',
    archetype: 'trick',
    hpMult: 0.95,
    atkMult: 1.02,
    spdBonusMult: 1.1,
    chakraMult: 1.0,
    superDmg: 31,
    lockoutMult: 1.0,
    passiveIcon: '🩴',
    passiveName: 'EMOTIONAL DAMAGE',
    passiveDesc: 'Whenever rival misses or times out, zaps them for -9 HP!',
    title: 'Grandmaster of Failure Management',
    color: '#dc2626',
    accent: '#fde047',
    glow: '#f87171',
    facePos: '52% 12%',
    faceSize: '235%',
    faceX: '49.5%',
    faceY: '19.5%',
    faceZoom: '405%',
    sprites: {
      idle: 'assets/characters/stevenhe_idle.webp',
      attack: 'assets/characters/stevenhe_attack.webp',
      skill: 'assets/characters/stevenhe_skill.webp',
      hit: 'assets/characters/stevenhe_hit.webp',
      awakened: 'assets/characters/stevenhe_awakened.webp',
      guard: 'assets/characters/stevenhe_guard.webp',
      super: 'assets/characters/stevenhe_super.webp',
      victory: 'assets/characters/stevenhe_victory.webp'
    },
    awaken: {
      name: 'DOMAIN: EMOTIONAL DAMAGE',
      short: 'EMOTIONAL DMG',
      kind: 'domain_emotional',
      type: 'domain',
      duration: 14,
      callout: 'DOMAIN EXPANSION — EMOTIONAL DAMAGE!!',
      desc: 'Steals 10% Enemy Chakra Per Hit • +8 Emotional CRIT!',
      color: '#b91c1c',
      glow: '#fde047',
      badge: '🩴 DOMAIN'
    },
    attackName: 'FLYING SLIPPER',
    attackDesc: 'Blazing crimson Dad slipper boomerang',
    skillName: 'FAILURE TAX',
    skillIcon: '🩴',
    skillShort: 'FAILURE TAX',
    skillDesc: 'Steals 25% Rival Chakra + Curses (-12 HP on Next Miss)',
    skillType: 'sabotage_steal',
    superName: 'EMOTIONAL DAMAGE!!',
    superIcon: '💥',
    superShort: 'EMOTIONAL DMG',
    superDesc: 'Devastating report-card shockwave blast!',
    quote: 'Back when I was your age, I fought two tigers on the way to school!',
    winQuote: 'Only A+? Why not A++?!',
    callouts: ['EMOTIONAL DAMAGE!', 'FAILURE!', 'I will send you to Jesus!'],
    skillCallout: 'FAILURE! Pay the emotional tax!',
    stats: { hp: 80, atk: 94, spd: 89 }
  },
  {
    id: 'shakespeare',
    name: 'WILLIAM SHAKESPEARE',
    short: 'SHAKESPEARE',
    seal: 'W',
    element: 'LITERATURE',
    archetype: 'trick',
    hpMult: 1.00,
    atkMult: 1.00,
    spdBonusMult: 1.0,
    chakraMult: 1.0,
    superDmg: 29,
    lockoutMult: 1.0,
    passiveIcon: '🎭',
    passiveName: 'TRAGIC IRONY',
    passiveDesc: 'Supers & every 4th hit pierce shields (+4 vs guarded foes)',
    title: 'The Bard of Avon',
    color: '#a855f7',
    glow: '#ffd23f',
    accent: '#fef08a',
    facePos: '41% 14%',
    faceSize: '240%',
    faceX: '39%',
    faceY: '11%',
    faceZoom: '415%',
    sprites: {
      idle: 'assets/characters/shakespeare_idle.webp',
      attack: 'assets/characters/shakespeare_attack.webp',
      skill: 'assets/characters/shakespeare_skill.webp',
      hit: 'assets/characters/shakespeare_hit.webp',
      awakened: 'assets/characters/shakespeare_awakened.webp',
      guard: 'assets/characters/shakespeare_guard.webp',
      super: 'assets/characters/shakespeare_super.webp',
      victory: 'assets/characters/shakespeare_victory.webp'
    },
    awaken: {
      name: 'DOMAIN: GLOBE TRAGEDY',
      short: 'GLOBE DOMAIN',
      kind: 'domain_globe',
      type: 'domain',
      duration: 14,
      callout: 'DOMAIN EXPANSION — GLOBE TRAGEDY!',
      desc: 'Auto 50/50 Hint + Shield-Piercing +5 Encore',
      color: '#be123c',
      glow: '#ffd23f',
      badge: '🎭 DOMAIN'
    },
    attackName: 'QUILL BLADE',
    attackDesc: 'Luminous feather-quill & sonnet slash',
    skillName: 'TRAGIC CURSE',
    skillIcon: '🎭',
    skillShort: 'TRAGIC CURSE',
    skillDesc: '50/50 Hint + Curses Rival (-10 HP & +Lock on Miss)',
    skillType: 'sabotage_curse',
    superName: "ALL THE WORLD'S A STAGE",
    superIcon: '📜',
    superShort: 'WORLD STAGE',
    superDesc: 'Royal spotlight & golden quill storm!',
    quote: 'All the world’s a stage, and all the men and women merely players.',
    winQuote: 'Brevity is the soul of wit — victory is penned in gold!',
    callouts: ['Words fly true!', 'O brave new strike!', 'Draw thy quill!'],
    skillCallout: 'Let tragedy strike thy pen!',
    stats: { hp: 84, atk: 91, spd: 86 }
  },
  {
    id: 'ishowspeed',
    name: 'ISHOWSPEED',
    short: 'ISHOWSPEED',
    seal: 'SP',
    element: 'HYPER STREAM',
    archetype: 'trick',
    hpMult: 0.92,
    atkMult: 1.04,
    spdBonusMult: 1.45,
    chakraMult: 1.05,
    superDmg: 31,
    lockoutMult: 0.95,
    passiveIcon: '⚡',
    passiveName: 'HYPER STREAM',
    passiveDesc: 'Fast hits (<4s) grant +15% extra Chakra & boost hype!',
    title: 'Lightning Speed Streamer',
    color: '#ef4444',
    glow: '#fbbf24',
    accent: '#fde047',
    facePos: '56% 12%',
    faceSize: '235%',
    faceX: '56%',
    faceY: '11.5%',
    faceZoom: '405%',
    sprites: {
      idle: 'assets/characters/ishowspeed_idle.webp',
      attack: 'assets/characters/ishowspeed_attack.webp',
      skill: 'assets/characters/ishowspeed_skill.webp',
      hit: 'assets/characters/ishowspeed_hit.webp',
      awakened: 'assets/characters/ishowspeed_awakened.webp',
      guard: 'assets/characters/ishowspeed_guard.webp',
      super: 'assets/characters/ishowspeed_super.webp',
      victory: 'assets/characters/ishowspeed_victory.webp'
    },
    awaken: {
      name: 'BACKFLIP OVERDRIVE',
      short: 'SPEED MODE',
      kind: 'mecha_speed',
      type: 'mecha',
      duration: 14,
      callout: 'BACKFLIP OVERDRIVE — SIUUUUU!!',
      desc: '+7 Hype DMG • <4.5s 1.35× Crit • Steals 10% ⚡/Hit',
      color: '#dc2626',
      glow: '#fde047',
      badge: '⚡ FORM'
    },
    attackName: 'HYPE COMET KICK',
    attackDesc: 'Blazing crimson-gold soccer comet strike',
    skillName: 'BARK SHOCKWAVE',
    skillIcon: '🐶',
    skillShort: 'BARK SWAP',
    skillDesc: 'Scrambles Rival A/B/C/D + -25% Timer + +15% ⚡',
    skillType: 'speed_bark',
    superName: 'SIUUU! BICYCLE KICK',
    superIcon: '⚽',
    superShort: 'SIUUU KICK',
    superDesc: 'Soaring solar-flare soccer comet supernova!',
    quote: 'Yo chat, watch this backflip — nobody answers faster than me!',
    winQuote: 'SIUUUUU!! W Speed in the chat!!',
    callouts: ['SIUUUUU!!', 'Are you serious right now?!', 'W Speed!'],
    skillCallout: 'RUFF! RUFF! RUFF! Catch this swap!',
    stats: { hp: 78, atk: 95, spd: 99 }
  },
  {
    id: 'mrrene',
    name: 'MR. RENE',
    short: 'MR. RENE',
    seal: 'RN',
    element: 'SONIC LIT',
    archetype: 'trick',
    unlockItemId: 'hero_mrrene',
    hpMult: 0.96,
    atkMult: 1.04,
    spdBonusMult: 1.35,
    chakraMult: 1.15,
    superDmg: 30,
    lockoutMult: 0.95,
    passiveIcon: '📚',
    passiveName: 'DISCIPLINE FIRST',
    passiveDesc: 'Fast hits (<4.5s) drain -6% rival ⚡ & stack +2 sonic DMG!',
    title: 'The Iron-Fist Jester Sensei',
    color: '#2563eb',
    accent: '#60a5fa',
    glow: '#38bdf8',
    facePos: '46% 12%',
    faceSize: '250%',
    faceX: '48%',
    faceY: '11%',
    faceZoom: '390%',
    sprites: {
      idle: 'assets/characters/mrrene_idle.webp',
      attack: 'assets/characters/mrrene_attack.webp',
      skill: 'assets/characters/mrrene_skill.webp',
      hit: 'assets/characters/mrrene_hit.webp',
      awakened: 'assets/characters/mrrene_awakened.webp',
      guard: 'assets/characters/mrrene_guard.webp',
      super: 'assets/characters/mrrene_super.webp',
      victory: 'assets/characters/mrrene_victory.webp'
    },
    awaken: {
      name: 'IRON-FIST JESTER DOMAIN',
      short: 'IRON-FIST MODE',
      kind: 'domain_rene',
      type: 'domain',
      duration: 15,
      callout: 'CLOWN MODE OFF — DISCIPLINE FIRST!! WAKE UP!!',
      desc: 'Strict Iron-Fist Mode • Sonic Wake-Up Pierces Guards & Drains Rival Clock!',
      color: '#1d4ed8',
      glow: '#38bdf8',
      badge: '🃏 DOMAIN'
    },
    attackName: 'POETRY CHORD SLASH',
    attackDesc: 'Cobalt guitar riff & flying classic literature pages',
    skillName: 'THROAT-BASS WAKE-UP!',
    skillIcon: '🎤',
    skillShort: 'BASS WAKE-UP',
    skillDesc: 'Throat-Bass Shockwave: +8 Sonic DMG, Scrambles Choices & -25% Timer',
    skillType: 'rene_wakeup',
    superName: 'BUILDING-WIDE ROAR!',
    superIcon: '📢',
    superShort: 'SCHOOL ROAR',
    superDesc: 'Thunderous lecture roar heard on every floor with guitar & poetry shockwaves!',
    quote: 'Discipline comes before study — wait, am I the only jester talking here?!',
    winQuote: 'Success is not final, failure is not fatal: it is the courage to continue that counts.',
    callouts: ['Discipline first!', 'WHO IS SLEEPING?!', 'THROAT-BASS DROP!'],
    skillCallout: 'BOOM-TSK-GRRR!! WAKE UP, EVERY FLOOR CAN HEAR ME!',
    stats: { hp: 82, atk: 91, spd: 95 }
  },
  {
    id: 'mrbryan',
    name: 'MR. BRYAN',
    short: 'MR. BRYAN',
    seal: 'BR',
    element: 'DREAM WAND',
    archetype: 'trick',
    unlockItemId: 'hero_mrbryan',
    hpMult: 0.96,
    atkMult: 1.03,
    spdBonusMult: 1.32,
    chakraMult: 1.16,
    superDmg: 30,
    lockoutMult: 0.95,
    passiveIcon: '💤',
    passiveName: 'WANNA SLEEP',
    passiveDesc: 'Every 3rd hit hexes rival drowsy (-2s clock & +50% 🛡️ Guard)!',
    title: 'Mr. Bryan Wanna Sleep',
    color: '#ec4899',
    accent: '#f472b6',
    glow: '#f9a8d4',
    facePos: '39% 11%',
    faceSize: '255%',
    faceX: '39%',
    faceY: '10%',
    faceZoom: '400%',
    awakenFaceX: '51%',
    awakenFaceY: '33%',
    awakenFaceZoom: '410%',
    sprites: {
      idle: 'assets/characters/mrbryan_idle.webp',
      attack: 'assets/characters/mrbryan_attack.webp',
      skill: 'assets/characters/mrbryan_skill.webp',
      hit: 'assets/characters/mrbryan_hit.webp',
      awakened: 'assets/characters/mrbryan_awakened.webp',
      guard: 'assets/characters/mrbryan_guard.webp',
      super: 'assets/characters/mrbryan_super.webp',
      victory: 'assets/characters/mrbryan_victory.webp'
    },
    awaken: {
      name: 'ADULT NEN: HAIR PIERCE',
      short: 'ADULT NEN',
      kind: 'domain_bryan',
      type: 'domain',
      duration: 15,
      callout: 'MR. BRYAN WANNA SLEEP... SO I WILL END THIS RIGHT NOW!!',
      desc: 'Adult Nen Form • Hair Pierces HP Bar! 1.35× Nen Crit & Guard Pierce!',
      color: '#be185d',
      glow: '#f472b6',
      badge: '⚡ NEN FORM'
    },
    attackName: 'YAU SAU WAND BLAST',
    attackDesc: 'Sakura-pink winged wand beam & sparkling star feathers',
    skillName: 'GOOD GA! SLEEPY HEX',
    skillIcon: '🪄',
    skillShort: 'GOOD GA HEX',
    skillDesc: 'Wand Trick: Fog-Blinds Rival Choices, +65% Guard & +15% Chakra',
    skillType: 'bryan_sleep_trick',
    superName: 'YAU SAU!! STAR SEAL',
    superIcon: '🌟',
    superShort: 'STAR SEAL',
    superDesc: 'Giant pink winged sealing circle blasts the arena with starlight feathers!',
    quote: "Mr. Bryan wanna sleep... let's finish this fast! Good ga!",
    winQuote: 'Yau nei yau ngo!! Now Mr. Bryan can finally go to sleep!',
    callouts: ['YAU SAU!!', 'Yau sau ah!!', 'Good ga!!'],
    skillCallout: 'Good ga!! Catch this sleepy wand trick!',
    stats: { hp: 81, atk: 90, spd: 96 }
  },
  {
    id: 'mulan',
    name: 'HUA MULAN',
    short: 'MULAN',
    seal: 'HM',
    element: 'MAGNOLIA BLADE',
    archetype: 'attack',
    hpMult: 0.92,
    atkMult: 1.07,
    spdBonusMult: 1.48,
    chakraMult: 1.04,
    superDmg: 30,
    lockoutMult: 1.0,
    passiveIcon: '🌸',
    passiveName: 'MAGNOLIA RUSH',
    passiveDesc: 'Fast hits (<4.5s) stack +4 DMG (up to +16) & pierce Shields at 2+',
    title: 'Legend of the Northern Guard',
    color: '#e11d48',
    glow: '#fda4af',
    accent: '#fde047',
    facePos: '47% 14%',
    faceSize: '235%',
    faceX: '48%',
    faceY: '12%',
    faceZoom: '400%',
    sprites: {
      idle: 'assets/characters/mulan_idle.webp',
      attack: 'assets/characters/mulan_attack.webp',
      skill: 'assets/characters/mulan_skill.webp',
      hit: 'assets/characters/mulan_hit.webp',
      awakened: 'assets/characters/mulan_awakened.webp',
      guard: 'assets/characters/mulan_guard.webp',
      super: 'assets/characters/mulan_super.webp',
      victory: 'assets/characters/mulan_victory.webp'
    },
    awaken: {
      name: 'DOMAIN: GREAT WALL BLOSSOM',
      short: 'BLOSSOM WALL',
      kind: 'domain_mulan',
      type: 'domain',
      duration: 14,
      callout: 'DOMAIN EXPANSION — GREAT WALL BLOSSOM STORM!',
      desc: 'Guaranteed 1.3× Crits • True Shield Pierce',
      color: '#e11d48',
      glow: '#fda4af',
      badge: '🌸 DOMAIN'
    },
    attackName: 'MAGNOLIA SLASH',
    attackDesc: 'Swift jian arc trailed by crimson petals',
    skillName: 'PETAL BLITZ',
    skillIcon: '🌸',
    skillShort: 'PETAL BLITZ',
    skillDesc: '15 Pierce Strike + +8 HP Lifesteal (or +26% Break & +14 DMG)',
    skillType: 'petal_pierce',
    superName: 'DRAGON BLOSSOM FORM',
    superIcon: '🗡️',
    superShort: 'DRAGON FORM',
    superDesc: 'Golden spirit dragon & magnolia vortex thrust!',
    quote: 'The flower that blooms in adversity is the rarest and most beautiful of all.',
    winQuote: 'Honor earned by swift mind and fearless blade!',
    callouts: ['Swift as wind!', 'Magnolia slash!', 'Hold the wall!'],
    skillCallout: 'Petals fly — break every defense!',
    stats: { hp: 82, atk: 96, spd: 95 }
  },
  {
    id: 'joan',
    name: 'JOAN OF ARC',
    short: 'JOAN',
    seal: 'JOA',
    element: 'SACRED BANNER',
    archetype: 'defense',
    hpMult: 1.10,
    atkMult: 0.96,
    spdBonusMult: 1.0,
    chakraMult: 1.06,
    superDmg: 28,
    lockoutMult: 0.90,
    passiveIcon: '🛡️',
    passiveName: 'DIVINE BANNER',
    passiveDesc: 'Starts with 45% Shield; every 2nd hit heals +6 HP & +35% Guard',
    title: 'Maid of Orléans',
    color: '#3b82f6',
    glow: '#fde047',
    accent: '#e0f2fe',
    facePos: '58% 31%',
    faceSize: '260%',
    faceX: '57%',
    faceY: '33.5%',
    faceZoom: '430%',
    sprites: {
      idle: 'assets/characters/joan_idle.webp',
      attack: 'assets/characters/joan_attack.webp',
      skill: 'assets/characters/joan_skill.webp',
      hit: 'assets/characters/joan_hit.webp',
      awakened: 'assets/characters/joan_awakened.webp',
      guard: 'assets/characters/joan_guard.webp',
      super: 'assets/characters/joan_super.webp',
      victory: 'assets/characters/joan_victory.webp'
    },
    awaken: {
      name: 'DOMAIN: CATHEDRAL OF LIGHT',
      short: 'CATHEDRAL',
      kind: 'domain_joan',
      type: 'domain',
      duration: 14,
      callout: 'DOMAIN EXPANSION — CATHEDRAL OF LIGHT!',
      desc: '+6 HP Heal/Hit • 50% Guard • +6 Holy Counter',
      color: '#3b82f6',
      glow: '#fde047',
      badge: '⛪ DOMAIN'
    },
    attackName: 'BANNER THRUST',
    attackDesc: 'Radiant golden-white lance lunge',
    skillName: 'SACRED AEGIS',
    skillIcon: '🛡️',
    skillShort: 'SACRED AEGIS',
    skillDesc: '75% Guard + +12 HP Heal + Cleanse (or +24 Counter & +12 Ally HP)',
    skillType: 'sacred_aegis',
    superName: 'DIVINE LANCE JUDGMENT',
    superIcon: '⚜️',
    superShort: 'DIVINE LANCE',
    superDesc: 'Pillar of cathedral light & sacred fleur-de-lis spear!',
    quote: 'I am not afraid; I was born to do this.',
    winQuote: 'Stand firm in the light — victory follows courage!',
    callouts: ['Hold the line!', 'Sacred strike!', 'Light guide us!'],
    skillCallout: 'Raise the banner — no darkness passes!',
    stats: { hp: 96, atk: 84, spd: 82 }
  },
  {
    id: 'curie',
    name: 'MARIE CURIE',
    short: 'MARIE CURIE',
    seal: 'Ra',
    element: 'RADIUM CORE',
    archetype: 'balance',
    hpMult: 1.00,
    atkMult: 1.02,
    spdBonusMult: 1.18,
    chakraMult: 1.16,
    superDmg: 29,
    lockoutMult: 0.94,
    passiveIcon: '☢️',
    passiveName: 'RADIUM GLOW',
    passiveDesc: 'Every 2nd hit blasts +5 Pierce Radium & +15% Chakra',
    title: 'Pioneer of Radioactivity',
    color: '#06b6d4',
    glow: '#67e8f9',
    accent: '#fde047',
    facePos: '49% 12%',
    faceSize: '235%',
    faceX: '49%',
    faceY: '11%',
    faceZoom: '400%',
    sprites: {
      idle: 'assets/characters/curie_idle.webp',
      attack: 'assets/characters/curie_attack.webp',
      skill: 'assets/characters/curie_skill.webp',
      hit: 'assets/characters/curie_hit.webp',
      awakened: 'assets/characters/curie_awakened.webp',
      guard: 'assets/characters/curie_guard.webp',
      super: 'assets/characters/curie_super.webp',
      victory: 'assets/characters/curie_victory.webp'
    },
    awaken: {
      name: 'DOMAIN: LUMINOUS LAB',
      short: 'RADIUM LAB',
      kind: 'domain_curie',
      type: 'domain',
      duration: 14,
      callout: 'DOMAIN EXPANSION — LUMINOUS RADIUM LAB!',
      desc: '+7 Pierce DMG/Hit • +20% Chakra • Fast Gauge',
      color: '#06b6d4',
      glow: '#67e8f9',
      badge: '☢️ DOMAIN'
    },
    attackName: 'RADIUM BEAM',
    attackDesc: 'Ice-cyan orbital particle surge',
    skillName: 'ISOTOPE BURST',
    skillIcon: '🧪',
    skillShort: 'ISOTOPE BURST',
    skillDesc: 'Steals +20% ⚡ Chakra + 50/50 Hint (or +26% Break & +12 Pierce)',
    skillType: 'isotope_drain',
    superName: 'LUMINOUS NOVA',
    superIcon: '⚛️',
    superShort: 'LUMINOUS NOVA',
    superDesc: 'Exploding atomic rings & twin cyan-gold supernova beams!',
    quote: 'Nothing in life is to be feared, it is only to be understood.',
    winQuote: 'Curiosity unlocked every secret — brilliant experiment!',
    callouts: ['Pure energy!', 'Isotope surge!', 'Measure twice!'],
    skillCallout: 'Harness the glow — draw out their energy!',
    stats: { hp: 88, atk: 90, spd: 90 }
  },
  {
    id: 'lisa',
    name: 'LISA',
    short: 'LISA',
    seal: 'L',
    element: 'NEON VENOM',
    archetype: 'attack',
    hpMult: 0.90,
    atkMult: 1.06,
    spdBonusMult: 1.54,
    chakraMult: 1.10,
    superDmg: 30,
    lockoutMult: 0.95,
    passiveIcon: '⚡',
    passiveName: 'PINK VENOM TEMPO',
    passiveDesc: 'Every 2-streak triggers 1.25× Tempo Strike & +16% Chakra',
    title: 'Global Stage Rockstar',
    color: '#ec4899',
    glow: '#f472b6',
    accent: '#e879f9',
    facePos: '52% 14%',
    faceSize: '235%',
    faceX: '50%',
    faceY: '12%',
    faceZoom: '400%',
    sprites: {
      idle: 'assets/characters/lisa_idle.webp',
      attack: 'assets/characters/lisa_attack.webp',
      skill: 'assets/characters/lisa_skill.webp',
      hit: 'assets/characters/lisa_hit.webp',
      awakened: 'assets/characters/lisa_awakened.webp',
      guard: 'assets/characters/lisa_guard.webp',
      super: 'assets/characters/lisa_super.webp',
      victory: 'assets/characters/lisa_victory.webp'
    },
    awaken: {
      name: 'DOMAIN: NEON WORLD TOUR',
      short: 'WORLD TOUR',
      kind: 'domain_lisa',
      type: 'domain',
      duration: 14,
      callout: 'DOMAIN EXPANSION — NEON PINK WORLD TOUR!',
      desc: '1.35× Fast Hits • +4 HP/Hit • Half Lockout',
      color: '#ec4899',
      glow: '#f472b6',
      badge: '🎤 DOMAIN'
    },
    attackName: 'SONIC SLASH',
    attackDesc: 'High-tempo kick & magenta baton arc',
    skillName: 'ENCORE DROP',
    skillIcon: '🎤',
    skillShort: 'ENCORE DROP',
    skillDesc: 'Scrambles Rival A/B/C/D + +25% ⚡ (or +26% Break & +4s Delay)',
    skillType: 'neon_encore',
    superName: 'PINK VENOM FINALE',
    superIcon: '🌟',
    superShort: 'PINK VENOM',
    superDesc: 'Laser stadium star-burst finisher!',
    quote: 'Work hard, stay humble, and own the stage!',
    winQuote: 'Boom!! Encore complete — see you at the top!',
    callouts: ['Turn it up!', 'Neon strike!', 'Drop the beat!'],
    skillCallout: 'Catch this remix — full arena encore!',
    stats: { hp: 80, atk: 95, spd: 97 }
  }
];

QF.STAGES = [
  {
    id: 'dojo',
    name: 'Sunset Dojo',
    bg: 'assets/backgrounds/dojo_sunset.webp',
    phases: [
      'assets/backgrounds/dojo_sunset.webp',
      'assets/backgrounds/dojo_storm.webp',
      'assets/backgrounds/dojo_midnight.webp'
    ],
    floorRatio: 0.56,
    ambient: 'leaves'
  },
  {
    id: 'cyber',
    name: 'Neon Cyber Arena',
    bg: 'assets/backgrounds/cyber_dusk.webp',
    phases: [
      'assets/backgrounds/cyber_dusk.webp',
      'assets/backgrounds/cyber_storm.webp',
      'assets/backgrounds/orbital_deck.webp'
    ],
    floorRatio: 0.56,
    ambient: 'sparks'
  },
  {
    id: 'orbital',
    name: 'Orbital Space Lab',
    bg: 'assets/backgrounds/orbital_deck.webp',
    phases: [
      'assets/backgrounds/orbital_deck.webp',
      'assets/backgrounds/cyber_storm.webp',
      'assets/backgrounds/dojo_midnight.webp'
    ],
    floorRatio: 0.56,
    ambient: 'stars'
  }
];

QF.POWER_CARDS = [
  { id: 'vampire',       icon: '🩸', name: 'VAMPIRE GRAMMAR',    short: 'VAMP',    color: '#ef4444', desc: 'Heal +6 HP on every 2-hit streak' },
  { id: 'glass_blade',   icon: '🗡️', name: 'GLASS BLADE',        short: '+7 DMG',  color: '#f97316', desc: 'All attacks deal +7 DMG, but misses cost -6 HP' },
  { id: 'time_thief',    icon: '⏱️', name: 'TIME THIEF',         short: 'STEAL 2s',color: '#06b6d4', desc: 'Fast hits (<5s) steal 2s from rival clock' },
  { id: 'proofreader',   icon: '👁️', name: "PROOFREADER'S EYE",  short: 'AUTO -1', color: '#8b5cf6', desc: 'Auto-removes 1 wrong choice on 4-option questions' },
  { id: 'storm_battery', icon: '⚡', name: 'STORM BATTERY',      short: '+35% ⚡', color: '#eab308', desc: '+35% faster Chakra & Awaken gauge gain' },
  { id: 'aegis',         icon: '🛡️', name: 'AEGIS PLATING',      short: 'AEGIS',   color: '#3b82f6', desc: 'Start with 35% Guard & refresh every 2 hits' },
  { id: 'high_roller',   icon: '🔥', name: 'HIGH ROLLER',        short: '2.5× BET',color: '#f43f5e', desc: '2× ALL-IN deals 2.5× DMG & bust penalty halved (-5 HP)' },
  { id: 'thorns',        icon: '💥', name: 'THORNS AURA',        short: 'THORNS',  color: '#10b981', desc: 'Every incoming hit reflects 5 DMG back to attacker' },
  { id: 'sniper',        icon: '🎯', name: 'SNIPER FOCUS',       short: 'SNIPER',  color: '#6366f1', desc: 'Careful hits (>5s) still count as Heavy (+6 DMG)' },
  { id: 'second_wind',   icon: '💫', name: 'SECOND WIND',        short: 'REVIVE',  color: '#ec4899', desc: 'Once per match, survive fatal KO at 15 HP + 100% ⚡' }
];

QF.ARENA_EVENTS = [
  { id: 'overdrive',    icon: '⚡', name: 'OVERDRIVE STORM', rule: '2× CHAKRA & AWAKEN GAIN!',                 color: '#00e5ff', duration: 10 },
  { id: 'blood_moon',   icon: '🩸', name: 'BLOOD MOON',      rule: '+50% DAMAGE ON ALL HITS!',                  color: '#ef4444', duration: 10 },
  { id: 'frozen_clock', icon: '🧊', name: 'FROZEN CLOCK',    rule: 'TIMERS PAUSED • MISS HEALS RIVAL +8 HP!',   color: '#38bdf8', duration: 10 },
  { id: 'combo_fever',  icon: '🔥', name: 'COMBO FEVER',     rule: '+4 BONUS DMG PER STREAK HIT!',              color: '#f59e0b', duration: 10 }
];

QF.SCHOOL_CLASSES = {
  original:  ['Junior 1A', 'Junior 1B', 'Junior 1C', 'Junior 1D'],
  streaming: ['J1 Class 1', 'J1 Class 2', 'J1 Class 3', 'J1 Class 4']
};

QF.PROGRESSION = {
  DAILY_REWARDS: [
    { day: 1, coins: 30,  xp: 35,  label: 'Day 1 Welcome' },
    { day: 2, coins: 45,  xp: 50,  label: 'Day 2 Streak' },
    { day: 3, coins: 60,  xp: 65,  badge: 'streak_3', label: '3-Day Scholar' },
    { day: 4, coins: 80,  xp: 85,  label: 'Day 4 Bonus' },
    { day: 5, coins: 100, xp: 105, label: 'Day 5 Surge' },
    { day: 6, coins: 130, xp: 130, label: 'Day 6 Master' },
    { day: 7, coins: 220, xp: 200, badge: 'streak_7', unlockItem: 'aura_dragon', label: '7-Day Legend!' }
  ],
  DAILY_MISSIONS: [
    { id: 'play_match',  icon: '⚔️', name: 'Warm Up Battle',    desc: 'Play 1 Battle or Exam Sprint',      target: 1,  coins: 30, xp: 40 },
    { id: 'correct_10',  icon: '✓',  name: 'Grammar Sharp',     desc: 'Answer 15 Grammar Qs Correctly',    target: 15, coins: 45, xp: 65 },
    { id: 'exam_sprint', icon: '⏱️', name: 'Test 2 Sprinter',   desc: 'Finish a Test 2 Exam Sprint',       target: 1,  coins: 55, xp: 85 },
    { id: 'combo_5',     icon: '🔥', name: 'Unstoppable Combo', desc: 'Reach a 5-Hit Answer Streak',       target: 5,  coins: 40, xp: 70 },
    { id: 'boss_raid',    icon: '👹', name: 'Boss Challenger',   desc: 'Fight or Defeat a 3D Raid Boss',    target: 1,  coins: 45, xp: 80 },
    { id: 'action_brawl', icon: '🥊', name: 'Action Brawler',    desc: 'Finish 1 Street Brawl Match',       target: 1,  coins: 45, xp: 75 }
  ],
  SHOP_ITEMS: [
    { id: 'aura_none',    kind: 'aura',  price: 0,   icon: '✨', name: 'Standard Ring',  desc: 'Classic fighter chakra crest',      color: '#94a3b8' },
    { id: 'aura_cyber',   kind: 'aura',  price: 220, icon: '⚡', name: 'Cyber Voltage',  desc: 'Crackling cyan lightning arcs',     color: '#00e5ff' },
    { id: 'aura_flame',   kind: 'aura',  price: 360, icon: '🔥', name: 'Phoenix Blaze',  desc: 'Rising solar flare embers',         color: '#f97316' },
    { id: 'aura_sakura',  kind: 'aura',  price: 420, icon: '🌸', name: 'Sakura Storm',   desc: 'Swirling pink anime petals',        color: '#f472b6' },
    { id: 'aura_galaxy',  kind: 'aura',  price: 650, icon: '🌌', name: 'Cosmic Nebula',  desc: 'Orbiting starlight & void rings',   color: '#a855f7' },
    { id: 'aura_dragon',  kind: 'aura',  price: 900, icon: '🐉', name: 'Golden Dragon',  desc: 'Imperial gold spirals (or Day 7!)', color: '#facc15' },
    { id: 'title_rookie', kind: 'title', price: 0,   icon: '⚔️', name: 'Grammar Rookie', desc: 'Starting Arena Fighter title',      color: '#cbd5e1' },
    { id: 'title_tense',  kind: 'title', price: 200, icon: '⏱️', name: 'Tense Hunter',   desc: 'Past & Present master tag',         color: '#38bdf8' },
    { id: 'title_slayer', kind: 'title', price: 350, icon: '👹', name: 'Boss Slayer',    desc: 'Conqueror of 3D Raid Bosses',       color: '#fb7185' },
    { id: 'title_scholar',kind: 'title', price: 550, icon: '🎓', name: 'Honor Scholar',  desc: 'Elite J1 Grammar specialist',       color: '#fde047' },
    { id: 'title_goat',   kind: 'title', price: 850, icon: '🐐', name: 'J1 Grammar GOAT',desc: 'Supreme legend title on rankings',  color: '#facc15' },
    { id: 'title_teacher',kind: 'title', price: 0,   icon: '👨‍🏫', name: 'Master Teacher', desc: 'Exclusive Teacher Admin title',    color: '#facc15', teacherOnly: true },
    { id: 'skin_classic',         kind: 'skin', price: 0,    icon: '🎨', name: 'Original Classic',        desc: 'All fighters • Signature classic arena outfits',                 color: '#94a3b8' },
    { id: 'skin_bruce_cyber',     kind: 'skin', price: 1400, icon: '🐉', name: 'Cyber-Samurai Dragon',    fighterId: 'brucelee',   rarity: 'MYTHIC',    desc: 'Bruce Lee • Cyber samurai armor & plasma nunchaku',   color: '#f59e0b', sprites: { idle: 'assets/skins/skin_bruce_cyber_idle.webp', attack: 'assets/skins/skin_bruce_cyber_attack.webp', skill: 'assets/skins/skin_bruce_cyber_skill.webp' } },
    { id: 'skin_elon_mech',       kind: 'skin', price: 1800, icon: '🚀', name: 'Star-Titan Orbital Mech', fighterId: 'elon',       rarity: 'LEGENDARY', desc: 'Elon Musk • SpaceX exo-suit & Mars thruster wings',   color: '#38bdf8', sprites: { idle: 'assets/skins/skin_elon_mech_idle.webp', attack: 'assets/skins/skin_elon_mech_attack.webp', skill: 'assets/skins/skin_elon_mech_skill.webp' } },
    { id: 'skin_mrbeast_emperor', kind: 'skin', price: 1500, icon: '👑', name: 'Golden Emperor Heist',    fighterId: 'mrbeast',    rarity: 'MYTHIC',    desc: 'MrBeast • Diamond gold blazer, crown & coin vault',   color: '#facc15', sprites: { idle: 'assets/skins/skin_mrbeast_emperor_idle.webp', attack: 'assets/skins/skin_mrbeast_emperor_attack.webp', skill: 'assets/skins/skin_mrbeast_emperor_skill.webp' } },
    { id: 'skin_speed_racer',     kind: 'skin', price: 1200, icon: '⚡', name: 'Cyber-DJ Hyper Racer',    fighterId: 'ishowspeed', rarity: 'EPIC',      desc: 'IShowSpeed • Holographic racer armor & lightning cleats', color: '#ef4444', sprites: { idle: 'assets/skins/skin_speed_racer_idle.webp', attack: 'assets/skins/skin_speed_racer_attack.webp', skill: 'assets/skins/skin_speed_racer_skill.webp' } },
    { id: 'skin_einstein_mage',   kind: 'skin', price: 1800, icon: '🌌', name: 'Cosmic Archmage',         fighterId: 'einstein',   rarity: 'LEGENDARY', desc: 'Einstein • Galaxy arcane coat, atom rings & star staff', color: '#a855f7', sprites: { idle: 'assets/skins/skin_einstein_mage_idle.webp', attack: 'assets/skins/skin_einstein_mage_attack.webp', skill: 'assets/skins/skin_einstein_mage_skill.webp' } },
    { id: 'skin_steven_boss',     kind: 'skin', price: 1600, icon: '🥿', name: 'CEO of Emotional Damage', fighterId: 'stevenhe',   rarity: 'LEGENDARY', desc: 'Steven He • Gold-dragon kingpin coat & crimson mystic slipper', color: '#ef4444', sprites: { idle: 'assets/skins/skin_steven_boss_idle.webp', attack: 'assets/skins/skin_steven_boss_attack.webp', skill: 'assets/skins/skin_steven_boss_skill.webp' } },
    { id: 'skin_taylor_goddess',  kind: 'skin', price: 1700, icon: '🎸', name: 'Starlight Eras Diva',     fighterId: 'taylor',     rarity: 'MYTHIC',    desc: 'Taylor Swift • Crystalline Valkyrie armor & holo-guitar', color: '#38bdf8', sprites: { idle: 'assets/skins/skin_taylor_goddess_idle.webp', attack: 'assets/skins/skin_taylor_goddess_attack.webp', skill: 'assets/skins/skin_taylor_goddess_skill.webp' } },
    { id: 'skin_zhuge_cyber',     kind: 'skin', price: 1500, icon: '🌀', name: 'Cyber-Strategist Prime',  fighterId: 'zhugeliang', rarity: 'LEGENDARY', desc: 'Zhuge Liang • Jade-gold holographic hanfu & plasma fan', color: '#10b981', sprites: { idle: 'assets/skins/skin_zhuge_cyber_idle.webp', attack: 'assets/skins/skin_zhuge_cyber_attack.webp', skill: 'assets/skins/skin_zhuge_cyber_skill.webp' } },
    { id: 'skin_jensen_overlord', kind: 'skin', price: 1600, icon: '🦾', name: 'AI Titan Overlord',       fighterId: 'jensen',     rarity: 'MYTHIC',    desc: 'Jensen Huang • Neon emerald circuit coat & GPU blade wings', color: '#22c55e', sprites: { idle: 'assets/skins/skin_jensen_overlord_idle.webp', attack: 'assets/skins/skin_jensen_overlord_attack.webp', skill: 'assets/skins/skin_jensen_overlord_skill.webp' } },
    { id: 'skin_beethoven_phantom', kind: 'skin', price: 1300, icon: '🎼', name: 'Phantom Symphony Maestro', fighterId: 'beethoven', rarity: 'EPIC',     desc: 'Beethoven • Midnight conductor cape & spectral gold staves', color: '#f59e0b', sprites: { idle: 'assets/skins/skin_beethoven_phantom_idle.webp', attack: 'assets/skins/skin_beethoven_phantom_attack.webp', skill: 'assets/skins/skin_beethoven_phantom_skill.webp' } },
    { id: 'skin_libai_immortal',      kind: 'skin', price: 1700, icon: '🌙', name: 'Moonlit Sword Immortal',     fighterId: 'libai',       rarity: 'MYTHIC',    desc: 'Li Bai • Silver-jade celestial xianxia robes & spirit moonblade', color: '#38bdf8', sprites: { idle: 'assets/skins/skin_libai_immortal_idle.webp', attack: 'assets/skins/skin_libai_immortal_attack.webp', skill: 'assets/skins/skin_libai_immortal_skill.webp' } },
    { id: 'skin_shakespeare_monarch', kind: 'skin', price: 1600, icon: '🎭', name: 'Phantom Globe Monarch',      fighterId: 'shakespeare', rarity: 'LEGENDARY', desc: 'Shakespeare • Crimson theatre mantle, gilded rapier & twin masks', color: '#be123c', sprites: { idle: 'assets/skins/skin_shakespeare_monarch_idle.webp', attack: 'assets/skins/skin_shakespeare_monarch_attack.webp', skill: 'assets/skins/skin_shakespeare_monarch_skill.webp' } },
    { id: 'skin_jobs_visionary',      kind: 'skin', price: 1650, icon: '💠', name: 'Holographic Visionary Prime', fighterId: 'stevejobs',   rarity: 'MYTHIC',    desc: 'Steve Jobs • Obsidian holo-trenchcoat & crystalline AR orb',      color: '#00e5ff', sprites: { idle: 'assets/skins/skin_jobs_visionary_idle.webp', attack: 'assets/skins/skin_jobs_visionary_attack.webp', skill: 'assets/skins/skin_jobs_visionary_skill.webp' } },
    { id: 'skin_churchill_dreadnought', kind: 'skin', price: 1500, icon: '🦁', name: 'Iron Lion Dreadnought',     fighterId: 'churchill',   rarity: 'LEGENDARY', desc: 'Churchill • Gilded lion dreadnought plate & V-crest thunder baton', color: '#f59e0b', sprites: { idle: 'assets/skins/skin_churchill_dreadnought_idle.webp', attack: 'assets/skins/skin_churchill_dreadnought_attack.webp', skill: 'assets/skins/skin_churchill_dreadnought_skill.webp' } },
    { id: 'skin_luther_paladin',      kind: 'skin', price: 1350, icon: '🛡️', name: 'Radiant Cathedral Paladin',  fighterId: 'luther',      rarity: 'EPIC',      desc: 'Martin Luther • Ivory & gold crusade plate & amber scroll halberd', color: '#fbbf24', sprites: { idle: 'assets/skins/skin_luther_paladin_idle.webp', attack: 'assets/skins/skin_luther_paladin_attack.webp', skill: 'assets/skins/skin_luther_paladin_skill.webp' } },
    { id: 'skin_rene_sovereign',      kind: 'skin', price: 1650, icon: '🎸', name: 'Rockstar Iron-Fist Sovereign', fighterId: 'mrrene',    rarity: 'MYTHIC',    desc: 'Mr. Rene • Midnight-gold rockstar sovereign coat & holographic blue Stratocaster', color: '#38bdf8', sprites: { idle: 'assets/skins/skin_rene_sovereign_idle.webp', attack: 'assets/skins/skin_rene_sovereign_attack.webp', skill: 'assets/skins/skin_rene_sovereign_skill.webp' } },
    { id: 'pet_none',     kind: 'pet',   price: 0,    icon: '—',  name: 'No Companion',       rarity: 'COMMON',    role: 'SOLO STANCE',       gimmickIcon: '—',  gimmickName: 'NO COMPANION',      gimmickShort: 'Battle solo without a tactical sidekick.',                             gimmickMax: 0, tapParticles: ['⚔️'],                 cheerQuote: '',                 desc: 'Fight solo without a sidekick',     color: '#64748b' },
    { id: 'pet_drone',    kind: 'pet',   price: 450,  icon: '🤖', name: 'Cyber Mini-Drone',   rarity: 'RARE',      role: 'TACTICAL SCANNER',  gimmickIcon: '🎯', gimmickName: 'TARGET SCANNER',    gimmickShort: 'Every 3rd Q: laser removes 1 wrong choice.',                           gimmickMax: 3, tapParticles: ['◎', '📡', '⚡', '✦'], cheerQuote: 'TARGET LOCKED!',   desc: 'Radar cone + auto-eliminates wrong answers', color: '#00e5ff', sprites: { idle: 'assets/pets/pet_drone_idle.webp', cheer: 'assets/pets/pet_drone_cheer.webp' } },
    { id: 'pet_cat',      kind: 'pet',   price: 550,  icon: '🐱', name: 'Lucky Maneki Cat',   rarity: 'RARE',      role: 'FORTUNE GAMBLER',   gimmickIcon: '🪙', gimmickName: 'KOBAN JACKPOT',     gimmickShort: '3-Streak: random +5 HP / +15% ⚡ / +8 DMG (+15% Match Coins).',         gimmickMax: 3, tapParticles: ['🪙', '✨', '💰', '★'], cheerQuote: 'JACKPOT!!',       desc: 'Waves a gold Koban for random jackpots & coins', color: '#facc15', sprites: { idle: 'assets/pets/pet_cat_idle.webp', cheer: 'assets/pets/pet_cat_cheer.webp' } },
    { id: 'pet_note',     kind: 'pet',   price: 600,  icon: '🎵', name: 'Symphony Sprite',    rarity: 'EPIC',      role: 'RHYTHM HEALER',     gimmickIcon: '♫',  gimmickName: 'HARMONIC CHORD',    gimmickShort: '3 Fast Hits (<5s): heals +6 HP & +12% ⚡ Chakra.',                     gimmickMax: 3, tapParticles: ['♪', '♫', '♬', '✦'],   cheerQuote: 'CRESCENDO!',       desc: 'Stacks tempo chords into burst team heals', color: '#f472b6', sprites: { idle: 'assets/pets/pet_note_idle.webp', cheer: 'assets/pets/pet_note_cheer.webp' } },
    { id: 'pet_owl',      kind: 'pet',   price: 680,  icon: '🦉', name: 'Einstein Spark Owl', rarity: 'EPIC',      role: 'TIME SCHOLAR',      gimmickIcon: '⏳', gimmickName: 'RELATIVITY REWIND', gimmickShort: '+2.5s Q Timer + blocks 1st miss/round (saves streak!).',                gimmickMax: 1, tapParticles: ['E=mc²', '⏳', 'π', '✦'], cheerQuote: 'TIME REWIND!',   desc: 'Orbits astrolabe rings & rewinds your first mistake', color: '#a855f7', sprites: { idle: 'assets/pets/pet_owl_idle.webp', cheer: 'assets/pets/pet_owl_cheer.webp' } },
    { id: 'pet_fox',      kind: 'pet',   price: 850,  icon: '🦊', name: 'Lightning Kitsune',  rarity: 'LEGENDARY', role: 'SPEED ASSASSIN',    gimmickIcon: '⚡', gimmickName: 'BLINK STRIKE',      gimmickShort: 'Fast Hit (<4s): blinks to enemy for +5 DMG & +5% ⚡ steal.',          gimmickMax: 1, tapParticles: ['⚡', '🦊', '✦', '💨'], cheerQuote: 'BLINK STRIKE!',   desc: 'Teleports at lightning speed on quick answers', color: '#38bdf8', sprites: { idle: 'assets/pets/pet_fox_idle.webp', cheer: 'assets/pets/pet_fox_cheer.webp' } },
    { id: 'pet_dragon',   kind: 'pet',   price: 1100, icon: '🐉', name: 'Pocket Dragon',      rarity: 'MYTHIC',    role: 'INFERNO FINISHER',  gimmickIcon: '🔥', gimmickName: 'EMBER BREATH',      gimmickShort: '3 Corrects: shield-piercing Fireball (+10 Burn DMG).',                 gimmickMax: 3, tapParticles: ['🔥', '💥', '✨', '☄️'], cheerQuote: 'STORM ROAR!',    desc: 'Orbits 3 live fireballs into a scorching blast', color: '#f97316', sprites: { idle: 'assets/pets/pet_dragon_idle.webp', cheer: 'assets/pets/pet_dragon_cheer.webp' } },
    { id: 'fin_classic',  kind: 'finisher', price: 0,    icon: '💥', name: 'Classic K.O.',        desc: 'Standard arcade knockout splash',   color: '#ffd23f', banner: 'K.O.!' },
    { id: 'fin_emotional',kind: 'finisher', price: 450,  icon: '🥿', name: 'Emotional Damage!',   desc: 'Epic slipper meme impact stamp',    color: '#ef4444', banner: 'EMOTIONAL DAMAGE!!' },
    { id: 'fin_aplus',    kind: 'finisher', price: 580,  icon: '💯', name: 'A+ Annihilation',     desc: 'Giant golden 100% exam stamp!',     color: '#facc15', banner: 'A+ ANNIHILATION!' },
    { id: 'fin_bigbrain', kind: 'finisher', price: 760,  icon: '🧠', name: 'Big Brain Checkmate', desc: 'Galaxy brain anime finisher',       color: '#a855f7', banner: 'BIG BRAIN CHECKMATE!' },
    { id: 'fin_legend',   kind: 'finisher', price: 1050, icon: '🐉', name: 'Legendary Finish',    desc: 'Imperial gold dragon slam banner',  color: '#f97316', banner: 'LEGENDARY FINISH!' },
    { id: 'frame_none',    kind: 'frame', price: 0,    icon: '⬜', name: 'Classic Frame',         desc: 'Standard arena portrait border',    color: '#94a3b8' },
    { id: 'frame_hextech', kind: 'frame', price: 650,  icon: '💠', name: 'Hextech Cyan Frame',    desc: 'Glowing cyber ring (or Pass Lv.2!)', color: '#00e5ff' },
    { id: 'frame_dragon',  kind: 'frame', price: 950,  icon: '🐉', name: 'Imperial Dragon Frame', desc: 'Golden crest aura (or Pass Lv.4!)', color: '#facc15' },
    { id: 'frame_mythic',  kind: 'frame', price: 1400, icon: '👑', name: 'Mythic Cosmic Crown',   desc: 'Prismatic crown border (or Pass Lv.5!)', color: '#c084fc' },
    { id: 'hero_mrrene',   kind: 'hero',  price: 0,    icon: '🎸', fighterId: 'mrrene',  rarity: 'MYTHIC', name: 'MR. RENE',  desc: 'The Iron-Fist Jester Sensei — Unlock FREE via 2 Fun Tasks!', color: '#2563eb' },
    { id: 'hero_mrbryan',  kind: 'hero',  price: 0,    icon: '🪄', fighterId: 'mrbryan', rarity: 'MYTHIC', name: 'MR. BRYAN', desc: 'Mr. Bryan Wanna Sleep — Complete 1 Boss Raid to Unlock FREE!', color: '#ec4899' }
  ],
  HERO_UNLOCKS: [
    {
      fighterId: 'mrrene',
      itemId: 'hero_mrrene',
      grammarTarget: 10,
      quizTarget: 5,
      quizTitle: 'HOW WELL DO YOU KNOW MR. RENE?',
      quizSubtitle: 'Score 5/5 on facts about your teacher + answer 10 grammar questions to unlock FREE!',
      quizQuestions: [
        {
          q: "What is Mr. Rene's signature favorite color?",
          choices: ['Crimson Red', 'Royal Blue', 'Neon Green', 'Bright Yellow'],
          answer: 1
        },
        {
          q: 'What classroom rule does Mr. Rene stress BEFORE studying?',
          choices: ['Finish homework at midnight', 'Discipline comes before study', 'Always whisper in class', 'Skip every quiz'],
          answer: 1
        },
        {
          q: "Which Winston Churchill quote is Mr. Rene's favorite?",
          choices: [
            'Success is not final, failure is not fatal: it is the courage to continue that counts.',
            'To be, or not to be, that is the question.',
            'Be water, my friend.',
            'Imagination is more important than knowledge.'
          ],
          answer: 0
        },
        {
          q: "Which musical talents & props power Mr. Rene's wake-up attacks?",
          choices: [
            'Violin & opera singing',
            'Drums & referee whistle',
            'Guitar, literature books & beatbox throat-bass',
            'Piano & magic wand'
          ],
          answer: 2
        },
        {
          q: "Why is Mr. Rene called 'The Iron-Fist Jester Sensei'?",
          choices: [
            'He only tells jokes and never teaches',
            'He stays friendly until students act rude or stay silent like he is a jester on stage',
            'He dresses as a circus clown every Friday',
            'He teaches juggling instead of English'
          ],
          answer: 1
        }
      ]
    },
    {
      fighterId: 'mrbryan',
      itemId: 'hero_mrbryan',
      mode: 'boss_raid',
      bossClearsTarget: 1,
      taskLabel: 'Complete 1 Boss Raid',
      taskDesc: 'Defeat any Raid Boss once in Boss Raid mode to light up the Free Unlock button!'
    }
  ],
  STORM_PASS_TIERS: [
    { tier: 1, stars: 60,  coins: 80,  frameId: '',              title: 'Apprentice Crate',   rewardLabel: '🪙 +80 Storm Coins' },
    { tier: 2, stars: 140, coins: 60,  frameId: 'frame_hextech', title: 'Hextech Frame Pack', rewardLabel: '💠 Hextech Frame + 60 🪙' },
    { tier: 3, stars: 240, coins: 150, frameId: '',              title: 'Scholar Treasury',   rewardLabel: '🪙 +150 Storm Coins' },
    { tier: 4, stars: 360, coins: 100, frameId: 'frame_dragon',  title: 'Dragon Crest Tier',  rewardLabel: '🐉 Dragon Frame + 100 🪙' },
    { tier: 5, stars: 500, coins: 250, frameId: 'frame_mythic',  title: 'Mythic Grand Prize', rewardLabel: '👑 Cosmic Crown + 250 🪙' }
  ],
  DEFAULT_VOUCHERS: [
    { id: 'v_stamp',    icon: '⭐', title: '+1 Bonus Class Stamp',    cost: 600,  desc: 'Redeem for 1 bonus teacher stamp or sticker in class!' },
    { id: 'v_shoutout', icon: '📣', title: 'Hall of Fame Shout-Out',  cost: 800,  desc: 'Special victory shout-out on the classroom board!' },
    { id: 'v_song',     icon: '🎵', title: 'Pick Class Break Song',   cost: 1200, desc: 'Choose 1 classroom-safe song during break time!' },
    { id: 'v_seat',     icon: '🪑', title: '1-Day Lucky Seat Pass',   cost: 2000, desc: 'Pick your seat for 1 English lesson (teacher approval)!' }
  ],
  BADGES: [
    { id: 'first_win',      icon: '🏆', name: 'First Victory',  desc: 'Win a Versus duel or Exam Sprint' },
    { id: 'perfect_sprint', icon: '💯', name: 'Perfect Sprint', desc: 'Score 90%+ in Test 2 Exam Sprint' },
    { id: 'boss_slayer',    icon: '👹', name: 'Boss Slayer',    desc: 'Defeat a 3D Raid Boss' },
    { id: 'combo_king',     icon: '🔥', name: 'Combo King',     desc: 'Hit an 8+ answer streak' },
    { id: 'streak_3',       icon: '📅', name: '3-Day Scholar',   desc: 'Log in 3 days in a row' },
    { id: 'streak_7',       icon: '👑', name: '7-Day Legend',    desc: 'Complete a 7-day login streak' },
    { id: 'mistake_crusher',icon: '🎯', name: 'Mistake Crusher', desc: 'Clear 5+ saved mistakes in a Revenge Drill' },
    { id: 'world_boss_hero',icon: '🌍', name: 'World Boss Hero', desc: 'Help defeat a Grade-Wide World Boss' }
  ],
  MASTERY_TIERS: [
    { id: 'mythic', minXp: 1000, icon: '💎', label: 'MYTHIC', color: '#c084fc', bonusCoins: 100 },
    { id: 'gold',   minXp: 450,  icon: '🥇', label: 'GOLD',   color: '#facc15', bonusCoins: 50 },
    { id: 'silver', minXp: 160,  icon: '🥈', label: 'SILVER', color: '#e2e8f0', bonusCoins: 0 },
    { id: 'bronze', minXp: 40,   icon: '🥉', label: 'BRONZE', color: '#f97316', bonusCoins: 0 }
  ],
  getMasteryInfo(xp) {
    const n = Math.max(0, Number(xp) || 0);
    const tiers = this.MASTERY_TIERS;
    for (let i = 0; i < tiers.length; i++) {
      if (n >= tiers[i].minXp) {
        const nextTier = i > 0 ? tiers[i - 1] : null;
        return {
          ...tiers[i],
          xp: n,
          nextMinXp: nextTier ? nextTier.minXp : tiers[0].minXp,
          nextLabel: nextTier ? nextTier.label : 'MAX'
        };
      }
    }
    return { id: 'none', minXp: 0, icon: '🌱', label: 'ROOKIE', color: '#94a3b8', bonusCoins: 0, xp: n, nextMinXp: 40, nextLabel: 'BRONZE' };
  },
  xpForNextLevel(level) {
    return 120 + Math.max(0, (Number(level) || 1) - 1) * 80;
  }
};

QF.BOSSES = [
  {
    id: 'tense_rex',
    tier: 1,
    icon: '🦖',
    name: 'TYRANNOSAURUS TENSE',
    short: 'TENSE REX',
    subject: 'ENGLISH GRAMMAR',
    soloHp: 150,
    coopHp: 260,
    attackInterval: 13.5,
    atkDmg: 10,
    special: 'fog',
    color: '#f59e0b',
    glow: '#fde047',
    sprite: 'assets/bosses/tense_rex.webp',
    sprites: {
      idle: 'assets/bosses/tense_rex.webp',
      attack: 'assets/bosses/tense_rex_attack.webp',
      ko: 'assets/bosses/tense_rex_ko.webp'
    },
    quotes: [
      'Always keep "did + base verb" — ROAR!',
      'Future plans? "Be going to" crushes errors!',
      'Every time word reveals the true tense!'
    ],
    factTitle: 'Grammar Secret: Time Markers Unlock Tenses!',
    factBody: 'Always scan for clues like "yesterday" (Past Simple), "right now" (Present Continuous), "every day" (Simple Present), and "tomorrow" (Future). Also remember: after "did / didn\'t", the main verb ALWAYS stays in its base form!'
  },
  {
    id: 'cleopatra',
    tier: 2,
    icon: '👑',
    name: 'CLEOPATRA VII',
    short: 'CLEOPATRA',
    subject: 'WORLD HISTORY • EGYPT',
    soloHp: 175,
    coopHp: 300,
    attackInterval: 12.8,
    atkDmg: 12,
    special: 'shield_fog',
    color: '#eab308',
    glow: '#22d3ee',
    sprite: 'assets/bosses/cleopatra.webp',
    sprites: {
      idle: 'assets/bosses/cleopatra.webp',
      attack: 'assets/bosses/cleopatra_attack.webp',
      ko: 'assets/bosses/cleopatra_ko.webp'
    },
    quotes: [
      'I mastered nine languages — show me your English!',
      'The Library of Alexandria guards wisdom!',
      'Feel the golden sands of the Nile!'
    ],
    factTitle: 'History Fact: Cleopatra VII (69–30 BCE)',
    factBody: 'Cleopatra VII was the last active ruler of Egypt’s Ptolemaic Kingdom and the first in her dynasty to actually learn the native Egyptian language—speaking at least 9 languages, studying astronomy and medicine, and famously living closer in time to smartphones than to when the Great Pyramid of Giza was built!'
  },
  {
    id: 'tesla',
    tier: 3,
    icon: '⚡',
    name: 'NIKOLA TESLA',
    short: 'TESLA',
    subject: 'SCIENCE • PHYSICS',
    soloHp: 195,
    coopHp: 335,
    attackInterval: 12.0,
    atkDmg: 13,
    special: 'overclock',
    color: '#38bdf8',
    glow: '#a78bfa',
    sprite: 'assets/bosses/tesla.webp',
    sprites: {
      idle: 'assets/bosses/tesla.webp',
      attack: 'assets/bosses/tesla_attack.webp',
      ko: 'assets/bosses/tesla_ko.webp'
    },
    quotes: [
      'My Alternating Current lights the whole world!',
      'Can your brain outrun 60 Hz lightning?!',
      'Energy flows where focus goes!'
    ],
    factTitle: 'Science Fact: Nikola Tesla (1856–1943)',
    factBody: 'Nikola Tesla pioneered the modern Alternating Current (AC) electrical supply system that powers nearly every home and school today, invented the induction motor and Tesla coil, and held around 300 patents worldwide—the SI unit of magnetic flux density (1 Tesla = T) is named in his honor!'
  },
  {
    id: 'equation_hydra',
    tier: 4,
    icon: '📐',
    name: 'THE EQUATION HYDRA',
    short: 'MATH HYDRA',
    subject: 'MATHEMATICS • FINAL BOSS',
    soloHp: 215,
    coopHp: 370,
    attackInterval: 11.2,
    atkDmg: 15,
    special: 'hydra_beam',
    color: '#8b5cf6',
    glow: '#f472b6',
    sprite: 'assets/bosses/equation_hydra.webp',
    sprites: {
      idle: 'assets/bosses/equation_hydra.webp',
      attack: 'assets/bosses/equation_hydra_attack.webp',
      ko: 'assets/bosses/equation_hydra_ko.webp'
    },
    quotes: [
      'Three heads: Arithmetic, Algebra, Geometry!',
      'Pi never ends — 3.1415926535...!',
      'Balance every side of the equation!'
    ],
    factTitle: 'Math Fact: The Golden Number Pi (π) & Three Pillars',
    factBody: 'Pi (π ≈ 3.14159…) is the ratio of any circle’s circumference to its diameter—it goes on forever without ever repeating! Together, Arithmetic (numbers), Algebra (patterns & x), and Geometry (shapes) form the 3 core heads of secondary mathematics.'
  },
  {
    id: 'leviathan',
    tier: 5,
    icon: '🌊',
    name: 'ABYSSAL LEVIATHAN',
    short: 'LEVIATHAN',
    subject: 'GEOGRAPHY • DEEP OCEANS',
    soloHp: 225,
    coopHp: 385,
    attackInterval: 11.0,
    atkDmg: 15,
    special: 'abyss_tide',
    color: '#0ea5e9',
    glow: '#38bdf8',
    sprite: 'assets/bosses/leviathan.webp',
    sprites: {
      idle: 'assets/bosses/leviathan.webp',
      attack: 'assets/bosses/leviathan_attack.webp',
      ko: 'assets/bosses/leviathan_ko.webp'
    },
    quotes: [
      'Deep currents swallow every careless clause!',
      'Not even the Five Oceans can hold back the Tide!',
      'Navigate the Mariana Abyss—or sink!'
    ],
    factTitle: 'Geography Fact: The Five Oceans & Mariana Trench',
    factBody: 'Earth has 5 oceans (Pacific, Atlantic, Indian, Southern, Arctic) covering 71% of our planet! The Pacific’s Mariana Trench plunges nearly 11 km deep—deeper than Mount Everest is tall—where tectonic plates collide.'
  },
  {
    id: 'davinci',
    tier: 6,
    icon: '🪽',
    name: 'DA VINCI THE IRON POLYMATH',
    short: 'DA VINCI',
    subject: 'RENAISSANCE ART & DESIGN',
    soloHp: 240,
    coopHp: 405,
    attackInterval: 10.6,
    atkDmg: 16,
    special: 'mirror_sketch',
    color: '#f59e0b',
    glow: '#fde047',
    sprite: 'assets/bosses/davinci.webp',
    sprites: {
      idle: 'assets/bosses/davinci.webp',
      attack: 'assets/bosses/davinci_attack.webp',
      ko: 'assets/bosses/davinci_ko.webp'
    },
    quotes: [
      'Measure the wingspan before you dare fly!',
      'Every secret in my Codex is written backwards!',
      'Art and engineering share a single blade!'
    ],
    factTitle: 'History Fact: Leonardo da Vinci’s Mirror Notebooks',
    factBody: 'Renaissance genius Leonardo da Vinci filled over 7,000 notebook pages with flying machines, bridges, and anatomy—written backwards in "mirror script" so his left hand wouldn’t smudge wet ink AND to guard his inventions!'
  },
  {
    id: 'galileo',
    tier: 7,
    icon: '🔭',
    name: 'GALILEO THE STAR-KEEPER',
    short: 'GALILEO',
    subject: 'ASTRONOMY • COSMOS',
    soloHp: 255,
    coopHp: 425,
    attackInterval: 10.2,
    atkDmg: 16,
    special: 'eclipse_orbit',
    color: '#eab308',
    glow: '#60a5fa',
    sprite: 'assets/bosses/galileo.webp',
    sprites: {
      idle: 'assets/bosses/galileo.webp',
      attack: 'assets/bosses/galileo_attack.webp',
      ko: 'assets/bosses/galileo_ko.webp'
    },
    quotes: [
      'Wait—do the stars orbit Earth, or the Sun?!',
      'Four moons circle Jupiter before your eyes!',
      'Hold steady under the golden eclipse!'
    ],
    factTitle: 'Science Fact: Galileo’s 1609 Telescope & Jupiter’s Moons',
    factBody: 'In 1609, Galileo improved the spyglass telescope and discovered four giant moons orbiting Jupiter! That proved not everything in space orbits Earth—helping confirm Copernicus’s heliocentric (Sun-centered) solar system.'
  },
  {
    id: 'lord_null',
    tier: 8,
    icon: '✒️',
    name: 'LORD NULL, ERASER EMPEROR',
    short: 'LORD NULL',
    subject: 'CHRONO-TOME GRAND FINALE',
    soloHp: 280,
    coopHp: 470,
    attackInterval: 9.8,
    atkDmg: 17,
    special: 'null_erasure',
    color: '#f43f5e',
    glow: '#e2e8f0',
    sprite: 'assets/bosses/lord_null.webp',
    sprites: {
      idle: 'assets/bosses/lord_null.webp',
      attack: 'assets/bosses/lord_null_attack.webp',
      ko: 'assets/bosses/lord_null_ko.webp'
    },
    quotes: [
      'Zero mistakes if you leave every page BLANK!',
      'Why struggle to learn when you can erase the test?!',
      'One stroke of my Red Scythe wipes all memory!'
    ],
    factTitle: 'Mastery Secret: Mistakes Build Champions!',
    factBody: 'Nobody learns English, math, or science by leaving the page blank! Every error reviewed in Mistake Revenge strengthens memory pathways—turning hesitation into lifelong confidence.'
  }
];

QF.STORY_RELICS = [
  { id: 'relic_hourglass',       icon: '⏳', name: 'Hourglass of Tenses',     rarity: 'COMMON', color: '#f59e0b', desc: '+3s answer clock & fast hits (<5s) deal +5 DMG' },
  { id: 'relic_nap_cushion',     icon: '🛋️', name: "Mr. Bryan's Cushion",     rarity: 'COMMON', color: '#f472b6', desc: '+15 Max HP & heal +8 HP entering every node' },
  { id: 'relic_iron_chalk',      icon: '📏', name: "Mr. Rene's Iron Chalk",   rarity: 'RARE',   color: '#38bdf8', desc: 'Every 3rd correct hit blasts +14 pierce DMG' },
  { id: 'relic_alexandria_quill',icon: '🪶', name: 'Alexandria Quill',        rarity: 'RARE',   color: '#eab308', desc: 'Auto-removes 1 wrong choice on 4-option Qs' },
  { id: 'relic_tesla_coil',      icon: '⚡', name: 'Mini Tesla Coil',         rarity: 'RARE',   color: '#00e5ff', desc: '+40% Chakra & Awaken gain + +20% Boss Break' },
  { id: 'relic_golden_scarab',   icon: '🪲', name: 'Golden Scarab',           rarity: 'COMMON', color: '#facc15', desc: 'Start every battle with 55% Guard & +15% Coins' },
  { id: 'relic_vampire_ink',     icon: '🩸', name: 'Crimson Inkwell',         rarity: 'COMMON', color: '#ef4444', desc: 'Heal +4 HP on every correct answer' },
  { id: 'relic_clockwork_fang',  icon: '🦖', name: 'Clockwork Fang',          rarity: 'RARE',   color: '#fb923c', desc: 'Critical & Heavy strikes deal 1.35× DMG' },
  { id: 'relic_parry_aegis',     icon: '🛡️', name: 'Aegis of Focus',          rarity: 'RARE',   color: '#4ade80', desc: 'Perfect Parry & Interrupt deal +16 DMG & +6 HP' },
  { id: 'relic_churchill_v',     icon: '✌️', name: 'Courage Medallion',       rarity: 'MYTHIC', color: '#a855f7', desc: 'Survive lethal KO once per run at 25 HP + 100% ⚡' },
  { id: 'relic_fractal_prism',   icon: '💎', name: 'Fractal Prism',           rarity: 'MYTHIC', color: '#c084fc', desc: '2× ALL-IN deals 2.5× DMG & misses deal 0 self-DMG' },
  { id: 'relic_sleepy_tea',      icon: '🍵', name: 'Oolong Milk Tea',         rarity: 'COMMON', color: '#34d399', desc: 'Delays every monster & boss strike by +2.5s' },
  { id: 'relic_atlantis_compass',icon: '🧭', name: 'Abyssal Compass',         rarity: 'RARE',   color: '#0ea5e9', desc: 'Immune to Fog & Overclock + +6 DMG on first 2 hits' },
  { id: 'relic_codex_wing',      icon: '🪽', name: "Da Vinci's Wing",         rarity: 'RARE',   color: '#f59e0b', desc: 'Start every battle with 1 Guard Shield & +15% Speed DMG' },
  { id: 'relic_eclipse_lens',    icon: '🔭', name: "Galileo's Lens",          rarity: 'RARE',   color: '#60a5fa', desc: 'Boss Phase 2 starts with -1 Shield & Weak-Point Fix +12 DMG' },
  { id: 'relic_golden_pen',      icon: '✒️', name: 'Pen of Courage',          rarity: 'MYTHIC', color: '#f43f5e', desc: 'Awaken unlocks at 85% ⚡ & +10% DMG vs Bosses' }
];

QF.STORY_HERO_LINES = {
  brucelee:    { rally: 'Be like water—adapt to every tense and strike without hesitation!', preBoss: 'Focus your stance! No illusion can block a true strike!', victory: 'Flowing mind, decisive fist—the rift clears before us!' },
  einstein:    { rally: 'If time itself has fractured, let us calculate the exact fault line!', preBoss: 'Observe carefully—every paradox breaks once we test the variables!', victory: 'A most illuminating experiment! Reality stabilizes cleanly.' },
  shakespeare: { rally: 'All time is a stage, and this villain shall not steal our final act!', preBoss: 'Step into the spotlight, fiend—wit shall outshine brute force!', victory: 'What a noble victory! Let history ink this chapter in gold!' },
  churchill:   { rally: 'Hold the line! We shall never surrender the J1 Term to chaos!', preBoss: 'Keep calm and press forward—courage conquers every storm!', victory: 'Our finest hour shines brighter than any broken clock!' },
  taylor:      { rally: 'Watch the rhythm shift—we are writing a comeback anthem right now!', preBoss: 'Final chorus coming up! Stay on beat and own this stage!', victory: 'Encore! Another chapter cleared in pure golden harmony!' },
  stevenhe:    { rally: 'Emotional damage? Not on my watch! Focus up and hit A-plus speed!', preBoss: 'Wait—why is the boss music so loud?! Never mind, LOCK IN!', victory: 'Grade-A Victory! Even my ancestors have to clap for that!' },
  elon:        { rally: 'Timeline glitch detected! Rerouting full power to warp-speed focus!', preBoss: 'Full thrust ahead—let us launch straight past this boss!', victory: 'Orbital trajectory restored! Next chapter launch window is open!' },
  stevejobs:   { rally: 'Stay sharp, think clear, and strip away every wrong answer!', preBoss: 'One more thing—watch how fast precision beats complexity!', victory: 'Clean execution, zero lag. That is how you ship a comeback!' },
  beethoven:   { rally: 'Every storm obeys a greater symphony—strike on the downbeat!', preBoss: 'Hear the thunder rise! This finale belongs to our cadence!', victory: 'Joyful triumph rings across the timeline once more!' },
  jensen:      { rally: 'Accelerate the mind! Parallel thinking melts any boss armor!', preBoss: 'Overclock engaged—let us compute the winning move first!', victory: 'Peak performance achieved! Every shard powers the next leap!' },
  luther:      { rally: 'Courage speaks plainly: stand on truth and break this seal!', preBoss: 'We shall not yield—steady hands and honest answers win!', victory: 'Truth stands taller than darkness! The path ahead lies open!' },
  libai:       { rally: 'Raise the brush under drifting clouds—bold lines pierce every veil!', preBoss: 'Moonlight and mountain wind guide our final verse!', victory: 'Swift as falling blossoms, crisp as wine—onward through the mist!' },
  zhugeliang:  { rally: 'Do not rush—read the wind first, and the enemy collapses itself!', preBoss: 'The trap is already set. Strike only when the pattern opens!', victory: 'Just as predicted—every move fell neatly into place!' },
  ishowspeed:  { rally: 'ARE YOU SERIOUS RIGHT NOW?! Let’s blitz this boss—SEWEY!!', preBoss: 'CHAT, WATCH THIS COMEBACK! NO TIME TO BLINK!!', victory: 'W CHAPTER!! W CLASS!! WE ACTUALLY COOKED THAT BOSS!!' },
  mrbeast:     { rally: 'Last fighter standing saves the entire J1 school—NO HOLDING BACK!', preBoss: 'Here comes the 1,000,000-IQ showdown—stay locked in!', victory: 'CHALLENGE COMPLETED!! Wait until the whole grade sees this!' },
  mrrene:      { rally: 'Discipline first! Nobody freezes my J1 classroom on a school morning!', preBoss: 'Stop daydreaming and wake up—my blue Stratocaster strikes loud!', victory: 'Success is not final, courage is what counts—excellent focus, class!' },
  mrbryan:     { rally: 'Ugh, my nap got interrupted... let’s finish this rift fast! Good ga!', preBoss: 'Yau sau!! Okay, stopping yawns now—full Adult Nen focus!', victory: 'Yau nei yau ngo!! Now can Mr. Bryan finally grab some milk tea?' },
  mulan:       { rally: 'Honor and quick wit cut deeper than any blade—stay beside me!', preBoss: 'One calm breath before the storm. We break their ranks together!', victory: 'Swift as wind, steady as mountain stone—onward to the next gate!' },
  joan:        { rally: 'Hold high the banner! Courage and clarity light every dark road!', preBoss: 'Fear nothing! Together we shatter their corrupted stronghold!', victory: 'Dawn breaks over the battlefield—light returns to the Tome!' },
  curie:       { rally: 'Notice the glowing residue—this rift radiates an unnatural element!', preBoss: 'Stay observant: isolate the weakness and chain your strikes!', victory: 'Measured, proven, and solved! Let us log this shard’s reading.' },
  lisa:        { rally: 'Spotlight on! Keep the tempo tight and clear the stage in one take!', preBoss: 'Center stage is ours—watch every move hit on the exact beat!', victory: 'Flawless stage clear! Now strike the final pose with style!' },
  default:     { rally: 'Stay focused—every correct answer pushes back the time rift!', preBoss: 'Everything comes down to this duel—read carefully and strike!', victory: 'The shard gleams bright again! Onward to the next rift!' }
};

QF.STORY_CHAPTERS = [
  {
    act: 1,
    chapter: 1,
    actLabel: 'CHAPTER 1',
    title: 'THE BROKEN CLOCK',
    subtitle: 'Prehistoric Tense Rift',
    locationTag: 'VOLCANIC TIME RIFT • 8:15 AM (FROZEN)',
    shardName: 'Hourglass Shard',
    shardIcon: '⏳',
    bossIndex: 0,
    bossId: 'tense_rex',
    worldId: 'tense_rex',
    color: '#ef4444',
    glow: '#f97316',
    motive: 'At 8:15 AM, the school bell froze mid-ring and every verb tense tangled across time. Descend into the clockwork volcano and reclaim the Hourglass Shard from Tyrannosaurus Tense.',
    recap: 'The morning bell froze mid-ring, pulling Mr. Rene, Mr. Bryan, and your hero into a clockwork jungle where Tyrannosaurus Tense hoards the Hourglass Shard.',
    clueTitle: 'Mystery Clue #1: Sand-Glass Gear Inscription',
    clueBody: 'Inside Tyrannosaurus Tense’s shattered jaw-gear sits a golden hieroglyph stamped in Alexandria! Whoever corrupted the Dino King stole knowledge from Ancient Egypt next.',
    minion: {
      id: 'minion_raptor',
      icon: '🦖',
      name: 'CLOCKWORK RAPTOR',
      short: 'CLOCK RAPTOR',
      subject: 'CHAPTER 1 GUARDIAN • PREHISTORIC RIFT',
      isMinion: true,
      soloHp: 95,
      coopHp: 145,
      eliteHp: 135,
      attackInterval: 13.5,
      atkDmg: 8,
      special: 'roar',
      color: '#f59e0b',
      glow: '#f97316',
      sprite: 'assets/bosses/minion_raptor.webp',
      sprites: { idle: 'assets/bosses/minion_raptor.webp', attack: 'assets/bosses/minion_raptor.webp', ko: 'assets/bosses/minion_raptor.webp' },
      quotes: ['TICK-TOCK! Past or Present?!', 'My gears lock every lazy verb!', 'Chomp through the broken clock!']
    },
    introDialog: [
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'skill', color: '#38bdf8', fx: 'flash', line: 'Hold everything! Why did the J1 hallway clock just stop at 8:15 AM—and why is there lava outside the window?!' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'hit', color: '#f472b6', line: 'Wait... yesterday’s homework turned into "tomorrow’s homework"?! Someone shattered the Great Chrono-Tome of Knowledge!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'idle', color: '#facc15', line: '{HERO_RALLY}' },
      { speaker: 'TYRANNOSAURUS TENSE', side: 'right', actor: 'boss', pose: 'attack', color: '#ef4444', fx: 'shake', line: 'ROOOAAAR!! Past, Present, Future—I devoured them ALL! The Hourglass Shard ticks for ME now!' },
      { speaker: 'CLOCKWORK RAPTOR', side: 'right', actor: 'minion', pose: 'idle', color: '#f59e0b', line: 'SCREECH! Outrun my brass claws first if you even know Simple Past from Present Continuous!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'attack', color: '#38bdf8', line: 'Discipline first, {HERO}! Let’s warm up on that Clockwork Raptor and win back our timeline!' }
    ],
    preBossDialog: [
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'skill', color: '#f472b6', line: 'Look at the volcano crater—the Hourglass Shard is floating right above Tyrannosaurus Tense!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'skill', color: '#facc15', line: '{HERO_PREBOSS}' },
      { speaker: 'TYRANNOSAURUS TENSE', side: 'right', actor: 'boss', pose: 'attack', color: '#ef4444', fx: 'shake', line: 'Step closer, little scholar! Show me whether you earned that relic, or get crushed in Yesterday’s Dust!' }
    ],
    phase2Cutin: {
      speaker: 'TYRANNOSAURUS TENSE',
      title: 'PHASE 2 • GEAR-JAW OVERDRIVE',
      line: 'CRACK—NO! The golden Egyptian gear in my chest is overheating!!',
      allySpeaker: 'MR. RENE',
      allyActor: 'mrrene',
      allyLine: 'Wait—an Egyptian hieroglyph inside a dinosaur?! Keep pushing—crack its armor!'
    },
    epilogueDialog: [
      { speaker: 'TYRANNOSAURUS TENSE', side: 'right', actor: 'boss', pose: 'ko', color: '#ef4444', line: 'Ghhk... the golden gear... pulled me out of the desert storm... Wait—check Alexandria...!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'skill', color: '#38bdf8', fx: 'flash', line: 'Hold on! Look closely at the gear that just popped out—that is an Alexandrian seal!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'victory', color: '#facc15', line: '{HERO_VICTORY}' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'victory', color: '#f472b6', line: 'Yau sau!! Hourglass Shard 1/4 restored! Next stop: Ancient Egypt before that sandstorm buries the clues!' }
    ],
    defeatDialog: [
      { speaker: 'TYRANNOSAURUS TENSE', side: 'right', actor: 'boss', pose: 'attack', color: '#ef4444', fx: 'shake', line: 'HAHAHA! Hesitate on your verb tenses and time swallows you whole!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'hit', color: '#38bdf8', line: 'I’m pulling you back through the Chrono-Rift! Watch the red strike bar—hit Parry (🛡️) right before his roar!' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'idle', color: '#f472b6', line: 'Good ga—nobody wins Chapter 1 on pure panic! Heal up, read the clue words (yesterday / now / every day), and go again!' }
    ],
    events: [
      {
        id: 'ch1_embers',
        title: 'VOLCANIC SUPPLY CRATE',
        badge: 'CAMPFIRE ENCOUNTER',
        speaker: 'MR. BRYAN',
        actor: 'mrbryan',
        pose: 'idle',
        color: '#f472b6',
        sceneText: 'Behind a warm obsidian boulder, glowing embers illuminate a half-buried brass school locker from J1. A mysterious red prism pulses inside while Mr. Bryan brews instant milk tea.',
        gambleChoice: {
          label: 'Crack the Glowing Prism',
          sub: 'Lose 12 HP • Forge a guaranteed RARE/MYTHIC Relic + start Boss with 45% ⚡',
          hpDelta: -12,
          startMeter: 45,
          outcomeSpeaker: 'MR. RENE',
          outcomeActor: 'mrrene',
          outcomeLine: 'Ouch—static shock! Still, that prism surged straight into your Chakra gauge. Totally worth it!'
        },
        riddleChoice: {
          label: 'Decode the Locked Locker Note',
          sub: 'Solve 1 quick Grammar Puzzle -> Free RARE Relic + +20 HP',
          prompt: 'LOCKER PUZZLE: "Look! Mr. Bryan ____ his magic wand right now!"',
          options: ['waved', 'is waving', 'waves every morning'],
          answerIndex: 1,
          explanation: '"Look!" + "right now" signal Present Continuous -> "is waving".',
          rightLine: 'Yau sau!! Clean click—the locker popped right open with a bonus Relic and snacks!',
          wrongLine: 'Careful! "Right now" takes Present Continuous ("is waving"). Still, grab the spare bandage (+10 HP)!'
        },
        restChoice: {
          label: 'Rest by Mr. Bryan’s Campfire',
          sub: 'Recover +45% HP & gain +10 Max HP before facing Tense Rex',
          healPct: 0.45,
          bonusMaxHp: 10,
          outcomeSpeaker: 'MR. BRYAN',
          outcomeActor: 'mrbryan',
          outcomeLine: 'Ahhh... warm campfire and a five-minute stretch. Ready to tame a T-Rex!'
        }
      },
      {
        id: 'ch1_fossil',
        title: 'CHRONO-FOSSIL EXCAVATION',
        badge: 'MYSTERY RIFT',
        speaker: 'MR. RENE',
        actor: 'mrrene',
        pose: 'skill',
        color: '#38bdf8',
        sceneText: 'Half-frozen inside amber sits an ancient chalkboard etched with weird Egyptian triangles and verb charts. Touching it might power up your weapon—or shock your hands.',
        gambleChoice: {
          label: 'Shatter the Amber Seal',
          sub: 'Lose 10 HP • Extract a RARE/MYTHIC Relic + 40% ⚡ Chakra',
          hpDelta: -10,
          startMeter: 40,
          outcomeSpeaker: '{HERO}',
          outcomeActor: 'hero',
          outcomeLine: 'The amber cracked cleanly—ancient energy floods into our hands!'
        },
        riddleChoice: {
          label: 'Trace the Missing Verb',
          sub: 'Solve 1 quick Grammar Puzzle -> Free RARE Relic + +20 HP',
          prompt: 'CHALKBOARD RIDDLE: "Two million years ago, dinosaurs ____ the volcanic valley."',
          options: ['roam', 'are roaming', 'roamed'],
          answerIndex: 2,
          explanation: '"Two million years ago" is a finished past time -> Simple Past "roamed".',
          rightLine: 'Spot on! The fossil glowed gold and handed over a Relic!',
          wrongLine: '"Years ago" means Simple Past ("roamed")! Keep +10 HP anyway and stay alert.'
        },
        restChoice: {
          label: 'Bandage & Copy Notes',
          sub: 'Recover +45% HP & gain +10 Max HP safely',
          healPct: 0.45,
          bonusMaxHp: 10,
          outcomeSpeaker: 'MR. RENE',
          outcomeActor: 'mrrene',
          outcomeLine: 'Good discipline—catch your breath first before stepping into the Boss crater!'
        }
      }
    ],
    event: {
      title: 'VOLCANIC TIME CAMPFIRE',
      desc: 'Beside warm prehistoric embers, Mr. Bryan spots a glowing supply crate.',
      bargainTitle: "Mr. Bryan's Power Nap",
      bargainDesc: 'Trade -12 HP for a guaranteed RARE/MYTHIC Relic + 45% ⚡!',
      bargainHpDelta: -12,
      bargainStartMeter: 45
    }
  },
  {
    act: 1,
    chapter: 2,
    actLabel: 'CHAPTER 2',
    title: 'SANDS OF NINE TONGUES',
    subtitle: 'Ancient Alexandria',
    locationTag: 'GREAT LIBRARY OF ALEXANDRIA • DUSK',
    shardName: 'Alexandria Shard',
    shardIcon: '📜',
    bossIndex: 1,
    bossId: 'cleopatra',
    worldId: 'cleopatra',
    color: '#eab308',
    glow: '#22d3ee',
    motive: 'Swirling desert storms are erasing every scroll in Alexandria. Follow the golden gear clue, defeat Cleopatra’s Papyrus Sphinx, and restore the Alexandria Shard.',
    recap: 'Following the golden hieroglyph gear, your squad stepped into a sand-swept Library of Alexandria where Queen Cleopatra tested scholars with her nine tongues.',
    clueTitle: 'Mystery Clue #2: Copper Arc Burn Marks',
    clueBody: 'Cleopatra didn’t shatter the Great Tome—a surge of 60-Hertz purple lightning burned her scrolls and hypnotized her palace! The storm leads straight to Wardenclyffe Tower.',
    minion: {
      id: 'minion_sphinx',
      icon: '🦁',
      name: 'PAPYRUS SPHINX',
      short: 'SPHINX GUARD',
      subject: 'CHAPTER 2 GUARDIAN • NILE LIBRARY',
      isMinion: true,
      soloHp: 110,
      coopHp: 165,
      eliteHp: 150,
      attackInterval: 12.8,
      atkDmg: 9,
      special: 'shield_fog',
      color: '#eab308',
      glow: '#22d3ee',
      sprite: 'assets/bosses/minion_sphinx.webp',
      sprites: { idle: 'assets/bosses/minion_sphinx.webp', attack: 'assets/bosses/minion_sphinx.webp', ko: 'assets/bosses/minion_sphinx.webp' },
      quotes: ['Solve the riddle of the Nile scrolls!', 'The golden sands hide every careless tense!', 'Show the wisdom of nine languages!']
    },
    introDialog: [
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'idle', color: '#38bdf8', line: 'Welcome to Ancient Alexandria... Wait—whole shelves of scrolls are dissolving into shimmering sand!' },
      { speaker: 'CLEOPATRA VII', side: 'right', actor: 'boss', pose: 'idle', color: '#eab308', fx: 'flash', line: 'Halt, strangers from another century! My library holds nine tongues—I cannot let clumsy words break it further!' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'idle', color: '#f472b6', line: 'Your Majesty, look at this gear from Chapter 1! Someone framed your palace—Wait, why are her eyes glowing purple?!' },
      { speaker: 'PAPYRUS SPHINX', side: 'right', actor: 'minion', pose: 'attack', color: '#22d3ee', fx: 'shake', line: 'SILENCE! Prove your command of grammar against my sand-armor before addressing the Queen!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'skill', color: '#facc15', line: '{HERO_RALLY}' }
    ],
    preBossDialog: [
      { speaker: 'CLEOPATRA VII', side: 'right', actor: 'boss', pose: 'idle', color: '#eab308', line: 'You bested my Papyrus Sphinx... Impressive. Yet purple lightning whispers that only force can guard the Alexandria Shard.' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'attack', color: '#facc15', line: '{HERO_PREBOSS}' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'skill', color: '#38bdf8', line: 'Stay alert! She raises Desert Ward shields—break them with multi-hit Skills and Spell Forge!' }
    ],
    phase2Cutin: {
      speaker: 'CLEOPATRA VII',
      title: 'PHASE 2 • SANDSTORM OF NINE TONGUES',
      line: 'The purple storm surges through my scepter—endure the wisdom of Egypt!',
      allySpeaker: 'MR. BRYAN',
      allyActor: 'mrbryan',
      allyLine: 'She’s getting faster AND shielding up! Save 2 hits or Super to shatter her ward!'
    },
    epilogueDialog: [
      { speaker: 'CLEOPATRA VII', side: 'right', actor: 'boss', pose: 'ko', color: '#eab308', fx: 'flash', line: 'Wait... the static fades from my mind! Scholars of J1... a lightning tower across time struck my library!' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'skill', color: '#f472b6', line: 'Aha! Look at these scorched copper arcs on the marble floor—60-Hertz Alternating Current!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'victory', color: '#facc15', line: '{HERO_VICTORY}' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'victory', color: '#38bdf8', line: 'Alexandria Shard 2/4 restored! Next stop: Nikola Tesla’s storm tower—don’t forget your rubber boots!' }
    ],
    defeatDialog: [
      { speaker: 'CLEOPATRA VII', side: 'right', actor: 'boss', pose: 'attack', color: '#eab308', fx: 'shake', line: 'Even in nine languages, hesitation spells defeat in the sands!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'hit', color: '#38bdf8', line: 'Back through the Nile portal! Her Desert Ward blocks single weak hits—use 2× ALL-IN carefully or shatter shields with Skills!' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'idle', color: '#f472b6', line: 'Remember: Watch singular vs plural subjects with "is / are" and "has / have". Let’s run it back!' }
    ],
    events: [
      {
        id: 'ch2_scriptorium',
        title: 'MOONLIT NILE SCRIPTORIUM',
        badge: 'ANCIENT EVENT',
        speaker: 'CLEOPATRA VII',
        actor: 'cleopatra',
        pose: 'idle',
        color: '#eab308',
        sceneText: 'An untouched alcove glows softly beside the Nile reeds. A golden ink-basin hums with ancient knowledge while an apprentice scribe nervously guards three unrolled scrolls.',
        gambleChoice: {
          label: 'Drink from the Ink Basin',
          sub: 'Lose 15 HP • Claim a RARE/MYTHIC Relic + start Boss with 50% ⚡',
          hpDelta: -15,
          startMeter: 50,
          outcomeSpeaker: 'MR. RENE',
          outcomeActor: 'mrrene',
          outcomeLine: 'Bitter taste—like chalkboard dust and espresso—but your battle aura just doubled!'
        },
        riddleChoice: {
          label: 'Solve the Royal Translator’s Scroll',
          sub: 'Solve 1 History & Grammar Puzzle -> Free RARE Relic + +20 HP',
          prompt: 'ROYAL SCROLL: "Neither the sphinx nor the scribes ____ seen the thief before."',
          options: ['has', 'have', 'was'],
          answerIndex: 1,
          explanation: 'With "neither ... nor ...", the verb agrees with the closer noun ("scribes" -> plural "have").',
          rightLine: 'The apprentice bows deeply—you earned a royal Relic plus spiced honey tea (+20 HP)!',
          wrongLine: 'Tricky rule! With "neither A nor B", match the nearer noun ("scribes" -> "have"). Take +10 HP anyway!'
        },
        restChoice: {
          label: 'Cool Down Beside the Nile',
          sub: 'Recover +45% HP & gain +10 Max HP before the throne room',
          healPct: 0.45,
          bonusMaxHp: 10,
          outcomeSpeaker: 'MR. BRYAN',
          outcomeActor: 'mrbryan',
          outcomeLine: 'Cool river breeze! Feels way better than climbing sandstone stairs.'
        }
      },
      {
        id: 'ch2_vault',
        title: 'HIDDEN SCROLL VAULT',
        badge: 'LIBRARY SECRET',
        speaker: 'MR. RENE',
        actor: 'mrrene',
        pose: 'skill',
        color: '#38bdf8',
        sceneText: 'Behind a rotating bookshelf sits a forgotten stone chest marked with Alexandria’s lighthouse emblem. Lightning sparks faint blue static along its lock.',
        gambleChoice: {
          label: 'Force Open the Static Lock',
          sub: 'Lose 14 HP • Grab a RARE/MYTHIC Relic + 55% ⚡ Chakra',
          hpDelta: -14,
          startMeter: 55,
          outcomeSpeaker: '{HERO}',
          outcomeActor: 'hero',
          outcomeLine: 'Sparks stung a bit, but the relic inside feels supercharged for the Queen’s duel!'
        },
        riddleChoice: {
          label: 'Align the Lighthouse Cipher',
          sub: 'Solve 1 quick Grammar Puzzle -> Free RARE Relic + +20 HP',
          prompt: 'CIPHER LOCK: "Each of Cleopatra’s nine scrolls ____ a secret date."',
          options: ['contain', 'contains', 'are containing'],
          answerIndex: 1,
          explanation: '"Each of ..." is always singular, so it takes "contains"!',
          rightLine: 'Click! "Each" takes a singular verb—Relic & healing tonic unlocked!',
          wrongLine: '"Each of..." always takes a singular verb ("contains")! Grab the backup +10 HP bandage.'
        },
        restChoice: {
          label: 'Read & Catch Breath',
          sub: 'Recover +45% HP & gain +10 Max HP',
          healPct: 0.45,
          bonusMaxHp: 10,
          outcomeSpeaker: 'MR. RENE',
          outcomeActor: 'mrrene',
          outcomeLine: 'Solid preparation! Steady minds break even the strongest shields.'
        }
      }
    ],
    event: {
      title: 'OASIS SCRIPTORIUM',
      desc: 'An ancient scribe offers quiet shelter by the moonlit Nile.',
      bargainTitle: 'Ink of Discipline Bargain',
      bargainDesc: 'Pay 15 HP into the bronze basin to forge a RARE/MYTHIC Relic + 50% ⚡!',
      bargainHpDelta: -15,
      bargainStartMeter: 50
    }
  },
  {
    act: 1,
    chapter: 3,
    actLabel: 'CHAPTER 3',
    title: '60 HZ TEMPEST',
    subtitle: 'Wardenclyffe Lightning Tower',
    locationTag: 'WARDENCLYFFE TOWER • 60 HZ STORM',
    shardName: 'Volt Shard',
    shardIcon: '⚡',
    bossIndex: 2,
    bossId: 'tesla',
    worldId: 'tesla',
    color: '#38bdf8',
    glow: '#a78bfa',
    motive: 'Nikola Tesla’s midnight tower is firing time-bending lightning across history! Shut down his Arc Automaton, duel the Master of AC, and harness the Volt Shard.',
    recap: 'Inside Wardenclyffe Tower, you discovered Tesla’s coils weren’t acting on their own—a shadowy paradox signal from the Void was amplifying every bolt.',
    clueTitle: 'Mystery Clue #3: The Three-Headed Frequency',
    clueBody: 'Tesla’s oscillator decoded the hijacking signal: three tangled frequencies—Arithmetic, Algebra, and Geometry—merging into an infinite loop at the timeline core!',
    minion: {
      id: 'minion_automaton',
      icon: '🤖',
      name: 'ARC AUTOMATON',
      short: 'ARC BOT',
      subject: 'CHAPTER 3 GUARDIAN • LIGHTNING TOWER',
      isMinion: true,
      soloHp: 120,
      coopHp: 180,
      eliteHp: 165,
      attackInterval: 12.0,
      atkDmg: 10,
      special: 'overclock',
      color: '#38bdf8',
      glow: '#a78bfa',
      sprite: 'assets/bosses/minion_automaton.webp',
      sprites: { idle: 'assets/bosses/minion_automaton.webp', attack: 'assets/bosses/minion_automaton.webp', ko: 'assets/bosses/minion_automaton.webp' },
      quotes: ['60 Hz overdrive initialized!', 'Copper coils detect hesitation!', 'Prove your circuit speed!']
    },
    introDialog: [
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'hit', color: '#f472b6', fx: 'shake', line: 'WHOA—why is my hair standing straight up?! Every cloud above this tower is crackling with purple bolts!' },
      { speaker: 'NIKOLA TESLA', side: 'right', actor: 'boss', pose: 'attack', color: '#38bdf8', fx: 'flash', line: 'Careful, young visitors! My Wardenclyffe coil is locked onto a rogue frequency—I cannot turn it down alone!' },
      { speaker: 'ARC AUTOMATON', side: 'right', actor: 'minion', pose: 'idle', color: '#a78bfa', line: 'INTRUDERS DETECTED. INITIATING 60-HERTZ DEFENSE PROTOCOL!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'skill', color: '#38bdf8', line: 'Wait—someone hijacked Tesla’s invention! Break past that Arc Automaton so we can reach the main switch!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'attack', color: '#facc15', line: '{HERO_RALLY}' }
    ],
    preBossDialog: [
      { speaker: 'NIKOLA TESLA', side: 'right', actor: 'boss', pose: 'idle', color: '#38bdf8', line: 'The overload pulls at my mind! Meet my voltage with lightning-fast answers, and break the corrupted current!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'skill', color: '#facc15', line: '{HERO_PREBOSS}' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'skill', color: '#f472b6', line: 'He attacks faster than before—time your Weak-Point Fix and Heal when lightning drops!' }
    ],
    phase2Cutin: {
      speaker: 'NIKOLA TESLA',
      title: 'PHASE 2 • FREQUENCY BREAKTHROUGH',
      line: 'Khh—my eyes! The Void signal splits into THREE mathematical heads!',
      allySpeaker: '{HERO}',
      allyActor: 'hero',
      allyLine: 'Almost free! One more surge shatters the dark signal controlling the tower!'
    },
    epilogueDialog: [
      { speaker: 'NIKOLA TESLA', side: 'right', actor: 'boss', pose: 'ko', color: '#38bdf8', fx: 'flash', line: 'Magnificent velocity! Look at the oscilloscope—the rogue wave comes from outside time itself!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'skill', color: '#38bdf8', line: 'Three intertwined waveforms... Arithmetic, Algebra, Geometry... THE EQUATION HYDRA!!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'victory', color: '#facc15', line: '{HERO_VICTORY}' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'victory', color: '#f472b6', line: 'Volt Shard 3/4 secured! One portal left—into the Hyper-Geometry Void to save J1!' }
    ],
    defeatDialog: [
      { speaker: 'NIKOLA TESLA', side: 'right', actor: 'boss', pose: 'attack', color: '#38bdf8', fx: 'shake', line: '60 cycles per second waits for no hesitation! Speed up your circuit!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'hit', color: '#38bdf8', line: 'Regroup! In Chapter 3, fast answers trigger Speed Bonus AND charge Break—try Spell Forge for free Shield!' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'idle', color: '#f472b6', line: 'Watch prepositions ("at / on / in / between") and don’t rush wrong clicks. Ready when you are!' }
    ],
    events: [
      {
        id: 'ch3_bench',
        title: 'COPPER COIL WORKBENCH',
        badge: 'LAB ENCOUNTER',
        speaker: 'NIKOLA TESLA',
        actor: 'tesla',
        pose: 'idle',
        color: '#38bdf8',
        sceneText: 'Sparks dance gently over mahogany workbenches packed with vacuum tubes, copper windings, and Tesla’s handwritten lab notebook.',
        gambleChoice: {
          label: 'Tap the Live AC Capacitor',
          sub: 'Lose 14 HP • Absorb a RARE/MYTHIC Relic + start Boss with 60% ⚡ Chakra',
          hpDelta: -14,
          startMeter: 60,
          outcomeSpeaker: 'MR. BRYAN',
          outcomeActor: 'mrbryan',
          outcomeLine: 'ZAP!! That woke me up way faster than coffee—60% Chakra ready!'
        },
        riddleChoice: {
          label: 'Calibrate Tesla’s Lab Notes',
          sub: 'Solve 1 Physics & Grammar Riddle -> Free RARE Relic + +20 HP',
          prompt: 'LAB NOTE: "Tesla invented AC power ____ 1887, transforming cities ____ night."',
          options: ['on / in', 'in / at', 'at / on'],
          answerIndex: 1,
          explanation: 'Use "in" for years (in 1887) and "at" for night (at night)!',
          rightLine: 'Clean circuit! The oscilloscope flashed green and popped open Tesla’s Relic vault!',
          wrongLine: 'Remember: years take "in" (in 1887), and "at night" uses "at"! Take +10 HP anyway.'
        },
        restChoice: {
          label: 'Insulate Gloves & Recover',
          sub: 'Recover +45% HP & gain +10 Max HP',
          healPct: 0.45,
          bonusMaxHp: 10,
          outcomeSpeaker: 'MR. RENE',
          outcomeActor: 'mrrene',
          outcomeLine: 'Safety gear checked and HP patched up. Let’s take down that storm!'
        }
      },
      {
        id: 'ch3_pigeon',
        title: 'ROOFTOP CARRIER DOVE',
        badge: 'TOWER BALCONY',
        speaker: 'MR. RENE',
        actor: 'mrrene',
        pose: 'idle',
        color: '#38bdf8',
        sceneText: 'High above the crackling lightning rods, one of Tesla’s beloved white doves lands on the railing carrying a tiny brass capsule.',
        gambleChoice: {
          label: 'Overcharge the Brass Capsule',
          sub: 'Lose 12 HP • Forge a RARE/MYTHIC Relic + 50% ⚡ Chakra',
          hpDelta: -12,
          startMeter: 50,
          outcomeSpeaker: '{HERO}',
          outcomeActor: 'hero',
          outcomeLine: 'The capsule snapped open—pure resonance humming inside!'
        },
        riddleChoice: {
          label: 'Read the Capsule Message',
          sub: 'Solve 1 quick Grammar Puzzle -> Free RARE Relic + +20 HP',
          prompt: 'CAPSULE NOTE: "Neither the battery ____ the coils were damaged by the storm."',
          options: ['or', 'and', 'nor'],
          answerIndex: 2,
          explanation: '"Neither" always pairs with "nor" ("Neither ... nor ...").',
          rightLine: 'Spot on! The dove cooed happily and dropped a gleaming Relic (+20 HP)!',
          wrongLine: 'Quick reminder: "neither" ALWAYS pairs with "nor"! Here is +10 HP for the climb.'
        },
        restChoice: {
          label: 'Share Water & Rest Above the Clouds',
          sub: 'Recover +45% HP & gain +10 Max HP',
          healPct: 0.45,
          bonusMaxHp: 10,
          outcomeSpeaker: 'MR. BRYAN',
          outcomeActor: 'mrbryan',
          outcomeLine: 'Calm sky for just one minute... alright, back to lightning wrestling!'
        }
      }
    ],
    event: {
      title: 'COIL WORKSHOP BENCH',
      desc: 'Sparks dance gently around a copper workbench between storms.',
      bargainTitle: 'High-Voltage Charge',
      bargainDesc: 'Tap the live coil (-14 HP) to grab a RARE/MYTHIC Relic + 60% ⚡!',
      bargainHpDelta: -14,
      bargainStartMeter: 60
    }
  },
  {
    act: 1,
    chapter: 4,
    actLabel: 'CH 4 • ACT I FINALE',
    title: 'THE INFINITE PARADOX',
    subtitle: 'Hyper-Geometry Void',
    locationTag: 'HYPER-GEOMETRY VOID • TIMELINE CORE',
    shardName: 'Infinity Shard',
    shardIcon: '📐',
    bossIndex: 3,
    bossId: 'equation_hydra',
    worldId: 'equation_hydra',
    color: '#8b5cf6',
    glow: '#f472b6',
    motive: 'At the center of the timeline vortex, The Equation Hydra guards the Infinity Shard. Reunite all four shards to ring the 8:15 AM bell—or uncover who really froze time!',
    recap: 'Just as your squad defeated The Equation Hydra and rang the school bell, a dark Eclipse cracked the sky—and Mr. Bryan leaped into an Erasure Beam to save you!',
    clueTitle: 'Plot Twist #1: THE FALSE DAWN & THE ECLIPSE EMPIRE!',
    clueBody: 'The four bosses weren’t villains—they were the four Seals holding back LORD NULL, the Eraser Emperor! Lord Null abducted Mr. Bryan into Act II to erase every book and memory from J1!',
    minion: {
      id: 'minion_fractal',
      icon: '💠',
      name: 'FRACTAL IMP',
      short: 'FRACTAL IMP',
      subject: 'CHAPTER 4 GUARDIAN • HYPER-VOID',
      isMinion: true,
      soloHp: 135,
      coopHp: 200,
      eliteHp: 185,
      attackInterval: 11.4,
      atkDmg: 11,
      special: 'hydra_beam',
      color: '#a855f7',
      glow: '#f472b6',
      sprite: 'assets/bosses/minion_fractal.webp',
      sprites: { idle: 'assets/bosses/minion_fractal.webp', attack: 'assets/bosses/minion_fractal.webp', ko: 'assets/bosses/minion_fractal.webp' },
      quotes: ['Triangles within infinity!', 'Can words outbalance pure Pi?!', 'Watch the void fold!']
    },
    introDialog: [
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'awakened', color: '#38bdf8', fx: 'flash', line: 'Every shard hums in resonance now! Behind that dimensional tear waits the mastermind behind the frozen bell!' },
      { speaker: 'THE EQUATION HYDRA', side: 'right', actor: 'boss', pose: 'attack', color: '#a855f7', fx: 'shake', line: 'THREE HEADS—ARITHMETIC, ALGEBRA, GEOMETRY! Language is messy, mortals! We froze time to rewrite the world in cold infinity!' },
      { speaker: 'FRACTAL IMP', side: 'right', actor: 'minion', pose: 'idle', color: '#f472b6', line: 'CALCULATING ZERO CHANCE OF VICTORY! PREPARE FOR RECURSIVE DELETION!' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'awakened', color: '#f472b6', line: 'Adult Nen activated—no more napping! Yau nei yau ngo, class! Let’s show this dragon what J1 grit looks like!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'skill', color: '#facc15', line: '{HERO_RALLY}' }
    ],
    turningPoint: {
      badge: '⚡ ACT I TURNING POINT',
      title: 'THE HYDRA’S WARNING',
      prompt: 'Just before the final clash, The Equation Hydra pauses all three heads and whispers: "STOP CHASING THE CLOCK! If you shatter me, THE FIFTH SEAL OPENS AND LORD NULL WAKES!" What do you command?',
      choices: [
        {
          id: 'ch4_shatter',
          icon: '⚔️',
          label: 'SHATTER THE SEAL ANYWAY!',
          sub: 'Overcharge +50% ⚡ Chakra right from Turn 1—whatever waits behind the door, J1 never runs!',
          mods: { startMeter: 50 },
          reactionDialog: [
            { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'skill', color: '#facc15', fx: 'flash', line: 'We didn’t cross three centuries to hesitate! Open the seal—we will face whoever is hiding behind it!' },
            { speaker: 'THE EQUATION HYDRA', side: 'right', actor: 'boss', pose: 'attack', color: '#a855f7', fx: 'shake', line: 'SO BE IT, MORTALS! PROVE YOU CAN SURVIVE WHAT I GUARD!!' }
          ]
        },
        {
          id: 'ch4_truth',
          icon: '🛡️',
          label: 'BRACE THE TEAM & UNCOVER THE TRUTH',
          sub: 'Gain +15 Max HP & +1 Starting Guard Shield to weather whatever ambushes you after the fight!',
          mods: { bonusMaxHp: 15, healPct: 0.20, startShield: 1 },
          reactionDialog: [
            { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'guard', color: '#38bdf8', line: 'Who is Lord Null?! Stay guarded, {HERO}—back-to-back stance, we break the curse AND stay ready for trouble!' },
            { speaker: 'THE EQUATION HYDRA', side: 'right', actor: 'boss', pose: 'attack', color: '#a855f7', fx: 'shake', line: 'WISE GUARD—YET ONLY VICTORY CAN PROVE YOUR RESOLVE!!' }
          ]
        }
      ]
    },
    preBossDialog: [
      { speaker: 'THE EQUATION HYDRA', side: 'right', actor: 'boss', pose: 'attack', color: '#a855f7', fx: 'shake', line: 'You shattered my Fractal Imp? Then balance the Infinite Void itself—and pray you are ready for the truth behind the bell!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'attack', color: '#38bdf8', line: 'Remember Churchill’s words: "Success is not final, failure is not fatal—it is the courage to continue that counts!"' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'awakened', color: '#facc15', line: '{HERO_PREBOSS}' }
    ],
    phase2Cutin: {
      speaker: 'THE EQUATION HYDRA',
      title: 'PHASE 2 • THE HIDDEN WARNING',
      line: 'WAIT—IF MY THREE HEADS FALL, THE ECLIPSE SEAL CRACKS OPEN!!',
      allySpeaker: 'MR. BRYAN',
      allyActor: 'mrbryan',
      allyLine: 'What seal?! Keep swinging, {HERO}—we’ll deal with the Eclipse together!'
    },
    epilogueDialog: [
      { speaker: 'THE EQUATION HYDRA', side: 'right', actor: 'boss', pose: 'ko', color: '#a855f7', fx: 'flash', line: 'Ghhk... Fools... WE WERE NOT THE JAILERS—WE WERE THE LOCK! Look at the clock...' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'victory', color: '#38bdf8', line: 'Wait—the bell chimed 8:15 AM... Why did the clock hand just spin BACKWARDS to 8:14 AM?!' },
      { speaker: 'LORD NULL', side: 'right', actor: 'lord_null', pose: 'attack', color: '#f43f5e', fx: 'shake', line: 'FOUR SEALS BROKEN—SPLENDID WORK, LITTLE SCHOLARS! Now step aside while I ERASE your whole Chrono-Tome to pure BLANK PAPER!' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'hit', color: '#f472b6', fx: 'flash', line: 'WATCH OUT, {HERO}!! DUCK!! YAU... SAU—!!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'hit', color: '#38bdf8', fx: 'shake', line: 'MR. BRYAN!! HE TOOK THE ERASURE BEAM FOR US! Don’t you dare take my colleague into that dark ocean rift—WE ARE COMING AFTER YOU IN ACT II!!' }
    ],
    defeatDialog: [
      { speaker: 'THE EQUATION HYDRA', side: 'right', actor: 'boss', pose: 'attack', color: '#a855f7', fx: 'shake', line: 'THE VOID BALANCES NOTHING FOR THOSE WHO FALTER!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'hit', color: '#38bdf8', line: 'Don’t lose heart at the finish line! The Hydra’s beam hits EVERYONE—watch its strike countdown and trigger Parry or Heal early!' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'skill', color: '#f472b6', line: 'Grab a Relic from Node 2, stack that Break bar, and save your Awaken Domain for Phase 2! We’ve got this!' }
    ],
    events: [
      {
        id: 'ch4_sanctum',
        title: 'STARLIGHT SANCTUM ALTAR',
        badge: 'FINAL RESTING POINT',
        speaker: 'MR. RENE',
        actor: 'mrrene',
        pose: 'skill',
        color: '#38bdf8',
        sceneText: 'Floating above an endless starfield, your three recovered Shards—Hourglass, Alexandria, and Volt—orbit an ancient prism awaiting the final battle.',
        gambleChoice: {
          label: 'Channel All Three Shards',
          sub: 'Lose 15 HP • Draw a RARE/MYTHIC Relic + start Hydra with 75% ⚡ Chakra',
          hpDelta: -15,
          startMeter: 75,
          outcomeSpeaker: '{HERO}',
          outcomeActor: 'hero',
          outcomeLine: 'Incredible power! Awakening is almost ready straight from Turn 1!'
        },
        riddleChoice: {
          label: 'Harmonize the Three-Shard Equation',
          sub: 'Solve the Final Riddle -> Free RARE Relic + +25 HP',
          prompt: 'SHARD RIDDLE: "Not only the Hero ____ also Mr. Rene and Mr. Bryan stand ready to fight!"',
          options: ['and', 'but', 'or'],
          answerIndex: 1,
          explanation: '"Not only ... but also ..." is a classic correlative conjunction pair!',
          rightLine: 'The three shards chime in unison—Mythic light pours into your weapon (+25 HP + Relic)!',
          wrongLine: '"Not only ... but also ..."! Shake it off and take +10 HP for the final duel!'
        },
        restChoice: {
          label: 'Meditate in Starlight',
          sub: 'Recover +50% HP & gain +12 Max HP for the Finale',
          healPct: 0.50,
          bonusMaxHp: 12,
          outcomeSpeaker: 'MR. BRYAN',
          outcomeActor: 'mrbryan',
          outcomeLine: 'Full HP, calm mind, snacks packed. Let’s go finish Chapter 4!'
        }
      },
      {
        id: 'ch4_mirror',
        title: 'MIRROR OF REFLECTED BELLS',
        badge: 'VOID ECHO',
        speaker: 'MR. BRYAN',
        actor: 'mrbryan',
        pose: 'idle',
        color: '#f472b6',
        sceneText: 'Inside a crystalline hallway, floating mirrors reflect your whole J1 classroom cheering you on through the haze.',
        gambleChoice: {
          label: 'Shatter the Paradox Mirror',
          sub: 'Lose 14 HP • Seize a RARE/MYTHIC Relic + 70% ⚡ Chakra',
          hpDelta: -14,
          startMeter: 70,
          outcomeSpeaker: 'MR. BRYAN',
          outcomeActor: 'mrbryan',
          outcomeLine: 'Good ga!! Glass everywhere—plus a glowing Relic and nearly full Awaken meter!'
        },
        riddleChoice: {
          label: 'Unlock the Echoing Bell',
          sub: 'Solve 1 Finale Grammar Riddle -> Free RARE Relic + +25 HP',
          prompt: 'MIRROR RIDDLE: "If J1 students ____ together, no boss can defeat them!"',
          options: ['work', 'worked', 'will work'],
          answerIndex: 0,
          explanation: 'First/Zero conditional "If + present simple" -> "If J1 students work together...".',
          rightLine: 'True words! The bell chimes once and grants a gleaming Relic (+25 HP)!',
          wrongLine: 'If-clauses use Simple Present ("work")—never "will"! Grab +10 HP and march forward!'
        },
        restChoice: {
          label: 'Draw Strength from the Classroom Echo',
          sub: 'Recover +50% HP & gain +12 Max HP',
          healPct: 0.50,
          bonusMaxHp: 12,
          outcomeSpeaker: 'MR. RENE',
          outcomeActor: 'mrrene',
          outcomeLine: 'Your classmates have your back! Full strength for the final Hydra!'
        }
      }
    ],
    event: {
      title: 'STARLIGHT SANCTUM ALTAR',
      desc: 'Before the Hydra’s throne, the shards hum with restorative energy.',
      bargainTitle: 'Final Paradox Gamble',
      bargainDesc: 'Sacrifice 15 HP into the Infinity Prism for a RARE/MYTHIC Relic + 75% ⚡!',
      bargainHpDelta: -15,
      bargainStartMeter: 75
    }
  },
  {
    act: 2,
    chapter: 5,
    actLabel: 'CHAPTER 5',
    title: 'THE SUNKEN ARCHIVE',
    subtitle: 'Sunken Atlantis Trench',
    locationTag: 'SUNKEN ATLANTIS TRENCH • ABYSSAL DEPTHS',
    shardName: 'Compass Shard',
    shardIcon: '🧭',
    bossIndex: 4,
    bossId: 'leviathan',
    worldId: 'leviathan',
    color: '#0ea5e9',
    glow: '#38bdf8',
    motive: 'Lord Null dragged Mr. Bryan through an Abyssal Rift! Dive into the Sunken Atlantis Trench, awaken Cleopatra’s ancient tide charts, and reclaim the Compass Shard from Abyssal Leviathan.',
    recap: 'With Mr. Bryan missing, Mr. Rene pushed forward with fierce resolve—until Queen Cleopatra VII arrived beside you at the ocean’s bottom to tame the Abyssal Leviathan!',
    clueTitle: 'Mystery Clue #4: Blank Parchment Drift',
    clueBody: 'Captured inside the Leviathan’s brass chains floats a torn sketchbook page with backwards mirror-handwriting: "Lord Null steals our ink in Florence next — Da Vinci."',
    minion: {
      id: 'minion_coral',
      icon: '🪸',
      name: 'CORAL GOLEM',
      short: 'CORAL GOLEM',
      subject: 'CHAPTER 5 GUARDIAN • ATLANTIS TRENCH',
      isMinion: true,
      soloHp: 145,
      coopHp: 215,
      eliteHp: 200,
      attackInterval: 11.2,
      atkDmg: 11,
      special: 'fog',
      color: '#ef4444',
      glow: '#38bdf8',
      sprite: 'assets/bosses/minion_coral.webp',
      sprites: { idle: 'assets/bosses/minion_coral.webp', attack: 'assets/bosses/minion_coral.webp', ko: 'assets/bosses/minion_coral.webp' },
      quotes: ['No land-walker passes the Coral Gate!', 'Sink beneath 11,000 meters of pressure!', 'Compass locked on your hesitation!']
    },
    introDialog: [
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'skill', color: '#38bdf8', fx: 'flash', line: 'Hold on, {HERO}... stay close! The Eclipse Rift dropped us into the deepest ocean trench on Earth—and Mr. Bryan isn’t here!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'idle', color: '#facc15', line: '{HERO_RALLY}' },
      { speaker: 'CORAL GOLEM', side: 'right', actor: 'minion', pose: 'attack', color: '#ef4444', fx: 'shake', line: 'TRESPASSERS! LORD NULL SEALED THIS TRENCH—TURN BACK BEFORE THE TIDE ERASES YOU!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'attack', color: '#38bdf8', line: 'Listen to me, J1: no teacher gets left behind on my watch! Smash through that Coral Golem first!' }
    ],
    turningPoint: {
      badge: '⚡ ACT II TURNING POINT',
      title: 'CLEOPATRA’S TIDE CHART',
      prompt: 'Redeemed Queen Cleopatra VII swims into the sunken ruin holding a brass astrolabe map! "Lord Null chained this ocean dragon with Eclipse magic! Choose your battle plan!"',
      choices: [
        {
          id: 'ch5_tide_map',
          icon: '🧭',
          label: 'TRUST CLEOPATRA’S TIDE MAP',
          sub: 'Start with +1 Guard Shield & deal +20 Bonus Boss Break on every hit!',
          mods: { startShield: 1, breakBonus: 20 },
          reactionDialog: [
            { speaker: 'CLEOPATRA VII', side: 'left', actor: 'cleopatra', pose: 'skill', color: '#eab308', fx: 'flash', line: 'Wise choice! Follow my golden bearings—those brass chains will snap in seconds!' },
            { speaker: 'ABYSSAL LEVIATHAN', side: 'right', actor: 'boss', pose: 'attack', color: '#0ea5e9', fx: 'shake', line: 'THE QUEEN OF THE NILE?! EVEN TWO CENTURIES CANNOT SURVIVE MY TIDAL ROAR!!' }
          ]
        },
        {
          id: 'ch5_stratocaster',
          icon: '🎸',
          label: 'OVERCHARGE MR. RENE’S STRATOCASTER',
          sub: 'Lose 10 HP • Start Boss with 60% ⚡ Chakra & +15% Attack DMG!',
          mods: { hpDelta: -10, startMeter: 60, dmgBonusPct: 15 },
          reactionDialog: [
            { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'awakened', color: '#38bdf8', fx: 'flash', line: 'Full volume underwater—Sonic Iron-Fist Resonance! Let’s wake up the whole Pacific Ocean!!' },
            { speaker: 'ABYSSAL LEVIATHAN', side: 'right', actor: 'boss', pose: 'attack', color: '#0ea5e9', fx: 'shake', line: 'WHAT IS THAT THUNDEROUS GUITAR WAVE?! MY CHAINS ARE VIBRATING APART!!' }
          ]
        }
      ]
    },
    preBossDialog: [
      { speaker: 'ABYSSAL LEVIATHAN', side: 'right', actor: 'boss', pose: 'attack', color: '#0ea5e9', fx: 'shake', line: 'LORD NULL PROMISED PEACE FROM ALL HUMAN NOISE—AND YET YOU KEEP SWIMMING DEEPER!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'skill', color: '#facc15', line: '{HERO_PREBOSS}' }
    ],
    phase2Cutin: {
      speaker: 'ABYSSAL LEVIATHAN',
      title: 'PHASE 2 • MARIANA ABYSS SURGE',
      line: 'NO!! THOSE ANCIENT CHAINS ARE BURNING WITH ALEXANDRIAN GOLD!!',
      allySpeaker: 'CLEOPATRA VII',
      allyActor: 'cleopatra',
      allyLine: 'Right now, {HERO}—my Nile Ward covers you! Shatter the Eclipse link around its scales!'
    },
    epilogueDialog: [
      { speaker: 'ABYSSAL LEVIATHAN', side: 'right', actor: 'boss', pose: 'ko', color: '#0ea5e9', fx: 'flash', line: 'Ghhk... The black ink fades from the sea... Thank you, scholars. Look what washed out of my chains...' },
      { speaker: 'CLEOPATRA VII', side: 'left', actor: 'cleopatra', pose: 'idle', color: '#eab308', line: 'Backwards mirror-writing on parchment! Wait—only one Renaissance genius writes from right to left!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'skill', color: '#38bdf8', line: 'Leonardo da Vinci!! And he left a warning—Lord Null has Mr. Bryan’s trail heading straight for Florence!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'victory', color: '#facc15', line: '{HERO_VICTORY}' }
    ],
    defeatDialog: [
      { speaker: 'ABYSSAL LEVIATHAN', side: 'right', actor: 'boss', pose: 'attack', color: '#0ea5e9', fx: 'shake', line: 'THE PRESSURE OF THE ABYSS CRUSHES THOSE WHO PANIC!' },
      { speaker: 'CLEOPATRA VII', side: 'left', actor: 'cleopatra', pose: 'idle', color: '#eab308', line: 'Stay calm underwater! Abyssal Leviathan throws Fog of War onto your screen—watch the Abyssal Compass relic or clear it fast!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'hit', color: '#38bdf8', line: 'Catch your breath and dive back in—we’re one Compass Shard closer to bringing Mr. Bryan home!' }
    ],
    events: [
      {
        id: 'ch5_trench_beacon',
        title: 'SUNKEN ASTROLABE CHAMBER',
        badge: 'DEEP SEA EVENT',
        speaker: 'CLEOPATRA VII',
        actor: 'cleopatra',
        pose: 'idle',
        color: '#0ea5e9',
        sceneText: 'An air-pocket temple glimmers beneath golden ocean sunbeams. Cleopatra points at a pulsing brass compass resting beside a waterproof bottle of iced lemon tea.',
        gambleChoice: {
          label: 'Spin the Sunken Astrolabe',
          sub: 'Lose 12 HP • Claim a RARE/MYTHIC Relic + start Boss with 55% ⚡ Chakra',
          hpDelta: -12,
          startMeter: 55,
          outcomeSpeaker: 'MR. RENE',
          outcomeActor: 'mrrene',
          outcomeLine: 'Cold saltwater kick! Still, that ancient compass just charged your Chakra bar past half!'
        },
        riddleChoice: {
          label: 'Chart the Ocean Grammar Map',
          sub: 'Solve 1 Geography & Grammar Puzzle -> Free RARE Relic + +22 HP',
          prompt: 'OCEAN LOG: "The Pacific Ocean ____ much deeper than the Atlantic Ocean."',
          options: ['is', 'are', 'were'],
          answerIndex: 0,
          explanation: 'A timeless geographical fact uses Simple Present singular -> "is"!',
          rightLine: 'Clear skies and calm seas! Cleopatra hands over a gleaming Relic + +22 HP!',
          wrongLine: 'Geographical truths always use Simple Present ("is")! Grab +10 HP and swim onward!'
        },
        restChoice: {
          label: 'Catch Breath in the Air Dome',
          sub: 'Recover +45% HP & gain +12 Max HP',
          healPct: 0.45,
          bonusMaxHp: 12,
          outcomeSpeaker: 'CLEOPATRA VII',
          outcomeActor: 'cleopatra',
          outcomeLine: 'Rest well, champion—the Leviathan waits just beyond the reef.'
        }
      },
      {
        id: 'ch5_pearl_vault',
        title: 'DRIFTING CHRONO-BOTTLE',
        badge: 'TIDAL CLUE',
        speaker: 'MR. RENE',
        actor: 'mrrene',
        pose: 'skill',
        color: '#38bdf8',
        sceneText: 'Bobbing beside glowing sapphire coral is a sealed brass tube containing Mr. Bryan’s folded J1 seating plan—and an emergency spare battery.',
        gambleChoice: {
          label: 'Crack the Pressurized Seal',
          sub: 'Lose 14 HP • Grab a RARE/MYTHIC Relic + 60% ⚡ Chakra',
          hpDelta: -14,
          startMeter: 60,
          outcomeSpeaker: '{HERO}',
          outcomeActor: 'hero',
          outcomeLine: 'Pop! Salt spray everywhere, but we found a Mythic-grade artifact inside!'
        },
        riddleChoice: {
          label: 'Dry & Fix Mr. Bryan’s Note',
          sub: 'Solve 1 Grammar Puzzle -> Free RARE Relic + +22 HP',
          prompt: 'SAVED NOTE: "Mr. Bryan told us ____ afraid when the rift opened."',
          options: ['not to be', 'to not being', 'don’t be'],
          answerIndex: 0,
          explanation: 'Reported negative commands use "told [someone] not to + base verb" -> "not to be"!',
          rightLine: 'Spot on! You saved Mr. Bryan’s note AND unlocked a Relic (+22 HP)!',
          wrongLine: 'Keep practicing: "tell someone NOT TO + verb"! Take +10 HP anyway!'
        },
        restChoice: {
          label: 'Bandage Up & Save Energy',
          sub: 'Recover +45% HP & gain +12 Max HP',
          healPct: 0.45,
          bonusMaxHp: 12,
          outcomeSpeaker: 'MR. RENE',
          outcomeActor: 'mrrene',
          outcomeLine: 'Discipline and steady focus—let’s take down that sea dragon!'
        }
      }
    ],
    event: {
      title: 'SUNKEN ASTROLABE CHAMBER',
      desc: 'Cleopatra guides your squad into a glowing underwater air dome.',
      bargainTitle: 'Abyssal Resonance',
      bargainDesc: 'Trade -12 HP for a guaranteed RARE/MYTHIC Relic + 55% ⚡!',
      bargainHpDelta: -12,
      bargainStartMeter: 55
    }
  },
  {
    act: 2,
    chapter: 6,
    actLabel: 'CHAPTER 6',
    title: 'THE FORBIDDEN INK CITADEL',
    subtitle: 'Renaissance Sky Workshop',
    locationTag: 'FLORENCE SKY WORKSHOP • GOLDEN HOUR',
    shardName: 'Quill Shard',
    shardIcon: '✒️',
    bossIndex: 5,
    bossId: 'davinci',
    worldId: 'davinci',
    color: '#f59e0b',
    glow: '#fde047',
    motive: 'In 15th-century Florence, white Void mist is draining color from every painting and blueprint! Fight past the Sketch Phantom, face Da Vinci the Iron Polymath, and learn where Lord Null hid Mr. Bryan.',
    recap: 'Above sunlit Florence, you shattered the dark enchantment over Da Vinci’s flying wings—and he sketched the exact coordinates of Mr. Bryan’s celestial prison!',
    clueTitle: 'Plot Twist #2: THE ECLIPSE ORRERY PRISON',
    clueBody: 'Da Vinci’s Codex shows a spinning golden cage suspended above Galileo’s Observatory! Lord Null didn’t erase Mr. Bryan—he is using Mr. Bryan’s energy to fuel the Final Eclipse!',
    minion: {
      id: 'minion_sketch',
      icon: '📐',
      name: 'SKETCH PHANTOM',
      short: 'SKETCH KNIGHT',
      subject: 'CHAPTER 6 GUARDIAN • SKY WORKSHOP',
      isMinion: true,
      soloHp: 155,
      coopHp: 230,
      eliteHp: 215,
      attackInterval: 10.8,
      atkDmg: 12,
      special: 'overclock',
      color: '#f59e0b',
      glow: '#fde047',
      sprite: 'assets/bosses/minion_sketch.webp',
      sprites: { idle: 'assets/bosses/minion_sketch.webp', attack: 'assets/bosses/minion_sketch.webp', ko: 'assets/bosses/minion_sketch.webp' },
      quotes: ['Every angle calculated to the millimeter!', 'Charcoal ink never misses a beat!', 'Can you outfly Da Vinci’s blueprints?!']
    },
    introDialog: [
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'idle', color: '#38bdf8', line: 'Welcome to Renaissance Florence! Look at those wooden flying machines... Wait—why are all the canvases turning pure white?!' },
      { speaker: 'SKETCH PHANTOM', side: 'right', actor: 'minion', pose: 'attack', color: '#f59e0b', fx: 'shake', line: 'MASTER DA VINCI ACCEPTS NO DISTRACTIONS! PROVE YOUR WORTH AGAINST HIS LIVING BLUEPRINT!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'attack', color: '#facc15', line: '{HERO_RALLY}' }
    ],
    turningPoint: {
      badge: '⚡ ACT II TURNING POINT',
      title: 'DA VINCI’S MIRROR CODEX',
      prompt: 'Before landing on the terrace, Da Vinci’s workbench splits two ways: study his backwards Mirror Notebook carefully, or fire up his brass rocket-glider thrusters!',
      choices: [
        {
          id: 'ch6_mirror_notes',
          icon: '📜',
          label: 'DECODE THE MIRROR NOTEBOOK',
          sub: 'Gain +15 Max HP & +3s extra Answer Clock on every question against Da Vinci!',
          mods: { bonusMaxHp: 15, healPct: 0.20, extraTimeSec: 3 },
          reactionDialog: [
            { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'skill', color: '#38bdf8', line: 'Clever! Look in the glass reflection—extra time to spot his feints and guard breaks!' },
            { speaker: 'DA VINCI THE IRON POLYMATH', side: 'right', actor: 'boss', pose: 'idle', color: '#f59e0b', line: 'Impressive eye! Yet only a warrior who reads ink AND geometry deserves the Quill Shard!' }
          ]
        },
        {
          id: 'ch6_thrusters',
          icon: '🪽',
          label: 'IGNITE FLYING-MACHINE THRUSTERS',
          sub: 'Lose 12 HP • Start Boss with 50% ⚡ Chakra & +18% Attack DMG!',
          mods: { hpDelta: -12, startMeter: 50, dmgBonusPct: 18 },
          reactionDialog: [
            { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'skill', color: '#facc15', fx: 'flash', line: 'Wings spread—full speed straight onto the marble sky terrace!!' },
            { speaker: 'DA VINCI THE IRON POLYMATH', side: 'right', actor: 'boss', pose: 'attack', color: '#f59e0b', fx: 'shake', line: 'HAHAHA!! NOW THAT IS RENAISSANCE COURAGE! CROSS BLADES WITH ME!!' }
          ]
        }
      ]
    },
    preBossDialog: [
      { speaker: 'DA VINCI THE IRON POLYMATH', side: 'right', actor: 'boss', pose: 'attack', color: '#f59e0b', fx: 'shake', line: 'Lord Null promised my masterpieces would never fade—stay back, or my golden wings cut your timeline in two!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'attack', color: '#38bdf8', line: 'You never protect art by erasing history, Maestro! Show him real courage, {HERO}!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'skill', color: '#facc15', line: '{HERO_PREBOSS}' }
    ],
    phase2Cutin: {
      speaker: 'DA VINCI THE IRON POLYMATH',
      title: 'PHASE 2 • VITRUVIAN OVERDRIVE',
      line: 'WAIT—WHY IS THE BLACK ECLIPSE DRAINING MY OWN BLUEPRINTS?!',
      allySpeaker: 'MR. RENE',
      allyActor: 'mrrene',
      allyLine: 'Because Lord Null lies to everyone! One more wave of precision breaks his hold on Da Vinci!'
    },
    epilogueDialog: [
      { speaker: 'DA VINCI THE IRON POLYMATH', side: 'right', actor: 'boss', pose: 'ko', color: '#f59e0b', fx: 'flash', line: 'Forgive an old inventor... Look up through my telescope! Your sleepy friend wasn’t erased—he’s locked inside Galileo’s Eclipse Orrery!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'awakened', color: '#38bdf8', fx: 'flash', line: 'HE’S ALIVE?! Let’s move—Galileo’s Observatory is right beneath that solar eclipse!!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'victory', color: '#facc15', line: '{HERO_VICTORY}' }
    ],
    defeatDialog: [
      { speaker: 'DA VINCI THE IRON POLYMATH', side: 'right', actor: 'boss', pose: 'attack', color: '#f59e0b', fx: 'shake', line: 'Your design needs tighter symmetry! Try again when your balance holds!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'hit', color: '#38bdf8', line: 'Da Vinci fights fast in Phase 2—keep Healing charged above 35% ⚡ and watch for Weak-Point Fix openings!' }
    ],
    events: [
      {
        id: 'ch6_studio',
        title: 'THE UNFINISHED CANVAS ROOM',
        badge: 'RENAISSANCE STUDIO',
        speaker: 'MR. RENE',
        actor: 'mrrene',
        pose: 'idle',
        color: '#f59e0b',
        sceneText: 'Warm Tuscan sunset shines across easels covered in half-erased portraits. A mechanical clockwork chest ticks beside warm Tuscan bread and olive oil.',
        gambleChoice: {
          label: 'Rewind the Clockwork Chest',
          sub: 'Lose 14 HP • Seize a RARE/MYTHIC Relic + start Boss with 55% ⚡ Chakra',
          hpDelta: -14,
          startMeter: 55,
          outcomeSpeaker: '{HERO}',
          outcomeActor: 'hero',
          outcomeLine: 'Caught my finger on a brass spring—still pulled out a gleaming Relic!'
        },
        riddleChoice: {
          label: 'Restore the Smudged Poem',
          sub: 'Solve 1 Renaissance Grammar Puzzle -> Free RARE Relic + +22 HP',
          prompt: 'WORKSHOP POEM: "Da Vinci’s notebooks ____ written backwards in mirror script."',
          options: ['was', 'were', 'did'],
          answerIndex: 1,
          explanation: 'Plural passive subject ("notebooks") + Past Passive -> "were written"!',
          rightLine: 'Bellissimo! The faded ink glows gold again and opens a Relic drawer (+22 HP)!',
          wrongLine: 'Careful: plural passive subject "notebooks" takes "were written"! Keep +10 HP anyway!'
        },
        restChoice: {
          label: 'Rest on the Florentine Balcony',
          sub: 'Recover +45% HP & gain +12 Max HP',
          healPct: 0.45,
          bonusMaxHp: 12,
          outcomeSpeaker: 'MR. RENE',
          outcomeActor: 'mrrene',
          outcomeLine: 'Deep breath above Florence—one victory here leads straight to rescuing Mr. Bryan!'
        }
      },
      {
        id: 'ch6_glider_loft',
        title: 'SKY LOFT ARCHIVE',
        badge: 'WORKSHOP SECRET',
        speaker: 'DA VINCI THE IRON POLYMATH',
        actor: 'davinci',
        pose: 'idle',
        color: '#fde047',
        sceneText: 'High in the rafters hangs a prototype golden wing wired to copper springs—plus a kettle left warm by an apprentice.',
        gambleChoice: {
          label: 'Pull the Prototype Release Cord',
          sub: 'Lose 12 HP • Gain a RARE/MYTHIC Relic + 60% ⚡ Chakra',
          hpDelta: -12,
          startMeter: 60,
          outcomeSpeaker: 'MR. RENE',
          outcomeActor: 'mrrene',
          outcomeLine: 'Whoa—watch your head! The wing snapped open and dropped a high-tier Relic!'
        },
        riddleChoice: {
          label: 'Fix the Blueprint Label',
          sub: 'Solve 1 Grammar Puzzle -> Free RARE Relic + +22 HP',
          prompt: 'BLUEPRINT NOTE: "Although the wooden glider was heavy, it ____ gracefully in the wind."',
          options: ['flew', 'fly', 'flying'],
          answerIndex: 0,
          explanation: 'Past context ("was heavy") -> Simple Past irregular verb "flew"!',
          rightLine: 'Flawless past tense! You earned a Rare Relic + +22 HP!',
          wrongLine: 'Past tense of "fly" is "flew"! Take +10 HP and climb toward the roof!'
        },
        restChoice: {
          label: 'Sip Herbal Tea & Inspect Gear',
          sub: 'Recover +45% HP & gain +12 Max HP',
          healPct: 0.45,
          bonusMaxHp: 12,
          outcomeSpeaker: '{HERO}',
          outcomeActor: 'hero',
          outcomeLine: 'Full stamina and clean blade—ready for the Master of Florence!'
        }
      }
    ],
    event: {
      title: 'UNFINISHED CANVAS ROOM',
      desc: 'Sunlight warms a wooden drafting desk between sky-workshop battles.',
      bargainTitle: 'Clockwork Spring Risk',
      bargainDesc: 'Trade -14 HP for a guaranteed RARE/MYTHIC Relic + 55% ⚡!',
      bargainHpDelta: -14,
      bargainStartMeter: 55
    }
  },
  {
    act: 2,
    chapter: 7,
    actLabel: 'CHAPTER 7',
    title: 'THE ECLIPSE OBSERVATORY',
    subtitle: 'Celestial Eclipse Observatory',
    locationTag: 'GALILEO OBSERVATORY • GOLDEN ECLIPSE',
    shardName: 'Eclipse Shard',
    shardIcon: '🔭',
    bossIndex: 6,
    bossId: 'galileo',
    worldId: 'galileo',
    color: '#eab308',
    glow: '#60a5fa',
    motive: 'Mr. Bryan is trapped inside Galileo’s orbiting golden planet-cage beneath a blazing solar eclipse! Defeat Orbit Sentinel, free your teacher in a mid-battle twist, and claim the Eclipse Shard!',
    recap: 'With Nikola Tesla beaming in to short-circuit the golden prison, Mr. Bryan shattered the cage in Adult Nen rage and rejoined your squad for the final siege!',
    clueTitle: 'Plot Twist #3: MR. BRYAN RETURNS + THE CITADEL GATE',
    clueBody: 'Once freed from the Orrery, Mr. Bryan remembers what he heard inside Lord Null’s Citadel: the final emperor awaits at the Citadel of Blank Pages—at the exact instant 8:15 AM froze!',
    minion: {
      id: 'minion_orbit',
      icon: '🪐',
      name: 'ORBIT SENTINEL',
      short: 'ORBIT BOT',
      subject: 'CHAPTER 7 GUARDIAN • OBSERVATORY',
      isMinion: true,
      soloHp: 165,
      coopHp: 245,
      eliteHp: 230,
      attackInterval: 10.4,
      atkDmg: 12,
      special: 'eclipse_orbit',
      color: '#eab308',
      glow: '#60a5fa',
      sprite: 'assets/bosses/minion_orbit.webp',
      sprites: { idle: 'assets/bosses/minion_orbit.webp', attack: 'assets/bosses/minion_orbit.webp', ko: 'assets/bosses/minion_orbit.webp' },
      quotes: ['Planetary defense rings locked!', 'Calculate orbital escape velocity!', 'No intruder passes the Brass Dome!']
    },
    introDialog: [
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'hit', color: '#f472b6', line: 'Mr. Rene!! {HERO}!! Up here—inside the giant golden planet ring!! Nobody gave me a pillow in this space cage!!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'awakened', color: '#38bdf8', fx: 'flash', line: 'HOLD ON, MR. BRYAN! We tracked you across three eras—nothing stops our class from bringing you back!' },
      { speaker: 'ORBIT SENTINEL', side: 'right', actor: 'minion', pose: 'attack', color: '#eab308', fx: 'shake', line: 'CONTAINMENT INTRUSION DETECTED! ENGAGING CELESTIAL LOCKDOWN!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'skill', color: '#facc15', line: '{HERO_RALLY}' }
    ],
    turningPoint: {
      badge: '⚡ ACT II TURNING POINT',
      title: 'THE PLANETARY PRISON LOCK',
      prompt: 'Mr. Bryan hangs above the arena in a spinning brass cage while Galileo guards the dome controls! How will you break the stalemate?',
      choices: [
        {
          id: 'ch7_cage_first',
          icon: '🩸',
          label: 'FEED ENERGY TO MR. BRYAN’S CAGE FIRST',
          sub: 'Lose 12 HP • Start with 50% ⚡ Chakra & heal +6 HP on EVERY correct answer!',
          mods: { hpDelta: -12, startMeter: 50, vampireHeal: 6 },
          reactionDialog: [
            { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'skill', color: '#f472b6', fx: 'flash', line: 'YAU SAU!! I feel your aura shaking the lock—keep answering clean and I’ll heal you from up here!' },
            { speaker: 'GALILEO THE STAR-KEEPER', side: 'right', actor: 'boss', pose: 'attack', color: '#eab308', fx: 'shake', line: 'DARE YOU DISRUPT THE COSMIC ORBIT?! THEN FACE THE FULL FURY OF THE ECLIPSE!' }
          ]
        },
        {
          id: 'ch7_telescope',
          icon: '🔭',
          label: 'AIM THE GREAT TELESCOPE AT LORD NULL’S ILLUSION',
          sub: 'Expose Galileo’s dark lens: Boss starts at 85% HP with zero Phase 1 Shield!',
          mods: { bossHpMult: 0.85, noPhase1Shield: true },
          reactionDialog: [
            { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'skill', color: '#38bdf8', fx: 'flash', line: 'Look through the brass eyepiece, Galileo—the eclipse blinding you isn’t astronomy, it’s Lord Null’s ink!!' },
            { speaker: 'GALILEO THE STAR-KEEPER', side: 'right', actor: 'boss', pose: 'hit', color: '#eab308', fx: 'shake', line: 'ARGHH!! MY EYES—WAIT, STILL MY HANDS OBEY THE ECLIPSE!! STRIKE ME TRUE, HERO!' }
          ]
        }
      ]
    },
    preBossDialog: [
      { speaker: 'GALILEO THE STAR-KEEPER', side: 'right', actor: 'boss', pose: 'attack', color: '#eab308', fx: 'shake', line: 'Even truth bends beneath an eclipse! Prove your observation against the heavens themselves!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'awakened', color: '#facc15', line: '{HERO_PREBOSS}' }
    ],
    phase2Cutin: {
      speaker: 'NIKOLA TESLA',
      title: 'PHASE 2 • PRISON BREAK! MR. BRYAN FREED!',
      line: '60 HERTZ SHORT-CIRCUIT DELIVERED!! BREAK OUT NOW, MR. BRYAN!!',
      allySpeaker: 'MR. BRYAN',
      allyActor: 'mrbryan',
      allyLine: 'YAU SAU!! NOBODY STEALS MY NAP TIME!! FULL TEAM FINALE RIGHT NOW, {HERO}!'
    },
    epilogueDialog: [
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'awakened', color: '#f472b6', fx: 'flash', line: 'GOOD GA!! Wait till Lord Null meets all THREE of us at full strength!' },
      { speaker: 'GALILEO THE STAR-KEEPER', side: 'right', actor: 'boss', pose: 'ko', color: '#eab308', line: 'Aha... the sky clears at last! Jupiter’s four moons shine again—thank you, bold astronomers of J1!' },
      { speaker: 'NIKOLA TESLA', side: 'left', actor: 'tesla', pose: 'idle', color: '#38bdf8', line: 'Every Chrono-Shard we rescued now points straight to one citadel floating outside 8:15 AM: LORD NULL’S THRONE!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'victory', color: '#facc15', line: '{HERO_VICTORY}' }
    ],
    defeatDialog: [
      { speaker: 'GALILEO THE STAR-KEEPER', side: 'right', actor: 'boss', pose: 'attack', color: '#eab308', fx: 'shake', line: 'Even the stars demand patient calculation! Observe the eclipse timer closely!' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'hit', color: '#f472b6', line: 'Don’t leave me hanging in this dome too long—use Weak-Point Fix when yellow shields pop up and heal early!' }
    ],
    events: [
      {
        id: 'ch7_orrery_deck',
        title: 'STARLIGHT DOME BALCONY',
        badge: 'OBSERVATORY EVENT',
        speaker: 'NIKOLA TESLA',
        actor: 'tesla',
        pose: 'idle',
        color: '#38bdf8',
        sceneText: 'Nikola Tesla materializes quietly beside a brass star-chart pedestal, tuning a glowing copper jumper-wire aimed up at Mr. Bryan’s floating cage.',
        gambleChoice: {
          label: 'Boost Tesla’s Overclock Wire',
          sub: 'Lose 15 HP • Grab a RARE/MYTHIC Relic + start Boss with 65% ⚡ Chakra',
          hpDelta: -15,
          startMeter: 65,
          outcomeSpeaker: 'NIKOLA TESLA',
          outcomeActor: 'tesla',
          outcomeLine: 'Sparks flew, but that jumper line will blow open the prison lock straight at Phase 2!'
        },
        riddleChoice: {
          label: 'Focus the Brass Spyglass',
          sub: 'Solve 1 Astronomy & Grammar Riddle -> Free RARE Relic + +25 HP',
          prompt: 'STAR LOG: "Galileo discovered four moons that ____ around Jupiter."',
          options: ['orbit', 'orbits', 'is orbiting'],
          answerIndex: 0,
          explanation: 'Plural antecedent ("four moons") -> plural verb "orbit"!',
          rightLine: 'Crystal clear through the lens! Tesla hands you a Relic + +25 HP!',
          wrongLine: 'Match the plural noun ("four moons" -> "orbit")! Take +10 HP anyway!'
        },
        restChoice: {
          label: 'Stargaze & Recover Under the Dome',
          sub: 'Recover +50% HP & gain +12 Max HP',
          healPct: 0.50,
          bonusMaxHp: 12,
          outcomeSpeaker: 'MR. RENE',
          outcomeActor: 'mrrene',
          outcomeLine: 'Look up, class—nearly ready to rescue Mr. Bryan and take the Eclipse Shard!'
        }
      },
      {
        id: 'ch7_lens_vault',
        title: 'BRASS LENS CABINET',
        badge: 'ASTRONOMY VAULT',
        speaker: 'MR. BRYAN',
        actor: 'mrbryan',
        pose: 'idle',
        color: '#f472b6',
        sceneText: 'Down from the cage, Mr. Bryan tosses a tiny velvet pouch containing Galileo’s spare polished lens and his last emergency pack of gummy bears.',
        gambleChoice: {
          label: 'Polish the Eclipse Prism',
          sub: 'Lose 12 HP • Claim a RARE/MYTHIC Relic + 60% ⚡ Chakra',
          hpDelta: -12,
          startMeter: 60,
          outcomeSpeaker: '{HERO}',
          outcomeActor: 'hero',
          outcomeLine: 'Blinding flash of golden starlight—your Chakra bar surges forward!'
        },
        riddleChoice: {
          label: 'Verify the Star Chart',
          sub: 'Solve 1 Grammar Puzzle -> Free RARE Relic + +25 HP',
          prompt: 'STAR CHART: "Neither Venus nor Mars ____ bigger than Earth."',
          options: ['are', 'is', 'were'],
          answerIndex: 1,
          explanation: 'With "Neither A nor B", match the nearer singular noun ("Mars" -> "is")!',
          rightLine: 'Exact astronomy AND grammar! Take a Rare Relic + +25 HP!',
          wrongLine: 'Remember "neither ... nor ..." matches the nearer noun ("Mars" -> "is")! Keep +10 HP!'
        },
        restChoice: {
          label: 'Share the Gummy Bears & Rest',
          sub: 'Recover +50% HP & gain +12 Max HP',
          healPct: 0.50,
          bonusMaxHp: 12,
          outcomeSpeaker: 'MR. BRYAN',
          outcomeActor: 'mrbryan',
          outcomeLine: 'Good ga!! Eat up and crack me out of this brass birdcage!'
        }
      }
    ],
    event: {
      title: 'STARLIGHT DOME BALCONY',
      desc: 'Nikola Tesla tunes a copper circuit beside the observatory railing.',
      bargainTitle: 'Tesla Overclock Assist',
      bargainDesc: 'Trade -15 HP for a guaranteed RARE/MYTHIC Relic + 65% ⚡!',
      bargainHpDelta: -15,
      bargainStartMeter: 65
    }
  },
  {
    act: 2,
    chapter: 8,
    actLabel: 'CH 8 • GRAND FINALE',
    title: 'THE BLANK PAGE THRONE',
    subtitle: 'Citadel of Blank Pages',
    locationTag: 'CITADEL OF BLANK PAGES • 8:14:59 AM',
    shardName: 'Dawn Shard',
    shardIcon: '👑',
    bossIndex: 7,
    bossId: 'lord_null',
    worldId: 'lord_null',
    color: '#f43f5e',
    glow: '#e2e8f0',
    motive: 'All seven Shards blaze behind you at the ruined golden school bell! Break past the Void Redactor, reject Lord Null’s tempting Blank-Page Illusion, and restore the J1 Chrono-Tome forever!',
    recap: 'Inside the Citadel of Blank Pages, Lord Null shattered his mask—revealing he was born from fear of making mistakes. Standing beside Mr. Rene, Mr. Bryan, and every rescued Hero across history, you proved courage beats perfection!',
    clueTitle: 'TRUE FINALE: 8:15 AM — NEVER LEAVE YOUR PAGE BLANK!',
    clueBody: 'With all 8 Shards restored, the golden J1 school bell finally rings 8:15 AM across every classroom! Lord Null bows and dissolves into blank ink ready to be written with YOUR next story!',
    minion: {
      id: 'minion_redactor',
      icon: '🗡️',
      name: 'VOID REDACTOR',
      short: 'REDACTOR',
      subject: 'CHAPTER 8 GUARDIAN • BLANK CITADEL',
      isMinion: true,
      soloHp: 175,
      coopHp: 260,
      eliteHp: 245,
      attackInterval: 10.0,
      atkDmg: 13,
      special: 'null_erasure',
      color: '#f43f5e',
      glow: '#e2e8f0',
      sprite: 'assets/bosses/minion_redactor.webp',
      sprites: { idle: 'assets/bosses/minion_redactor.webp', attack: 'assets/bosses/minion_redactor.webp', ko: 'assets/bosses/minion_redactor.webp' },
      quotes: ['ALL WRONG ANSWERS REDACTED!', 'Leave the blank paper empty—zero pain!', 'Swift crimson ink deletes hesitation!']
    },
    introDialog: [
      { speaker: 'LORD NULL', side: 'right', actor: 'lord_null', pose: 'idle', color: '#f43f5e', fx: 'flash', line: 'Welcome to 8:14 and 59 seconds, little scholars! One more tick and the J1 bell stays silent for eternity!' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'awakened', color: '#f472b6', line: 'Not today, ink-face! Yau nei yau ngo, {HERO}—all of J1 is standing right behind us!' },
      { speaker: 'VOID REDACTOR', side: 'right', actor: 'minion', pose: 'attack', color: '#f43f5e', fx: 'shake', line: 'UNAUTHORIZED SCHOLARS DETECTED! PREPARING TOTAL ERASURE!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'awakened', color: '#38bdf8', line: 'First learn discipline, then break the dark! Clear that Void Redactor and step up to the Throne!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'skill', color: '#facc15', line: '{HERO_RALLY}' }
    ],
    turningPoint: {
      badge: '⚡ GRAND FINALE TURNING POINT',
      title: 'THE TEMPTATION OF THE BLANK PAGE',
      prompt: 'Lord Null lowers his crimson scythe and holds out a spotless white test paper: "Stop fighting! Sign this Blank Page—no more worksheets, no wrong answers, sleep forever at 8:14 AM!" How does J1 answer?!',
      choices: [
        {
          id: 'ch8_courage',
          icon: '🔥',
          label: '"NO DEAL! WE WRITE EVERY ANSWER WITH COURAGE!"',
          sub: 'Full Team Rally: Heal to 100% HP + +20 Max HP + +40% ⚡ + INSTANT 100% Awaken at Phase 2!',
          mods: { healPct: 1.0, bonusMaxHp: 20, startMeter: 40, phase2AwakenBoost: 100 },
          reactionDialog: [
            { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'awakened', color: '#38bdf8', fx: 'flash', line: 'THAT IS MY CLASS!! "Success is not final, failure is not fatal—it is the COURAGE to continue that counts!"' },
            { speaker: 'LORD NULL', side: 'right', actor: 'lord_null', pose: 'attack', color: '#f43f5e', fx: 'shake', line: 'STUBBORN FOOLS!! THEN WATCH MY RED SCYTHE TEAR YOUR COURAGE TO SHREDS!!' }
          ]
        },
        {
          id: 'ch8_gauntlet',
          icon: '👑',
          label: '"BRING YOUR WORST! TRUE MASTERS EARN IT HARD!"',
          sub: 'Legend Gauntlet: Boss deals +10% DMG, you start with 80% ⚡ + Bonus RARE Relic + +60 🪙 Victory Bonus!',
          mods: { bossDmgMult: 1.10, startMeter: 80, bonusRelicRare: true, extraCoinsBonus: 60 },
          reactionDialog: [
            { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'awakened', color: '#facc15', fx: 'flash', line: 'Hold nothing back, Emperor! Show us your strongest ink—we came to earn the Dawn Shard cleanly!' },
            { speaker: 'LORD NULL', side: 'right', actor: 'lord_null', pose: 'attack', color: '#f43f5e', fx: 'shake', line: 'AUDACIOUS!! LET US SEE IF YOUR PEN OUTLASTS MY CRIMSON SCYTHE!!' }
          ]
        }
      ]
    },
    preBossDialog: [
      { speaker: 'LORD NULL', side: 'right', actor: 'boss', pose: 'attack', color: '#f43f5e', fx: 'shake', line: 'EVERY BLANK TEST PAPER FEARED BY EVERY STUDENT FEEDS MY BLADE! YOU CANNOT WIN!' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'skill', color: '#f472b6', line: 'Good ga—nobody wins without making mistakes first! Watch our whole class light up this throne!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'awakened', color: '#facc15', line: '{HERO_PREBOSS}' }
    ],
    phase2Cutin: {
      speaker: 'LORD NULL',
      title: 'TRUE REVEAL • MASK OF THE BLANK PAGE',
      line: 'CRACK—NO!! I AM EVERY FEAR OF BEING WRONG... WHY WON’T YOU JUST QUIT?!',
      allySpeaker: 'MR. RENE & ALL ALLIES',
      allyActor: 'mrrene',
      allyLine: 'Because every mistake teaches us tomorrow’s strength! NOW—EVERYONE UNITE FOR THE FINAL STRIKE!!'
    },
    epilogueDialog: [
      { speaker: 'LORD NULL', side: 'right', actor: 'boss', pose: 'ko', color: '#f43f5e', fx: 'flash', line: 'My mask... shattered... Perhaps an empty page was never meant to stay blank—it was waiting for YOUR handwriting...' },
      { speaker: 'GALILEO & DA VINCI', side: 'left', actor: 'davinci', pose: 'victory', color: '#fde047', line: 'Bravo!! Look at the golden tower clock—all eight Shards lock home into the bell!' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'victory', color: '#f472b6', line: 'YAU NEI YAU NGO!! Listen—8:15 AM finally rang! Every student in J1 made it back stronger!' },
      { speaker: '{HERO}', side: 'left', actor: 'hero', pose: 'victory', color: '#facc15', line: '{HERO_VICTORY}' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'victory', color: '#38bdf8', fx: 'flash', line: 'Welcome back to class, Legend of the Chrono-Tome! Keep that courage on your next paper—and never leave a page blank!' }
    ],
    defeatDialog: [
      { speaker: 'LORD NULL', side: 'right', actor: 'boss', pose: 'attack', color: '#f43f5e', fx: 'shake', line: 'See? A blank page hurts less than trying and falling short!' },
      { speaker: 'MR. RENE', side: 'left', actor: 'mrrene', pose: 'hit', color: '#38bdf8', line: 'NEVER believe that lie! Every attempt gets you sharper—check your Relics, time your Parry shields, and march right back up to that Throne!' },
      { speaker: 'MR. BRYAN', side: 'left', actor: 'mrbryan', pose: 'skill', color: '#f472b6', line: 'One more try—Yau nei yau ngo! Lord Null’s Phase 2 shields fall fast if you hold an Awaken Domain or Super Skill!' }
    ],
    events: [
      {
        id: 'ch8_allies_camp',
        title: 'THE REUNITED HEROES’ CAMP',
        badge: 'FINAL RALLY',
        speaker: 'MR. RENE',
        actor: 'mrrene',
        pose: 'victory',
        color: '#38bdf8',
        sceneText: 'Beside the glowing Dawn Altar, Cleopatra, Tesla, Da Vinci, and Galileo gather with Mr. Rene and Mr. Bryan to sharpen your blade before facing Lord Null.',
        gambleChoice: {
          label: 'Forge All Seven Shards Into Your Blade',
          sub: 'Lose 15 HP • Draw a RARE/MYTHIC Relic + start Final Boss with 80% ⚡ Chakra!',
          hpDelta: -15,
          startMeter: 80,
          outcomeSpeaker: '{HERO}',
          outcomeActor: 'hero',
          outcomeLine: 'Seven shards blazing as one! Your blade nearly blinds the dark sky!'
        },
        riddleChoice: {
          label: 'Inscribe the Master Clause',
          sub: 'Solve the Grand Finale Grammar Riddle -> Free RARE Relic + +30 HP',
          prompt: 'CHRONO-TOME INSCRIPTION: "Although the final exam seemed tough, we ____ confident because we practiced."',
          options: ['feel', 'felt', 'feeling'],
          answerIndex: 1,
          explanation: 'Matching past verbs ("seemed tough" & "practiced") -> Simple Past "felt"!',
          rightLine: 'Every ally cheers as the golden bell hums! Rare Relic + +30 HP awarded!',
          wrongLine: 'Keep tense consistency ("seemed" + "practiced" -> "felt")! Take +15 HP for the Finale!'
        },
        restChoice: {
          label: 'Share Warm Milk Tea With Everyone',
          sub: 'Recover +60% HP & gain +15 Max HP for Lord Null!',
          healPct: 0.60,
          bonusMaxHp: 15,
          outcomeSpeaker: 'MR. BRYAN',
          outcomeActor: 'mrbryan',
          outcomeLine: 'Oolong milk tea for the whole timeline—now let’s go ring that 8:15 AM bell!'
        }
      }
    ],
    event: {
      title: 'REUNITED HEROES’ CAMP',
      desc: 'Every ally gathers beside the shattered clock tower to rally before Lord Null.',
      bargainTitle: 'Seven-Shard Surge',
      bargainDesc: 'Trade -15 HP for a guaranteed RARE/MYTHIC Relic + 80% ⚡!',
      bargainHpDelta: -15,
      bargainStartMeter: 80
    }
  }
];

QF.getTeamSize = function (settings) {
  const mode = (settings && settings.teamMode) || (QF.STATE && QF.STATE.settings && QF.STATE.settings.teamMode) || '1v1';
  if (mode === '3v3') return 3;
  if (mode === '2v2') return 2;
  return 1;
};

QF.isPhoneLandscape = function () {
  return typeof window !== 'undefined' && window.innerHeight <= 540 && window.innerWidth >= 500;
};

QF.isSingleView = function () {
  const cfg = QF.STATE && QF.STATE.settings;
  if (!cfg) return false;
  if (cfg.playMode === 'solo' || cfg.playMode === 'online') return true;
  if (cfg.smartboardMode && cfg.playMode === '2p') return false;
  if (cfg.phoneView === 'phone') return true;
  if (cfg.phoneView === 'desktop') return false;
  return typeof window !== 'undefined' && (window.innerWidth <= 820 || QF.isPhoneLandscape());
};

QF.getLocalSide = function () {
  if (QF.Net && QF.Net.isOnline && QF.Net.isOnline()) {
    return QF.Net.getSide() === 1 ? 1 : 0;
  }
  return 0;
};

QF.STATE = {
  screen: 'title',
  settings: {
    topicIndex: 0,
    selectedParts: {},
    playMode: '2p',
    aiDiff: 'normal',
    phoneView: 'auto',
    teamMode: '1v1',
    bossMode: false,
    bossDiff: 'normal',
    bossIndex: 0,
    smartboardMode: (() => {
      try { return typeof localStorage !== 'undefined' && localStorage.getItem('qf_smartboard') === '1'; } catch (_) { return false; }
    })(),
    keyboardMode: (() => {
      try {
        const saved = typeof localStorage !== 'undefined' && localStorage.getItem('qf_keyboard');
        if (saved === '1') return true;
        if (saved === '0') return false;
      } catch (_) {}
      const isCoarse = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      return typeof window !== 'undefined' && window.innerWidth > 820 && !isCoarse;
    })(),
    studentClass: (() => {
      try {
        const c = typeof localStorage !== 'undefined' && localStorage.getItem('qf_class');
        if (c && QF.SCHOOL_CLASSES.original.includes(c)) return c;
      } catch (_) {}
      return 'Junior 1A';
    })(),
    studentStreamClass: (() => {
      try {
        const sc = typeof localStorage !== 'undefined' && localStorage.getItem('qf_stream_class');
        if (sc && QF.SCHOOL_CLASSES.streaming.includes(sc)) return sc;
        const legacy = typeof localStorage !== 'undefined' && localStorage.getItem('qf_class');
        if (legacy && QF.SCHOOL_CLASSES.streaming.includes(legacy)) return legacy;
      } catch (_) {}
      return 'J1 Class 1';
    })(),
    studentClassNo: (() => {
      try {
        const raw = typeof localStorage !== 'undefined' && localStorage.getItem('qf_class_no');
        const n = Math.round(Number(raw));
        if (raw && Number.isFinite(n) && n >= 1 && n <= 38) return String(n);
      } catch (_) {}
      return '';
    })(),
    studentName: (typeof localStorage !== 'undefined' && localStorage.getItem('qf_name')) || '',
    powerDraft: true,
    arenaEvents: true,
    hp: 100,
    winsRequired: 2,
    qTime: 15,
    roundTime: 60,
    wrongPenalty: 'lockout',
    stageIndex: 0,
    bgmEnabled: true,
    bgmTrack: 'auto',
    bgmVolume: 'med',
    muted: false,
    voiceReadAloud: false
  },
  players: [
    { side: 0, name: 'TEAM ALPHA', fighterId: 'brucelee', team: ['brucelee', 'einstein', 'shakespeare'], activeSlot: 0, ready: false },
    { side: 1, name: 'TEAM BRAVO', fighterId: 'churchill', team: ['churchill', 'taylor', 'stevenhe'], activeSlot: 0, ready: false }
  ],
  match: null
};

// ===== Starlight Boutique — Standalone Pet, Fashion & Runway Paradise =====
QF.STUDIO_CATALOG = {
  THEMES: [
    { id: 'sakura',   icon: '🌸', name: 'Sakura Cream',    desc: 'Sunlit cherry blossom & rose milk' },
    { id: 'lavender', icon: '☁️', name: 'Dreamy Lavender', desc: 'Soft lilac clouds & pearl sky' },
    { id: 'milktea',  icon: '🍓', name: 'Milk Tea Cafe',   desc: 'Warm peach latte & strawberry cream' }
  ],
  MUSES: [
    {
      id: 'hana', name: 'Hana', title: 'Sakura Twin-Tail Muse',
      tagline: 'Sweet, bubbly & loves cherry blossom ribbons',
      color: '#f472b6', coutureId: 'couture_hana', coutureName: 'Sakura Princess Gown',
      casual: 'assets/boutique/muse_hana_casual.webp',
      couture: 'assets/boutique/muse_hana_couture.webp'
    },
    {
      id: 'luna', name: 'Luna', title: 'Starlight Dreamer',
      tagline: 'Poetic, gentle & adores moonlit lavender tulle',
      color: '#a855f7', coutureId: 'couture_luna', coutureName: 'Celestial Starlight Gown',
      casual: 'assets/boutique/muse_luna_casual.webp',
      couture: 'assets/boutique/muse_luna_couture.webp'
    },
    {
      id: 'mochi', name: 'Mochi', title: 'Patisserie Sweety',
      tagline: 'Cozy baker who brings macarons & warm smiles',
      color: '#fb923c', coutureId: 'couture_mochi', coutureName: 'Strawberry Patisserie Dress',
      casual: 'assets/boutique/muse_mochi_casual.webp',
      couture: 'assets/boutique/muse_mochi_couture.webp'
    },
    {
      id: 'chloe', name: 'Chloe', title: 'Prism Pop Idol',
      tagline: 'Trendy, bright & born for the main runway',
      color: '#38bdf8', coutureId: 'couture_chloe', coutureName: 'Prism World Tour Gown',
      casual: 'assets/boutique/muse_chloe_casual.webp',
      couture: 'assets/boutique/muse_chloe_couture.webp'
    }
  ],
  PETS: [
    {
      id: 'bp_capybara', name: 'Yuzu Capybara', short: 'Capybara',
      role: 'Cozy Zen Friend', desc: 'Loves warm sakura baths & sweet orange yuzu!',
      cheerQuote: 'So cozy!!', color: '#fb923c',
      idle: 'assets/boutique/bp_capybara_idle.webp',
      cheer: 'assets/boutique/bp_capybara_cheer.webp'
    },
    {
      id: 'bp_shiba', name: 'Boba Shiba', short: 'Boba Shiba',
      role: 'Cafe Buddy', desc: 'Always shares pearl milk tea after every quiz!',
      cheerQuote: 'Yummy boba!', color: '#f472b6',
      idle: 'assets/boutique/bp_shiba_idle.webp',
      cheer: 'assets/boutique/bp_shiba_cheer.webp'
    },
    {
      id: 'bp_bunny', name: 'Starlight Bunny', short: 'Star Bunny',
      role: 'Moonlight Guardian', desc: 'Floats softly with a golden crescent halo!',
      cheerQuote: 'Twinkle twinkle!', color: '#c084fc',
      idle: 'assets/boutique/bp_bunny_idle.webp',
      cheer: 'assets/boutique/bp_bunny_cheer.webp'
    },
    {
      id: 'bp_maltese', name: 'Cloud Maltese', short: 'Maltese',
      role: 'Fluffy Cheerleader', desc: 'A tiny cloud pup wearing a strawberry clip!',
      cheerQuote: 'Best friends!', color: '#fb7185',
      idle: 'assets/boutique/bp_maltese_idle.webp',
      cheer: 'assets/boutique/bp_maltese_cheer.webp'
    }
  ],
  BACKDROPS: [
    { id: 'bg_sakura_boutique', starter: true, rarity: 'COMMON', name: 'Sakura Glass Boutique', img: 'assets/boutique/bg_sakura_boutique.webp', tag: 'sakura' },
    { id: 'bg_cloud_vanity',    starter: true, rarity: 'COMMON', name: 'Pastel Cloud Vanity',   img: 'assets/boutique/bg_cloud_vanity.webp',    tag: 'cozy' },
    { id: 'bg_boba_cafe',                      rarity: 'EPIC',   name: 'Strawberry Boba Cafe',  img: 'assets/boutique/bg_boba_cafe.webp',       tag: 'cafe' },
    { id: 'bg_crystal_runway',                 rarity: 'MYTHIC', name: 'Pearl Crystal Runway',  img: 'assets/boutique/bg_crystal_runway.webp',  tag: 'runway' }
  ],
  HEADWEAR: [
    { id: 'acc_none',       starter: true, rarity: 'COMMON', name: 'Natural Hair',            tag: 'none' },
    { id: 'acc_ribbon',     starter: true, rarity: 'COMMON', name: 'Rose Satin Bow',          tag: 'sakura' },
    { id: 'acc_tiara',                     rarity: 'MYTHIC', name: 'Pearl Star Tiara',        tag: 'royal' },
    { id: 'acc_catears',                   rarity: 'EPIC',   name: 'Velvet Neko Ears',        tag: 'cozy' },
    { id: 'acc_halo',                      rarity: 'MYTHIC', name: 'Angel Starlight Halo',    tag: 'star' },
    { id: 'acc_beret',                     rarity: 'RARE',   name: 'Parisian Pink Beret',     tag: 'cafe' },
    { id: 'acc_butterfly',                 rarity: 'EPIC',   name: 'Crystal Butterfly Clips', tag: 'sakura' },
    { id: 'acc_headphones',                rarity: 'RARE',   name: 'Prism Idol Headphones',   tag: 'runway' }
  ],
  EFFECTS: [
    { id: 'fx_none',        starter: true, rarity: 'COMMON', name: 'Clear Breeze',            tag: 'none' },
    { id: 'fx_sakura',      starter: true, rarity: 'COMMON', name: 'Sakura Petal Breeze',     tag: 'sakura' },
    { id: 'fx_sparkles',                   rarity: 'RARE',   name: 'Golden Twinkles',         tag: 'star' },
    { id: 'fx_hearts',                     rarity: 'RARE',   name: 'Floating Pastel Hearts',  tag: 'cozy' },
    { id: 'fx_prism',                      rarity: 'MYTHIC', name: 'Starlight Prism Beams',   tag: 'runway' },
    { id: 'fx_butterflies',                rarity: 'EPIC',   name: 'Golden Butterflies',      tag: 'sakura' }
  ],
  PROPS: [
    { id: 'prop_none',      starter: true, rarity: 'COMMON', name: 'No Prop',                 tag: 'none' },
    { id: 'prop_boba',      starter: true, rarity: 'COMMON', name: 'Berry Boba Tea',          tag: 'cafe' },
    { id: 'prop_wand',                     rarity: 'MYTHIC', name: 'Starlight Dream Wand',    tag: 'royal' },
    { id: 'prop_plushie',                  rarity: 'RARE',   name: 'Cozy Teddy Plushie',      tag: 'cozy' },
    { id: 'prop_polaroid',                 rarity: 'RARE',   name: 'Kawaii Polaroid Frame',   tag: 'runway' },
    { id: 'prop_macaron',                  rarity: 'EPIC',   name: 'Pastel Macaron Stand',    tag: 'cafe' }
  ],
  RUNWAY_THEMES: [
    { id: 'rw_sakura',  icon: '🌸', title: 'Sakura Garden Stroll',   hint: 'Pair Hana, Sakura Boutique, Pink Bow & petals!',       matchIds: ['hana', 'couture_hana', 'bg_sakura_boutique', 'acc_ribbon', 'acc_butterfly', 'fx_sakura'] },
    { id: 'rw_cafe',    icon: '🧋', title: 'Strawberry Boba Date',   hint: 'Pair Mochi, Boba Cafe, Beret, Boba or Macarons!',      matchIds: ['mochi', 'couture_mochi', 'bg_boba_cafe', 'acc_beret', 'prop_boba', 'prop_macaron'] },
    { id: 'rw_prom',    icon: '👑', title: 'Starlight Royal Prom',   hint: 'Pair Luna, Pearl Tiara, Halo, Wand & Gold Twinkles!',  matchIds: ['luna', 'couture_luna', 'bg_crystal_runway', 'acc_tiara', 'acc_halo', 'prop_wand', 'fx_sparkles'] },
    { id: 'rw_idol',    icon: '🎤', title: 'Prism Pop Runway',       hint: 'Pair Chloe, Crystal Runway, Headphones & Prism!',      matchIds: ['chloe', 'couture_chloe', 'bg_crystal_runway', 'acc_headphones', 'fx_prism', 'prop_polaroid'] },
    { id: 'rw_cozy',    icon: '🧸', title: 'Cozy Cloud Tea Party',   hint: 'Pair Cloud Vanity, Neko Ears, Plushie & Hearts!',      matchIds: ['bg_cloud_vanity', 'acc_catears', 'prop_plushie', 'fx_hearts', 'bp_capybara', 'bp_maltese'] },
    { id: 'rw_fairy',   icon: '🦋', title: 'Spring Blossom Fairy',   hint: 'Pair Butterflies, Sakura Petals, Bow & Bunny!',        matchIds: ['acc_butterfly', 'fx_butterflies', 'fx_sakura', 'bg_sakura_boutique', 'bp_bunny', 'couture_hana'] }
  ]
};
