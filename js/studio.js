// Starlight Studio — Pet Nursery, Dress-Up, Grammar Gacha, Runway & Classmate Lookbook (100% OFFLINE_SAFE)
window.QF = window.QF || {};

QF.Studio = (() => {
  const LOCAL_KEY = 'qf_studio_local_v1';
  const THEME_KEY = 'qf_ui_theme_v1';
  const FEMALE_FIRST = ['lisa', 'taylor', 'mulan', 'joan', 'curie'];
  const POSES = [
    { id: 'idle', name: 'Glam Idle' },
    { id: 'victory', name: 'Runway Victory' },
    { id: 'skill', name: 'Spotlight Skill' },
    { id: 'awakened', name: 'Starlight Form' }
  ];

  // Crisp multi-layered anime SVG accessories & props (zero bare emojis!)
  const SVG_ART = {
    acc_ribbon: `<svg viewBox="0 0 120 74"><defs><linearGradient id="rb1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fbcfe8"/><stop offset="55%" stop-color="#f472b6"/><stop offset="100%" stop-color="#be185d"/></linearGradient></defs><path d="M58 34 C38 8, 8 10, 12 36 C16 56, 42 52, 58 38 Z" fill="url(#rb1)" stroke="#831843" stroke-width="2.5"/><path d="M62 34 C82 8, 112 10, 108 36 C104 56, 78 52, 62 38 Z" fill="url(#rb1)" stroke="#831843" stroke-width="2.5"/><path d="M54 40 L40 68 L52 62 L58 70 L62 42 Z" fill="#ec4899" stroke="#831843" stroke-width="2"/><path d="M66 40 L80 68 L68 62 L62 70 L58 42 Z" fill="#ec4899" stroke="#831843" stroke-width="2"/><circle cx="60" cy="36" r="10" fill="#fce7f3" stroke="#9d174d" stroke-width="2.5"/><circle cx="57" cy="33" r="3" fill="#fff" opacity=".8"/></svg>`,
    acc_tiara: `<svg viewBox="0 0 120 74"><defs><linearGradient id="tr1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fffbeb"/><stop offset="55%" stop-color="#fde047"/><stop offset="100%" stop-color="#d97706"/></linearGradient></defs><path d="M16 56 L26 24 L44 42 L60 10 L76 42 L94 24 L104 56 Q60 66 16 56 Z" fill="url(#tr1)" stroke="#92400e" stroke-width="2.5" stroke-linejoin="round"/><circle cx="60" cy="36" r="7" fill="#f472b6" stroke="#fff" stroke-width="2"/><circle cx="38" cy="46" r="4.5" fill="#bae6fd" stroke="#fff" stroke-width="1.5"/><circle cx="82" cy="46" r="4.5" fill="#bae6fd" stroke="#fff" stroke-width="1.5"/><circle cx="60" cy="10" r="4" fill="#fff"/><circle cx="26" cy="24" r="3" fill="#fff"/><circle cx="94" cy="24" r="3" fill="#fff"/></svg>`,
    acc_catears: `<svg viewBox="0 0 120 74"><path d="M16 64 L24 12 L52 44 Z" fill="#1e1b4b" stroke="#f9a8d4" stroke-width="3" stroke-linejoin="round"/><path d="M24 54 L28 24 L44 44 Z" fill="#f472b6"/><path d="M104 64 L96 12 L68 44 Z" fill="#1e1b4b" stroke="#f9a8d4" stroke-width="3" stroke-linejoin="round"/><path d="M96 54 L92 24 L76 44 Z" fill="#f472b6"/><path d="M16 64 Q60 50 104 64" fill="none" stroke="#f9a8d4" stroke-width="5" stroke-linecap="round"/><circle cx="60" cy="56" r="5" fill="#fde047" stroke="#92400e" stroke-width="1.5"/></svg>`,
    acc_halo: `<svg viewBox="0 0 120 74"><ellipse cx="60" cy="38" rx="46" ry="14" fill="none" stroke="#fde047" stroke-width="6" opacity=".45"/><ellipse cx="60" cy="38" rx="46" ry="14" fill="none" stroke="#fef9c3" stroke-width="3"/><polygon points="60,8 63,18 73,21 63,24 60,34 57,24 47,21 57,18" fill="#fff" stroke="#facc15" stroke-width="1.2"/><circle cx="20" cy="26" r="3" fill="#fbcfe8"/><circle cx="100" cy="26" r="3" fill="#bae6fd"/></svg>`,
    acc_beret: `<svg viewBox="0 0 120 74"><defs><linearGradient id="br1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fda4af"/><stop offset="100%" stop-color="#e11d48"/></linearGradient></defs><path d="M12 48 C14 14, 102 8, 108 42 C108 58, 22 64, 12 48 Z" fill="url(#br1)" stroke="#881337" stroke-width="2.5"/><path d="M56 14 L52 4 L60 12" fill="none" stroke="#881337" stroke-width="3" stroke-linecap="round"/><ellipse cx="38" cy="28" rx="14" ry="5" fill="#fff" opacity=".32" transform="rotate(-14 38 28)"/><circle cx="84" cy="40" r="6" fill="#fde047" stroke="#92400e" stroke-width="1.5"/></svg>`,
    acc_butterfly: `<svg viewBox="0 0 120 74"><g transform="translate(24 22) rotate(-14)"><path d="M22 18 C6 2, 0 14, 8 24 C0 32, 10 42, 22 26 Z" fill="#a5f3fc" stroke="#0e7490" stroke-width="2"/><path d="M22 18 C38 2, 44 14, 36 24 C44 32, 34 42, 22 26 Z" fill="#fbcfe8" stroke="#be185d" stroke-width="2"/><ellipse cx="22" cy="22" rx="2.5" ry="9" fill="#fde047"/></g><g transform="translate(66 28) rotate(16) scale(.75)"><path d="M22 18 C6 2, 0 14, 8 24 C0 32, 10 42, 22 26 Z" fill="#e9d5ff" stroke="#7e22ce" stroke-width="2"/><path d="M22 18 C38 2, 44 14, 36 24 C44 32, 34 42, 22 26 Z" fill="#fde68a" stroke="#b45309" stroke-width="2"/><ellipse cx="22" cy="22" rx="2.5" ry="9" fill="#fff"/></g></svg>`,
    acc_headphones: `<svg viewBox="0 0 120 74"><path d="M18 54 C18 8, 102 8, 102 54" fill="none" stroke="#e9d5ff" stroke-width="9" stroke-linecap="round"/><path d="M18 54 C18 8, 102 8, 102 54" fill="none" stroke="#a855f7" stroke-width="4" stroke-linecap="round"/><rect x="8" y="38" width="18" height="28" rx="9" fill="#f472b6" stroke="#fff" stroke-width="2.5"/><rect x="94" y="38" width="18" height="28" rx="9" fill="#38bdf8" stroke="#fff" stroke-width="2.5"/><polygon points="60,2 64,12 72,14 64,17 60,26 56,17 48,14 56,12" fill="#fde047"/></svg>`,
    prop_boba: `<svg viewBox="0 0 90 100"><rect x="46" y="6" width="8" height="44" rx="3" transform="rotate(12 46 6)" fill="#f472b6" stroke="#831843" stroke-width="2"/><path d="M22 36 L68 36 L61 88 Q45 96 29 88 Z" fill="#fce7f3" stroke="#9d174d" stroke-width="3"/><path d="M25 50 L65 50 L60 86 Q45 92 30 86 Z" fill="#f5d0fe" opacity=".88"/><ellipse cx="45" cy="36" rx="25" ry="7" fill="#fff1f2" stroke="#9d174d" stroke-width="2.5"/><circle cx="34" cy="78" r="4.5" fill="#451a03"/><circle cx="45" cy="81" r="4.5" fill="#451a03"/><circle cx="55" cy="77" r="4.5" fill="#451a03"/><circle cx="40" cy="69" r="4" fill="#451a03"/><circle cx="50" cy="67" r="4" fill="#451a03"/><path d="M36 58 Q45 64 54 58" fill="none" stroke="#9d174d" stroke-width="2" stroke-linecap="round"/></svg>`,
    prop_wand: `<svg viewBox="0 0 90 100"><line x1="22" y1="90" x2="62" y2="30" stroke="#fde047" stroke-width="7" stroke-linecap="round"/><line x1="22" y1="90" x2="62" y2="30" stroke="#f472b6" stroke-width="3" stroke-linecap="round"/><circle cx="62" cy="28" r="18" fill="#fbcfe8" stroke="#fde047" stroke-width="3"/><polygon points="62,10 66,22 79,28 66,34 62,46 58,34 45,28 58,22" fill="#fff" stroke="#ec4899" stroke-width="1.5"/><circle cx="30" cy="20" r="4" fill="#fef08a"/><circle cx="78" cy="54" r="3" fill="#bae6fd"/></svg>`,
    prop_plushie: `<svg viewBox="0 0 90 100"><circle cx="26" cy="28" r="11" fill="#d6a57c" stroke="#78350f" stroke-width="2.5"/><circle cx="64" cy="28" r="11" fill="#d6a57c" stroke="#78350f" stroke-width="2.5"/><ellipse cx="45" cy="72" rx="22" ry="20" fill="#d6a57c" stroke="#78350f" stroke-width="2.5"/><circle cx="45" cy="40" r="21" fill="#e6b892" stroke="#78350f" stroke-width="2.5"/><ellipse cx="45" cy="46" rx="9" ry="7" fill="#fef3c7"/><circle cx="37" cy="37" r="2.8" fill="#292524"/><circle cx="53" cy="37" r="2.8" fill="#292524"/><circle cx="45" cy="44" r="2.5" fill="#78350f"/><path d="M34 58 L45 64 L56 58" fill="none" stroke="#f472b6" stroke-width="5" stroke-linecap="round"/></svg>`,
    prop_polaroid: `<svg viewBox="0 0 90 100"><g transform="rotate(8 45 50)"><rect x="14" y="12" width="62" height="76" rx="5" fill="#fff" stroke="#f9a8d4" stroke-width="3"/><rect x="20" y="18" width="50" height="48" fill="#f5d0fe"/><path d="M45 34 C41 26, 30 28, 30 38 C30 47, 45 55, 45 55 C45 55, 60 47, 60 38 C60 28, 49 26, 45 34 Z" fill="#ec4899"/><circle cx="34" cy="28" r="3" fill="#fff"/></g></svg>`,
    prop_macaron: `<svg viewBox="0 0 90 100"><rect x="42" y="28" width="6" height="58" fill="#fde047" stroke="#92400e" stroke-width="1.5"/><ellipse cx="45" cy="86" rx="28" ry="7" fill="#fff" stroke="#f9a8d4" stroke-width="2.5"/><ellipse cx="45" cy="58" rx="24" ry="6" fill="#fff" stroke="#f9a8d4" stroke-width="2"/><ellipse cx="32" cy="50" rx="10" ry="7" fill="#f9a8d4" stroke="#9d174d" stroke-width="2"/><ellipse cx="58" cy="50" rx="10" ry="7" fill="#a5f3fc" stroke="#0e7490" stroke-width="2"/><ellipse cx="45" cy="76" rx="11" ry="7" fill="#fde68a" stroke="#b45309" stroke-width="2"/><ellipse cx="45" cy="34" rx="10" ry="7" fill="#e9d5ff" stroke="#7e22ce" stroke-width="2"/></svg>`,
    prop_neonheart: `<svg viewBox="0 0 90 100"><path d="M45 80 C45 80, 10 56, 10 34 C10 18, 25 12, 36 22 C41 26, 45 32, 45 32 C45 32, 49 26, 54 22 C65 12, 80 18, 80 34 C80 56, 45 80, 45 80 Z" fill="rgba(244,114,182,.25)" stroke="#f472b6" stroke-width="8" stroke-linejoin="round"/><path d="M45 80 C45 80, 10 56, 10 34 C10 18, 25 12, 36 22 C41 26, 45 32, 45 32 C45 32, 49 26, 54 22 C65 12, 80 18, 80 34 C80 56, 45 80, 45 80 Z" fill="none" stroke="#fff1f2" stroke-width="3" stroke-linejoin="round"/></svg>`,
    pet_crown: `<svg viewBox="0 0 64 42"><path d="M6 34 L12 10 L24 22 L32 4 L40 22 L52 10 L58 34 Z" fill="#fde047" stroke="#92400e" stroke-width="2.5" stroke-linejoin="round"/><circle cx="32" cy="24" r="4" fill="#f472b6"/></svg>`
  };

  let inited = false;
  let activeTab = 'nursery';
  let activeDressCat = 'hero';
  let lookbookFilter = 'all';
  let lookbookBoard = false;
  let lookbookCache = [];
  let runwayThemeIdx = 0;
  let runwayStars = 0;
  let lastRunwayScore = 0;
  let gachaLastItem = null;
  let quizState = null;
  let fxRaf = 0;
  let fxParts = [];
  let burstParts = [];
  let fxLastTs = 0;
  let bubbleTimer = 0;
  let localThemeOverride = false;

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function getCatalog() {
    return QF.STUDIO_CATALOG || { THEMES: [], BACKDROPS: [], HEADWEAR: [], EFFECTS: [], PROPS: [], RUNWAY_THEMES: [], STARTER_PETS: [] };
  }

  function defaultLocalStudio() {
    return {
      theme: loadSavedTheme() || 'storm',
      treats: 4,
      ribbons: 3,
      petBonds: { pet_cat: { lv: 1, xp: 0, happy: 100, lastFed: 0 } },
      unlockedAccessories: ['bg_sanctuary', 'bg_runway', 'acc_ribbon', 'fx_sparkles', 'prop_boba'],
      outfit: { heroId: 'lisa', skinId: '', petId: 'pet_cat', bgId: 'bg_sanctuary', headId: 'acc_ribbon', fxId: 'fx_sparkles', propId: 'prop_boba', pose: 'idle' },
      runwayRuns: 0,
      bestRunwayScore: 0,
      heartsReceived: 0,
      votedLooks: {}
    };
  }

  function loadLocalStudio() {
    try {
      const raw = window.localStorage && window.localStorage.getItem(LOCAL_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return Object.assign(defaultLocalStudio(), parsed);
      }
    } catch (_) {}
    return defaultLocalStudio();
  }

  function saveLocalStudio(st) {
    try {
      if (window.localStorage) window.localStorage.setItem(LOCAL_KEY, JSON.stringify(st));
    } catch (_) {}
  }

  function loadSavedTheme() {
    try {
      return (window.localStorage && window.localStorage.getItem(THEME_KEY)) || '';
    } catch (_) { return ''; }
  }

  function getStudio() {
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    if (acc && acc.studio && typeof acc.studio === 'object') return acc.studio;
    return loadLocalStudio();
  }

  function getPetStage(lv) {
    if (lv >= 6) return { label: `Lv.${lv} Royal`, pill: '👑 Mythic Royal' };
    if (lv >= 3) return { label: `Lv.${lv} Star`, pill: '✨ Sparkling Star' };
    return { label: `Lv.${lv} Baby`, pill: '🌱 Baby Sprout' };
  }

  function applyTheme(themeId, persist = true) {
    const valid = ['storm', 'sakura', 'starlight', 'cream'];
    const tid = valid.includes(themeId) ? themeId : 'storm';
    document.body.dataset.theme = tid;
    const tBtn = $('themeToggleBtn');
    const icons = { storm: '🌸', sakura: '✨', starlight: '🧋', cream: '⚔️' };
    if (tBtn) {
      tBtn.textContent = icons[tid] || '🌸';
      tBtn.title = `Theme: ${tid.toUpperCase()} (Tap to switch)`;
    }
    const sw = $('studioThemeSwatches');
    if (sw) sw.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.themeId === tid));
    if (persist) {
      localThemeOverride = true;
      try { if (window.localStorage) window.localStorage.setItem(THEME_KEY, tid); } catch (_) {}
      const loc = loadLocalStudio();
      loc.theme = tid;
      saveLocalStudio(loc);
      if (QF.Net && QF.Net.studioSave && QF.Net.isLoggedIn && QF.Net.isLoggedIn()) {
        QF.Net.studioSave({ theme: tid });
      }
    }
  }

  function cycleTheme() {
    const order = ['storm', 'sakura', 'starlight', 'cream'];
    const cur = document.body.dataset.theme || 'storm';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    if (QF.Audio && QF.Audio.blip) QF.Audio.blip();
    applyTheme(next, true);
  }

  function getTheme() {
    return document.body.dataset.theme || 'storm';
  }

  function saveOutfitPatch(patch) {
    const st = getStudio();
    st.outfit = Object.assign({}, st.outfit || {}, patch);
    saveLocalStudio(st);
    if (QF.Net && QF.Net.studioSave && QF.Net.isLoggedIn && QF.Net.isLoggedIn()) {
      QF.Net.studioSave({ outfit: st.outfit });
    }
    renderAll();
  }

  function getUnlockedSet(st) {
    const set = new Set(st.unlockedAccessories || []);
    ['bg_sanctuary', 'bg_runway', 'acc_none', 'acc_ribbon', 'fx_none', 'fx_sparkles', 'prop_none', 'prop_boba'].forEach(id => set.add(id));
    return set;
  }

  function getPetDef(petId) {
    const items = (QF.PROGRESSION && QF.PROGRESSION.SHOP_ITEMS) || [];
    return items.find(x => x.kind === 'pet' && x.id === petId) || items.find(x => x.id === 'pet_cat') || null;
  }

  function getFighterListSorted() {
    const list = (QF.FIGHTERS || []).slice();
    return list.sort((a, b) => {
      const ia = FEMALE_FIRST.indexOf(a.id);
      const ib = FEMALE_FIRST.indexOf(b.id);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.name.localeCompare(b.name);
    });
  }

  function showPetBubble(text) {
    const b = $('studioPetBubble');
    if (!b) return;
    b.textContent = text;
    b.classList.add('show');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => b.classList.remove('show'), 2200);
  }

  function triggerPetCheer(customMsg) {
    const st = getStudio();
    const pid = (st.outfit && st.outfit.petId) || 'pet_cat';
    const def = getPetDef(pid);
    const wrap = $('studioPetWrap');
    const img = $('studioPetImg');
    if (wrap) {
      wrap.classList.remove('bounce');
      void wrap.offsetWidth;
      wrap.classList.add('bounce');
    }
    if (img && def && def.sprites && def.sprites.cheer) {
      img.src = def.sprites.cheer;
      clearTimeout(img._idleT);
      img._idleT = setTimeout(() => {
        if (img && def && def.sprites) img.src = def.sprites.idle;
      }, 950);
    }
    const cheers = ['So proud of you!', 'Sparkling today!', 'Best partner ever!', (def && def.cheerQuote) || 'Yay!!'];
    showPetBubble(customMsg || cheers[Math.floor(Math.random() * cheers.length)]);
    spawnCanvasBurst('hearts', 14);
    if (QF.Audio && QF.Audio.correct) QF.Audio.correct(1);
  }

  function renderStage() {
    const st = getStudio();
    const cat = getCatalog();
    const o = st.outfit || {};
    const bgObj = cat.BACKDROPS.find(b => b.id === o.bgId) || cat.BACKDROPS[0];
    if ($('studioBgImg') && bgObj) $('studioBgImg').src = bgObj.img;
    if ($('studioStageBadge') && bgObj) $('studioStageBadge').textContent = `🌸 ${bgObj.name}`;

    const heroId = o.heroId || 'lisa';
    const skinId = o.skinId || '';
    const pose = o.pose || 'idle';
    if ($('studioMuseImg') && QF.Characters && QF.Characters.getSpriteUrl) {
      $('studioMuseImg').src = QF.Characters.getSpriteUrl(heroId, pose, pose === 'awakened', skinId || null);
    }
    if ($('studioHeadSvg')) $('studioHeadSvg').innerHTML = SVG_ART[o.headId] || '';
    if ($('studioPropSvg')) $('studioPropSvg').innerHTML = SVG_ART[o.propId] || '';

    const pid = o.petId || 'pet_cat';
    const pDef = getPetDef(pid);
    const bond = (st.petBonds && st.petBonds[pid]) || { lv: 1, xp: 0, happy: 100 };
    const lv = Math.max(1, Number(bond.lv) || 1);
    const pStage = getPetStage(lv);
    if ($('studioPetImg') && pDef && pDef.sprites) $('studioPetImg').src = pDef.sprites.idle;
    if ($('studioPetCrown')) $('studioPetCrown').innerHTML = lv >= 6 ? SVG_ART.pet_crown : '';
    if ($('studioPetLvBadge')) $('studioPetLvBadge').textContent = pStage.label;
  }

  function renderTopCurrencies() {
    const st = getStudio();
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    if ($('stTreatsNum')) $('stTreatsNum').textContent = String(Number(st.treats) || 0);
    if ($('stRibbonsNum')) $('stRibbonsNum').textContent = String(Number(st.ribbons) || 0);
    if ($('stCoinsNum')) $('stCoinsNum').textContent = String(acc ? (Number(acc.coins) || 0) : 0);
    const sw = $('studioThemeSwatches');
    if (sw) sw.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.themeId === getTheme()));
  }

  function renderNursery() {
    const st = getStudio();
    const cat = getCatalog();
    const pid = (st.outfit && st.outfit.petId) || 'pet_cat';
    const pDef = getPetDef(pid);
    const bond = (st.petBonds && st.petBonds[pid]) || { lv: 1, xp: 0, happy: 100 };
    const lv = Math.max(1, Number(bond.lv) || 1);
    const xp = Math.max(0, Number(bond.xp) || 0);
    const need = lv >= 10 ? 400 : lv * 40;
    const pStage = getPetStage(lv);
    if ($('stPetName')) $('stPetName').textContent = pDef ? pDef.name : 'Lucky Cat';
    if ($('stPetStageBadge')) $('stPetStageBadge').textContent = pStage.pill;
    if ($('stPetGimmick')) $('stPetGimmick').textContent = pDef ? (pDef.gimmickShort || pDef.desc) : '';
    if ($('stBondLvTxt')) $('stBondLvTxt').textContent = `Lv.${lv}`;
    if ($('stBondXpTxt')) $('stBondXpTxt').textContent = lv >= 10 ? 'MAX' : `${xp}/${need} XP`;
    if ($('stBondFill')) $('stBondFill').style.width = `${Math.max(4, Math.min(100, (xp / Math.max(1, need)) * 100))}%`;
    if ($('stFeedBtn')) $('stFeedBtn').disabled = (Number(st.treats) || 0) < 1;

    const grid = $('stPetGrid');
    if (grid) {
      grid.innerHTML = cat.STARTER_PETS.map(id => {
        const d = getPetDef(id);
        if (!d || !d.sprites) return '';
        const b = (st.petBonds && st.petBonds[id]) || { lv: 1 };
        return `<button type="button" class="st-pet-tile ${id === pid ? 'on' : ''}" data-spid="${id}">
          <img src="${d.sprites.idle}" alt="${esc(d.name)}">
          <b>${esc(d.name.replace(/^(Einstein |Lucky |Cyber )/, ''))}</b>
          <small>Lv.${b.lv || 1}</small>
        </button>`;
      }).join('');
      grid.querySelectorAll('.st-pet-tile').forEach(btn => {
        btn.addEventListener('click', () => {
          if (QF.Audio && QF.Audio.blip) QF.Audio.blip();
          saveOutfitPatch({ petId: btn.dataset.spid });
        });
      });
    }
  }

  function renderDressup() {
    const st = getStudio();
    const cat = getCatalog();
    const unlocked = getUnlockedSet(st);
    const o = st.outfit || {};
    const gachaTotal = 20;
    const gachaOwned = Array.from(unlocked).filter(id => !['bg_sanctuary', 'bg_runway', 'acc_none', 'acc_ribbon', 'fx_none', 'fx_sparkles', 'prop_none', 'prop_boba'].includes(id)).length;
    if ($('stGachaProg')) $('stGachaProg').textContent = `${Math.min(gachaTotal, gachaOwned)} / ${gachaTotal} Rare Items Unlocked`;
    if ($('stGachaRibbonBtn')) $('stGachaRibbonBtn').disabled = (Number(st.ribbons) || 0) < 3;
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    if ($('stGachaCoinBtn')) $('stGachaCoinBtn').disabled = !acc || (Number(acc.coins) || 0) < 80;

    const cats = $('stDressCats');
    if (cats) cats.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.dcat === activeDressCat));

    const grid = $('stDressGrid');
    if (!grid) return;
    if (activeDressCat === 'hero') {
      const fighters = getFighterListSorted();
      grid.innerHTML = fighters.map(f => {
        const thumb = QF.Characters && QF.Characters.getThumbUrl ? QF.Characters.getThumbUrl(f.sprites.idle) : f.sprites.idle;
        const on = o.heroId === f.id;
        return `<button type="button" class="st-dress-tile ${on ? 'on' : ''}" data-dhero="${f.id}">
          <img class="portrait" src="${thumb}" alt="${esc(f.name)}">
          <b>${esc(f.short || f.name)}</b>
          ${FEMALE_FIRST.includes(f.id) ? '<small>★ ICON</small>' : ''}
        </button>`;
      }).join('');
      grid.querySelectorAll('[data-dhero]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (QF.Audio && QF.Audio.blip) QF.Audio.blip();
          saveOutfitPatch({ heroId: btn.dataset.dhero, skinId: '' });
        });
      });
    } else if (activeDressCat === 'pose') {
      grid.innerHTML = POSES.map(p => `<button type="button" class="st-dress-tile ${o.pose === p.id ? 'on' : ''}" data-dpose="${p.id}">
        <span class="st-svg-prev" style="font-size:26px">💃</span>
        <b>${esc(p.name)}</b>
      </button>`).join('');
      grid.querySelectorAll('[data-dpose]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (QF.Audio && QF.Audio.blip) QF.Audio.blip();
          saveOutfitPatch({ pose: btn.dataset.dpose });
        });
      });
    } else {
      const map = { bg: [cat.BACKDROPS, 'bgId'], head: [cat.HEADWEAR, 'headId'], fx: [cat.EFFECTS, 'fxId'], prop: [cat.PROPS, 'propId'] };
      const [list, key] = map[activeDressCat] || [cat.HEADWEAR, 'headId'];
      grid.innerHTML = list.map(it => {
        const isOwned = Boolean(it.starter || unlocked.has(it.id));
        const isOn = o[key] === it.id;
        let vis = `<span class="st-svg-prev">${SVG_ART[it.id] || (activeDressCat === 'fx' ? '✨' : '—')}</span>`;
        if (activeDressCat === 'bg' && it.img) vis = `<img src="${it.img}" alt="${esc(it.name)}">`;
        else if (activeDressCat === 'fx') vis = `<span class="st-svg-prev" style="font-size:24px">${it.id === 'fx_sakura' ? '🌸' : it.id === 'fx_hearts' ? '💖' : it.id === 'fx_prism' ? '🌈' : it.id === 'fx_boba' ? '🧋' : it.id === 'fx_butterflies' ? '🦋' : it.id === 'fx_sparkles' ? '✨' : '○'}</span>`;
        return `<button type="button" class="st-dress-tile ${isOn ? 'on' : ''} ${isOwned ? '' : 'locked'}" data-did="${it.id}" data-owned="${isOwned ? 1 : 0}">
          ${vis}
          <b>${esc(it.name)}</b>
          <small>${isOwned ? (isOn ? 'EQUIPPED' : it.rarity || 'OWNED') : '🎁 GACHA'}</small>
        </button>`;
      }).join('');
      grid.querySelectorAll('[data-did]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (btn.dataset.owned !== '1') {
            showPetBubble('Spin Wish Gacha to unlock!');
            if (QF.Audio && QF.Audio.blip) QF.Audio.blip();
            return;
          }
          if (QF.Audio && QF.Audio.blip) QF.Audio.blip();
          const patch = {};
          patch[key] = btn.dataset.did;
          saveOutfitPatch(patch);
        });
      });
    }
  }

  function calcRunwayMatch() {
    const st = getStudio();
    const cat = getCatalog();
    const theme = cat.RUNWAY_THEMES[runwayThemeIdx % cat.RUNWAY_THEMES.length];
    const o = st.outfit || {};
    const equipped = [o.heroId, o.bgId, o.headId, o.fxId, o.propId];
    return theme.matchIds.filter(id => equipped.includes(id)).length;
  }

  function renderRunway() {
    const st = getStudio();
    const cat = getCatalog();
    const theme = cat.RUNWAY_THEMES[runwayThemeIdx % cat.RUNWAY_THEMES.length];
    const o = st.outfit || {};
    const pid = o.petId || 'pet_cat';
    const petLv = (st.petBonds && st.petBonds[pid] && Number(st.petBonds[pid].lv)) || 1;
    const matchCount = calcRunwayMatch();
    if ($('stRwTitle')) $('stRwTitle').textContent = `${theme.icon} ${theme.title}`;
    if ($('stRwHint')) $('stRwHint').textContent = theme.hint;
    if ($('stRwMatchNum')) $('stRwMatchNum').textContent = `${Math.min(3, matchCount)}/3`;
    if ($('stRwStarsNum')) $('stRwStarsNum').textContent = `${runwayStars}/5 ⭐`;
    if ($('stRwBondNum')) $('stRwBondNum').textContent = `Lv.${petLv}`;
  }

  function renderLookbook() {
    const grid = $('stLookbookGrid');
    if (!grid) return;
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    const myClass = acc ? (acc.className || QF.STATE.settings.studentClass || 'Junior 1A') : 'Junior 1A';
    const myName = acc ? String(acc.username || '').toLowerCase() : '';
    const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
    const st = getStudio();
    const voted = st.votedLooks || {};
    const cat = getCatalog();
    let list = lookbookCache.slice();
    if (lookbookFilter === 'mine') {
      list = list.filter(x => x && x.className === myClass);
    }
    if (!list.length) {
      grid.innerHTML = `<div style="grid-column:1/-1;padding:18px;text-align:center;color:#f9a8d4;font-size:12px;">No looks published yet! Complete a Runway Walk &amp; tap <b>PUBLISH TO LOOKBOOK</b> 💖</div>`;
      return;
    }
    grid.innerHTML = list.map(lk => {
      const o = lk.outfit || {};
      const bgObj = cat.BACKDROPS.find(b => b.id === o.bgId) || cat.BACKDROPS[0];
      const hUrl = QF.Characters && QF.Characters.getSpriteUrl ? QF.Characters.getSpriteUrl(o.heroId || 'lisa', o.pose || 'idle', o.pose === 'awakened', o.skinId || null) : 'assets/characters/lisa_idle.webp';
      const pDef = getPetDef(o.petId || 'pet_cat');
      const isMine = myName && String(lk.username || '').toLowerCase() === myName;
      const alreadyVoted = voted[lk.id] === today;
      return `<div class="st-look-card">
        <div class="st-look-stage">
          <img class="sl-bg" src="${bgObj.img}" alt="Stage">
          <img class="sl-hero" src="${hUrl}" alt="${esc(lk.username)}">
          ${pDef && pDef.sprites ? `<img class="sl-pet" src="${pDef.sprites.idle}" alt="Pet">` : ''}
          ${SVG_ART[o.headId] ? `<div class="sl-head">${SVG_ART[o.headId]}</div>` : ''}
        </div>
        <div class="st-look-info">
          <b>${esc(lk.username)}${lk.classNo ? ` #${esc(lk.classNo)}` : ''} <small style="color:#fde047">${esc(lk.className || '')}</small></b>
          <small>${esc(lk.themeTag || 'Free Style')} • "${esc(lk.caption || 'Starlight Look!')}"</small>
          <div class="st-look-foot">
            <span style="font-size:11px;font-weight:900;color:#fda4af">💖 ${Number(lk.hearts) || 0}</span>
            <button type="button" class="st-vote-btn ${(isMine || alreadyVoted) ? 'voted' : ''}" data-vlid="${esc(lk.id)}" ${(isMine || alreadyVoted) ? 'disabled' : ''}>${isMine ? 'YOUR LOOK' : (alreadyVoted ? '✓ VOTED' : '💖 SEND STAR')}</button>
          </div>
        </div>
      </div>`;
    }).join('');
    grid.querySelectorAll('[data-vlid]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        if (QF.Net && QF.Net.studioVoteLook) QF.Net.studioVoteLook(btn.dataset.vlid);
      });
    });
  }

  function renderAll() {
    renderTopCurrencies();
    renderStage();
    renderNursery();
    renderDressup();
    renderRunway();
    renderLookbook();
  }

  // ===== Studio Cozy 5-Question Grammar Quiz =====
  function pickQuizQuestions(count = 5) {
    let pool = [];
    try {
      if (QF.getSelectedDeck) {
        const sel = QF.getSelectedDeck(QF.STATE.settings);
        if (sel && Array.isArray(sel.questions)) pool = sel.questions.slice();
      }
    } catch (_) {}
    if (!pool.length && QF.topics && QF.topics[0]) pool = QF.topics[0].questions.slice();
    const out = [];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    for (let i = 0; i < Math.min(count, pool.length); i++) out.push(pool[i]);
    return out;
  }

  function startStudioQuiz(isRunway) {
    const qs = pickQuizQuestions(5);
    if (!qs.length) return;
    quizState = { isRunway: Boolean(isRunway), qs, idx: 0, correct: 0, locked: false };
    $('studioQuizOv')?.classList.add('show');
    renderQuizStep();
  }

  function renderQuizStep() {
    if (!quizState) return;
    const q = quizState.qs[quizState.idx];
    if (!q) return;
    if ($('stQBadge')) $('stQBadge').textContent = quizState.isRunway ? '✨ RUNWAY STYLE QUIZ' : '🧋 GRAMMAR TREATS';
    if ($('stQProg')) $('stQProg').textContent = `${quizState.idx + 1} / ${quizState.qs.length}`;
    if ($('stQStars')) $('stQStars').textContent = '⭐'.repeat(quizState.correct) + '☆'.repeat(Math.max(0, quizState.qs.length - quizState.correct));
    if ($('stQPrompt')) $('stQPrompt').textContent = q.question || q.prompt || 'Choose the best English answer:';
    if ($('stQFeedback')) $('stQFeedback').textContent = '';
    const box = $('stQChoices');
    if (box) {
      box.innerHTML = (q.choices || []).map((c, i) => `<button type="button" class="st-q-btn" data-sqidx="${i}">${String.fromCharCode(65 + i)}. ${esc(c)}</button>`).join('');
      box.querySelectorAll('.st-q-btn').forEach(btn => {
        btn.addEventListener('click', () => handleQuizAnswer(Number(btn.dataset.sqidx)));
      });
    }
  }

  function handleQuizAnswer(chosen) {
    if (!quizState || quizState.locked) return;
    quizState.locked = true;
    const q = quizState.qs[quizState.idx];
    const ok = chosen === Number(q.answer);
    if (ok) {
      quizState.correct += 1;
      if (QF.Audio && QF.Audio.correct) QF.Audio.correct(1);
    } else if (QF.Audio && QF.Audio.wrong) {
      QF.Audio.wrong();
    }
    const btns = document.querySelectorAll('#stQChoices .st-q-btn');
    btns.forEach((b, i) => {
      if (i === Number(q.answer)) b.classList.add('ok');
      else if (i === chosen && !ok) b.classList.add('bad');
    });
    if ($('stQFeedback')) {
      $('stQFeedback').textContent = ok
        ? '✨ Sparkling right! +1 Treat!'
        : `Nice try! Answer: "${q.choices[q.answer]}"`;
    }
    if ($('stQStars')) $('stQStars').textContent = '⭐'.repeat(quizState.correct) + '☆'.repeat(Math.max(0, quizState.qs.length - quizState.correct));
    setTimeout(() => {
      if (!quizState) return;
      quizState.idx += 1;
      quizState.locked = false;
      if (quizState.idx >= quizState.qs.length) finishStudioQuiz();
      else renderQuizStep();
    }, 680);
  }

  function finishStudioQuiz() {
    const done = quizState;
    quizState = null;
    $('studioQuizOv')?.classList.remove('show');
    if (!done) return;
    const total = done.qs.length;
    const correct = done.correct;
    const acc = Math.round((correct / Math.max(1, total)) * 100);
    if (done.isRunway) runwayStars = correct;

    const st = getStudio();
    if (!QF.Net || !QF.Net.isLoggedIn || !QF.Net.isLoggedIn()) {
      st.treats = (Number(st.treats) || 0) + Math.max(1, correct);
      st.ribbons = (Number(st.ribbons) || 0) + (acc >= 80 ? 2 : 1);
      saveLocalStudio(st);
      triggerPetCheer(`+${Math.max(1, correct)} Treats!`);
      renderAll();
      return;
    }
    QF.Net.studioQuizComplete({ total, correct, isRunway: done.isRunway, runwayScore: done.isRunway ? calcRunwayScorePreview(correct) : 0 });
    triggerPetCheer(done.isRunway ? `${correct}/5 Stars! Walk!` : `+${Math.max(1, correct)} Treats!`);
    if ($('stRwNote') && done.isRunway) {
      $('stRwNote').textContent = `⭐ Charged ${correct}/5 Grammar Stars! Now tap WALK THE RUNWAY!`;
    }
  }

  function calcRunwayScorePreview(stars) {
    const st = getStudio();
    const pid = (st.outfit && st.outfit.petId) || 'pet_cat';
    const petLv = (st.petBonds && st.petBonds[pid] && Number(st.petBonds[pid].lv)) || 1;
    const match = Math.min(3, calcRunwayMatch());
    return match * 90 + stars * 110 + petLv * 18;
  }

  function walkRunway() {
    const card = $('studioStageCard');
    const res = $('studioRunwayResult');
    if (card) {
      card.classList.remove('runway-active');
      void card.offsetWidth;
      card.classList.add('runway-active');
    }
    spawnCanvasBurst('hearts', 24);
    spawnCanvasBurst('sparkles', 28);
    if (QF.Audio && QF.Audio.win) QF.Audio.win();

    const score = calcRunwayScorePreview(runwayStars);
    lastRunwayScore = score;
    const rank = score >= 680 ? 'SSS ICONIC!' : (score >= 500 ? 'SS STAR!' : (score >= 320 ? 'S GLOW!' : 'A CUTE!'));
    if (res) {
      res.style.display = '';
      res.innerHTML = `<b>${rank} (${score} PTS)</b><small>Theme ${Math.min(3, calcRunwayMatch())}/3 • Grammar ${runwayStars}/5 ⭐</small>`;
      clearTimeout(res._t);
      res._t = setTimeout(() => { res.style.display = 'none'; }, 3800);
    }
    if ($('stRwNote')) {
      $('stRwNote').textContent = `✨ ${rank} (${score} PTS)! Publish your look to the Class Lookbook!`;
    }
    // Award Class Cup leaderboard points too!
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    if (acc && !acc.isGuest && QF.Net && QF.Net.submitScore && runwayStars > 0) {
      QF.Net.submitScore({
        name: acc.username,
        classNo: acc.classNo || '',
        className: acc.className || 'Junior 1A',
        streamClass: acc.streamClass || 'J1 Class 1',
        fighterId: (getStudio().outfit && getStudio().outfit.heroId) || 'lisa',
        fighterShort: ((QF.FIGHTERS || []).find(f => f.id === ((getStudio().outfit && getStudio().outfit.heroId) || 'lisa')) || {}).short || 'LISA',
        points: Math.min(200, Math.round(score / 4)),
        wins: runwayStars >= 3 ? 1 : 0,
        bossCleared: 0,
        correct: runwayStars,
        total: 5,
        bestCombo: runwayStars
      });
    }
  }

  // ===== 60 FPS Ambient Stage Particle Engine =====
  function spawnCanvasBurst(kind, count) {
    const cvs = $('studioFxCanvas');
    if (!cvs) return;
    const w = cvs.width || 640;
    const h = cvs.height || 400;
    for (let i = 0; i < count; i++) {
      burstParts.push({
        x: w * 0.5 + (Math.random() - 0.5) * w * 0.45,
        y: h * 0.65 + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 140,
        vy: -70 - Math.random() * 140,
        size: 6 + Math.random() * 8,
        life: 0,
        max: 1.0 + Math.random() * 0.7,
        kind,
        rot: Math.random() * Math.PI * 2
      });
    }
  }

  function stepFx(ts) {
    if (QF.STATE.screen !== 'studio') { fxRaf = 0; return; }
    const cvs = $('studioFxCanvas');
    if (!cvs) { fxRaf = 0; return; }
    const rect = cvs.getBoundingClientRect();
    const w = Math.max(100, Math.round(rect.width));
    const h = Math.max(100, Math.round(rect.height));
    if (cvs.width !== w || cvs.height !== h) { cvs.width = w; cvs.height = h; }
    const c = cvs.getContext('2d');
    const dt = Math.min(0.05, Math.max(0.008, (ts - (fxLastTs || ts)) / 1000));
    fxLastTs = ts;
    c.clearRect(0, 0, w, h);

    const fxId = (getStudio().outfit && getStudio().outfit.fxId) || 'fx_sparkles';
    if (fxId !== 'fx_none' && fxParts.length < 28 && Math.random() < 0.35) {
      fxParts.push({
        x: Math.random() * w,
        y: fxId === 'fx_boba' || fxId === 'fx_hearts' ? h + 12 : -12,
        vx: (Math.random() - 0.5) * 32,
        vy: fxId === 'fx_boba' || fxId === 'fx_hearts' ? (-35 - Math.random() * 45) : (28 + Math.random() * 42),
        size: 5 + Math.random() * 7,
        rot: Math.random() * 6.28,
        vrot: (Math.random() - 0.5) * 2.2,
        hue: Math.floor(Math.random() * 360)
      });
    }
    const drawShape = (p, kind) => {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rot || 0);
      if (kind === 'fx_sakura') {
        c.fillStyle = 'rgba(251, 207, 232, 0.88)';
        c.beginPath(); c.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, 6.28); c.fill();
      } else if (kind === 'fx_hearts' || kind === 'hearts') {
        c.fillStyle = 'rgba(244, 114, 182, 0.9)';
        const s = p.size * 0.6;
        c.beginPath(); c.moveTo(0, s); c.bezierCurveTo(-s * 1.4, -s * 0.2, -s * 0.6, -s * 1.4, 0, -s * 0.4); c.bezierCurveTo(s * 0.6, -s * 1.4, s * 1.4, -s * 0.2, 0, s); c.fill();
      } else if (kind === 'fx_boba') {
        c.fillStyle = 'rgba(253, 230, 138, 0.72)';
        c.strokeStyle = 'rgba(244, 114, 182, 0.6)';
        c.beginPath(); c.arc(0, 0, p.size * 0.65, 0, 6.28); c.fill(); c.stroke();
      } else if (kind === 'fx_butterflies') {
        c.fillStyle = 'rgba(253, 224, 71, 0.86)';
        c.beginPath(); c.ellipse(-p.size * 0.45, 0, p.size * 0.55, p.size * 0.3, -0.3, 0, 6.28); c.ellipse(p.size * 0.45, 0, p.size * 0.55, p.size * 0.3, 0.3, 0, 6.28); c.fill();
      } else if (kind === 'fx_prism') {
        c.fillStyle = `hsla(${p.hue}, 92%, 78%, 0.78)`;
        c.fillRect(-p.size * 0.4, -p.size * 1.6, p.size * 0.8, p.size * 3.2);
      } else {
        c.fillStyle = 'rgba(254, 240, 138, 0.92)';
        const s = p.size * 0.9;
        c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.28, -s * 0.28); c.lineTo(s, 0); c.lineTo(s * 0.28, s * 0.28); c.lineTo(0, s); c.lineTo(-s * 0.28, s * 0.28); c.lineTo(-s, 0); c.lineTo(-s * 0.28, -s * 0.28); c.closePath(); c.fill();
      }
      c.restore();
    };

    for (let i = fxParts.length - 1; i >= 0; i--) {
      const p = fxParts[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vrot * dt;
      if (p.y > h + 24 || p.y < -24 || p.x < -24 || p.x > w + 24) { fxParts.splice(i, 1); continue; }
      drawShape(p, fxId);
    }
    for (let i = burstParts.length - 1; i >= 0; i--) {
      const p = burstParts[i];
      p.life += dt;
      if (p.life >= p.max) { burstParts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt;
      c.globalAlpha = 1 - p.life / p.max;
      drawShape(p, p.kind);
      c.globalAlpha = 1;
    }
    fxRaf = requestAnimationFrame(stepFx);
  }

  function startFx() {
    if (!fxRaf) fxRaf = requestAnimationFrame(stepFx);
  }

  function stopFx() {
    if (fxRaf) { cancelAnimationFrame(fxRaf); fxRaf = 0; }
  }

  function open() {
    renderAll();
    startFx();
    if (QF.Net && QF.Net.studioGetLookbook) QF.Net.studioGetLookbook();
  }

  function close() {
    stopFx();
    $('studioQuizOv')?.classList.remove('show');
    $('studioGachaOv')?.classList.remove('show');
  }

  function bindEvents() {
    const sw = $('studioThemeSwatches');
    if (sw) sw.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      if (QF.Audio && QF.Audio.blip) QF.Audio.blip();
      applyTheme(b.dataset.themeId, true);
    }));

    const tabs = $('studioTabs');
    if (tabs) tabs.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      activeTab = b.dataset.sttab || 'nursery';
      tabs.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      $('stPaneNursery')?.classList.toggle('active', activeTab === 'nursery');
      $('stPaneDressup')?.classList.toggle('active', activeTab === 'dressup');
      $('stPaneRunway')?.classList.toggle('active', activeTab === 'runway');
      $('stPaneLookbook')?.classList.toggle('active', activeTab === 'lookbook');
      if (activeTab === 'lookbook' && QF.Net && QF.Net.studioGetLookbook) QF.Net.studioGetLookbook();
      renderAll();
    }));

    const dCats = $('stDressCats');
    if (dCats) dCats.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      activeDressCat = b.dataset.dcat || 'hero';
      renderDressup();
    }));

    $('studioPetWrap')?.addEventListener('click', () => triggerPetCheer());
    $('stCheerBtn')?.addEventListener('click', () => triggerPetCheer());
    $('stFeedBtn')?.addEventListener('click', () => {
      const st = getStudio();
      const pid = (st.outfit && st.outfit.petId) || 'pet_cat';
      if ((Number(st.treats) || 0) < 1) { showPetBubble('Quiz for Treats!'); return; }
      if (QF.Net && QF.Net.isLoggedIn && QF.Net.isLoggedIn()) {
        QF.Net.studioFeedPet(pid);
      } else {
        st.treats = Math.max(0, st.treats - 1);
        if (!st.petBonds[pid]) st.petBonds[pid] = { lv: 1, xp: 0, happy: 100 };
        st.petBonds[pid].xp += 25;
        while (st.petBonds[pid].lv < 10 && st.petBonds[pid].xp >= st.petBonds[pid].lv * 40) {
          st.petBonds[pid].xp -= st.petBonds[pid].lv * 40;
          st.petBonds[pid].lv += 1;
        }
        saveLocalStudio(st);
        triggerPetCheer('Yummy! +25 Bond!');
        renderAll();
      }
    });
    $('stQuizBtn')?.addEventListener('click', () => startStudioQuiz(false));
    $('stRwQuizBtn')?.addEventListener('click', () => startStudioQuiz(true));
    $('stQCloseBtn')?.addEventListener('click', () => { quizState = null; $('studioQuizOv')?.classList.remove('show'); });
    $('stRwRollBtn')?.addEventListener('click', () => {
      runwayThemeIdx = (runwayThemeIdx + 1) % getCatalog().RUNWAY_THEMES.length;
      if (QF.Audio && QF.Audio.blip) QF.Audio.blip();
      renderRunway();
    });
    $('stRwWalkBtn')?.addEventListener('click', () => walkRunway());
    $('stPublishBtn')?.addEventListener('click', () => {
      const cat = getCatalog();
      const theme = cat.RUNWAY_THEMES[runwayThemeIdx % cat.RUNWAY_THEMES.length];
      const cap = ($('stLookCaption')?.value || '').trim();
      if (!QF.Net || !QF.Net.studioPublishLook || !QF.Net.isLoggedIn || !QF.Net.isLoggedIn()) {
        if ($('stRwNote')) $('stRwNote').textContent = 'Log in with your Student Account to publish!';
        return;
      }
      QF.Net.studioPublishLook({ caption: cap, themeTag: `${theme.icon} ${theme.title}`, score: lastRunwayScore || calcRunwayScorePreview(runwayStars) });
      if ($('stRwNote')) $('stRwNote').textContent = '💖 Published! Check the LOOKBOOK tab!';
      spawnCanvasBurst('hearts', 18);
    });

    const spinGacha = useCoins => {
      if (QF.Net && QF.Net.isLoggedIn && QF.Net.isLoggedIn()) {
        QF.Net.studioGacha(useCoins);
      } else {
        showPetBubble('Log in to open Wishes!');
      }
    };
    $('stGachaRibbonBtn')?.addEventListener('click', () => spinGacha(false));
    $('stGachaCoinBtn')?.addEventListener('click', () => spinGacha(true));
    $('stGachaCloseBtn')?.addEventListener('click', () => $('studioGachaOv')?.classList.remove('show'));
    $('stGachaEquipBtn')?.addEventListener('click', () => {
      if (gachaLastItem) {
        const keyMap = { bg: 'bgId', head: 'headId', fx: 'fxId', prop: 'propId' };
        const patch = {};
        if (keyMap[gachaLastItem.kind]) patch[keyMap[gachaLastItem.kind]] = gachaLastItem.id;
        saveOutfitPatch(patch);
      }
      $('studioGachaOv')?.classList.remove('show');
    });

    const lbSeg = $('stLbFilterSeg');
    if (lbSeg) lbSeg.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      lookbookFilter = b.dataset.lbf || 'all';
      lbSeg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      renderLookbook();
    }));
    $('stLbBoardBtn')?.addEventListener('click', () => {
      lookbookBoard = !lookbookBoard;
      $('studio')?.classList.toggle('lookbook-board-mode', lookbookBoard);
      if ($('stLbBoardBtn')) $('stLbBoardBtn').textContent = lookbookBoard ? '← SPLIT VIEW' : '📺 SHOWCASE';
    });
    $('stLbRefreshBtn')?.addEventListener('click', () => {
      if (QF.Net && QF.Net.studioGetLookbook) QF.Net.studioGetLookbook();
    });

    if (QF.Net && QF.Net.onEvent) {
      QF.Net.onEvent(evt => {
        if (!evt) return;
        if (evt.t === 'account_state' && evt.account && evt.account.studio) {
          if (!localThemeOverride && evt.account.studio.theme && !loadSavedTheme()) {
            applyTheme(evt.account.studio.theme, false);
          }
          if (QF.STATE.screen === 'studio') renderAll();
        } else if (evt.t === 'studio_pet_fed') {
          triggerPetCheer(evt.leveledUp ? `LEVEL UP! Lv.${evt.bond.lv}!` : 'Yummy! +25 Bond!');
          renderAll();
        } else if (evt.t === 'studio_gacha_result' && evt.item) {
          gachaLastItem = evt.item;
          const cat = getCatalog();
          if ($('stGachaRarity')) $('stGachaRarity').textContent = evt.item.rarity || 'RARE';
          if ($('stGachaName')) $('stGachaName').textContent = evt.item.name;
          if ($('stGachaSub')) $('stGachaSub').textContent = evt.duplicateBonus ? 'Collection complete! +1 Ribbon & +25 Pet Bond!' : 'New Starlight Accessory Unlocked!';
          const vis = $('stGachaVisual');
          if (vis) {
            if (evt.item.kind === 'bg') {
              const bObj = cat.BACKDROPS.find(b => b.id === evt.item.id);
              vis.innerHTML = bObj ? `<img src="${bObj.img}" alt="${esc(evt.item.name)}">` : '🌈';
            } else {
              vis.innerHTML = SVG_ART[evt.item.id] || '<span style="font-size:64px">✨</span>';
            }
          }
          $('studioGachaOv')?.classList.add('show');
          spawnCanvasBurst('sparkles', 28);
          if (QF.Audio && QF.Audio.win) QF.Audio.win();
          renderAll();
        } else if (evt.t === 'studio_lookbook') {
          lookbookCache = Array.isArray(evt.looks) ? evt.looks : [];
          renderLookbook();
        } else if (evt.t === 'studio_quiz_reward') {
          renderTopCurrencies();
          if (QF.Audio && QF.Audio.readyChime) QF.Audio.readyChime(true);
          if ($('stRwNote') && evt.isRunway) {
            $('stRwNote').textContent = `Earned +${evt.treatsGain} Treats, +${evt.ribbonsGain} Ribbons & +${evt.coinsGain} Coins!`;
          }
        }
      });
    }
  }

  function init() {
    if (inited) return;
    inited = true;
    const saved = loadSavedTheme();
    applyTheme(saved || 'storm', false);
    bindEvents();
  }

  return {
    init,
    open,
    close,
    applyTheme,
    cycleTheme,
    getTheme,
    refresh: renderAll,
    getStudio
  };
})();
