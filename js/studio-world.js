// Starlight Boutique — Standalone Fashion, Pet Nursery, Runway & Lookbook App (100% OFFLINE_SAFE)
(() => {
  const QF = window.QF = window.QF || {};
  const LOCAL_KEY = 'sb_boutique_local_v1';
  const THEME_KEY = 'sb_boutique_theme_v1';

  // Crisp glossy SVG accessories & props (zero bare emojis, zero xmlns)
  const SVG_ART = {
    acc_ribbon: `<svg viewBox="0 0 120 74"><defs><linearGradient id="srb1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fbcfe8"/><stop offset="55%" stop-color="#f472b6"/><stop offset="100%" stop-color="#be185d"/></linearGradient></defs><path d="M58 34 C38 8, 8 10, 12 36 C16 56, 42 52, 58 38 Z" fill="url(#srb1)" stroke="#831843" stroke-width="2.5"/><path d="M62 34 C82 8, 112 10, 108 36 C104 56, 78 52, 62 38 Z" fill="url(#srb1)" stroke="#831843" stroke-width="2.5"/><path d="M54 40 L40 68 L52 62 L58 70 L62 42 Z" fill="#ec4899" stroke="#831843" stroke-width="2"/><path d="M66 40 L80 68 L68 62 L62 70 L58 42 Z" fill="#ec4899" stroke="#831843" stroke-width="2"/><circle cx="60" cy="36" r="10" fill="#fce7f3" stroke="#9d174d" stroke-width="2.5"/><circle cx="57" cy="33" r="3" fill="#fff" opacity=".8"/></svg>`,
    acc_tiara: `<svg viewBox="0 0 120 74"><defs><linearGradient id="str1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fffbeb"/><stop offset="55%" stop-color="#fde047"/><stop offset="100%" stop-color="#d97706"/></linearGradient></defs><path d="M16 56 L26 24 L44 42 L60 10 L76 42 L94 24 L104 56 Q60 66 16 56 Z" fill="url(#str1)" stroke="#92400e" stroke-width="2.5" stroke-linejoin="round"/><circle cx="60" cy="36" r="7" fill="#f472b6" stroke="#fff" stroke-width="2"/><circle cx="38" cy="46" r="4.5" fill="#bae6fd" stroke="#fff" stroke-width="1.5"/><circle cx="82" cy="46" r="4.5" fill="#bae6fd" stroke="#fff" stroke-width="1.5"/><circle cx="60" cy="10" r="4" fill="#fff"/></svg>`,
    acc_catears: `<svg viewBox="0 0 120 74"><path d="M16 64 L24 12 L52 44 Z" fill="#4c1d95" stroke="#f9a8d4" stroke-width="3" stroke-linejoin="round"/><path d="M24 54 L28 24 L44 44 Z" fill="#f472b6"/><path d="M104 64 L96 12 L68 44 Z" fill="#4c1d95" stroke="#f9a8d4" stroke-width="3" stroke-linejoin="round"/><path d="M96 54 L92 24 L76 44 Z" fill="#f472b6"/><path d="M16 64 Q60 50 104 64" fill="none" stroke="#f9a8d4" stroke-width="5" stroke-linecap="round"/><circle cx="60" cy="56" r="5" fill="#fde047" stroke="#92400e" stroke-width="1.5"/></svg>`,
    acc_halo: `<svg viewBox="0 0 120 74"><ellipse cx="60" cy="38" rx="46" ry="14" fill="none" stroke="#fde047" stroke-width="6" opacity=".45"/><ellipse cx="60" cy="38" rx="46" ry="14" fill="none" stroke="#fef9c3" stroke-width="3"/><polygon points="60,8 63,18 73,21 63,24 60,34 57,24 47,21 57,18" fill="#fff" stroke="#facc15" stroke-width="1.2"/></svg>`,
    acc_beret: `<svg viewBox="0 0 120 74"><defs><linearGradient id="sbr1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fda4af"/><stop offset="100%" stop-color="#e11d48"/></linearGradient></defs><path d="M12 48 C14 14, 102 8, 108 42 C108 58, 22 64, 12 48 Z" fill="url(#sbr1)" stroke="#881337" stroke-width="2.5"/><path d="M56 14 L52 4 L60 12" fill="none" stroke="#881337" stroke-width="3" stroke-linecap="round"/><circle cx="84" cy="40" r="6" fill="#fde047" stroke="#92400e" stroke-width="1.5"/></svg>`,
    acc_butterfly: `<svg viewBox="0 0 120 74"><g transform="translate(24 22) rotate(-14)"><path d="M22 18 C6 2, 0 14, 8 24 C0 32, 10 42, 22 26 Z" fill="#a5f3fc" stroke="#0e7490" stroke-width="2"/><path d="M22 18 C38 2, 44 14, 36 24 C44 32, 34 42, 22 26 Z" fill="#fbcfe8" stroke="#be185d" stroke-width="2"/><ellipse cx="22" cy="22" rx="2.5" ry="9" fill="#fde047"/></g><g transform="translate(66 28) rotate(16) scale(.75)"><path d="M22 18 C6 2, 0 14, 8 24 C0 32, 10 42, 22 26 Z" fill="#e9d5ff" stroke="#7e22ce" stroke-width="2"/><path d="M22 18 C38 2, 44 14, 36 24 C44 32, 34 42, 22 26 Z" fill="#fde68a" stroke="#b45309" stroke-width="2"/></g></svg>`,
    acc_headphones: `<svg viewBox="0 0 120 74"><path d="M18 54 C18 8, 102 8, 102 54" fill="none" stroke="#e9d5ff" stroke-width="9" stroke-linecap="round"/><path d="M18 54 C18 8, 102 8, 102 54" fill="none" stroke="#a855f7" stroke-width="4" stroke-linecap="round"/><rect x="8" y="38" width="18" height="28" rx="9" fill="#f472b6" stroke="#fff" stroke-width="2.5"/><rect x="94" y="38" width="18" height="28" rx="9" fill="#38bdf8" stroke="#fff" stroke-width="2.5"/></svg>`,
    prop_boba: `<svg viewBox="0 0 90 100"><rect x="46" y="6" width="8" height="44" rx="3" transform="rotate(12 46 6)" fill="#f472b6" stroke="#831843" stroke-width="2"/><path d="M22 36 L68 36 L61 88 Q45 96 29 88 Z" fill="#fce7f3" stroke="#9d174d" stroke-width="3"/><path d="M25 50 L65 50 L60 86 Q45 92 30 86 Z" fill="#f5d0fe" opacity=".88"/><ellipse cx="45" cy="36" rx="25" ry="7" fill="#fff1f2" stroke="#9d174d" stroke-width="2.5"/><circle cx="34" cy="78" r="4.5" fill="#451a03"/><circle cx="45" cy="81" r="4.5" fill="#451a03"/><circle cx="55" cy="77" r="4.5" fill="#451a03"/><circle cx="40" cy="69" r="4" fill="#451a03"/><circle cx="50" cy="67" r="4" fill="#451a03"/></svg>`,
    prop_wand: `<svg viewBox="0 0 90 100"><line x1="22" y1="90" x2="62" y2="30" stroke="#fde047" stroke-width="7" stroke-linecap="round"/><line x1="22" y1="90" x2="62" y2="30" stroke="#f472b6" stroke-width="3" stroke-linecap="round"/><circle cx="62" cy="28" r="18" fill="#fbcfe8" stroke="#fde047" stroke-width="3"/><polygon points="62,10 66,22 79,28 66,34 62,46 58,34 45,28 58,22" fill="#fff" stroke="#ec4899" stroke-width="1.5"/></svg>`,
    prop_plushie: `<svg viewBox="0 0 90 100"><circle cx="26" cy="28" r="11" fill="#d6a57c" stroke="#78350f" stroke-width="2.5"/><circle cx="64" cy="28" r="11" fill="#d6a57c" stroke="#78350f" stroke-width="2.5"/><ellipse cx="45" cy="72" rx="22" ry="20" fill="#d6a57c" stroke="#78350f" stroke-width="2.5"/><circle cx="45" cy="40" r="21" fill="#e6b892" stroke="#78350f" stroke-width="2.5"/><ellipse cx="45" cy="46" rx="9" ry="7" fill="#fef3c7"/><circle cx="37" cy="37" r="2.8" fill="#292524"/><circle cx="53" cy="37" r="2.8" fill="#292524"/><path d="M34 58 L45 64 L56 58" fill="none" stroke="#f472b6" stroke-width="5" stroke-linecap="round"/></svg>`,
    prop_polaroid: `<svg viewBox="0 0 90 100"><g transform="rotate(8 45 50)"><rect x="14" y="12" width="62" height="76" rx="5" fill="#fff" stroke="#f9a8d4" stroke-width="3"/><rect x="20" y="18" width="50" height="48" fill="#f5d0fe"/><path d="M45 34 C41 26, 30 28, 30 38 C30 47, 45 55, 45 55 C45 55, 60 47, 60 38 C60 28, 49 26, 45 34 Z" fill="#ec4899"/></g></svg>`,
    prop_macaron: `<svg viewBox="0 0 90 100"><rect x="42" y="28" width="6" height="58" fill="#fde047" stroke="#92400e" stroke-width="1.5"/><ellipse cx="45" cy="86" rx="28" ry="7" fill="#fff" stroke="#f9a8d4" stroke-width="2.5"/><ellipse cx="45" cy="58" rx="24" ry="6" fill="#fff" stroke="#f9a8d4" stroke-width="2"/><ellipse cx="32" cy="50" rx="10" ry="7" fill="#f9a8d4" stroke="#9d174d" stroke-width="2"/><ellipse cx="58" cy="50" rx="10" ry="7" fill="#a5f3fc" stroke="#0e7490" stroke-width="2"/><ellipse cx="45" cy="76" rx="11" ry="7" fill="#fde68a" stroke="#b45309" stroke-width="2"/><ellipse cx="45" cy="34" rx="10" ry="7" fill="#e9d5ff" stroke="#7e22ce" stroke-width="2"/></svg>`,
    pet_crown: `<svg viewBox="0 0 64 42"><path d="M6 34 L12 10 L24 22 L32 4 L40 22 L52 10 L58 34 Z" fill="#fde047" stroke="#92400e" stroke-width="2.5" stroke-linejoin="round"/><circle cx="32" cy="24" r="4" fill="#f472b6"/></svg>`
  };

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cat = () => QF.STUDIO_CATALOG;
  const SFX = (n) => QF.StudioAudio && QF.StudioAudio.play && QF.StudioAudio.play(n);

  let activeTab = 'nursery';
  let dressCat = 'muse';
  let lbFilter = 'all';
  let boardMode = false;
  let lookbookCache = [];
  let rwThemeIdx = 0;
  let rwStars = 0;
  let lastRwScore = 0;
  let gachaItem = null;
  let quizState = null;
  let fxParts = [];
  let burstParts = [];
  let fxLastTs = 0;
  let bubbleT = 0;

  function loadLocal() {
    try {
      const r = localStorage.getItem(LOCAL_KEY);
      if (r) return JSON.parse(r);
    } catch (_) {}
    return {
      theme: 'sakura', treats: 4, ribbons: 3,
      petBonds: { bp_capybara: { lv: 1, xp: 0, happy: 100 } },
      unlockedAccessories: ['bg_sakura_boutique', 'bg_cloud_vanity', 'acc_ribbon', 'fx_sakura', 'prop_boba'],
      outfit: { heroId: 'hana', outfitId: 'casual', petId: 'bp_capybara', bgId: 'bg_sakura_boutique', headId: 'acc_ribbon', fxId: 'fx_sakura', propId: 'prop_boba' },
      votedLooks: {}
    };
  }
  function saveLocal(s) {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(s)); } catch (_) {}
  }
  function getStudio() {
    const acc = QF.Net && QF.Net.getAccount && QF.Net.getAccount();
    return (acc && acc.studio) ? acc.studio : loadLocal();
  }
  function getUnlocked(st) {
    const set = new Set(st.unlockedAccessories || []);
    ['bg_sakura_boutique', 'bg_cloud_vanity', 'acc_none', 'acc_ribbon', 'fx_none', 'fx_sakura', 'prop_none', 'prop_boba'].forEach(id => set.add(id));
    return set;
  }
  function findMuse(id) { return cat().MUSES.find(m => m.id === id) || cat().MUSES[0]; }
  function findPet(id) { return cat().PETS.find(p => p.id === id) || cat().PETS[0]; }
  function getPetStage(lv) {
    if (lv >= 6) return { label: `Lv.${lv} Royal`, pill: '👑 Mythic Royal' };
    if (lv >= 3) return { label: `Lv.${lv} Star`, pill: '✨ Sparkling Star' };
    return { label: `Lv.${lv} Baby`, pill: '🌱 Baby Sprout' };
  }

  function applyTheme(tid, save = true) {
    const ok = ['sakura', 'lavender', 'milktea'].includes(tid) ? tid : 'sakura';
    document.body.dataset.sbTheme = ok;
    $('sbSwatches')?.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.sbt === ok));
    if (save) {
      try { localStorage.setItem(THEME_KEY, ok); } catch (_) {}
      const l = loadLocal(); l.theme = ok; saveLocal(l);
      if (QF.Net && QF.Net.isLoggedIn && QF.Net.isLoggedIn()) QF.Net.studioSave({ theme: ok });
    }
  }

  function saveOutfit(patch) {
    const st = getStudio();
    st.outfit = Object.assign({}, st.outfit || {}, patch);
    saveLocal(st);
    if (QF.Net && QF.Net.isLoggedIn && QF.Net.isLoggedIn()) QF.Net.studioSave({ outfit: st.outfit });
    renderAll();
  }

  function showBubble(txt) {
    const el = $('sbPetBubble');
    if (!el) return;
    el.textContent = txt;
    el.classList.add('show');
    clearTimeout(bubbleT);
    bubbleT = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function cheerPet(msg) {
    const st = getStudio();
    const p = findPet(st.outfit.petId);
    const wrap = $('sbPetWrap');
    const img = $('sbPetImg');
    if (wrap) { wrap.classList.remove('bounce'); void wrap.offsetWidth; wrap.classList.add('bounce'); }
    if (img) {
      img.src = p.cheer;
      clearTimeout(img._t);
      img._t = setTimeout(() => {
        const cur = findPet(getStudio().outfit.petId);
        img.src = cur.idle;
      }, 950);
    }
    showBubble(msg || p.cheerQuote);
    spawnBurst('hearts', 14);
    SFX('sparkle');
  }

  function renderHeader() {
    const acc = QF.Net && QF.Net.getAccount && QF.Net.getAccount();
    const st = getStudio();
    $('sbTreatsNum').textContent = String(Number(st.treats) || 0);
    $('sbRibbonsNum').textContent = String(Number(st.ribbons) || 0);
    $('sbCoinsNum').textContent = String(acc ? (Number(acc.coins) || 0) : 0);
    $('sbProfileTxt').textContent = acc ? `${acc.username} • Lv.${acc.level || 1}` : 'Sign In';
    $('sbBgmBtn').textContent = QF.StudioAudio.isBgmOn() ? '🎵' : '🔇';
    $('sbSfxBtn').textContent = QF.StudioAudio.isSfxOn() ? '🔊' : '🔕';
  }

  function renderStage() {
    const st = getStudio();
    const o = st.outfit || {};
    const unlocked = getUnlocked(st);
    const bg = cat().BACKDROPS.find(b => b.id === o.bgId) || cat().BACKDROPS[0];
    const muse = findMuse(o.heroId);
    const isCouture = o.outfitId === 'couture' && unlocked.has(muse.coutureId);
    const pet = findPet(o.petId);
    const bond = (st.petBonds && st.petBonds[pet.id]) || { lv: 1, xp: 0 };
    const lv = Math.max(1, Number(bond.lv) || 1);

    $('sbBgImg').src = bg.img;
    $('sbStageBadge').textContent = `🌸 ${bg.name}`;
    $('sbMusePill').textContent = `${muse.name} • ${isCouture ? 'Couture Gown' : 'Casual'}`;
    $('sbMuseImg').src = isCouture ? muse.couture : muse.casual;
    $('sbHeadSvg').innerHTML = SVG_ART[o.headId] || '';
    $('sbPropSvg').innerHTML = SVG_ART[o.propId] || '';
    const petImg = $('sbPetImg');
    clearTimeout(petImg._t);
    petImg.src = pet.idle;
    $('sbPetCrown').innerHTML = lv >= 6 ? SVG_ART.pet_crown : '';
    $('sbPetLv').textContent = getPetStage(lv).label;
  }

  function renderNursery() {
    const st = getStudio();
    const pet = findPet(st.outfit.petId);
    const bond = (st.petBonds && st.petBonds[pet.id]) || { lv: 1, xp: 0 };
    const lv = Math.max(1, Number(bond.lv) || 1);
    const xp = Math.max(0, Number(bond.xp) || 0);
    const need = lv >= 10 ? 400 : lv * 40;
    $('sbPetName').textContent = pet.name;
    $('sbPetStage').textContent = getPetStage(lv).pill;
    $('sbPetDesc').textContent = pet.desc;
    $('sbBondLv').textContent = `Lv.${lv}`;
    $('sbBondXp').textContent = lv >= 10 ? 'MAX' : `${xp}/${need} XP`;
    $('sbBondFill').style.width = `${Math.max(4, Math.min(100, (xp / Math.max(1, need)) * 100))}%`;
    $('sbFeedBtn').disabled = (Number(st.treats) || 0) < 1;

    $('sbPetGrid').innerHTML = cat().PETS.map(p => {
      const b = (st.petBonds && st.petBonds[p.id]) || { lv: 1 };
      return `<button type="button" class="sb-pet-tile ${p.id === pet.id ? 'on' : ''}" data-pid="${p.id}">
        <img src="${p.idle}" alt="${esc(p.name)}">
        <div><b>${esc(p.name)}</b><small>${esc(p.role)} • Lv.${b.lv || 1}</small></div>
      </button>`;
    }).join('');
    $('sbPetGrid').querySelectorAll('[data-pid]').forEach(btn => {
      btn.addEventListener('click', () => { SFX('pop'); saveOutfit({ petId: btn.dataset.pid }); });
    });
  }

  function renderWardrobe() {
    const st = getStudio();
    const o = st.outfit || {};
    const unlocked = getUnlocked(st);
    const starters = new Set(['bg_sakura_boutique', 'bg_cloud_vanity', 'acc_none', 'acc_ribbon', 'fx_none', 'fx_sakura', 'prop_none', 'prop_boba']);
    const rares = Array.from(unlocked).filter(id => !starters.has(id)).length;
    $('sbGachaProg').textContent = `${Math.min(20, rares)} / 20 Boutique Treasures`;
    $('sbGachaRibbonBtn').disabled = (Number(st.ribbons) || 0) < 3;
    const acc = QF.Net && QF.Net.getAccount && QF.Net.getAccount();
    $('sbGachaCoinBtn').disabled = !acc || (Number(acc.coins) || 0) < 80;
    $('sbDressCats').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.cat === dressCat));

    const grid = $('sbDressGrid');
    if (dressCat === 'muse') {
      grid.innerHTML = cat().MUSES.map(m => `<button type="button" class="sb-dress-tile ${o.heroId === m.id ? 'on' : ''}" data-mid="${m.id}">
        <img class="muse" src="${m.casual}" alt="${esc(m.name)}">
        <b>${esc(m.name)}</b><small>${esc(m.title)}</small>
      </button>`).join('');
      grid.querySelectorAll('[data-mid]').forEach(btn => btn.addEventListener('click', () => {
        SFX('pop');
        const nextM = findMuse(btn.dataset.mid);
        const keepCouture = o.outfitId === 'couture' && unlocked.has(nextM.coutureId);
        saveOutfit({ heroId: nextM.id, outfitId: keepCouture ? 'couture' : 'casual' });
      }));
      return;
    }
    if (dressCat === 'outfit') {
      const m = findMuse(o.heroId);
      const hasC = unlocked.has(m.coutureId);
      grid.innerHTML = `
        <button type="button" class="sb-dress-tile ${o.outfitId !== 'couture' ? 'on' : ''}" data-om="casual">
          <img class="muse" src="${m.casual}" alt="Casual">
          <b>${esc(m.name)} Casual</b><small>OWNED</small>
        </button>
        <button type="button" class="sb-dress-tile ${o.outfitId === 'couture' ? 'on' : ''} ${hasC ? '' : 'locked'}" data-om="couture" data-own="${hasC ? 1 : 0}">
          <img class="muse" src="${m.couture}" alt="Couture">
          <b>${esc(m.coutureName)}</b><small>${hasC ? (o.outfitId === 'couture' ? 'WEARING' : 'MYTHIC OWNED') : '🎁 WISH GACHA'}</small>
        </button>
      `;
      grid.querySelectorAll('[data-om]').forEach(btn => btn.addEventListener('click', () => {
        if (btn.dataset.om === 'couture' && btn.dataset.own !== '1') { showBubble('Wish Gacha to unlock!'); SFX('pop'); return; }
        SFX('sparkle'); saveOutfit({ outfitId: btn.dataset.om });
      }));
      return;
    }
    const map = { bg: [cat().BACKDROPS, 'bgId'], head: [cat().HEADWEAR, 'headId'], fx: [cat().EFFECTS, 'fxId'], prop: [cat().PROPS, 'propId'] };
    const [list, key] = map[dressCat];
    grid.innerHTML = list.map(it => {
      const own = Boolean(it.starter || unlocked.has(it.id));
      const on = o[key] === it.id;
      let vis = `<div class="sb-svg-prev">${SVG_ART[it.id] || '—'}</div>`;
      if (dressCat === 'bg') vis = `<img src="${it.img}" alt="${esc(it.name)}">`;
      else if (dressCat === 'fx') vis = `<div class="sb-svg-prev" style="font-size:28px">${it.id === 'fx_sakura' ? '🌸' : it.id === 'fx_hearts' ? '💖' : it.id === 'fx_prism' ? '🌈' : it.id === 'fx_butterflies' ? '🦋' : it.id === 'fx_sparkles' ? '✨' : '○'}</div>`;
      return `<button type="button" class="sb-dress-tile ${on ? 'on' : ''} ${own ? '' : 'locked'}" data-did="${it.id}" data-own="${own ? 1 : 0}">
        ${vis}<b>${esc(it.name)}</b><small>${own ? (on ? 'WEARING' : it.rarity) : '🎁 GACHA'}</small>
      </button>`;
    }).join('');
    grid.querySelectorAll('[data-did]').forEach(btn => btn.addEventListener('click', () => {
      if (btn.dataset.own !== '1') { showBubble('Wish Gacha to unlock!'); SFX('pop'); return; }
      SFX('pop'); const p = {}; p[key] = btn.dataset.did; saveOutfit(p);
    }));
  }

  function calcRwMatch() {
    const st = getStudio(); const o = st.outfit || {};
    const th = cat().RUNWAY_THEMES[rwThemeIdx % cat().RUNWAY_THEMES.length];
    const eq = [o.heroId, o.outfitId === 'couture' ? `couture_${o.heroId}` : '', o.petId, o.bgId, o.headId, o.fxId, o.propId];
    return th.matchIds.filter(id => eq.includes(id)).length;
  }

  function calcRwScore(stars) {
    const st = getStudio();
    const lv = (st.petBonds && st.petBonds[st.outfit.petId] && Number(st.petBonds[st.outfit.petId].lv)) || 1;
    return Math.min(3, calcRwMatch()) * 90 + stars * 110 + lv * 18;
  }

  function renderRunway() {
    const st = getStudio();
    const th = cat().RUNWAY_THEMES[rwThemeIdx % cat().RUNWAY_THEMES.length];
    const lv = (st.petBonds && st.petBonds[st.outfit.petId] && Number(st.petBonds[st.outfit.petId].lv)) || 1;
    $('sbRwTitle').textContent = `${th.icon} ${th.title}`;
    $('sbRwHint').textContent = th.hint;
    $('sbRwMatch').textContent = `${Math.min(3, calcRwMatch())}/3`;
    $('sbRwStars').textContent = `${rwStars}/5 ⭐`;
    $('sbRwBond').textContent = `Lv.${lv}`;
  }

  function renderLookbook() {
    const grid = $('sbLookbookGrid');
    const acc = QF.Net && QF.Net.getAccount && QF.Net.getAccount();
    const myClass = (acc && acc.className) || 'Junior 1A';
    const myName = acc ? String(acc.username || '').toLowerCase() : '';
    const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
    const voted = getStudio().votedLooks || {};
    let list = lookbookCache.slice();
    if (lbFilter === 'mine') list = list.filter(x => x && x.className === myClass);
    if (!list.length) {
      grid.innerHTML = `<div style="grid-column:1/-1;padding:18px;text-align:center;color:var(--sb-ink-soft);font-weight:700">No looks yet! Walk the Runway &amp; tap <b>Publish to Class Lookbook</b> 💖</div>`;
      return;
    }
    grid.innerHTML = list.map(lk => {
      const o = lk.outfit || {};
      const bg = cat().BACKDROPS.find(b => b.id === o.bgId) || cat().BACKDROPS[0];
      const m = findMuse(o.heroId);
      const p = findPet(o.petId);
      const isMe = myName && String(lk.username || '').toLowerCase() === myName;
      const done = voted[lk.id] === today;
      return `<div class="sb-look-card">
        <div class="sb-look-stage">
          <img class="lbg" src="${bg.img}" alt="Stage">
          <img class="lmuse" src="${o.outfitId === 'couture' ? m.couture : m.casual}" alt="${esc(m.name)}">
          <img class="lpet" src="${p.idle}" alt="${esc(p.name)}">
          ${SVG_ART[o.headId] ? `<div class="lhead">${SVG_ART[o.headId]}</div>` : ''}
        </div>
        <div class="sb-look-meta">
          <b>${esc(lk.username)} <small style="color:var(--sb-accent)">${esc(lk.className || '')}</small></b>
          <small>${esc(lk.themeTag || '')} • "${esc(lk.caption || '')}"</small>
          <div class="sb-look-foot">
            <span style="font-size:12px;font-weight:900;color:#ec4899">💖 ${Number(lk.hearts) || 0}</span>
            <button type="button" class="sb-btn sm ${(isMe || done) ? 'soft' : ''}" data-vlid="${esc(lk.id)}" ${(isMe || done) ? 'disabled' : ''}>${isMe ? 'Yours' : (done ? '✓ Voted' : '💖 Star')}</button>
          </div>
        </div>
      </div>`;
    }).join('');
    grid.querySelectorAll('[data-vlid]').forEach(btn => btn.addEventListener('click', () => {
      if (btn.disabled) return;
      SFX('sparkle');
      QF.Net.studioVoteLook(btn.dataset.vlid);
    }));
  }

  function renderAll() {
    renderHeader(); renderStage(); renderNursery(); renderWardrobe(); renderRunway(); renderLookbook();
  }

  // ===== Cozy Grammar Quiz =====
  function pickQs(n = 5) {
    let pool = [];
    try {
      const sel = QF.getSelectedDeck && QF.getSelectedDeck(QF.STATE.settings);
      if (sel && Array.isArray(sel.questions)) pool = sel.questions.slice();
    } catch (_) {}
    if (!pool.length && QF.topics && QF.topics[0]) pool = QF.topics[0].questions.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, n);
  }

  function openQuiz(isRunway) {
    const qs = pickQs(5);
    if (!qs.length) return;
    quizState = { isRunway, qs, idx: 0, correct: 0, lock: false };
    $('sbQuizModal').classList.add('show');
    drawQuiz();
  }
  function drawQuiz() {
    const q = quizState.qs[quizState.idx];
    const qShownAt = performance.now();
    $('sbQBadge').textContent = quizState.isRunway ? '✨ Style Quiz' : '🧋 Grammar Treats';
    $('sbQProg').textContent = `${quizState.idx + 1} / ${quizState.qs.length}`;
    $('sbQStars').textContent = '⭐'.repeat(quizState.correct) + '☆'.repeat(quizState.qs.length - quizState.correct);
    $('sbQPrompt').textContent = q.question || q.prompt || '';
    $('sbQFb').textContent = '';
    $('sbQChoices').innerHTML = (q.choices || []).map((c, i) => `<button type="button" class="sb-q-btn" data-i="${i}">${String.fromCharCode(65 + i)}. ${esc(c)}</button>`).join('');
    $('sbQChoices').querySelectorAll('.sb-q-btn').forEach(btn => btn.addEventListener('click', () => {
      if (!quizState || quizState.lock) return;
      quizState.lock = true;
      const elapsedMs = performance.now() - qShownAt;
      const pick = Number(btn.dataset.i);
      const ok = pick === Number(q.answer);
      const rushedWrong = !ok && elapsedMs < 750;
      if (ok) { quizState.correct += 1; SFX('sparkle'); } else SFX('pop');
      $('sbQChoices').querySelectorAll('.sb-q-btn').forEach((b, i) => {
        if (i === Number(q.answer)) b.classList.add('ok');
        else if (i === pick && !ok) b.classList.add('bad');
      });
      $('sbQFb').textContent = ok
        ? '✨ Perfect! +1 Treat!'
        : (rushedWrong ? `👀 Read carefully before tapping! Correct: "${q.choices[q.answer]}"` : `Nice try! Answer: "${q.choices[q.answer]}"`);
      setTimeout(() => {
        if (!quizState) return;
        quizState.idx += 1; quizState.lock = false;
        if (quizState.idx >= quizState.qs.length) {
          const done = quizState; quizState = null; $('sbQuizModal').classList.remove('show');
          const meetsMin = done.correct >= 2;
          if (done.isRunway) rwStars = done.correct;
          if (QF.Net && QF.Net.isLoggedIn && QF.Net.isLoggedIn()) {
            QF.Net.studioQuizComplete({ total: done.qs.length, correct: done.correct, isRunway: done.isRunway, runwayScore: done.isRunway ? calcRwScore(done.correct) : 0 });
          } else {
            const l = loadLocal();
            l.treats += done.correct;
            if (meetsMin) l.ribbons += (done.correct >= 4 ? 2 : 1);
            saveLocal(l);
          }
          cheerPet(!meetsMin ? 'Get 2/5+ to earn 🎀 & 🪙!' : (done.isRunway ? `${done.correct}/5 Stars! Walk!` : `+${done.correct} Treats!`));
          if (done.isRunway) $('sbRwNote').textContent = !meetsMin ? 'Get 2/5+ to earn 🎀 & 🪙!' : `⭐ Charged ${done.correct}/5 Stars! Tap Walk the Runway!`;
          renderAll();
        } else drawQuiz();
      }, rushedWrong ? 1800 : 650);
    }));
  }

  // ===== 60 FPS Ambient Stage Particles =====
  function spawnBurst(kind, n) {
    const cvs = $('sbFxCanvas'); if (!cvs) return;
    const w = cvs.width || 640, h = cvs.height || 420;
    for (let i = 0; i < n; i++) {
      burstParts.push({ x: w * 0.5 + (Math.random() - 0.5) * w * 0.45, y: h * 0.65, vx: (Math.random() - 0.5) * 140, vy: -80 - Math.random() * 140, size: 7 + Math.random() * 7, life: 0, max: 1.1, kind });
    }
  }
  function stepFx(ts) {
    const cvs = $('sbFxCanvas'); if (!cvs) return;
    const r = cvs.getBoundingClientRect();
    const w = Math.max(100, Math.round(r.width)), h = Math.max(100, Math.round(r.height));
    if (cvs.width !== w || cvs.height !== h) { cvs.width = w; cvs.height = h; }
    const c = cvs.getContext('2d');
    const dt = Math.min(0.05, Math.max(0.008, (ts - (fxLastTs || ts)) / 1000)); fxLastTs = ts;
    c.clearRect(0, 0, w, h);
    const fxId = (getStudio().outfit && getStudio().outfit.fxId) || 'fx_sakura';
    if (fxId !== 'fx_none' && fxParts.length < 26 && Math.random() < 0.35) {
      fxParts.push({ x: Math.random() * w, y: fxId === 'fx_hearts' ? h + 10 : -10, vx: (Math.random() - 0.5) * 32, vy: fxId === 'fx_hearts' ? -45 : 34 + Math.random() * 34, size: 5 + Math.random() * 7, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 2, hue: Math.floor(Math.random() * 360) });
    }
    const draw = (p, k) => {
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot || 0);
      if (k === 'fx_sakura') { c.fillStyle = 'rgba(251, 207, 232, 0.92)'; c.beginPath(); c.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, 6.28); c.fill(); }
      else if (k === 'fx_hearts' || k === 'hearts') { c.fillStyle = 'rgba(244, 114, 182, 0.92)'; const s = p.size * 0.65; c.beginPath(); c.moveTo(0, s); c.bezierCurveTo(-s * 1.4, -s * 0.2, -s * 0.6, -s * 1.4, 0, -s * 0.4); c.bezierCurveTo(s * 0.6, -s * 1.4, s * 1.4, -s * 0.2, 0, s); c.fill(); }
      else if (k === 'fx_butterflies') { c.fillStyle = 'rgba(253, 224, 71, 0.9)'; c.beginPath(); c.ellipse(-p.size * 0.45, 0, p.size * 0.55, p.size * 0.3, -0.3, 0, 6.28); c.ellipse(p.size * 0.45, 0, p.size * 0.55, p.size * 0.3, 0.3, 0, 6.28); c.fill(); }
      else if (k === 'fx_prism') { c.fillStyle = `hsla(${p.hue}, 92%, 82%, 0.72)`; c.fillRect(-p.size * 0.35, -p.size * 1.6, p.size * 0.7, p.size * 3.2); }
      else { c.fillStyle = 'rgba(254, 240, 138, 0.95)'; const s = p.size; c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.28, -s * 0.28); c.lineTo(s, 0); c.lineTo(s * 0.28, s * 0.28); c.lineTo(0, s); c.lineTo(-s * 0.28, s * 0.28); c.lineTo(-s, 0); c.lineTo(-s * 0.28, -s * 0.28); c.closePath(); c.fill(); }
      c.restore();
    };
    for (let i = fxParts.length - 1; i >= 0; i--) {
      const p = fxParts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.y > h + 20 || p.y < -20) { fxParts.splice(i, 1); continue; }
      draw(p, fxId);
    }
    for (let i = burstParts.length - 1; i >= 0; i--) {
      const p = burstParts[i]; p.life += dt; if (p.life >= p.max) { burstParts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt;
      c.globalAlpha = 1 - p.life / p.max; draw(p, p.kind); c.globalAlpha = 1;
    }
    requestAnimationFrame(stepFx);
  }

  function openAuth(force = false) {
    const acc = QF.Net && QF.Net.getAccount && QF.Net.getAccount();
    $('sbAuthErr').textContent = '';
    $('sbLogoutRow').style.display = acc ? 'flex' : 'none';
    if (force || !acc) $('sbAuthModal').classList.add('show');
  }

  function init() {
    let savedTheme = 'sakura';
    try { savedTheme = localStorage.getItem(THEME_KEY) || 'sakura'; } catch (_) {}
    applyTheme(savedTheme, false);

    // Unlock dreamy Boutique BGM on first interaction
    window.addEventListener('pointerdown', () => QF.StudioAudio.unlock(), { once: true });

    $('sbBgmBtn').addEventListener('click', () => { QF.StudioAudio.toggleBgm(); renderHeader(); });
    $('sbSfxBtn').addEventListener('click', () => { QF.StudioAudio.toggleSfx(); renderHeader(); });
    $('sbSwatches').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { SFX('pop'); applyTheme(b.dataset.sbt, true); }));
    $('sbProfileBtn').addEventListener('click', () => openAuth(true));
    $('sbAuthCloseBtn').addEventListener('click', () => $('sbAuthModal').classList.remove('show'));
    $('sbLogoutBtn').addEventListener('click', () => { QF.Net.logoutAccount(); renderAll(); openAuth(true); });

    $('sbAuthTabs').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      $('sbAuthTabs').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      $('sbRegBox').style.display = b.dataset.m === 'register' ? 'flex' : 'none';
      $('sbLoginBox').style.display = b.dataset.m === 'login' ? 'flex' : 'none';
      $('sbGuestBox').style.display = b.dataset.m === 'guest' ? 'flex' : 'none';
      $('sbAuthErr').textContent = '';
    }));
    $('sbRegBtn').addEventListener('click', () => {
      QF.Net.registerAccount({ username: $('sbRegName').value, pin: $('sbRegPin').value, className: $('sbRegClass').value, streamClass: 'J1 Class 1', classNo: $('sbRegNo').value });
    });
    $('sbLogBtn').addEventListener('click', () => QF.Net.loginAccount($('sbLogName').value, $('sbLogPin').value));
    $('sbGuestBtn').addEventListener('click', () => QF.Net.loginGuestDemo($('sbGuestName').value, $('sbGuestCode').value));

    $('sbTabs').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      SFX('pop'); activeTab = b.dataset.tab;
      $('sbTabs').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      $('sbPaneNursery').classList.toggle('active', activeTab === 'nursery');
      $('sbPaneWardrobe').classList.toggle('active', activeTab === 'wardrobe');
      $('sbPaneRunway').classList.toggle('active', activeTab === 'runway');
      $('sbPaneLookbook').classList.toggle('active', activeTab === 'lookbook');
      if (activeTab === 'lookbook') QF.Net.studioGetLookbook();
      renderAll();
    }));
    $('sbDressCats').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { SFX('pop'); dressCat = b.dataset.cat; renderWardrobe(); }));
    $('sbPetWrap').addEventListener('click', () => cheerPet());
    $('sbCheerBtn').addEventListener('click', () => cheerPet());
    $('sbFeedBtn').addEventListener('click', () => {
      const st = getStudio();
      if ((Number(st.treats) || 0) < 1) { showBubble('Quiz for Treats!'); return; }
      if (QF.Net.isLoggedIn && QF.Net.isLoggedIn()) QF.Net.studioFeedPet(st.outfit.petId);
      else { st.treats -= 1; saveLocal(st); cheerPet('Yummy! +25 Bond!'); renderAll(); }
    });
    $('sbQuizBtn').addEventListener('click', () => { SFX('pop'); openQuiz(false); });
    $('sbRwQuizBtn').addEventListener('click', () => { SFX('pop'); openQuiz(true); });
    $('sbQCloseBtn').addEventListener('click', () => { quizState = null; $('sbQuizModal').classList.remove('show'); });
    $('sbRwRollBtn').addEventListener('click', () => { SFX('pop'); rwThemeIdx = (rwThemeIdx + 1) % cat().RUNWAY_THEMES.length; renderRunway(); });
    $('sbRwWalkBtn').addEventListener('click', () => {
      SFX('shutter');
      const card = $('sbStageCard');
      card.classList.remove('runway-active'); void card.offsetWidth; card.classList.add('runway-active');
      spawnBurst('hearts', 26); spawnBurst('sparkles', 22);
      const score = calcRwScore(rwStars); lastRwScore = score;
      const rank = score >= 680 ? 'SSS ICONIC!' : (score >= 500 ? 'SS STAR!' : (score >= 320 ? 'S GLOW!' : 'A CUTE!'));
      const b = $('sbRunwayBanner'); b.style.display = '';
      b.innerHTML = `<b>${rank} (${score} PTS)</b><small>Theme ${Math.min(3, calcRwMatch())}/3 • Grammar ${rwStars}/5 ⭐</small>`;
      clearTimeout(b._t); b._t = setTimeout(() => { b.style.display = 'none'; }, 3800);
      $('sbRwNote').textContent = `✨ ${rank} (${score} PTS)! Publish your look!`;
      const acc = QF.Net.getAccount && QF.Net.getAccount();
      if (acc && !acc.isGuest && rwStars > 0) {
        QF.Net.submitScore({ name: acc.username, classNo: acc.classNo || '', className: acc.className || 'Junior 1A', streamClass: acc.streamClass || 'J1 Class 1', fighterId: 'hana', fighterShort: 'HANA', points: Math.min(200, Math.round(score / 4)), wins: rwStars >= 3 ? 1 : 0, bossCleared: 0, correct: rwStars, total: 5, bestCombo: rwStars });
      }
    });
    $('sbPublishBtn').addEventListener('click', () => {
      const th = cat().RUNWAY_THEMES[rwThemeIdx % cat().RUNWAY_THEMES.length];
      if (!QF.Net.isLoggedIn || !QF.Net.isLoggedIn()) { $('sbRwNote').textContent = 'Sign in to publish to the Lookbook!'; return; }
      QF.Net.studioPublishLook({ caption: $('sbCaptionInput').value, themeTag: `${th.icon} ${th.title}`, score: lastRwScore || calcRwScore(rwStars) });
      $('sbRwNote').textContent = '💖 Published to Class Lookbook!';
      SFX('sparkle'); spawnBurst('hearts', 16);
    });
    $('sbGachaRibbonBtn').addEventListener('click', () => { if (QF.Net.isLoggedIn()) QF.Net.studioGacha(false); else openAuth(true); });
    $('sbGachaCoinBtn').addEventListener('click', () => { if (QF.Net.isLoggedIn()) QF.Net.studioGacha(true); else openAuth(true); });
    $('sbGCloseBtn').addEventListener('click', () => $('sbGachaModal').classList.remove('show'));
    $('sbGEquipBtn').addEventListener('click', () => {
      if (gachaItem) {
        if (gachaItem.kind === 'couture') saveOutfit({ heroId: gachaItem.id.replace('couture_', ''), outfitId: 'couture' });
        else { const km = { bg: 'bgId', head: 'headId', fx: 'fxId', prop: 'propId' }; const p = {}; p[km[gachaItem.kind]] = gachaItem.id; saveOutfit(p); }
      }
      $('sbGachaModal').classList.remove('show');
    });
    $('sbLbFilter').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      lbFilter = b.dataset.f;
      $('sbLbFilter').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      renderLookbook();
    }));
    $('sbLbBoardBtn').addEventListener('click', () => {
      boardMode = !boardMode;
      $('sbShell').classList.toggle('board-mode', boardMode);
      $('sbLbBoardBtn').textContent = boardMode ? '← Split View' : '📺 Showcase';
    });
    $('sbLbRefreshBtn').addEventListener('click', () => QF.Net.studioGetLookbook());

    if (QF.Net && QF.Net.onEvent) {
      QF.Net.onEvent(evt => {
        if (!evt) return;
        if ((evt.t === 'auth_ok' || evt.t === 'account_state') && evt.account) {
          $('sbAuthModal').classList.remove('show');
          renderAll();
          if (evt.t === 'auth_ok' && QF.Net && QF.Net.studioGetLookbook) QF.Net.studioGetLookbook();
        } else if ((evt.t === 'err' || evt.t === 'auth_err') && evt.message) {
          if ($('sbAuthModal').classList.contains('show')) $('sbAuthErr').textContent = evt.message;
          else showBubble(evt.message);
        } else if (evt.t === 'studio_pet_fed') {
          cheerPet(evt.leveledUp ? `LEVEL UP! Lv.${evt.bond.lv}!` : 'Yummy! +25 Bond!');
          renderAll();
        } else if (evt.t === 'studio_gacha_result' && evt.item) {
          gachaItem = evt.item;
          $('sbGRarity').textContent = evt.item.rarity;
          $('sbGName').textContent = evt.item.name;
          $('sbGSub').textContent = evt.duplicateBonus ? 'All collected! +1 Ribbon & +25 Bond!' : 'New Boutique Treasure Unlocked!';
          const vis = $('sbGVisual');
          if (evt.item.kind === 'couture') {
            const m = findMuse(evt.item.id.replace('couture_', ''));
            vis.innerHTML = `<img src="${m.couture}" alt="${esc(evt.item.name)}">`;
          } else if (evt.item.kind === 'bg') {
            const b = cat().BACKDROPS.find(x => x.id === evt.item.id);
            vis.innerHTML = b ? `<img src="${b.img}" alt="${esc(evt.item.name)}">` : '🌈';
          } else {
            vis.innerHTML = SVG_ART[evt.item.id] || '<span style="font-size:64px">✨</span>';
          }
          $('sbGachaModal').classList.add('show');
          SFX('sparkle'); spawnBurst('sparkles', 28);
          renderAll();
        } else if (evt.t === 'studio_lookbook') {
          lookbookCache = Array.isArray(evt.looks) ? evt.looks : [];
          renderLookbook();
        } else if (evt.t === 'studio_quiz_reward') {
          renderHeader();
        }
      });
    }

    if (QF.Net && QF.Net.isServerAvailable && QF.Net.isServerAvailable()) {
      QF.Net.connect();
      setTimeout(() => QF.Net.studioGetLookbook(), 500);
      let hasTok = false;
      try { hasTok = Boolean(localStorage.getItem('qf_auth_token')); } catch (_) {}
      if (!hasTok) openAuth(true);
      else setTimeout(() => { if (!QF.Net.isLoggedIn()) openAuth(true); }, 2500);
    }
    renderAll();
    requestAnimationFrame(stepFx);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
