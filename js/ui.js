// UI screen controllers: setup, Science-Kombat character move-list select, VS quotes, tactical skill/super battle panels
window.QF = window.QF || {};

QF.UI = (() => {
  const $ = id => document.getElementById(id);

  let vsTimeout = null;
  let kbTargetSide = 0;
  let kbBuffer = '';
  let arenaObserver = null;
  const toastTimers = [null, null];

  function faceImgHtml(f, seedActive = false) {
    const full = QF.Characters.getSpriteUrl(f.id, 'idle', seedActive);
    const url = (QF.Characters.getThumbUrl && !seedActive) ? QF.Characters.getThumbUrl(full) : full;
    const fx = (seedActive && f.awakenFaceX) ? f.awakenFaceX : (f.faceX || '50%');
    const fy = (seedActive && f.awakenFaceY) ? f.awakenFaceY : (f.faceY || '11%');
    const fz = (seedActive && f.awakenFaceZoom) ? f.awakenFaceZoom : (f.faceZoom || '410%');
    const fallback = url !== full ? ` onerror="this.onerror=null;this.src='${full}'"` : '';
    return `<img class="face-img" src="${url}" alt="" decoding="async"${fallback} style="--fx:${fx};--fy:${fy};--fzoom:${fz}">`;
  }

  function syncArenaLayout(snap = false) {
    const battleEl = $('battle');
    if (!battleEl || !battleEl.classList.contains('active')) return;
    const viewH = window.innerHeight || 720;
    const hudEl = battleEl.querySelector('.hud');
    const panelsWrap = battleEl.querySelector('.battle-panels');
    const p1 = $('panel1');
    const p2 = $('panel2');
    if (!hudEl || !panelsWrap || !p1 || !p2) return;

    const hudRect = hudEl.getBoundingClientRect();
    const bossEl = $('bossHud');
    const bossRect = (bossEl && bossEl.style.display !== 'none') ? bossEl.getBoundingClientRect() : null;
    const topBarBottom = Math.max(hudRect.bottom || 0, bossRect ? bossRect.bottom : 0);

    if (document.body.classList.contains('single-view')) {
      if (document.body.classList.contains('phone-landscape')) {
        const aTop = (topBarBottom || 46) + 4;
        const aBottom = viewH - 8;
        const aRight = Math.round((window.innerWidth || 844) * 0.45);
        battleEl.style.removeProperty('--panels-max-h');
        battleEl.style.setProperty('--arena-top', `${Math.round(aTop)}px`);
        if (QF.Renderer && QF.Renderer.setArenaBounds) {
          QF.Renderer.setArenaBounds({ arenaTop: aTop, arenaBottom: aBottom, arenaRight: aRight, snap });
        }
        if (QF.Battle && QF.Battle.syncActorPositions) QF.Battle.syncActorPositions();
        return;
      }
      const wrapRect = panelsWrap.getBoundingClientRect();
      const aTop = (topBarBottom || viewH * 0.10) + 4;
      const aBottom = (wrapRect.top || viewH * 0.44) - 4;
      battleEl.style.removeProperty('--panels-max-h');
      battleEl.style.setProperty('--arena-top', `${Math.round(aTop)}px`);
      if (QF.Renderer && QF.Renderer.setArenaBounds) {
        QF.Renderer.setArenaBounds({ arenaTop: aTop, arenaBottom: aBottom, arenaRight: null, snap });
      }
      if (QF.Battle && QF.Battle.syncActorPositions) QF.Battle.syncActorPositions();
      return;
    }

    const minArenaH = Math.max(145, Math.round(viewH * 0.33));
    const hudBottom = topBarBottom || viewH * 0.115;
    const kbEl = $('kbLegendBar');
    const kbH = (kbEl && kbEl.offsetHeight) ? (kbEl.offsetHeight + 6) : 0;
    const maxPanelsH = Math.max(140, Math.floor(viewH - hudBottom - minArenaH - kbH - 10));

    battleEl.style.setProperty('--panels-max-h', `${maxPanelsH}px`);
    battleEl.style.setProperty('--arena-min-h', `${minArenaH}px`);

    const wrapRect = panelsWrap.getBoundingClientRect();
    const p1Rect = p1.getBoundingClientRect();
    const p2Rect = p2.getBoundingClientRect();
    const p1Bottom = p1Rect.bottom || wrapRect.bottom;
    const p2Bottom = p2Rect.bottom || wrapRect.bottom;
    const panelsHeight = Math.max(p1Rect.height, p2Rect.height, wrapRect.height);
    const arenaTop = Math.max(p1Bottom, p2Bottom) + 6;

    battleEl.style.setProperty('--panels-top', `${Math.round(wrapRect.top)}px`);
    battleEl.style.setProperty('--panels-height', `${Math.round(panelsHeight)}px`);
    battleEl.style.setProperty('--p1-bottom', `${Math.round(p1Bottom)}px`);
    battleEl.style.setProperty('--p2-bottom', `${Math.round(p2Bottom)}px`);
    battleEl.style.setProperty('--arena-top', `${Math.round(arenaTop)}px`);

    if (QF.Renderer && QF.Renderer.setArenaBounds) {
      QF.Renderer.setArenaBounds({ arenaTop, arenaBottom: null, arenaRight: null, p1Bottom, p2Bottom, snap });
    }
  }

  function syncViewportMode() {
    const isPhoneLand = Boolean(QF.isPhoneLandscape && QF.isPhoneLandscape());
    const isPhoneCompact = window.innerWidth <= 820 || isPhoneLand;
    document.body.classList.toggle('phone-landscape', isPhoneLand);
    document.body.classList.toggle('phone-compact', isPhoneCompact);
    if (!isPhoneCompact) document.body.classList.remove('teacher-drawer-open');
    const single = Boolean(QF.isSingleView && QF.isSingleView());
    document.body.classList.toggle('single-view', single);
    const online = Boolean(QF.Net && QF.Net.isOnline && QF.Net.isOnline());
    document.body.classList.toggle('online-active', online);
    const localSide = QF.getLocalSide ? QF.getLocalSide() : 0;
    document.body.dataset.localSide = String(localSide);

    const pm = (QF.STATE.settings && QF.STATE.settings.playMode) || '2p';
    const isBoss = Boolean(QF.STATE.settings && QF.STATE.settings.bossMode);
    const aiSeg = $('aiDiffSeg');
    if (aiSeg) aiSeg.style.display = pm === 'solo' ? '' : 'none';
    const pmSeg = $('playModeSeg');
    if (pmSeg) {
      pmSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === pm));
    }
    const sqSeg = $('bossSquadSeg');
    if (sqSeg) {
      sqSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.pm === pm));
    }
    const bdSeg = $('bossDiffSeg');
    const bDiff = (QF.STATE.settings && QF.STATE.settings.bossDiff) || 'normal';
    if (bdSeg) {
      bdSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.bd === bDiff));
    }
    if (typeof syncClassroomControls === 'function') syncClassroomControls();
    const teamSeg = $('teamModeSeg');
    if (teamSeg) teamSeg.classList.toggle('dimmed-seg', false);
    const winsSeg = $('winsReqSeg');
    const ts = QF.getTeamSize ? QF.getTeamSize(QF.STATE.settings) : 1;
    if (winsSeg) winsSeg.classList.toggle('dimmed-seg', ts > 1);

    const startBtn = $('startBtn');
    if (startBtn) {
      startBtn.textContent = pm === 'online' ? 'OPEN ONLINE LOBBY' : pm === 'solo' ? 'START SOLO DUEL' : 'START 2P VERSUS';
    }
    const startBossBtn = $('startBossBtn');
    if (startBossBtn) {
      if (typeof syncBossModeTabUI === 'function') syncBossModeTabUI();
      else startBossBtn.textContent = pm === 'online' ? '🌐 OPEN CO-OP RAID' : '📖 EMBARK: STORY RUN →';
    }
    if (QF.STATE.screen === 'battle') syncArenaLayout(true);
  }

  function initArenaObserver() {
    window.addEventListener('resize', () => {
      syncViewportMode();
      syncArenaLayout(true);
    });
    if (typeof ResizeObserver === 'undefined') return;
    arenaObserver = new ResizeObserver(() => syncArenaLayout(false));
    const battleEl = $('battle');
    if (!battleEl) return;
    [battleEl.querySelector('.hud'), $('bossHud'), battleEl.querySelector('.battle-panels'), $('panel1'), $('panel2'), $('kbLegendBar')].forEach(el => {
      if (el) arenaObserver.observe(el);
    });
  }

  function onTap(el, fn) {
    let lastTap = 0;
    let downPt = null;
    el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      downPt = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
    }, { passive: true });
    el.addEventListener('pointerup', e => {
      if (!downPt || downPt.id !== e.pointerId) return;
      const dx = e.clientX - downPt.x;
      const dy = e.clientY - downPt.y;
      const dt = performance.now() - downPt.t;
      downPt = null;
      if (Math.hypot(dx, dy) <= 12 && dt <= 600) {
        lastTap = performance.now();
        fn(e);
      }
    });
    el.addEventListener('pointercancel', () => { downPt = null; });
    el.addEventListener('click', e => {
      if (performance.now() - lastTap < 450) return;
      fn(e);
    });
  }

  let stageToastTimer = null;
  let hubHeroIdx = 0;

  function showTipToast(msg, ms = 2400) {
    const stEl = $('stageToast');
    if (!stEl || !msg) return;
    stEl.textContent = msg;
    stEl.classList.remove('show');
    void stEl.offsetWidth;
    stEl.classList.add('show');
    clearTimeout(stageToastTimer);
    stageToastTimer = setTimeout(() => stEl.classList.remove('show'), ms);
  }

  let cwTrackMode = 'original';
  let heatmapMatrixTrack = 'original';
  let worldBossCache = null;
  let kothState = null;

  function getMasteryInfoForFighter(fid) {
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    const raw = (acc && acc.mastery && fid) ? acc.mastery[fid] : null;
    const xp = (raw && Number(raw.xp)) || 0;
    const prog = QF.PROGRESSION || {};
    if (prog.getMasteryInfo) return prog.getMasteryInfo(xp);
    return { id: 'none', icon: '🌱', label: 'ROOKIE', color: '#94a3b8', xp, nextMinXp: 30, nextLabel: 'BRONZE' };
  }

  function syncRevengeButton() {
    const btn = $('startRevengeBtn');
    const sub = $('revengeCountSub');
    const badge = $('revengeCountBadge');
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    const list = (acc && Array.isArray(acc.mistakes)) ? acc.mistakes : [];
    const cnt = list.length;
    if (btn) btn.classList.toggle('has-mistakes', cnt > 0);
    if (sub) sub.textContent = cnt > 0 ? `${cnt} Saved Mistake${cnt === 1 ? '' : 's'} Ready` : 'No Saved Mistakes Yet!';
    if (badge) badge.textContent = cnt > 0 ? `🔥 ${cnt}` : '0 LEFT';
  }

  function renderClassWarStrip(data) {
    const lb = data || lbDataCache || (QF.Net && QF.Net.getCachedLeaderboard && QF.Net.getCachedLeaderboard()) || null;
    const bar = $('cwBarTrack');
    const leg = $('cwLegend');
    const tog = $('cwTrackToggle');
    if (tog) tog.textContent = cwTrackMode === 'streaming' ? 'C1–C4 ↻' : '1A–1D ↻';
    if (!bar || !leg) return;
    const palette = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b'];
    const defaultLabels = cwTrackMode === 'streaming'
      ? ['J1 Class 1', 'J1 Class 2', 'J1 Class 3', 'J1 Class 4']
      : ['Junior 1A', 'Junior 1B', 'Junior 1C', 'Junior 1D'];
    const rawList = (lb && lb.classes && Array.isArray(lb.classes[cwTrackMode])) ? lb.classes[cwTrackMode] : [];
    const byName = new Map(rawList.map(c => [c.className, c]));
    const ordered = defaultLabels.map((clsName, idx) => {
      const c = byName.get(clsName) || { className: clsName, totalPoints: 0 };
      const short = cwTrackMode === 'streaming' ? clsName.replace('J1 Class ', 'C') : clsName.replace('Junior ', '');
      return { className: clsName, short, pts: Math.max(0, Number(c.totalPoints) || 0), color: palette[idx % palette.length] };
    });
    const sumPts = ordered.reduce((s, x) => s + x.pts, 0);
    const leader = ordered.slice().sort((a, b) => b.pts - a.pts)[0];
    bar.innerHTML = ordered.map(x => {
      const pct = sumPts > 0 ? Math.max(8, Math.round((x.pts / sumPts) * 100)) : 25;
      return `<span class="cw-seg" style="width:${pct}%;background:${x.color}" title="${escapeAttr(x.className)}: ${x.pts} PTS"><i>${escapeHtml(x.short)}</i></span>`;
    }).join('');
    leg.innerHTML = sumPts > 0
      ? `👑 <b>${escapeHtml(leader.className)}</b> leads (${leader.pts.toLocaleString()} PTS) • ${ordered.map(x => `${x.short}:${x.pts}`).join(' · ')}`
      : `🏆 <b>CLASS WAR (${cwTrackMode === 'streaming' ? 'J1 Class 1–4' : 'Junior 1A–1D'})</b> • Play matches to push your class #1!`;
  }

  function renderWorldBossCard(wbData) {
    if (wbData) worldBossCache = wbData;
    const wb = worldBossCache || (QF.Net && QF.Net.getCachedWorldBoss && QF.Net.getCachedWorldBoss()) || null;
    if (!wb) return;
    const bosses = Array.isArray(QF.BOSSES) ? QF.BOSSES : [];
    const bDef = bosses.find(b => b.id === wb.bossId) || bosses[0];
    const hp = Math.max(0, Number(wb.hp) || 0);
    const maxHp = Math.max(1000, Number(wb.maxHp) || 25000);
    const pct = Math.max(0, Math.min(100, Math.round((hp / maxHp) * 100)));
    const pill = $('bossWorldPill');
    if (pill && bDef) {
      pill.style.display = 'inline-block';
      pill.textContent = `🌍 WORLD ${pct}%`;
    }
    const card = $('worldBossCard');
    if (!card || !bDef) return;
    const isT = Boolean(QF.Net && QF.Net.isTeacher && QF.Net.isTeacher());
    const topC = (wb.topContributors || []).slice(0, 3);
    card.innerHTML = `
      <div class="wb-top">
        <div class="wb-title">
          <span class="wb-badge">🌍 SCHOOL-WIDE WORLD BOSS • CYCLE #${wb.cycle || 1}</span>
          <b>${bDef.icon} ${escapeHtml(bDef.name)} <small>(Grade Defeats: ${wb.totalDefeats || 0})</small></b>
        </div>
        <div class="wb-actions">
          ${wb.canClaimChest ? `<button type="button" id="wbClaimChestBtn" class="btn small wb-claim-btn">🎁 CLAIM WORLD CHEST (+150 🪙)</button>` : ''}
          ${isT ? `<button type="button" id="wbNextCycleBtn" class="btn small alt">🔄 NEXT BOSS</button>` : ''}
        </div>
      </div>
      <div class="wb-hp-wrap">
        <div class="wb-hp-bar"><i style="width:${pct}%"></i><span>${hp.toLocaleString()} / ${maxHp.toLocaleString()} HP (${pct}%)</span></div>
      </div>
      <div class="wb-meta">
        <span>⚔️ Contributors: <b>${wb.contributorCount || 0}</b></span>
        <span>${topC.length ? ('🏅 Top Raids: ' + topC.map((c, i) => `${i + 1}. ${escapeHtml(c.name)} (-${c.damage})`).join(' · ')) : 'Every Solo, 2P & Online Boss Raid damages this shared Grade Boss!'}</span>
      </div>
    `;
    const claimBtn = card.querySelector('#wbClaimChestBtn');
    if (claimBtn) {
      onTap(claimBtn, () => {
        QF.Audio.select();
        if (QF.Net && QF.Net.claimWorldBossReward) QF.Net.claimWorldBossReward();
      });
    }
    const nextBtn = card.querySelector('#wbNextCycleBtn');
    if (nextBtn) {
      onTap(nextBtn, () => {
        QF.Audio.select();
        if (QF.Net && QF.Net.teacherResetWorldBoss) QF.Net.teacherResetWorldBoss();
      });
    }
  }

  function showStageToast(label) {
    const el = $('stageToast');
    if (!el || !label) return;
    el.textContent = `🌍 3D ARENA: ${label}`;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(stageToastTimer);
    stageToastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function showScreen(name) {
    QF.STATE.screen = name;
    document.querySelectorAll('.screen').forEach(el => {
      el.classList.toggle('active', el.id === name);
    });
    const hubScreens = new Set(['title', 'modeVersus', 'modeBoss', 'modeDecks', 'modeBrawl']);
    const isHub = hubScreens.has(name);
    document.body.classList.toggle('hub-active', isHub);
    document.body.classList.toggle('in-battle', name === 'battle');
    document.body.classList.toggle('in-brawl', name === 'brawl');
    if (name !== 'brawl' && QF.Brawl && QF.Brawl.getState && QF.Brawl.getState()) {
      QF.Brawl.stop();
    }
    if (name !== 'battle') {
      document.body.classList.remove('boss-raid', 'boss-solo');
      $('emoteTray')?.classList.remove('show');
      if (QF.Audio && QF.Audio.stopSpeech) QF.Audio.stopSpeech();
      if (!(QF.Battle && QF.Battle.getMatch && QF.Battle.getMatch()) && QF.Effects && QF.Effects.clear) {
        QF.Effects.clear();
      }
    }
    const nav = $('bottomNav');
    if (nav) {
      nav.querySelectorAll('.bn-btn').forEach(b => b.classList.toggle('on', b.dataset.nav === name));
    }

    if (name === 'modeBoss' && QF.Stage3D && Array.isArray(QF.BOSSES)) {
      const b = QF.BOSSES[QF.STATE.settings.bossIndex] || QF.BOSSES[0];
      if (b) QF.Stage3D.setWorld(b.id);
    } else if (name === 'title' && QF.Stage3D && Array.isArray(QF.FIGHTERS)) {
      const hf = QF.FIGHTERS[hubHeroIdx % QF.FIGHTERS.length] || QF.FIGHTERS[0];
      if (hf) QF.Stage3D.setWorld(hf.id);
    } else if (name === 'modeVersus' && QF.Stage3D && Array.isArray(QF.FIGHTERS)) {
      const p0f = QF.FIGHTERS.find(x => x.id === QF.STATE.players[0].fighterId) || QF.FIGHTERS[0];
      if (p0f) QF.Stage3D.setWorld(p0f.id);
    } else if (name === 'select' && QF.Stage3D) {
      const isB = Boolean(QF.STATE.settings && QF.STATE.settings.bossMode && Array.isArray(QF.BOSSES));
      if (isB) {
        const b = QF.BOSSES[QF.STATE.settings.bossIndex] || QF.BOSSES[0];
        if (b) QF.Stage3D.setWorld(b.id);
      } else {
        const ls = QF.getLocalSide ? QF.getLocalSide() : 0;
        QF.Stage3D.setWorld(QF.STATE.players[ls].fighterId || 'elon');
      }
    }

    if (name === 'battle') {
      syncArenaLayout(true);
      requestAnimationFrame(() => syncArenaLayout(true));
    }
    if (QF.Audio && QF.Audio.setMusicMode) {
      if (isHub || name === 'select') QF.Audio.setMusicMode('lobby');
      else if (name === 'vsScreen') QF.Audio.setMusicMode('none');
      else if (name === 'battle' || name === 'brawl') QF.Audio.setMusicMode('battle');
      else if (name === 'result') QF.Audio.setMusicMode('victory');
    }
  }

  function syncAudioButtons() {
    const cfg = QF.STATE.settings;
    const bgmOn = cfg.bgmEnabled !== false && cfg.bgmVolume !== 'off' && !cfg.muted;
    const soundOn = !cfg.muted;
    [$('bgmBtn'), $('titleBgmBtn')].forEach(el => {
      if (!el) return;
      el.classList.toggle('off', !bgmOn);
      el.textContent = bgmOn ? '🎵' : '🎶✕';
    });
    [$('muteBtn'), $('titleMuteBtn')].forEach(el => {
      if (!el) return;
      el.classList.toggle('off', !soundOn);
      el.textContent = soundOn ? '🔊' : '🔇';
    });
  }

  function renderTopicControls() {
    const seg = $('topicSeg');
    seg.innerHTML = '';
    const cols = QF.topics.length === 6 ? 3 : Math.min(4, Math.max(1, QF.topics.length));
    seg.style.setProperty('--topic-cols', String(cols));
    QF.topics.forEach((t, idx) => {
      const btn = document.createElement('button');
      const short = t.short || `T${idx + 1}`;
      const display = t.name.replace(/^U\d+[A-Z]*:\s*/, '');
      btn.className = `topic-card ${idx === QF.STATE.settings.topicIndex ? 'on' : ''}`;
      btn.innerHTML = `
        <span class="t-code">${escapeHtml(short)}</span>
        <span class="t-name">${escapeHtml(display)}</span>
        <span class="t-count">${t.questions.length} Qs</span>
      `;
      onTap(btn, () => {
        QF.Audio.unlock();
        QF.Audio.blip();
        QF.STATE.settings.topicIndex = idx;
        renderTopicControls();
      });
      seg.appendChild(btn);
    });

    renderPartControls();
  }

  function renderPartControls() {
    const picker = $('partPicker');
    const chipsEl = $('partChips');
    const topic = QF.topics[QF.STATE.settings.topicIndex] || QF.topics[0];
    const parts = Array.isArray(topic.parts) ? topic.parts : [];

    if (!parts.length) {
      picker.style.display = 'none';
    } else {
      picker.style.display = '';
      const key = topic.short || topic.name;
      const map = QF.STATE.settings.selectedParts || (QF.STATE.settings.selectedParts = {});
      if (!Array.isArray(map[key])) {
        map[key] = parts.map(p => p.code);
      }
      const activeSet = new Set(map[key]);
      chipsEl.innerHTML = '';

      parts.forEach(p => {
        const isOn = activeSet.has(p.code);
        const btn = document.createElement('button');
        btn.className = `part-chip ${isOn ? 'on' : ''}`;
        btn.innerHTML = `
          <span class="p-badge">${escapeHtml(p.code)}</span>
          <span class="p-name">${escapeHtml(p.name)}</span>
          <span class="p-count">(${p.count})</span>
        `;
        onTap(btn, () => {
          QF.Audio.unlock();
          const curSet = new Set(map[key] || []);
          const nowOn = !curSet.has(p.code);
          if (nowOn) curSet.add(p.code);
          else curSet.delete(p.code);
          if (QF.Audio.partToggle) QF.Audio.partToggle(nowOn);
          else QF.Audio.blip();
          map[key] = parts.filter(x => curSet.has(x.code)).map(x => x.code);
          renderPartControls();
        });
        chipsEl.appendChild(btn);
      });
    }

    const sel = QF.getSelectedDeck(QF.STATE.settings);
    const infoEl = $('topicInfo');
    const startBtn = $('startBtn');
    const startBossBtn = $('startBossBtn');
    const count = sel.questions.length;
    if (!count) {
      if (infoEl) {
        infoEl.textContent = `⚠ Select at least 1 Part in ${topic.name} to start!`;
        infoEl.classList.add('warn');
      }
      if (startBtn) startBtn.classList.add('disabled');
      if (startBossBtn) startBossBtn.classList.add('disabled');
    } else {
      if (infoEl) {
        infoEl.textContent = `Selected: ${sel.name} (${count} questions ready)`;
        infoEl.classList.remove('warn');
      }
      if (startBtn) startBtn.classList.remove('disabled');
      if (startBossBtn) startBossBtn.classList.remove('disabled');
    }
    if ($('selTopicPill')) $('selTopicPill').textContent = `${sel.name} (${count} Qs)`;
    if ($('deckChipText')) $('deckChipText').textContent = `${sel.name} • ${count} Qs`;
    if ($('hubDeckMini')) $('hubDeckMini').textContent = `${sel.name} (${count} Qs)`;
    if ($('versusDeckSummary')) $('versusDeckSummary').textContent = `📚 Active Deck: ${sel.name} • ${count} Qs`;
    if ($('bossDeckSummary')) $('bossDeckSummary').textContent = `📚 Active Deck: ${sel.name} • ${count} Qs`;
  }

  function renderStageControls() {
    const seg = $('stageSeg');
    seg.innerHTML = '';
    QF.STAGES.forEach((s, idx) => {
      const btn = document.createElement('button');
      btn.textContent = s.name;
      btn.className = idx === QF.STATE.settings.stageIndex ? 'on' : '';
      onTap(btn, () => {
        QF.Audio.unlock();
        QF.Audio.blip();
        QF.STATE.settings.stageIndex = idx;
        renderStageControls();
      });
      seg.appendChild(btn);
    });
  }

  function sanitizeTeamSelection() {
    const teamSize = QF.getTeamSize ? QF.getTeamSize(QF.STATE.settings) : 1;
    if (teamSize <= 1) return;
    const p0 = QF.STATE.players[0];
    const p1 = QF.STATE.players[1];
    p0.team = Array.isArray(p0.team) ? p0.team.slice() : [p0.fighterId];
    p1.team = Array.isArray(p1.team) ? p1.team.slice() : [p1.fighterId];
    const used = new Set();
    const fillUnique = (p, side) => {
      for (let i = 0; i < teamSize; i++) {
        let id = p.team[i] || (i === 0 ? p.fighterId : '');
        const fObj = QF.FIGHTERS.find(f => f.id === id);
        if (!fObj || !isFighterUnlocked(fObj) || used.has(id)) {
          const fallback = QF.FIGHTERS.find(f => !used.has(f.id) && isFighterUnlocked(f));
          id = fallback ? fallback.id : QF.FIGHTERS[(i + side * 3) % QF.FIGHTERS.length].id;
        }
        p.team[i] = id;
        used.add(id);
      }
      if ((p.activeSlot || 0) >= teamSize) p.activeSlot = 0;
      p.fighterId = p.team[p.activeSlot || 0];
    };
    fillUnique(p0, 0);
    fillUnique(p1, 1);
  }

  function syncTeamModeUI() {
    const teamSize = QF.getTeamSize ? QF.getTeamSize(QF.STATE.settings) : 1;
    const winsSeg = $('winsReqSeg');
    if (winsSeg) {
      winsSeg.classList.toggle('dimmed-seg', teamSize > 1);
    }
  }

  function syncDraftControls() {
    const on = QF.STATE.settings.powerDraft !== false;
    const titleBtn = $('titleDraftBtn');
    if (titleBtn) {
      titleBtn.textContent = on ? '🃏 CARDS: ON' : '🃏 CARDS: OFF';
      titleBtn.classList.toggle('off', !on);
    }
    const seg = $('settingsDraftSeg');
    if (seg) {
      seg.querySelectorAll('button').forEach(b => {
        b.classList.toggle('on', b.dataset.v === String(on));
      });
    }
    const evOn = QF.STATE.settings.arenaEvents !== false;
    const evSeg = $('settingsEventsSeg');
    if (evSeg) {
      evSeg.querySelectorAll('button').forEach(b => {
        b.classList.toggle('on', b.dataset.v === String(evOn));
      });
    }
  }

  function bindSettingsSegments() {
    document.querySelectorAll('.seg[data-key]').forEach(group => {
      const key = group.dataset.key;
      group.querySelectorAll('button').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.unlock();
          QF.Audio.blip();
          group.querySelectorAll('button').forEach(b => b.classList.remove('on'));
          btn.classList.add('on');
          const raw = btn.dataset.v;
          if (raw === 'true' || raw === 'false') {
            QF.STATE.settings[key] = raw === 'true';
          } else {
            QF.STATE.settings[key] = isNaN(Number(raw)) ? raw : Number(raw);
          }
          if (key === 'bgmVolume') {
            QF.STATE.settings.bgmEnabled = raw !== 'off';
          }
          if (key === 'teamMode') {
            sanitizeTeamSelection();
            syncTeamModeUI();
          }
          if (key === 'playMode' || key === 'aiDiff') {
            if (key === 'playMode' && raw !== 'online' && QF.Net && QF.Net.isOnline && QF.Net.isOnline()) {
              QF.Net.leaveRoom();
            }
            renderBossPicker();
            syncViewportMode();
          }
          if (key === 'powerDraft' || key === 'arenaEvents') syncDraftControls();
          if (key === 'smartboardMode' || key === 'keyboardMode') {
            try {
              if (window.localStorage) {
                if (key === 'smartboardMode') window.localStorage.setItem('qf_smartboard', QF.STATE.settings.smartboardMode ? '1' : '0');
                if (key === 'keyboardMode') window.localStorage.setItem('qf_keyboard', QF.STATE.settings.keyboardMode ? '1' : '0');
              }
            } catch (_) {}
            if (key === 'keyboardMode' && QF.STATE.settings.keyboardMode) {
              document.body.classList.remove('kb-legend-hidden');
            }
            syncClassroomControls();
            syncViewportMode();
          }
          if (QF.Audio.applySettings) QF.Audio.applySettings();
          syncAudioButtons();
        });
      });
    });
    syncTeamModeUI();
    syncDraftControls();
  }

  function loadTopicFromText(filename, text) {
    try {
      const parsed = QF.parseTopicFile(filename, text);
      if (!parsed.questions.length) {
        $('topicInfo').textContent = `Could not find valid questions in ${filename}. Expected: question,A,B,C,D,answer`;
        QF.Audio.wrong();
        return false;
      }
      QF.topics.push(parsed);
      QF.STATE.settings.topicIndex = QF.topics.length - 1;
      renderTopicControls();
      QF.Audio.select();
      return true;
    } catch (err) {
      $('topicInfo').textContent = `Failed to parse ${filename}: ${err.message}`;
      QF.Audio.wrong();
      return false;
    }
  }

  let lbDataCache = null;
  let teacherAccountsCache = [];
  let pinResetTarget = null;
  let lbAccNoticeMsg = '';
  let lbAccDelArmedKey = '';
  let activeLbTab = 'classes';
  let activeShopCategory = 'hero';
  let shopHeroPreviewPose = {};
  let activeHeroQuizId = '';
  let heroQuizSelections = {};
  let heroQuizFeedback = {};

  function isFighterUnlocked(fighter) {
    if (!fighter || !fighter.unlockItemId) return true;
    if (teacherGuestUnlocked) return true;
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    if (!acc) return false;
    if (acc.isTeacher || acc.isGuest) return true;
    return Array.isArray(acc.ownedItems) && acc.ownedItems.includes(fighter.unlockItemId);
  }

  function openHeroUnlockShop(heroId = 'mrrene') {
    activeShopCategory = 'hero';
    if (heroId) activeHeroQuizId = '';
    openRewardsModal('shop');
    if (heroId) {
      requestAnimationFrame(() => {
        const card = document.querySelector(`.hero-unlock-card[data-hero-card="${heroId}"]`);
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  }
  let vouchersCache = [];
  let myRedemptionsCache = [];
  let teacherVouchersData = { vouchers: [], redemptions: [] };
  let lbVoucherNoticeMsg = '';
  let voucherRedeemArmedId = '';
  let lbResetConfirmTimer = null;
  let lbResetArmed = false;
  let quickFallbackTimer = null;
  let lastMissedRawQuestions = [];
  let lastResultIsExamSprint = false;
  let lastResultIsTowerMode = false;
  let blitzDeckLen = 10;
  let blitzAnsChoice = -1;
  let blitzAnsQIdx = -1;

  function applyProfileFrame(el, frameId) {
    if (!el) return;
    el.classList.remove('frame-hextech', 'frame-dragon', 'frame-mythic');
    if (frameId === 'frame_hextech') el.classList.add('frame-hextech');
    else if (frameId === 'frame_dragon') el.classList.add('frame-dragon');
    else if (frameId === 'frame_mythic') el.classList.add('frame-mythic');
  }

  const CLIENT_UNSAFE_RE = /(fuck|fck|fuk|fack|fvck|phuck|shit|sh1t|bitch|asshole|dick|cock|pussy|cunt|nigger|nigga|faggot|slut|whore|bastard|wtf|stfu|porn|sex|penis|vagina|nazi|hitler|rape|kys|retard|dumbass|dllm|on9|diu|cnm|nmsl)/i;

  function isUnsafeStudentName(raw) {
    if (QF.Net && QF.Net.isUnsafeName && QF.Net.isUnsafeName(raw)) return true;
    const s = String(raw || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    const collapsed = s.toLowerCase()
      .replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a')
      .replace(/5/g, 's').replace(/7/g, 't').replace(/@/g, 'a').replace(/\$/g, 's')
      .replace(/[^a-z0-9]+/g, '');
    return CLIENT_UNSAFE_RE.test(collapsed) || CLIENT_UNSAFE_RE.test(s.toLowerCase());
  }

  const ANALYTICS_PART_NAMES = {
    P1: 'Part 1: Irregular Verbs Table',
    P2A: 'Part 2A: Simple Present',
    P2B: 'Part 2B: Simple Past',
    P2C: 'Part 2C: Mixed 5 Tenses',
    P3: 'Part 3: True or False Grammar Notes',
    P4: 'Part 4: Tense Matching',
    P5: 'Part 5: Forming Sentences',
    P6A: 'Part 6A: Present vs. Continuous',
    P6B: 'Part 6B: Past vs. Continuous',
    P7: 'Part 7: Rearrange Words',
    A: 'Test 1 Part A: Subj. & Obj. Pronouns',
    B: 'Part B: Possessives / Error Correction',
    C: 'Part C: Reflexives / Discourse Cloze',
    D: 'Part D: Word Bank / Transformations',
    E: 'Part E: Error Check / Irregular Verbs',
    F: 'Test 1 Part F: Sentence Writing',
    B1: 'Test 1 Bonus 1: Irregular Verbs Table',
    B2: 'Test 1 Bonus 2: Verb Forms MC',
    A1: 'Rev. Sec A1: U14 Subj. & Obj. Pronouns',
    A2: 'Rev. Sec A2: U15 Possessives',
    A3: 'Rev. Sec A3: U16 Reflexives & Reciprocals',
    A4: 'Rev. Sec A4: Irregular Verbs MC',
    MC: 'U14 Textbook Exercises',
    ST: 'U14 Story C: Red Packets',
    PA: 'U15 Possessive Adjectives',
    PP: 'U15 Possessive Pronouns',
    PN: 'U15 Noun Possessive (\'s)',
    RF: 'U16 Reflexive Pronouns',
    DL: 'U16 Dialogue D: Jonathan',
    U1: 'Unit 1: Simple Present',
    U2: 'Unit 2: Present Continuous',
    U3: 'Unit 3: Simple Past',
    U4: 'Unit 4: Past Continuous & When/While',
    U5: 'Unit 5: Talking About the Future & Tenses',
    U14: 'Unit 14: Subject & Object Pronouns',
    U15: 'Unit 15: Possessives',
    U16: 'Unit 16: Reflexive Pronouns',
    IV: 'Irregular Verbs Table (V1/V2/V3)'
  };

  function switchLbTab(tabName) {
    const isT = Boolean(QF.Net && QF.Net.isTeacher && QF.Net.isTeacher());
    let next = tabName === 'players' ? 'players'
      : (tabName === 'analytics' && isT) ? 'analytics'
      : (tabName === 'accounts' && isT) ? 'accounts'
      : (tabName === 'vouchers' && isT) ? 'vouchers'
      : 'classes';
    activeLbTab = next;
    const tabsEl = $('lbTabs');
    if (tabsEl) {
      tabsEl.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.tab === next));
    }
    if ($('lbClassView')) $('lbClassView').style.display = next === 'classes' ? '' : 'none';
    if ($('lbPlayerView')) $('lbPlayerView').style.display = next === 'players' ? '' : 'none';
    if ($('lbAnalyticsView')) $('lbAnalyticsView').style.display = next === 'analytics' ? '' : 'none';
    if ($('lbAccountsView')) $('lbAccountsView').style.display = next === 'accounts' ? '' : 'none';
    if ($('lbVouchersView')) $('lbVouchersView').style.display = next === 'vouchers' ? '' : 'none';
    if ($('lbFilterClass')) $('lbFilterClass').style.display = (next === 'players' || next === 'analytics' || next === 'accounts' || next === 'vouchers') ? '' : 'none';
    if (next === 'accounts') {
      if (QF.Net && QF.Net.teacherListAccounts) QF.Net.teacherListAccounts();
      renderTeacherAccounts(teacherAccountsCache);
    } else if (next === 'vouchers') {
      if (QF.Net && QF.Net.teacherGetVouchers) QF.Net.teacherGetVouchers();
      renderTeacherVouchers();
    } else if (lbDataCache) {
      renderLeaderboard(lbDataCache);
    }
  }

  function syncTeacherModalUI() {
    const isT = Boolean(QF.Net && QF.Net.isTeacher && QF.Net.isTeacher());
    const adminBar = $('lbAdminBar');
    const authBar = $('lbAuthBar');
    const tBtn = $('lbTeacherBtn');
    const csvBtn = $('csvExportBtn');
    const backupBtn = $('backupExportBtn');
    const storageBanner = $('lbStorageBanner');
    const editForm = $('lbEditForm');
    const analyticsTab = $('lbAnalyticsTab');
    const accountsTab = $('lbAccountsTab');
    const vouchersTab = $('lbVouchersTab');
    if (adminBar) adminBar.style.display = isT ? 'flex' : 'none';
    if (tBtn) tBtn.style.display = isT ? 'none' : '';
    if (analyticsTab) analyticsTab.style.display = isT ? '' : 'none';
    if (accountsTab) accountsTab.style.display = isT ? '' : 'none';
    if (vouchersTab) vouchersTab.style.display = isT ? '' : 'none';
    if (isT && authBar) authBar.style.display = 'none';
    if (!isT && editForm) editForm.style.display = 'none';
    if (!isT && (activeLbTab === 'analytics' || activeLbTab === 'accounts' || activeLbTab === 'vouchers')) {
      switchLbTab('classes');
    }
    const hasSrv = Boolean(QF.Net && QF.Net.isServerAvailable && QF.Net.isServerAvailable());
    const tok = (QF.Net && QF.Net.getTeacherToken && QF.Net.getTeacherToken()) || '';
    if (csvBtn) {
      if (isT && hasSrv && tok) {
        csvBtn.href = '/api/leaderboard.csv?token=' + encodeURIComponent(tok);
        csvBtn.style.display = 'inline-flex';
      } else {
        csvBtn.href = '#';
        csvBtn.style.display = 'none';
      }
    }
    if (backupBtn) {
      if (isT && hasSrv && tok) {
        backupBtn.href = '/api/backup.json?token=' + encodeURIComponent(tok);
        backupBtn.style.display = 'inline-flex';
      } else {
        backupBtn.href = '#';
        backupBtn.style.display = 'none';
      }
    }
    const recoverCacheBtn = $('recoverCacheLbBtn');
    if (recoverCacheBtn) {
      const cachedBk = (QF.Net && QF.Net.getCachedLeaderboardBackup && QF.Net.getCachedLeaderboardBackup()) || null;
      const srvCount = (lbDataCache && Array.isArray(lbDataCache.players)) ? lbDataCache.players.length : 0;
      if (isT && hasSrv && cachedBk && cachedBk.players.length > srvCount) {
        recoverCacheBtn.textContent = `♻️ RECOVER CACHE (${cachedBk.players.length})`;
        recoverCacheBtn.style.display = 'inline-flex';
      } else {
        recoverCacheBtn.style.display = 'none';
      }
    }
    if (storageBanner) {
      if (isT && hasSrv) {
        const sm = (QF.Net && QF.Net.getStorageMode && QF.Net.getStorageMode()) || 'unknown';
        storageBanner.style.display = 'block';
        storageBanner.classList.toggle('is-safe', sm === 'upstash_redis' || sm === 'github_gist' || sm === 'disk');
        storageBanner.classList.toggle('is-warn', sm === 'ephemeral');
        if (sm === 'upstash_redis') {
          storageBanner.innerHTML = '🛡️ <b>PERMANENT CLOUD STORAGE ACTIVE (Upstash Redis)</b> — Student accounts &amp; Hall of Fame survive server restarts.';
        } else if (sm === 'github_gist') {
          storageBanner.innerHTML = '☁️ <b>GITHUB GIST CLOUD BACKUP ACTIVE</b> — Student accounts &amp; Hall of Fame persist across restarts.';
        } else if (sm === 'disk') {
          storageBanner.innerHTML = '💾 <b>PERSISTENT DISK STORAGE ACTIVE</b> — Use <b>BACKUP JSON</b> anytime to save an offline copy.';
        } else {
          storageBanner.innerHTML = '⚠️ <b>EPHEMERAL SERVER + DEVICE AUTO-RESTORE VAULT</b> — Students\' phones auto-restore on reload, but for permanent cross-device sync set <code>UPSTASH_REDIS_REST_URL</code> + <code>UPSTASH_REDIS_REST_TOKEN</code> in Render Environment!';
        }
      } else {
        storageBanner.style.display = 'none';
      }
    }
    if (isT && activeLbTab === 'accounts') {
      renderTeacherAccounts(teacherAccountsCache);
    } else if (isT && activeLbTab === 'vouchers') {
      renderTeacherVouchers();
    } else if (lbDataCache) {
      renderLeaderboard(lbDataCache);
    }
  }

  function openLbEditForm(player) {
    const form = $('lbEditForm');
    if (!form) return;
    $('lbEdOrigKey').value = (player && player.key) || '';
    $('lbEdName').value = (player && player.name) || '';
    if ($('lbEdClassNo')) $('lbEdClassNo').value = (player && player.classNo) || '';
    $('lbEdClass').value = (player && player.className) || 'Junior 1A';
    if ($('lbEdStreamClass')) $('lbEdStreamClass').value = (player && player.streamClass) || 'J1 Class 1';
    $('lbEdHero').value = (player && player.fighterShort) || 'ELON';
    $('lbEdPoints').value = String((player && player.points) ?? 0);
    $('lbEdWins').value = String((player && player.wins) ?? 0);
    $('lbEdBoss').value = String((player && player.bossClears) ?? 0);
    $('lbEdAcc').value = String((player && player.accuracy) ?? 100);
    form.style.display = 'flex';
    // Switch to Top Players tab so edited row is immediately visible below
    if (activeLbTab !== 'players') {
      switchLbTab('players');
    }
    $('lbEdName').focus();
  }

  let hubPetRevertTimer = null;

  function playPetTapToy(petId, hostEl, imgEl, revertToIdle = true) {
    const def = (QF.Characters && QF.Characters.getPetDef) ? QF.Characters.getPetDef(petId) : null;
    if (!def || !hostEl) return;
    if (QF.Audio) {
      QF.Audio.unlock();
      if (petId === 'pet_note' || petId === 'pet_dragon') QF.Audio.skill();
      else if (petId === 'pet_cat' || petId === 'pet_fox') QF.Audio.readyChime(false);
      else QF.Audio.blip();
    }
    const cls = `pet-toy-${petId.replace('pet_', '')}`;
    hostEl.classList.remove('pet-toy-drone', 'pet-toy-cat', 'pet-toy-note', 'pet-toy-owl', 'pet-toy-fox', 'pet-toy-dragon');
    void hostEl.offsetWidth;
    hostEl.classList.add(cls);
    setTimeout(() => hostEl.classList.remove(cls), 950);

    if (imgEl && QF.Characters.getPetSpriteUrl) {
      imgEl.src = QF.Characters.getPetSpriteUrl(petId, 'cheer');
      if (revertToIdle) {
        clearTimeout(hubPetRevertTimer);
        hubPetRevertTimer = setTimeout(() => {
          const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
          if (acc && acc.equippedPet === petId && imgEl) {
            imgEl.src = QF.Characters.getPetSpriteUrl(petId, 'idle');
          }
        }, 1250);
      }
    }

    hostEl.querySelectorAll('.pet-particle, .pet-speech').forEach(n => n.remove());
    const glyphs = Array.isArray(def.tapParticles) && def.tapParticles.length ? def.tapParticles : ['✦'];
    for (let i = 0; i < 7; i++) {
      const sp = document.createElement('span');
      sp.className = 'pet-particle';
      sp.textContent = glyphs[i % glyphs.length];
      const ang = (i / 7) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const dist = 36 + Math.random() * 28;
      sp.style.setProperty('--tx', `${Math.round(Math.cos(ang) * dist)}px`);
      sp.style.setProperty('--ty', `${Math.round(Math.sin(ang) * dist - 14)}px`);
      sp.style.color = i % 2 === 0 ? '#fde047' : (def.color || '#0ac8b9');
      hostEl.appendChild(sp);
      setTimeout(() => sp.remove(), 880);
    }
    if (def.cheerQuote) {
      const sb = document.createElement('div');
      sb.className = 'pet-speech';
      sb.style.setProperty('--sc', def.color || '#0ac8b9');
      sb.textContent = `${def.gimmickIcon || '✨'} ${def.cheerQuote}`;
      hostEl.appendChild(sb);
      setTimeout(() => sb.remove(), 1350);
    }
  }

  function renderHubHero() {
    if (!Array.isArray(QF.FIGHTERS) || !QF.FIGHTERS.length) return;
    hubHeroIdx = ((hubHeroIdx % QF.FIGHTERS.length) + QF.FIGHTERS.length) % QF.FIGHTERS.length;
    const f = QF.FIGHTERS[hubHeroIdx];
    const arch = (QF.ARCHETYPES && QF.ARCHETYPES[f.archetype]) || { icon: '⚖️', label: 'BALANCE', color: '#10b981' };
    if ($('hubHeroImg')) {
      $('hubHeroImg').src = QF.Characters.getSpriteUrl(f.id, 'idle', false);
      $('hubHeroImg').style.filter = isFighterUnlocked(f) ? '' : 'brightness(0.84) saturate(0.82)';
    }
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    const eqPetId = (acc && acc.equippedPet) || 'pet_none';
    const petDef = (QF.Characters && QF.Characters.getPetDef) ? QF.Characters.getPetDef(eqPetId) : null;
    const petFloat = $('hubPetFloat');
    if (petFloat) {
      if (petDef && petDef.sprites) {
        petFloat.style.display = 'flex';
        petFloat.style.setProperty('--pet-col', petDef.color || '#38bdf8');
        if ($('hubPetImg')) $('hubPetImg').src = QF.Characters.getPetSpriteUrl(eqPetId, 'idle');
        if ($('hubPetTag')) {
          const bond = acc && acc.studio && acc.studio.petBonds && acc.studio.petBonds[eqPetId];
          const lvTag = bond && Number(bond.lv) >= 2 ? ` • Lv.${bond.lv}` : '';
          $('hubPetTag').textContent = `${petDef.gimmickIcon || '🐾'} ${petDef.gimmickName || petDef.name.toUpperCase()}${lvTag}`;
        }
        petFloat.title = `${petDef.name}: ${petDef.gimmickShort || ''} (Tap to interact!)`;
      } else {
        petFloat.style.display = 'none';
      }
    }
    if ($('hubHeroName')) {
      $('hubHeroName').textContent = f.name;
      $('hubHeroName').style.color = f.accent || '#fff';
    }
    if ($('hubHeroTitle')) $('hubHeroTitle').textContent = f.title || '';
    if ($('hubHeroBadge')) {
      $('hubHeroBadge').textContent = `${arch.icon} ${arch.label}`;
      $('hubHeroBadge').style.setProperty('--ac', arch.color || '#38bdf8');
    }
    const mEl = $('hubHeroMastery');
    if (mEl) {
      const unlocked = isFighterUnlocked(f);
      if (!unlocked) {
        mEl.style.display = 'inline-flex';
        mEl.classList.add('hub-lock-pill');
        mEl.style.setProperty('--mc', f.accent || '#60a5fa');
        mEl.textContent = '🔒 LOCKED • UNLOCK FREE IN SHOP →';
        mEl.onclick = () => { QF.Audio.unlock(); QF.Audio.select(); openHeroUnlockShop(f.id); };
      } else {
        mEl.classList.remove('hub-lock-pill');
        mEl.onclick = null;
        const mInfo = getMasteryInfoForFighter(f.id);
        if (acc && !acc.isTeacher && mInfo.xp > 0) {
          mEl.style.display = 'inline-flex';
          mEl.style.setProperty('--mc', mInfo.color || '#facc15');
          mEl.textContent = `${mInfo.icon} ${mInfo.label} • ${mInfo.xp} XP`;
        } else {
          mEl.style.display = 'none';
        }
      }
    }
    if (QF.Stage3D) {
      const worldName = QF.STATE.screen === 'title' ? QF.Stage3D.setWorld(f.id) : QF.Stage3D.getWorldLabel(f.id);
      if ($('hubWorldTag')) $('hubWorldTag').textContent = `🌍 3D ARENA: ${worldName}`;
    }
  }

  let activeRewardsTab = 'daily';

  function syncProfileHeader() {
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    const loggedIn = Boolean(QF.Net && QF.Net.isLoggedIn && QF.Net.isLoggedIn() && acc);
    const isTeacherAcc = Boolean(loggedIn && acc.isTeacher);
    const isGuestAcc = Boolean(loggedIn && acc.isGuest);
    const inTeacherGuest = Boolean(teacherGuestUnlocked && !loggedIn);
    const nm = isGuestAcc ? `🎭 ${acc.username}` : loggedIn ? acc.username : (inTeacherGuest ? 'CLASSROOM GUEST' : 'SIGN IN REQUIRED');
    const cls = loggedIn ? acc.className : (QF.STATE.settings.studentClass || 'Junior 1A').trim();
    const sCls = loggedIn ? acc.streamClass : (QF.STATE.settings.studentStreamClass || 'J1 Class 1').trim();
    const cNo = loggedIn ? (acc.classNo || '') : (QF.STATE.settings.studentClassNo || '').trim();
    if ($('profileChipBtn')) {
      $('profileChipBtn').classList.toggle('is-teacher', isTeacherAcc || inTeacherGuest);
      $('profileChipBtn').classList.toggle('guest-demo', isGuestAcc);
      applyProfileFrame($('profileChipBtn').querySelector('.pc-avatar'), loggedIn ? (acc.equippedFrame || 'frame_none') : 'frame_none');
    }
    if ($('profileChipName')) $('profileChipName').textContent = nm.toUpperCase();
    if ($('profileChipClass')) {
      $('profileChipClass').textContent = isTeacherAcc
        ? 'Master Teacher · Admin Mode'
        : isGuestAcc
          ? 'Visitor Demo · Sandbox Mode'
          : inTeacherGuest
            ? 'Teacher Board · Demo Protection ON'
            : loggedIn
              ? `${cls}${cNo ? ` #${cNo}` : ''} · ${sCls}`
              : 'Create Account or Log In to Play';
    }
    if ($('profileChipBadge')) {
      $('profileChipBadge').textContent = isTeacherAcc
        ? '👨‍🏫 ADMIN'
        : isGuestAcc
          ? '🎭 DEMO'
          : inTeacherGuest
            ? '📺 BOARD'
            : loggedIn
              ? `LV.${acc.level || 1}`
              : '🔒 LOGIN';
    }
    if ($('rewardsCoinsNum')) $('rewardsCoinsNum').textContent = loggedIn ? String(acc.coins || 0) : '0';
    if ($('rewardsDot')) {
      const hasDot = Boolean(loggedIn && !isTeacherAcc && !isGuestAcc && QF.Net && QF.Net.hasUnclaimedRewards && QF.Net.hasUnclaimedRewards());
      $('rewardsDot').style.display = hasDot ? 'block' : 'none';
    }
    syncAccountModalState();
    syncClassroomControls();
    syncRevengeButton();
    if (typeof syncFriendsUI === 'function') syncFriendsUI();
  }

  let accModalMode = 'register';
  let shopSkinPreviewPose = {};
  let shopPetPreviewPose = {};
  let teacherGuestUnlocked = false;
  let pendingTeacherGuestMode = false;
  let pendingRoomInvite = '';
  let authResumeGuardTimer = null;

  function isTeacherPrivileged() {
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    const isTeacherAcc = Boolean(QF.Net && QF.Net.isLoggedIn && QF.Net.isLoggedIn() && acc && acc.isTeacher);
    return isTeacherAcc || Boolean(teacherGuestUnlocked);
  }

  function syncClassroomControls() {
    const cfg = QF.STATE.settings || {};
    const isPhoneLand = Boolean(QF.isPhoneLandscape && QF.isPhoneLandscape());
    const isPhoneCompact = window.innerWidth <= 820 || isPhoneLand;
    const kbOn = Boolean(cfg.keyboardMode) && !isPhoneCompact;
    const sbOn = Boolean(cfg.smartboardMode);
    const teacherActive = isTeacherPrivileged();
    document.body.classList.toggle('kb-mode', kbOn);
    document.body.classList.toggle('is-teacher-bar', teacherActive);

    const drawerBtn = $('teacherDrawerBtn');
    if (drawerBtn) {
      drawerBtn.style.display = (teacherActive && isPhoneCompact) ? 'inline-flex' : 'none';
      if (!drawerBtn.dataset.bound) {
        drawerBtn.dataset.bound = '1';
        onTap(drawerBtn, () => {
          QF.Audio.unlock(); QF.Audio.blip();
          document.body.classList.toggle('teacher-drawer-open');
        });
      }
    }
    const tBar = $('teacherClassBar');
    if (tBar) {
      tBar.style.display = teacherActive ? 'flex' : 'none';
      if (!tBar.dataset.drawerCloseBound) {
        tBar.dataset.drawerCloseBound = '1';
        tBar.querySelectorAll('button').forEach(b => {
          b.addEventListener('click', () => document.body.classList.remove('teacher-drawer-open'));
        });
      }
    }
    if (isTeacherPrivileged() && $('blitzJoinBanner')) {
      $('blitzJoinBanner').style.display = 'none';
    }
    const kbMain = $('tKeyboardToggleBtn');
    if (kbMain) {
      kbMain.textContent = `⌨️ KEYBOARD: ${kbOn ? 'ON' : 'OFF'}`;
      kbMain.classList.toggle('on', kbOn);
    }
    document.querySelectorAll('.t-quick-kb').forEach(btn => {
      btn.textContent = `⌨️ KEYBOARD: ${kbOn ? 'ON' : 'OFF'}`;
      btn.classList.toggle('on', kbOn);
    });
    const kbHud = $('kbHudBtn');
    if (kbHud) {
      kbHud.classList.toggle('on', kbOn);
      kbHud.classList.toggle('off', !kbOn);
    }
    const bSeg = $('settingsBoardSeg');
    if (bSeg) bSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(sbOn)));
    const kSeg = $('settingsKbSeg');
    if (kSeg) kSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(kbOn)));
    const vSeg = $('settingsVoiceSeg');
    if (vSeg) vSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(Boolean(cfg.voiceReadAloud))));
    if (QF.STATE.screen === 'battle') requestAnimationFrame(() => syncArenaLayout(true));
  }

  function isAccountUnlocked() {
    if (teacherGuestUnlocked) return true;
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    return Boolean(QF.Net && QF.Net.isLoggedIn && QF.Net.isLoggedIn() && acc);
  }

  function openAccountGate(welcomeMsg, mode) {
    if (mode) accModalMode = mode;
    if ($('profileErr')) $('profileErr').style.display = 'none';
    if ($('profileWelcome')) {
      if (welcomeMsg) {
        $('profileWelcome').innerHTML = welcomeMsg;
      } else {
        $('profileWelcome').innerHTML = '🔒 <b>Account Required to Play!</b> Sign up for your personal J1 Student Account (or Log In) to battle, earn Storm Coins, unlock Skins &amp; Pets, and save class rankings. <em>(Practice game only — not real test marks!)</em>';
      }
      $('profileWelcome').style.display = 'block';
    }
    if ($('studentNameInput') && !$('studentNameInput').value.trim() && QF.STATE.settings.studentName) {
      $('studentNameInput').value = QF.STATE.settings.studentName;
    }
    if ($('studentClassNoInput') && !$('studentClassNoInput').value.trim() && QF.STATE.settings.studentClassNo) {
      $('studentClassNoInput').value = QF.STATE.settings.studentClassNo;
    }
    if ($('studentClassSelect') && QF.STATE.settings.studentClass) {
      $('studentClassSelect').value = QF.STATE.settings.studentClass;
    }
    if ($('studentStreamClassSelect') && QF.STATE.settings.studentStreamClass) {
      $('studentStreamClassSelect').value = QF.STATE.settings.studentStreamClass;
    }
    syncAccountModalState();
    $('profileModal')?.classList.add('show');
  }

  function requireAccountUnlocked(welcomeMsg) {
    if (isAccountUnlocked()) return true;
    openAccountGate(welcomeMsg);
    return false;
  }

  function syncLegacyRecoverBox(explicitSaved) {
    const box = $('accRecoverBox');
    if (!box) return;
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    const loggedIn = Boolean(QF.Net && QF.Net.isLoggedIn && QF.Net.isLoggedIn() && acc);
    const inTeacherGuest = Boolean(teacherGuestUnlocked && !loggedIn);
    const saved = explicitSaved || (!loggedIn && QF.Net && QF.Net.getSavedLegacyAccount ? QF.Net.getSavedLegacyAccount() : null);
    if (loggedIn || inTeacherGuest || !saved || !saved.username) {
      box.style.display = 'none';
      return;
    }
    const skins = Array.isArray(saved.ownedItems)
      ? saved.ownedItems.filter(id => typeof id === 'string' && id.startsWith('skin_') && id !== 'skin_classic').length
      : 0;
    const clsPart = `${saved.className || 'Junior 1A'}${saved.classNo ? ' #' + saved.classNo : ''}`;
    if ($('accRecoverSummary')) {
      $('accRecoverSummary').textContent = `${saved.username} • ${clsPart} • LV.${saved.level || 1} • 🪙 ${saved.coins || 0}${skins ? ` • 🎨 ${skins} Skin${skins > 1 ? 's' : ''}` : ''}`;
    }
    if ($('recoverPinInput')) $('recoverPinInput').value = '';
    box.style.display = 'flex';
  }

  function syncAccountModalState() {
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    const loggedIn = Boolean(QF.Net && QF.Net.isLoggedIn && QF.Net.isLoggedIn() && acc);
    const isTeacherAcc = Boolean(loggedIn && acc.isTeacher);
    const isGuestAcc = Boolean(loggedIn && acc.isGuest);
    const inTeacherGuest = Boolean(teacherGuestUnlocked && !loggedIn);
    const unlocked = isAccountUnlocked();
    syncLegacyRecoverBox();
    $('profileModal')?.classList.toggle('auth-locked', !unlocked);
    if ($('profileCloseBtn')) $('profileCloseBtn').style.display = unlocked ? '' : 'none';
    if ($('profileModalTitle')) {
      $('profileModalTitle').textContent = inTeacherGuest
        ? '📺 CLASSROOM GUEST MODE'
        : isTeacherAcc
          ? '👨‍🏫 TEACHER ACCOUNT'
          : isGuestAcc
            ? '🎭 VISITOR DEMO ACCOUNT'
            : loggedIn
              ? '👤 MY STUDENT ACCOUNT'
              : '🔒 SIGN IN TO PLAY';
    }
    if ($('accLoggedBar')) {
      $('accLoggedBar').style.display = loggedIn ? 'flex' : 'none';
      $('accLoggedBar').classList.toggle('is-teacher', isTeacherAcc);
      $('accLoggedBar').classList.toggle('is-guest-demo', isGuestAcc);
    }
    if ($('profileLogoutBtn')) {
      $('profileLogoutBtn').textContent = isGuestAcc ? '🚪 EXIT VISITOR DEMO' : '🚪 LOG OUT';
    }
    if (!loggedIn && $('albMasteryCard')) $('albMasteryCard').style.display = 'none';
    if ($('accTeacherQuickPanel')) $('accTeacherQuickPanel').style.display = isTeacherAcc ? 'flex' : 'none';
    if ($('accGuestBar')) $('accGuestBar').style.display = inTeacherGuest ? 'flex' : 'none';
    if ($('accModeTabs')) $('accModeTabs').style.display = (loggedIn || inTeacherGuest) ? 'none' : '';
    if ($('registerPinRow')) $('registerPinRow').style.display = loggedIn ? 'none' : '';

    if (inTeacherGuest) {
      if ($('profileWelcome')) $('profileWelcome').style.display = 'none';
      if ($('accLoginFields')) $('accLoginFields').style.display = 'none';
      if ($('accTeacherFields')) $('accTeacherFields').style.display = 'none';
      if ($('accGuestDemoFields')) $('accGuestDemoFields').style.display = 'none';
      if ($('accRegisterFields')) $('accRegisterFields').style.display = 'none';
    } else if (loggedIn && acc) {
      if ($('albLevelBadge')) $('albLevelBadge').textContent = isTeacherAcc ? '👨‍🏫 ADMIN' : isGuestAcc ? '🎭 DEMO' : `LV.${acc.level || 1}`;
      if ($('albName')) $('albName').textContent = acc.username.toUpperCase();
      if ($('albTitle')) $('albTitle').textContent = acc.titleName || (isTeacherAcc ? 'Master Teacher' : isGuestAcc ? 'Visitor Demo' : 'Grammar Rookie');
      if ($('albCoinsBadge')) $('albCoinsBadge').textContent = `🪙 ${acc.coins || 0}`;
      const xpPct = (isTeacherAcc || isGuestAcc)
        ? 100
        : Math.max(0, Math.min(100, Math.round(((acc.xp || 0) / Math.max(1, acc.xpNext || 100)) * 100)));
      if ($('albXpFill')) $('albXpFill').style.width = `${xpPct}%`;
      if ($('albXpText')) {
        $('albXpText').textContent = isTeacherAcc
          ? 'ALL ADMIN TOOLS & AURAS UNLOCKED'
          : isGuestAcc
            ? 'SANDBOX • DOES NOT AFFECT STUDENT DATA'
            : `${acc.xp || 0} / ${acc.xpNext || 100} XP`;
      }
      const mCard = $('albMasteryCard');
      if (mCard) {
        if (isTeacherAcc) {
          mCard.style.display = 'none';
          mCard.innerHTML = '';
        } else {
          const st = acc.stats || {};
          const matches = Number(st.matches) || 0;
          const wins = Number(st.wins) || 0;
          const wr = matches > 0 ? Math.round((wins / matches) * 100) : 0;
          const bestCombo = Number(st.bestCombo) || 0;
          const mistakeCnt = Array.isArray(acc.mistakes) ? acc.mistakes.length : (Number(acc.mistakeCount) || 0);
          const prog = QF.PROGRESSION || {};
          const totalSkins = (prog.SHOP_ITEMS || []).filter(it => it.kind === 'skin' && it.fighterId).length || 15;
          const ownedSkins = (Array.isArray(acc.ownedItems) ? acc.ownedItems : []).filter(id => String(id).startsWith('skin_') && id !== 'skin_classic').length;
          const mObj = (acc.mastery && typeof acc.mastery === 'object') ? acc.mastery : {};
          const ranked = Object.entries(mObj)
            .filter(([, m]) => m && (m.xp > 0 || m.matches > 0))
            .sort((a, b) => (Number(b[1].xp) || 0) - (Number(a[1].xp) || 0));
          let topHeroHtml = '<span><b>TOP HERO</b><small>Play 1 match to unlock</small></span>';
          if (ranked.length) {
            const [fid, fm] = ranked[0];
            const fObj = (QF.FIGHTERS || []).find(f => f.id === fid);
            const tier = prog.getMasteryInfo ? prog.getMasteryInfo(fm.xp) : { icon: '🌱', label: 'ROOKIE', color: '#94a3b8' };
            topHeroHtml = `<span><b>TOP HERO</b><small style="color:${tier.color}">${tier.icon} ${escapeHtml(fObj ? fObj.short : fid.toUpperCase())} (${tier.label})</small></span>`;
          }
          mCard.innerHTML = `
            <div class="amc-row">
              <span><b>WIN RATE</b><small>${wr}% (${wins}/${matches})</small></span>
              <span><b>BEST STREAK</b><small>🔥 ${bestCombo}×</small></span>
              <span><b>MISTAKES</b><small>📝 ${mistakeCnt}</small></span>
              <span><b>SKINS</b><small>🎨 ${ownedSkins}/${totalSkins}</small></span>
              <span><b>TOWER</b><small>🗼 Floor ${(st.bestTowerFloor || 0)}</small></span>
              ${topHeroHtml}
            </div>
          `;
          mCard.style.display = 'block';
        }
      }
      if ($('accLoginFields')) $('accLoginFields').style.display = 'none';
      if ($('accTeacherFields')) $('accTeacherFields').style.display = 'none';
      if ($('accGuestDemoFields')) $('accGuestDemoFields').style.display = 'none';
      if ($('accRegisterFields')) $('accRegisterFields').style.display = (isTeacherAcc || isGuestAcc) ? 'none' : 'flex';
      if ($('studentNameInput')) {
        $('studentNameInput').value = acc.username;
        $('studentNameInput').readOnly = true;
      }
      if ($('profileSaveBtn')) $('profileSaveBtn').textContent = '✓ UPDATE CLASS DETAILS';
    } else {
      if ($('studentNameInput')) $('studentNameInput').readOnly = false;
      if ($('accLoginFields')) $('accLoginFields').style.display = accModalMode === 'login' ? 'flex' : 'none';
      if ($('accTeacherFields')) $('accTeacherFields').style.display = accModalMode === 'teacher' ? 'flex' : 'none';
      if ($('accGuestDemoFields')) $('accGuestDemoFields').style.display = accModalMode === 'guest' ? 'flex' : 'none';
      if ($('accRegisterFields')) $('accRegisterFields').style.display = (accModalMode === 'login' || accModalMode === 'teacher' || accModalMode === 'guest') ? 'none' : 'flex';
      if ($('profileSaveBtn')) $('profileSaveBtn').textContent = '✨ CREATE ACCOUNT (+50 🪙)';
    }
    if ($('accModeTabs')) {
      $('accModeTabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.accmode === accModalMode));
    }
  }

  function applyAccountToSettings(acc) {
    if (!acc) return;
    QF.STATE.settings.studentName = acc.username || '';
    QF.STATE.settings.studentClassNo = acc.classNo || '';
    QF.STATE.settings.studentClass = acc.className || 'Junior 1A';
    QF.STATE.settings.studentStreamClass = acc.streamClass || 'J1 Class 1';
    QF.STATE.players[0].name = acc.username ? acc.username.toUpperCase().slice(0, 16) : 'TEAM ALPHA';
    try {
      if (window.localStorage) {
        window.localStorage.setItem('qf_name', QF.STATE.settings.studentName);
        window.localStorage.setItem('qf_class_no', QF.STATE.settings.studentClassNo);
        window.localStorage.setItem('qf_class', QF.STATE.settings.studentClass);
        window.localStorage.setItem('qf_stream_class', QF.STATE.settings.studentStreamClass);
        window.localStorage.removeItem('qf_onboard_skipped');
      }
    } catch (_) {}
    const m = QF.Battle && QF.Battle.getMatch && QF.Battle.getMatch();
    if (m && m.sides) {
      const localIdx = QF.getLocalSide ? QF.getLocalSide() : 0;
      if (m.sides[localIdx]) {
        const eqSkins = (acc.equippedSkins && typeof acc.equippedSkins === 'object') ? { ...acc.equippedSkins } : {};
        m.sides[localIdx].cosmeticAura = acc.equippedAura || 'aura_none';
        m.sides[localIdx].cosmeticSkins = eqSkins;
        m.sides[localIdx].cosmeticSkin = eqSkins[m.sides[localIdx].fighter?.id] || '';
        m.sides[localIdx].cosmeticPet = acc.equippedPet || 'pet_none';
        m.sides[localIdx].cosmeticFinisher = acc.equippedFinisher || 'fin_classic';
      }
    }
    renderHubHero();
    syncProfileHeader();
    if ($('towerBestSub')) {
      const bf = (acc.stats && acc.stats.bestTowerFloor) || 0;
      $('towerBestSub').textContent = `Best: Floor ${bf} • Relic Climb`;
    }
  }

  function renderRewardsModal() {
    const prog = QF.PROGRESSION || {};
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    const loggedIn = Boolean(QF.Net && QF.Net.isLoggedIn && QF.Net.isLoggedIn() && acc);

    if ($('rmLevelBadge')) $('rmLevelBadge').textContent = loggedIn ? `LV.${acc.level || 1}` : 'GUEST';
    if ($('rmCoinsBadge')) $('rmCoinsBadge').textContent = loggedIn ? `🪙 ${acc.coins || 0}` : '🪙 0';

    const dailyView = $('rmDailyView');
    const missView = $('rmMissionsView');
    const passView = $('rmPassView');
    const shopView = $('rmShopView');
    const vouchersView = $('rmVouchersView');

    if (!loggedIn) {
      const guestHtml = `
        <div class="rm-guest-box">
          <b>🔐 Log in or Create a Student Account to Earn Rewards!</b>
          <p>Collect Daily Login Streaks, earn Storm Coins &amp; XP, unlock Character Skins, Companion Pets &amp; KO Stamps, and redeem Classroom Perks!</p>
          <button type="button" class="btn big" id="rmGuestLoginBtn">✨ LOG IN / CREATE ACCOUNT</button>
        </div>
      `;
      if (dailyView) dailyView.innerHTML = guestHtml;
      if (missView) missView.innerHTML = guestHtml;
      if (passView) passView.innerHTML = guestHtml;
      if (shopView) shopView.innerHTML = guestHtml;
      if (vouchersView) vouchersView.innerHTML = guestHtml;
      [dailyView, missView, passView, shopView, vouchersView].forEach(v => {
        const b = v && v.querySelector('#rmGuestLoginBtn');
        if (b) onTap(b, () => {
          QF.Audio.blip();
          $('rewardsModal')?.classList.remove('show');
          $('profileModal')?.classList.add('show');
          syncAccountModalState();
        });
      });
      return;
    }

    if (dailyView) {
      const days = prog.DAILY_REWARDS || [];
      const curDay = Math.max(1, Math.min(7, acc.loginStreak || 1));
      const canClaim = Boolean(acc.canClaimDaily);
      dailyView.innerHTML = `
        <div class="rm-sub-head">
          <span>🔥 LOGIN STREAK: <b>DAY ${curDay} / 7</b></span>
          <small>${canClaim ? 'Tap Claim to collect today’s bonus!' : '✓ Today’s reward claimed — come back tomorrow!'}</small>
        </div>
        <div class="daily-grid">
          ${days.map(d => {
            const isPast = d.day < curDay;
            const isToday = d.day === curDay;
            const claimed = isPast || (isToday && !canClaim);
            const ready = isToday && canClaim;
            return `
              <div class="day-card ${claimed ? 'claimed' : ''} ${ready ? 'ready' : ''}">
                <span class="dc-day">DAY ${d.day}</span>
                <b class="dc-coins">🪙 +${d.coins}</b>
                <small class="dc-xp">+${d.xp} XP${d.unlockItem ? ' • 🐉 Aura' : ''}</small>
                <span class="dc-state">${claimed ? '✓ CLAIMED' : ready ? '🎁 TODAY!' : escapeHtml(d.label)}</span>
              </div>
            `;
          }).join('')}
        </div>
        ${canClaim ? `<button id="claimDailyBtn" type="button" class="btn huge rm-claim-big">🎁 CLAIM DAY ${curDay} REWARD!</button>` : ''}
      `;
      const cBtn = dailyView.querySelector('#claimDailyBtn');
      if (cBtn) {
        onTap(cBtn, () => {
          QF.Audio.unlock();
          QF.Audio.select();
          if (QF.Net && QF.Net.claimDailyReward) QF.Net.claimDailyReward();
        });
      }
    }

    if (missView) {
      const defs = prog.DAILY_MISSIONS || [];
      const ms = acc.missions || {};
      missView.innerHTML = `
        <div class="rm-sub-head">
          <span>📋 TODAY’S MISSIONS (${escapeHtml(acc.today || '')})</span>
          <small>Resets every day — play Sprint, Versus, or Raid Bosses!</small>
        </div>
        <div class="mission-list">
          ${defs.map(d => {
            const st = ms[d.id] || { progress: 0, claimed: false };
            const p = Math.min(d.target, st.progress || 0);
            const pct = Math.round((p / Math.max(1, d.target)) * 100);
            const done = p >= d.target;
            const canClaim = done && !st.claimed;
            return `
              <div class="mission-row ${st.claimed ? 'claimed' : canClaim ? 'ready' : ''}">
                <span class="mr-icon">${d.icon}</span>
                <div class="mr-main">
                  <div class="mr-title"><b>${escapeHtml(d.name)}</b> <small>${escapeHtml(d.desc)}</small></div>
                  <div class="mr-prog-wrap">
                    <div class="mr-bar"><i style="width:${pct}%"></i></div>
                    <span>${p}/${d.target}</span>
                  </div>
                </div>
                <div class="mr-act">
                  <span class="mr-rew">🪙${d.coins} + ${d.xp}XP</span>
                  ${st.claimed
                    ? '<span class="mr-done">✓ DONE</span>'
                    : canClaim
                      ? `<button type="button" class="btn small rm-claim-m" data-mid="${escapeAttr(d.id)}">CLAIM!</button>`
                      : '<span class="mr-wait">IN PROGRESS</span>'}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
      missView.querySelectorAll('.rm-claim-m').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.unlock();
          QF.Audio.select();
          if (QF.Net && QF.Net.claimMission) QF.Net.claimMission(btn.dataset.mid);
        });
      });
    }

    if (passView) {
      const tiers = prog.STORM_PASS_TIERS || [];
      const curStars = Math.max(0, Number(acc.passXp) || 0);
      const maxStars = tiers.length ? tiers[tiers.length - 1].stars : 500;
      const pct = Math.max(0, Math.min(100, Math.round((curStars / Math.max(1, maxStars)) * 100)));
      const claimedSet = new Set(Array.isArray(acc.passClaimed) ? acc.passClaimed : []);
      passView.innerHTML = `
        <div class="rm-sub-head">
          <span>🏆 WEEKLY STORM PASS (${escapeHtml(acc.passWeek || 'THIS WEEK')})</span>
          <small>⭐ ${curStars} / ${maxStars} Stars • Earn Pass Stars from every duel &amp; Tower floor!</small>
        </div>
        <div class="pass-progress-wrap">
          <div class="pass-bar"><i style="width:${pct}%"></i></div>
          <span class="pass-pct">${pct}%</span>
        </div>
        <div class="pass-grid">
          ${tiers.map(t => {
            const isClaimed = claimedSet.has(t.tier);
            const isReady = curStars >= t.stars && !isClaimed;
            return `
              <div class="pass-tier ${isClaimed ? 'claimed' : ''} ${isReady ? 'ready' : ''}">
                <div class="pt-head">
                  <span class="pt-num">TIER ${t.tier}</span>
                  <span class="pt-stars">⭐ ${t.stars}</span>
                </div>
                <b>${escapeHtml(t.title)}</b>
                <small>${escapeHtml(t.rewardLabel)}</small>
                <div class="pt-foot">
                  ${isClaimed
                    ? '<span class="pt-done">✓ CLAIMED</span>'
                    : isReady
                      ? `<button type="button" class="btn small rm-claim-pass" data-tier="${t.tier}">CLAIM!</button>`
                      : `<span class="mr-wait">${t.stars - curStars} ⭐ LEFT</span>`}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
      passView.querySelectorAll('.rm-claim-pass').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.unlock();
          QF.Audio.select();
          if (QF.Net && QF.Net.claimPassTier) QF.Net.claimPassTier(Number(btn.dataset.tier));
        });
      });
    }

    if (shopView) {
      const owned = new Set(acc.ownedItems || []);
      const allShop = (prog.SHOP_ITEMS || []).filter(it => !it.teacherOnly || acc.isTeacher || owned.has(it.id));
      const catTabs = [
        { k: 'hero',     lbl: '👨‍🏫 HEROES' },
        { k: 'skin',     lbl: '🎨 SKINS' },
        { k: 'pet',      lbl: '🐾 PETS' },
        { k: 'finisher', lbl: '💥 FINISHERS' },
        { k: 'aura',     lbl: '✨ AURAS' },
        { k: 'frame',    lbl: '🖼️ FRAMES' },
        { k: 'title',    lbl: '🏷️ TITLES' }
      ];
      const heroUnlocks = prog.HERO_UNLOCKS || [];
      const totalCorrect = Math.max(0, Number(acc.stats && acc.stats.correct) || 0);
      const bossClearsTotal = Math.max(0, Number(acc.stats && acc.stats.bossClears) || 0);
      const heroQuizzes = (acc.heroQuizzes && typeof acc.heroQuizzes === 'object') ? acc.heroQuizzes : {};
      const heroDropHtml = `
          <div class="skin-drop-banner hero-drop-banner">
            <span>👨‍🏫 <b>SPECIAL SENSEI HEROES</b> (Unlock FREE by Completing Fun Classroom Tasks!)</span>
            <small>No Coins needed — complete each Sensei's fun classroom challenge to unlock FREE!</small>
          </div>
          <div class="hero-unlock-list">
            ${heroUnlocks.map(def => {
              const f = (QF.FIGHTERS || []).find(x => x.id === def.fighterId);
              if (!f) return '';
              const isUnlocked = Boolean(acc.isTeacher || owned.has(def.itemId));
              const pose = shopHeroPreviewPose[f.id] || 'idle';
              const poseMap = {
                idle: '🧍 IDLE',
                awakened: f.id === 'mrbryan' ? '⚡ NEN' : '🃏 AWAKEN',
                skill: `${f.skillIcon || '✨'} SKILL`,
                attack: '⚔️ ATK'
              };
              const artUrl = QF.Characters.getSpriteUrl(f.id, pose, pose === 'awakened', '');
              const isBossUnlock = def.mode === 'boss_raid';
              const arch = (QF.ARCHETYPES && QF.ARCHETYPES[f.archetype]) || { icon: '🎲', label: 'TRICK', color: '#a855f7' };

              let tasksHtml = '';
              let actionsHtml = '';
              let quizBoxHtml = '';
              let canClaim = false;

              if (isBossUnlock) {
                const target = Math.max(1, Number(def.bossClearsTarget) || 1);
                const bCur = acc.isTeacher ? target : Math.min(target, bossClearsTotal);
                const bPct = Math.round((bCur / target) * 100);
                const bDone = bCur >= target;
                canClaim = !isUnlocked && bDone;
                tasksHtml = `
                  <div class="hu-tasks">
                    <div class="hu-task-row ${bDone ? 'done' : ''}">
                      <div class="hu-tmeta">
                        <b>${bDone ? '✅' : '👹'} Task: ${escapeHtml(def.taskLabel || `Complete ${target} Boss Raid`)}</b>
                        <span>${bCur} / ${target}</span>
                      </div>
                      <div class="hu-task-bar"><i style="width:${bPct}%"></i></div>
                    </div>
                  </div>
                `;
                actionsHtml = `
                  <div class="hu-actions">
                    ${isUnlocked
                      ? `<button type="button" class="btn small on hu-play-hero" data-heroid="${escapeAttr(f.id)}">▶ PLAY AS ${escapeHtml(f.short)}</button>`
                      : canClaim
                        ? `<button type="button" class="btn small on hu-claim-btn" data-heroid="${escapeAttr(f.id)}">🔓 UNLOCK ${escapeHtml(f.short)} FREE!</button>`
                        : `<button type="button" class="btn small alt hu-boss-btn" data-heroid="${escapeAttr(f.id)}">👹 GO TO BOSS RAID</button>`}
                  </div>
                `;
              } else {
                const gCur = acc.isTeacher ? def.grammarTarget : Math.min(def.grammarTarget, totalCorrect);
                const gPct = Math.round((gCur / Math.max(1, def.grammarTarget)) * 100);
                const gDone = gCur >= def.grammarTarget;
                const qState = heroQuizzes[f.id] || { bestScore: 0, passed: false };
                const qScore = acc.isTeacher ? def.quizTarget : Math.min(def.quizTarget, Number(qState.bestScore) || 0);
                const qPct = Math.round((qScore / Math.max(1, def.quizTarget)) * 100);
                const qDone = Boolean(acc.isTeacher || qState.passed || qScore >= def.quizTarget);
                canClaim = !isUnlocked && gDone && qDone;
                const quizOpen = activeHeroQuizId === f.id;
                const ansArr = heroQuizSelections[f.id] || [];
                const answeredCnt = ansArr.filter(v => v !== undefined && v !== null && v >= 0).length;
                const fb = heroQuizFeedback[f.id] || null;
                tasksHtml = `
                  <div class="hu-tasks">
                    <div class="hu-task-row ${gDone ? 'done' : ''}">
                      <div class="hu-tmeta">
                        <b>${gDone ? '✅' : '📚'} Task 1: Answer ${def.grammarTarget} Grammar Qs</b>
                        <span>${gCur} / ${def.grammarTarget}</span>
                      </div>
                      <div class="hu-task-bar"><i style="width:${gPct}%"></i></div>
                    </div>
                    <div class="hu-task-row ${qDone ? 'done' : ''}">
                      <div class="hu-tmeta">
                        <b>${qDone ? '✅' : '🎯'} Task 2: ${escapeHtml(def.quizTitle)}</b>
                        <span>${qScore} / ${def.quizTarget}</span>
                      </div>
                      <div class="hu-task-bar"><i style="width:${qPct}%"></i></div>
                    </div>
                  </div>
                `;
                actionsHtml = `
                  <div class="hu-actions">
                    <button type="button" class="btn small ${qDone ? 'alt' : ''} hu-toggle-quiz" data-heroid="${escapeAttr(f.id)}">
                      ${quizOpen ? '▲ HIDE QUIZ' : qDone ? '🔄 RETAKE 5-Q QUIZ' : '🎯 TAKE 5-Q QUIZ'}
                    </button>
                    ${isUnlocked
                      ? `<button type="button" class="btn small on hu-play-hero" data-heroid="${escapeAttr(f.id)}">▶ PLAY AS ${escapeHtml(f.short)}</button>`
                      : canClaim
                        ? `<button type="button" class="btn small on hu-claim-btn" data-heroid="${escapeAttr(f.id)}">🔓 UNLOCK ${escapeHtml(f.short)} FREE!</button>`
                        : !gDone
                          ? `<button type="button" class="btn small alt hu-practice-btn">⚔️ PLAY GRAMMAR (${def.grammarTarget - gCur} LEFT)</button>`
                          : ''}
                  </div>
                `;
                quizBoxHtml = quizOpen ? `
                  <div class="hu-quiz-box">
                    <div class="hu-qhead">
                      <b>🎯 ${escapeHtml(def.quizTitle)}</b>
                      <small>${escapeHtml(def.quizSubtitle)}</small>
                    </div>
                    <div class="hu-qlist">
                      ${def.quizQuestions.map((qq, qIdx) => {
                        const picked = ansArr[qIdx];
                        const flagOk = fb && Array.isArray(fb.correctFlags) ? fb.correctFlags[qIdx] : null;
                        return `
                          <div class="hu-q-item ${flagOk === true ? 'q-right' : flagOk === false ? 'q-wrong' : ''}">
                            <div class="hu-qtxt"><b>Q${qIdx + 1}.</b> ${escapeHtml(qq.q)} ${flagOk === true ? '✅' : flagOk === false ? '❌ Try again!' : ''}</div>
                            <div class="hu-q-opts">
                              ${qq.choices.map((ch, cIdx) => `
                                <button type="button" class="hu-opt-btn ${picked === cIdx ? 'selected' : ''}" data-hq-hero="${escapeAttr(f.id)}" data-hq-q="${qIdx}" data-hq-c="${cIdx}">
                                  ${String.fromCharCode(65 + cIdx)}. ${escapeHtml(ch)}
                                </button>
                              `).join('')}
                            </div>
                          </div>
                        `;
                      }).join('')}
                    </div>
                    <div class="hu-qfoot">
                      <button type="button" class="btn small ${answeredCnt === def.quizQuestions.length ? 'on' : 'disabled'} hu-submit-quiz" data-heroid="${escapeAttr(f.id)}">
                        ✓ SUBMIT QUIZ (${answeredCnt}/${def.quizQuestions.length})
                      </button>
                      <button type="button" class="btn small alt hu-toggle-quiz" data-heroid="${escapeAttr(f.id)}">CLOSE</button>
                    </div>
                  </div>
                ` : '';
              }

              return `
                <div class="hero-unlock-card ${isUnlocked ? 'unlocked' : canClaim ? 'claimable' : ''}" data-hero-card="${escapeAttr(f.id)}" style="--hc:${f.color || '#2563eb'}">
                  <div class="hu-top">
                    <div class="hu-stage">
                      <img class="hu-art" src="${escapeAttr(artUrl)}" alt="${escapeAttr(f.name)}">
                      <button type="button" class="sk-pose-btn hero-pose-btn" data-heroid="${escapeAttr(f.id)}" title="Preview Combat Pose">${poseMap[pose] || '🧍 IDLE'} ↻</button>
                    </div>
                    <div class="hu-info">
                      <div class="hu-badges">
                        <span class="sk-rarity">${arch.icon} ${escapeHtml(arch.label)}</span>
                        <span class="sk-fighter">${escapeHtml(f.element)}</span>
                        <span class="hu-status ${isUnlocked ? 'on' : ''}">${isUnlocked ? '✓ UNLOCKED' : canClaim ? '🎉 READY TO CLAIM!' : '🔒 TASK UNLOCK'}</span>
                      </div>
                      <h4>${escapeHtml(f.name)} <small>${escapeHtml(f.title)}</small></h4>
                      <p class="hu-quote">"${escapeHtml(f.quote)}"</p>
                      <div class="hu-kit">
                        <span><b>${f.skillIcon} ${escapeHtml(f.skillName)}</b>: ${escapeHtml(f.skillDesc)}</span>
                        <span><b>${escapeHtml(f.awaken.badge)} ${escapeHtml(f.awaken.name)}</b>: ${escapeHtml(f.awaken.desc)}</span>
                      </div>
                      ${tasksHtml}
                      ${actionsHtml}
                    </div>
                  </div>
                  ${quizBoxHtml}
                </div>
              `;
            }).join('')}
          </div>
        `;
      const eqSkins = (acc.equippedSkins && typeof acc.equippedSkins === 'object') ? acc.equippedSkins : {};
      const prevF = (QF.FIGHTERS && QF.FIGHTERS[hubHeroIdx % QF.FIGHTERS.length]) || QF.FIGHTERS[0];
      const prevSkinId = prevF ? (eqSkins[prevF.id] || '') : '';
      const curSkin = (prevSkinId && allShop.find(x => x.id === prevSkinId && x.kind === 'skin')) || { icon: '🎨', name: 'Original Classic' };
      const curPet = allShop.find(x => x.id === (acc.equippedPet || 'pet_none')) || { icon: '—', name: 'No Companion' };
      const curFin = allShop.find(x => x.id === (acc.equippedFinisher || 'fin_classic')) || { icon: '💥', name: 'Classic K.O.' };
      const curAura = allShop.find(x => x.id === (acc.equippedAura || 'aura_none')) || { icon: '✨', name: 'Standard Ring' };
      const items = allShop.filter(it => it.kind === activeShopCategory && (it.kind !== 'skin' || (it.fighterId && it.sprites)));
      const badges = prog.BADGES || [];
      const unlockedBadges = new Set(acc.badges || []);
      const isItemEquipped = it => {
        if (it.kind === 'skin') return Boolean(it.fighterId && eqSkins[it.fighterId] === it.id);
        if (it.kind === 'pet') return (acc.equippedPet || 'pet_none') === it.id;
        if (it.kind === 'finisher') return (acc.equippedFinisher || 'fin_classic') === it.id;
        if (it.kind === 'aura') return (acc.equippedAura || 'aura_none') === it.id;
        if (it.kind === 'frame') return (acc.equippedFrame || 'frame_none') === it.id;
        return (acc.equippedTitle || 'title_rookie') === it.id;
      };
      const kindLabel = k => k === 'skin' ? 'BESPOKE SKIN' : k === 'pet' ? 'COMPANION PET' : k === 'finisher' ? 'KO FINISHER' : k === 'aura' ? 'BATTLE AURA' : k === 'frame' ? 'PORTRAIT FRAME' : 'HERO TITLE';
      const skinsOwnedCount = allShop.filter(it => it.kind === 'skin' && it.fighterId && owned.has(it.id)).length;
      const skinsTotalCount = allShop.filter(it => it.kind === 'skin' && it.fighterId).length;
      const skinDropHtml = `
          <div class="skin-drop-banner">
            <span>🔥 <b>ALL ${skinsTotalCount} FIGHTER LEGENDS COLLECTED</b> (${skinsOwnedCount}/${skinsTotalCount} Owned)</span>
            <small>100% roster unlocked with Ultra-HD bespoke skins &amp; multi-pose combat animations!</small>
          </div>
          <div class="shop-grid skins-showcase">
            ${items.map(it => {
              const isOwned = owned.has(it.id);
              const isEquipped = isItemEquipped(it);
              const canAfford = (acc.coins || 0) >= it.price;
              const pose = shopSkinPreviewPose[it.id] || 'idle';
              const poseLabel = pose === 'attack' ? '⚔️ ATK' : pose === 'skill' ? '⚡ SKL' : '🧍 IDLE';
              const artUrl = (it.sprites && (it.sprites[pose] || it.sprites.idle)) || '';
              const rarity = (it.rarity || 'EPIC').toUpperCase();
              const fighterObj = (QF.FIGHTERS || []).find(f => f.id === it.fighterId);
              return `
                <div class="skin-card rarity-${rarity.toLowerCase()} ${isEquipped ? 'equipped' : ''}" style="--sc:${it.color}">
                  <div class="sk-head">
                    <span class="sk-rarity">${rarity}</span>
                    <span class="sk-fighter">${escapeHtml(fighterObj ? fighterObj.short : it.fighterId)}</span>
                  </div>
                  <div class="sk-stage">
                    <img class="sk-art" src="${escapeAttr(QF.Characters.getThumbUrl ? QF.Characters.getThumbUrl(artUrl) : artUrl)}" onerror="this.onerror=null;this.src='${escapeAttr(artUrl)}'" loading="lazy" decoding="async" alt="${escapeAttr(it.name)}">
                    <button type="button" class="sk-pose-btn" data-skinid="${escapeAttr(it.id)}" title="Preview Combat Pose">${poseLabel} ↻</button>
                  </div>
                  <div class="sk-title">
                    <b>${it.icon} ${escapeHtml(it.name)}</b>
                    <small>${escapeHtml(it.desc)}</small>
                  </div>
                  <button type="button" class="btn small ${isEquipped ? 'on' : isOwned ? 'alt' : (canAfford ? '' : 'disabled')} si-btn" data-iid="${escapeAttr(it.id)}" data-owned="${isOwned ? '1' : '0'}">
                    ${isEquipped ? '✓ EQUIPPED (UNEQUIP)' : isOwned ? 'EQUIP SKIN' : `🪙 ${it.price} BUY`}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        `;
      const petItems = items.filter(it => it.id !== 'pet_none' && it.sprites);
      const eqPetId = acc.equippedPet || 'pet_none';
      const petDropHtml = `
          <div class="skin-drop-banner pet-drop-banner">
            <span>🐾 <b>ANIME BATTLE COMPANIONS</b> (Hover, Swoop &amp; Cheer in Combat!)</span>
            ${eqPetId !== 'pet_none' ? `<button type="button" class="btn small alt si-btn" data-iid="pet_none" data-owned="1">FIGHT SOLO (UNEQUIP)</button>` : '<small>Tap CHEER ↻ to preview burst pose</small>'}
          </div>
          <div class="shop-grid skins-showcase pets-showcase">
            ${petItems.map(it => {
              const isOwned = owned.has(it.id);
              const isEquipped = isItemEquipped(it);
              const canAfford = (acc.coins || 0) >= it.price;
              const pose = shopPetPreviewPose[it.id] || 'idle';
              const poseLabel = pose === 'cheer' ? '✨ CHEER' : '⚡ DEMO';
              const artUrl = (it.sprites && (it.sprites[pose] || it.sprites.idle)) || '';
              const rarity = (it.rarity || 'RARE').toUpperCase();
              return `
                <div class="skin-card pet-card rarity-${rarity.toLowerCase()} ${isEquipped ? 'equipped' : ''}" style="--sc:${it.color}">
                  <div class="sk-head">
                    <span class="sk-rarity">${rarity}</span>
                    <span class="sk-fighter">${escapeHtml(it.role || 'COMPANION')}</span>
                  </div>
                  <div class="sk-stage pet-stage" data-petstage="${escapeAttr(it.id)}">
                    <img class="sk-art pet-art" src="${escapeAttr(artUrl)}" loading="lazy" decoding="async" alt="${escapeAttr(it.name)}">
                    <button type="button" class="sk-pose-btn pet-pose-btn" data-petid="${escapeAttr(it.id)}" title="Play Gimmick Demo">${poseLabel} ↻</button>
                  </div>
                  <div class="sk-title">
                    <b>${it.icon} ${escapeHtml(it.name)}</b>
                    <div class="pet-gimmick-box">
                      <div class="pgb-head">${escapeHtml(it.gimmickIcon || '✨')} <b>${escapeHtml(it.gimmickName || 'SIGNATURE SKILL')}</b></div>
                      <small>${escapeHtml(it.gimmickShort || it.desc)}</small>
                    </div>
                  </div>
                  <button type="button" class="btn small ${isEquipped ? 'on' : isOwned ? 'alt' : (canAfford ? '' : 'disabled')} si-btn" data-iid="${escapeAttr(it.id)}" data-owned="${isOwned ? '1' : '0'}">
                    ${isEquipped ? '✓ EQUIPPED' : isOwned ? 'EQUIP PET' : `🪙 ${it.price} BUY`}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        `;
      const listHtml = activeShopCategory === 'hero'
        ? heroDropHtml
        : activeShopCategory === 'skin'
          ? skinDropHtml
          : activeShopCategory === 'pet'
            ? petDropHtml
            : `
          <div class="shop-grid">
            ${items.map(it => {
              const isOwned = owned.has(it.id);
              const isEquipped = isItemEquipped(it);
              const canAfford = (acc.coins || 0) >= it.price;
              return `
                <div class="shop-item ${isEquipped ? 'equipped' : ''}" style="--sc:${it.color}">
                  <div class="si-top">
                    <span class="si-icon">${it.icon}</span>
                    <div class="si-meta">
                      <b>${escapeHtml(it.name)}</b>
                      <small>${kindLabel(it.kind)} • ${escapeHtml(it.desc)}</small>
                    </div>
                  </div>
                  <button type="button" class="btn small ${isEquipped ? 'on' : isOwned ? 'alt' : (canAfford ? '' : 'disabled')} si-btn" data-iid="${escapeAttr(it.id)}" data-owned="${isOwned ? '1' : '0'}">
                    ${isEquipped ? '✓ EQUIPPED' : isOwned ? 'EQUIP' : `🪙 ${it.price} BUY`}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        `;
      shopView.innerHTML = `
        <div class="shop-preview-bar">
          <img class="sp-avatar" src="${prevF ? QF.Characters.getThumbUrl(QF.Characters.getSpriteUrl(prevF.id, 'idle', false)) : ''}" decoding="async" alt="${escapeAttr(prevF ? prevF.short : 'Hero')}">
          <div class="sp-meta">
            <b>LOADOUT PREVIEW (${escapeHtml(prevF ? prevF.short : 'HERO')})</b>
            <div class="sp-pills">
              <span>${curSkin.icon} ${escapeHtml(curSkin.name)}</span>
              <span>${curPet.icon} ${escapeHtml(curPet.name)}</span>
              <span>${curFin.icon} ${escapeHtml(curFin.name)}</span>
              <span>${curAura.icon} ${escapeHtml(curAura.name)}</span>
            </div>
          </div>
        </div>
        <div class="seg compact shop-cats">
          ${catTabs.map(c => `<button type="button" class="${activeShopCategory === c.k ? 'on' : ''}" data-scat="${c.k}">${c.lbl}</button>`).join('')}
        </div>
        ${listHtml}
        <div class="rm-sub-head" style="margin-top:8px">
          <span>🏅 ACHIEVEMENT BADGES (${unlockedBadges.size}/${badges.length})</span>
        </div>
        <div class="badge-strip">
          ${badges.map(b => {
            const has = unlockedBadges.has(b.id);
            return `<span class="badge-pill ${has ? 'on' : ''}" title="${escapeAttr(b.desc)}">${b.icon} ${escapeHtml(b.name)}</span>`;
          }).join('')}
        </div>
      `;
      shopView.querySelectorAll('.hero-pose-btn[data-heroid]').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.blip();
          const hid = btn.dataset.heroid;
          const order = ['idle', 'awakened', 'skill', 'attack'];
          const cur = shopHeroPreviewPose[hid] || 'idle';
          shopHeroPreviewPose[hid] = order[(order.indexOf(cur) + 1) % order.length];
          renderRewardsModal();
        });
      });
      shopView.querySelectorAll('.hu-toggle-quiz[data-heroid]').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.blip();
          const hid = btn.dataset.heroid;
          activeHeroQuizId = (activeHeroQuizId === hid) ? '' : hid;
          renderRewardsModal();
        });
      });
      shopView.querySelectorAll('.hu-opt-btn[data-hq-hero]').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.blip();
          const hid = btn.dataset.hqHero;
          const qi = Number(btn.dataset.hqQ);
          const ci = Number(btn.dataset.hqC);
          if (!heroQuizSelections[hid]) heroQuizSelections[hid] = [];
          heroQuizSelections[hid][qi] = ci;
          delete heroQuizFeedback[hid];
          renderRewardsModal();
        });
      });
      shopView.querySelectorAll('.hu-submit-quiz[data-heroid]').forEach(btn => {
        onTap(btn, () => {
          const hid = btn.dataset.heroid;
          const def = (prog.HERO_UNLOCKS || []).find(u => u && u.fighterId === hid);
          const ansArr = heroQuizSelections[hid] || [];
          const answered = ansArr.filter(v => v !== undefined && v !== null && v >= 0).length;
          if (!def || answered < def.quizQuestions.length) {
            QF.Audio.wrong();
            showTipToast('Answer all 5 questions first!');
            return;
          }
          QF.Audio.unlock();
          QF.Audio.select();
          if (QF.Net && QF.Net.submitHeroQuiz) QF.Net.submitHeroQuiz(hid, ansArr);
        });
      });
      shopView.querySelectorAll('.hu-claim-btn[data-heroid]').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.unlock();
          QF.Audio.select();
          if (QF.Net && QF.Net.claimHeroUnlock) QF.Net.claimHeroUnlock(btn.dataset.heroid);
        });
      });
      shopView.querySelectorAll('.hu-practice-btn').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.blip();
          $('rewardsModal')?.classList.remove('show');
          showTipToast('📚 Play any battle to answer Grammar questions!');
        });
      });
      shopView.querySelectorAll('.hu-boss-btn').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.select();
          $('rewardsModal')?.classList.remove('show');
          navigateTo('modeBoss');
          showTipToast('👹 Complete 1 Boss Raid to unlock Mr. Bryan FREE!');
        });
      });
      shopView.querySelectorAll('.hu-play-hero[data-heroid]').forEach(btn => {
        onTap(btn, () => {
          const hid = btn.dataset.heroid;
          const idx = (QF.FIGHTERS || []).findIndex(x => x.id === hid);
          if (idx >= 0) hubHeroIdx = idx;
          QF.STATE.players[0].fighterId = hid;
          if (Array.isArray(QF.STATE.players[0].team)) QF.STATE.players[0].team[0] = hid;
          $('rewardsModal')?.classList.remove('show');
          renderHubHero();
          QF.Audio.select();
          const fSel = (QF.FIGHTERS || []).find(x => x.id === hid);
          showTipToast(`${fSel && fSel.skillIcon ? fSel.skillIcon : '⚔️'} ${fSel ? fSel.name : 'HERO'} SELECTED FOR BATTLE!`);
        });
      });
      shopView.querySelectorAll('.sk-pose-btn[data-skinid]').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.blip();
          const sid = btn.dataset.skinid;
          const order = ['idle', 'attack', 'skill'];
          const cur = shopSkinPreviewPose[sid] || 'idle';
          shopSkinPreviewPose[sid] = order[(order.indexOf(cur) + 1) % order.length];
          renderRewardsModal();
        });
      });
      shopView.querySelectorAll('.pet-pose-btn[data-petid]').forEach(btn => {
        onTap(btn, () => {
          const pid = btn.dataset.petid;
          const cur = shopPetPreviewPose[pid] || 'idle';
          shopPetPreviewPose[pid] = cur === 'idle' ? 'cheer' : 'idle';
          renderRewardsModal();
          if (shopPetPreviewPose[pid] === 'cheer') {
            const st = shopView.querySelector(`.pet-stage[data-petstage="${pid}"]`);
            if (st) playPetTapToy(pid, st, st.querySelector('.pet-art'), false);
          } else {
            QF.Audio.blip();
          }
        });
      });
      shopView.querySelectorAll('.pet-stage[data-petstage]').forEach(st => {
        onTap(st, e => {
          if (e && e.target && e.target.closest('.pet-pose-btn')) return;
          const pid = st.dataset.petstage;
          if (pid) playPetTapToy(pid, st, st.querySelector('.pet-art'), false);
        });
      });
      shopView.querySelectorAll('.shop-cats button').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.blip();
          activeShopCategory = btn.dataset.scat || 'skin';
          renderRewardsModal();
        });
      });
      shopView.querySelectorAll('.si-btn').forEach(btn => {
        onTap(btn, () => {
          const id = btn.dataset.iid;
          const isOwned = btn.dataset.owned === '1';
          QF.Audio.unlock();
          if (isOwned) {
            QF.Audio.blip();
            if (QF.Net && QF.Net.equipShopItem) QF.Net.equipShopItem(id);
          } else {
            QF.Audio.select();
            if (QF.Net && QF.Net.buyShopItem) QF.Net.buyShopItem(id);
          }
        });
      });
    }

    if (vouchersView) {
      const list = (vouchersCache && vouchersCache.length) ? vouchersCache : (prog.DEFAULT_VOUCHERS || []);
      const isTeacherAcc = Boolean(acc.isTeacher);
      vouchersView.innerHTML = `
        <div class="rm-sub-head">
          <span>🎟️ TEACHER-APPROVED CLASSROOM PERKS</span>
          <small>${isTeacherAcc ? 'Teacher preview — edit or approve requests inside Hall of Fame → Vouchers!' : 'Trade Storm Coins for real classroom rewards approved by your teacher!'}</small>
        </div>
        <div class="voucher-grid">
          ${list.map(v => {
            const armed = voucherRedeemArmedId === v.id;
            const canAfford = !isTeacherAcc && (acc.coins || 0) >= v.cost;
            return `
              <div class="voucher-card">
                <div class="vc-top">
                  <span class="vc-icon">${escapeHtml(v.icon || '🎟️')}</span>
                  <div class="vc-meta">
                    <b>${escapeHtml(v.title)}</b>
                    <small>${escapeHtml(v.desc || '')}</small>
                  </div>
                </div>
                ${isTeacherAcc
                  ? `<span class="vc-cost-tag">🪙 ${v.cost}</span>`
                  : `<button type="button" class="btn small ${armed ? '' : canAfford ? '' : 'disabled'} vc-redeem" data-vid="${escapeAttr(v.id)}">${armed ? `CONFIRM 🪙 ${v.cost}?` : `🎟️ ${v.cost} 🪙`}</button>`}
              </div>
            `;
          }).join('')}
        </div>
        ${isTeacherAcc ? '' : `
          <div class="rm-sub-head" style="margin-top:8px">
            <span>📜 MY REDEEMED PASSES (${myRedemptionsCache.length})</span>
            <small>Show approved passes to your teacher in class!</small>
          </div>
          ${!myRedemptionsCache.length ? '<div class="lb-empty" style="padding:12px">No classroom perks redeemed yet. Earn Coins in Sprint, Versus &amp; Boss Raids!</div>' : `
            <div class="ticket-list">
              ${myRedemptionsCache.map(t => {
                const stCls = t.status === 'approved' ? 'ok' : t.status === 'refunded' ? 'ref' : 'pend';
                const stLbl = t.status === 'approved' ? '✅ APPROVED' : t.status === 'refunded' ? '↩ REFUNDED' : '⏳ PENDING TEACHER';
                return `
                  <div class="ticket-row ${stCls}">
                    <span class="tr-icon">${escapeHtml(t.icon || '🎟️')}</span>
                    <div class="tr-meta"><b>${escapeHtml(t.title)}</b><small>🪙 ${t.cost} Coins</small></div>
                    <span class="tr-status ${stCls}">${stLbl}</span>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        `}
      `;
      vouchersView.querySelectorAll('.vc-redeem').forEach(btn => {
        onTap(btn, () => {
          const vId = btn.dataset.vid;
          if (voucherRedeemArmedId !== vId) {
            QF.Audio.blip();
            voucherRedeemArmedId = vId;
            renderRewardsModal();
            return;
          }
          voucherRedeemArmedId = '';
          QF.Audio.select();
          if (QF.Net && QF.Net.redeemVoucher) QF.Net.redeemVoucher(vId);
        });
      });
    }
  }

  function openRewardsModal(tab = 'daily') {
    activeRewardsTab = tab;
    voucherRedeemArmedId = '';
    if ($('rmNotice')) $('rmNotice').style.display = 'none';
    const tabsEl = $('rmTabs');
    if (tabsEl) {
      tabsEl.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.rmtab === activeRewardsTab));
    }
    if ($('rmDailyView')) $('rmDailyView').style.display = activeRewardsTab === 'daily' ? '' : 'none';
    if ($('rmMissionsView')) $('rmMissionsView').style.display = activeRewardsTab === 'missions' ? '' : 'none';
    if ($('rmPassView')) $('rmPassView').style.display = activeRewardsTab === 'pass' ? '' : 'none';
    if ($('rmShopView')) $('rmShopView').style.display = activeRewardsTab === 'shop' ? '' : 'none';
    if ($('rmVouchersView')) $('rmVouchersView').style.display = activeRewardsTab === 'vouchers' ? '' : 'none';
    if (activeRewardsTab === 'vouchers' && QF.Net && QF.Net.requestVouchers) {
      QF.Net.requestVouchers();
    }
    renderRewardsModal();
    $('rewardsModal')?.classList.add('show');
  }

  function renderResultRewardsStrip() {
    const box = $('resRewards');
    if (!box) return;
    const rewardData = QF.Net && QF.Net.getLastMatchReward ? QF.Net.getLastMatchReward() : null;
    const acc = (rewardData && rewardData.account) || (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    const loggedIn = Boolean(QF.Net && QF.Net.isLoggedIn && QF.Net.isLoggedIn() && acc);
    if (!loggedIn) {
      box.style.display = 'none';
      return;
    }
    const d = (rewardData && rewardData.delta) || null;
    const xpPct = Math.max(0, Math.min(100, Math.round(((acc.xp || 0) / Math.max(1, acc.xpNext || 100)) * 100)));
    const defs = (QF.PROGRESSION && QF.PROGRESSION.DAILY_MISSIONS) || [];
    const ms = acc.missions || {};
    const readyCount = defs.filter(m => ms[m.id] && !ms[m.id].claimed && (ms[m.id].progress || 0) >= m.target).length;
    const ownedSet = new Set(Array.isArray(acc.ownedItems) ? acc.ownedItems : []);
    const heroUnlocks = (QF.PROGRESSION && QF.PROGRESSION.HERO_UNLOCKS) || [];
    const bossClears = Math.max(0, Number(acc.stats && acc.stats.bossClears) || 0);
    const totalCorrect = Math.max(0, Number(acc.stats && acc.stats.correct) || 0);
    const hq = (acc.heroQuizzes && typeof acc.heroQuizzes === 'object') ? acc.heroQuizzes : {};
    const readyHero = acc.isTeacher ? null : heroUnlocks.find(u => {
      if (!u || ownedSet.has(u.itemId)) return false;
      if (u.mode === 'boss_raid') return bossClears >= Math.max(1, Number(u.bossClearsTarget) || 1);
      const passed = Boolean(hq[u.fighterId] && hq[u.fighterId].passed);
      return totalCorrect >= Math.max(1, Number(u.grammarTarget) || 10) && passed;
    });
    const readyHeroFighter = readyHero ? (QF.FIGHTERS || []).find(x => x.id === readyHero.fighterId) : null;
    const lastOpp = (QF.Net && QF.Net.getLastOpponent) ? QF.Net.getLastOpponent() : { key: '', name: '' };
    const fState = (QF.Net && QF.Net.getFriendsState) ? QF.Net.getFriendsState() : { friends: [], outgoing: [] };
    const alreadyFriendOrSent = !lastOpp.key || lastOpp.key === String(acc.username || '').toLowerCase()
      || (fState.friends || []).some(f => f.key === lastOpp.key)
      || (fState.outgoing || []).some(f => f.key === lastOpp.key);
    const canAddRival = Boolean(lastOpp.key && !acc.isTeacher && !alreadyFriendOrSent && QF.STATE.settings.playMode === 'online');
    box.style.display = 'flex';
    box.innerHTML = `
      <div class="rr-left">
        <span class="rr-lv">LV.${acc.level || 1}</span>
        <div class="rr-xp-col">
          <b>${escapeHtml(acc.username)} ${d ? `<em class="rr-delta">+${d.coins} 🪙 • +${d.xp} XP</em>` : ''}</b>
          <div class="rr-bar"><i style="width:${xpPct}%"></i></div>
        </div>
      </div>
      <div class="rr-right">
        ${d && d.revengeCleared > 0 ? `<span class="rr-revenge">🎯 -${d.revengeCleared} Mistakes${d.revengeBonusCoins ? ` (+${d.revengeBonusCoins} 🪙)` : ''}</span>` : ''}
        ${d && d.worldBossHit ? `<span class="rr-wb">🌍 World Boss -${d.worldBossHit.worldDmg} HP${d.worldBossHit.worldDefeated ? ' 🏆 DEFEATED!' : ''}</span>` : ''}
        ${d && d.masteryDelta ? `<span class="rr-mastery">⭐ ${escapeHtml(d.masteryDelta.fighterId.toUpperCase())} +${d.masteryDelta.xpGain} Mastery${d.masteryDelta.prevTier !== d.masteryDelta.newTier ? ` 🎉 ${d.masteryDelta.newTier.toUpperCase()}!` : ''}</span>` : ''}
        ${d && d.luckyCatBonus > 0 ? `<span class="rr-rate">🐱 +${d.luckyCatBonus} Lucky Cat</span>` : ''}
        ${d && d.levelsGained > 0 ? `<span class="rr-lvlup">🎉 LEVEL UP! (+${d.levelBonusCoins || 20} 🪙)</span>` : ''}
        ${d && (d.cooldownActive ? `<span class="rr-rate">⏱️ COOLDOWN (WAIT 15s)</span>` : d.lowAccuracyBlocked ? `<span class="rr-rate" style="color:#fca5a5;border-color:rgba(248,113,113,.6)">⚠️ LOW ACCURACY (${d.accuracy}%) — REACH 45%+ FOR COINS!</span>` : d.dailyCoinCapHit ? `<span class="rr-rate">🛑 DAILY CAP (${d.dailyCoinsEarned}/${d.dailyCoinCap} 🪙 · Practice &amp; Ranks still count!)</span>` : typeof d.ratePct === 'number' ? `<span class="rr-rate">⚡ ${d.ratePct}% COINS (${d.dailyCoinsEarned || 0}/${d.dailyCoinCap || 220} 🪙)</span>` : '')}
        ${canAddRival ? `<button type="button" class="btn small alt rr-add-friend-btn" data-fkey="${escapeAttr(lastOpp.key)}">👥 + ADD ${escapeHtml((lastOpp.name || 'RIVAL').slice(0, 12))}</button>` : ''}
        ${readyHero && readyHeroFighter ? `<button type="button" class="btn small on rr-hero-btn" data-heroid="${escapeAttr(readyHero.fighterId)}">🔓 UNLOCK ${escapeHtml(readyHeroFighter.short)} FREE!</button>` : ''}
        ${readyCount > 0 ? `<button type="button" class="btn small rr-claim-btn">🎁 CLAIM ${readyCount} MISSION${readyCount > 1 ? 'S' : ''}!</button>` : `<button type="button" class="btn small alt rr-open-btn">🎁 REWARDS &amp; SHOP (🪙 ${acc.coins || 0})</button>`}
      </div>
    `;
    const addRivalBtn = box.querySelector('.rr-add-friend-btn[data-fkey]');
    if (addRivalBtn) {
      onTap(addRivalBtn, () => {
        QF.Audio.select();
        if (QF.Net && QF.Net.sendFriendRequest) QF.Net.sendFriendRequest(addRivalBtn.dataset.fkey);
        addRivalBtn.textContent = '✓ REQUEST SENT!';
        addRivalBtn.disabled = true;
      });
    }
    const heroBtn = box.querySelector('.rr-hero-btn[data-heroid]');
    if (heroBtn) {
      onTap(heroBtn, () => {
        QF.Audio.select();
        openHeroUnlockShop(heroBtn.dataset.heroid);
      });
    }
    const btn = box.querySelector('.rr-claim-btn, .rr-open-btn');
    if (btn) {
      onTap(btn, () => {
        QF.Audio.blip();
        openRewardsModal(readyCount > 0 ? 'missions' : 'daily');
      });
    }
  }

  let storyQuickRematch = false;
  let activeStoryAct = 1;
  let activeStoryChapter = 1;
  let pendingStoryLaunch = false;
  let activeStoryRun = null;

  function getStoryProgress() {
    const totalCh = Math.max(4, (Array.isArray(QF.STORY_CHAPTERS) && QF.STORY_CHAPTERS.length) || 8);
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    if (teacherGuestUnlocked || (acc && (acc.isTeacher || acc.isGuest))) {
      const allCh = Array.from({ length: totalCh }, (_, i) => i + 1);
      const spG = (acc && acc.storyProgress && Array.isArray(acc.storyProgress.clearedChapters)) ? acc.storyProgress.clearedChapters : allCh;
      return { maxUnlockedChapter: totalCh, clearedChapters: acc && acc.isGuest ? spG : allCh, totalStoryClears: totalCh, isAllOpen: true };
    }
    const sp = (acc && acc.storyProgress && typeof acc.storyProgress === 'object') ? acc.storyProgress : {};
    const legacyClears = Math.max(0, Number(acc && acc.stats && acc.stats.bossClears) || 0);
    const cleared = Array.isArray(sp.clearedChapters) ? sp.clearedChapters.slice() : [];
    const maxCh = Math.min(totalCh, Math.max(1, Number(sp.maxUnlockedChapter) || 1, Math.min(4, 1 + legacyClears)));
    return { maxUnlockedChapter: maxCh, clearedChapters: cleared, totalStoryClears: Number(sp.totalStoryClears) || cleared.length, isAllOpen: false };
  }

  function syncBossModeTabUI() {
    if ($('storyCampaignBox')) $('storyCampaignBox').style.display = 'flex';
    const pm = (QF.STATE.settings && QF.STATE.settings.playMode) || '2p';
    const startBossBtn = $('startBossBtn');
    if (startBossBtn) {
      if (pm === 'online') {
        startBossBtn.textContent = `🌐 OPEN CHAPTER ${activeStoryChapter} CO-OP RAID`;
      } else if (storyQuickRematch) {
        startBossBtn.textContent = `⚡ REMATCH: CHAPTER ${activeStoryChapter} BOSS →`;
      } else {
        startBossBtn.textContent = `📖 EMBARK: CHAPTER ${activeStoryChapter} STORY RUN →`;
      }
    }
  }

  function renderBossPicker() {
    const actTabsEl = $('storyActTabs');
    const roadmapEl = $('storyRoadmap');
    const briefEl = $('storyBriefCard');
    const sagaEl = $('storySagaProgress');
    const chronBtn = $('openStoryChronicleBtn');
    if (!Array.isArray(QF.BOSSES)) return;

    const prog = getStoryProgress();
    const chapters = Array.isArray(QF.STORY_CHAPTERS) ? QF.STORY_CHAPTERS : [];
    if (activeStoryChapter < 1 || activeStoryChapter > Math.max(1, chapters.length)) activeStoryChapter = 1;
    if (!prog.isAllOpen && activeStoryChapter > prog.maxUnlockedChapter) {
      activeStoryChapter = prog.maxUnlockedChapter;
    }
    activeStoryAct = activeStoryChapter >= 5 ? 2 : 1;

    if (actTabsEl && chapters.length > 4) {
      const act2Unlocked = prog.isAllOpen || prog.maxUnlockedChapter >= 5;
      actTabsEl.innerHTML = `
        <button type="button" class="story-act-tab ${activeStoryAct === 1 ? 'on' : ''}" data-act="1">
          📖 ACT I: BROKEN TOME (1–4)
        </button>
        <button type="button" class="story-act-tab ${activeStoryAct === 2 ? 'on' : ''} ${!act2Unlocked ? 'locked' : ''}" data-act="2">
          🌑 ACT II: ECLIPSE REBELLION (5–8)${!act2Unlocked ? ' <span class="sat-lock">🔒 CH.4</span>' : ''}
        </button>
      `;
      actTabsEl.querySelectorAll('.story-act-tab[data-act]').forEach(btn => {
        onTap(btn, () => {
          const actNum = Number(btn.dataset.act) || 1;
          QF.Audio.unlock();
          if (actNum === 2 && !act2Unlocked) {
            QF.Audio.wrong();
            showTipToast('🌑 Clear Chapter 4 (The Infinite Paradox) to uncover the Act II plot twist!');
            return;
          }
          QF.Audio.blip();
          activeStoryAct = actNum;
          const actChapters = chapters.filter(c => (c.act || (c.chapter >= 5 ? 2 : 1)) === actNum);
          if (actChapters.length) {
            const firstUnlocked = actChapters.find(c => prog.isAllOpen || c.chapter <= prog.maxUnlockedChapter) || actChapters[0];
            activeStoryChapter = firstUnlocked.chapter;
            QF.STATE.settings.bossIndex = firstUnlocked.bossIndex;
          }
          storyQuickRematch = false;
          renderBossPicker();
          syncBossModeTabUI();
        });
      });
    }

    if (chronBtn && !chronBtn.dataset.bound) {
      chronBtn.dataset.bound = '1';
      onTap(chronBtn, () => {
        QF.Audio.unlock(); QF.Audio.blip();
        openStoryChronicleModal();
      });
    }

    const activeChCheck = chapters.find(c => c.chapter === activeStoryChapter);
    if (!activeChCheck || !prog.clearedChapters.includes(activeChCheck.chapter)) {
      storyQuickRematch = false;
    }

    if (sagaEl && chapters.length) {
      const pips = chapters.map(ch => {
        const done = prog.clearedChapters.includes(ch.chapter);
        return `<span class="saga-pip ${done ? 'done' : ''}" title="${escapeAttr(ch.shardName)}">${ch.shardIcon}</span>`;
      }).join('');
      const clearedCnt = chapters.filter(c => prog.clearedChapters.includes(c.chapter)).length;
      sagaEl.innerHTML = `<span class="saga-pips">${pips}</span> <span>SHARDS RESTORED: <b>${clearedCnt} / ${chapters.length}</b></span>`;
    }

    const isSolo = QF.STATE.settings.playMode === 'solo';
    const isHeroic = QF.STATE.settings.bossDiff === 'heroic';

    // 1. Render 4-Chapter Story Roadmap for the active Act + Active Chapter Briefing
    const actChapters = chapters.filter(c => (c.act || (c.chapter >= 5 ? 2 : 1)) === activeStoryAct);
    if (roadmapEl && actChapters.length) {
      roadmapEl.innerHTML = actChapters.map(ch => {
        const isUnlocked = prog.isAllOpen || ch.chapter <= prog.maxUnlockedChapter;
        const isCleared = prog.clearedChapters.includes(ch.chapter);
        const isActive = ch.chapter === activeStoryChapter;
        const stateTxt = !isUnlocked ? '🔒 LOCKED' : isCleared ? '✅ CLEARED' : '▶ ACTIVE';
        return `
          <button type="button" class="story-node ${isActive ? 'on' : ''} ${isCleared ? 'cleared' : ''} ${!isUnlocked ? 'locked' : ''}" data-ch="${ch.chapter}">
            <span class="sn-act">${escapeHtml(ch.actLabel)}</span>
            <span class="sn-icon">${isUnlocked ? ch.shardIcon : '❓'}</span>
            <span class="sn-name">${isUnlocked ? escapeHtml(ch.title) : '??? MYSTERY'}</span>
            <span class="sn-state">${stateTxt}</span>
          </button>
        `;
      }).join('');

      roadmapEl.querySelectorAll('.story-node[data-ch]').forEach(btn => {
        onTap(btn, () => {
          const chNum = Number(btn.dataset.ch) || 1;
          const isUnlocked = prog.isAllOpen || chNum <= prog.maxUnlockedChapter;
          QF.Audio.unlock();
          if (!isUnlocked) {
            QF.Audio.wrong();
            showTipToast(`🔒 Defeat Chapter ${chNum - 1} Boss first to unlock Chapter ${chNum}!`);
            return;
          }
          QF.Audio.blip();
          activeStoryChapter = chNum;
          storyQuickRematch = false;
          const chObj = chapters.find(c => c.chapter === chNum);
          if (chObj) QF.STATE.settings.bossIndex = chObj.bossIndex;
          renderBossPicker();
          syncBossModeTabUI();
        });
      });
    }

    if (briefEl && chapters.length) {
      const ch = chapters.find(c => c.chapter === activeStoryChapter) || chapters[0];
      const bossDef = QF.BOSSES[ch.bossIndex] || QF.BOSSES[0];
      const isCleared = prog.clearedChapters.includes(ch.chapter);
      const bossHp = Math.round((isSolo ? bossDef.soloHp : bossDef.coopHp) * (isHeroic ? 1.30 : 1.0));
      const thumbUrl = QF.Characters.getThumbUrl(bossDef.sprite);
      const firstClearCoins = ch.chapter >= 8 ? 150 : (ch.chapter >= 5 ? 100 : 80);
      briefEl.style.setProperty('--sc', ch.color || '#38bdf8');
      briefEl.style.setProperty('--sb-bg', `url('assets/worlds/world_${ch.worldId}.webp')`);
      briefEl.innerHTML = `
        <div class="sb-visual">
          <img src="${escapeAttr(thumbUrl)}" onerror="this.onerror=null;this.src='${escapeAttr(bossDef.sprite)}'" alt="${escapeAttr(bossDef.short)}">
        </div>
        <div class="sb-body">
          <div class="sb-tags">
            <span class="sb-tag">${escapeHtml(ch.subtitle)}</span>
            <span class="sb-tag shard">${ch.shardIcon} ${escapeHtml(ch.shardName)}${isCleared ? ' ✓' : ` (+${firstClearCoins} 🪙 FIRST CLEAR)`}</span>
            ${ch.turningPoint ? `<span class="sb-tag" style="background:rgba(250,204,21,.16);border-color:#facc15;color:#fde047">⚡ TURNING POINT</span>` : ''}
            ${ch.chapter === 1 ? `<span class="sb-tag" style="background:rgba(236,72,153,.2);border-color:#f472b6;color:#fbcfe8">🪄 UNLOCKS MR. BRYAN!</span>` : ''}
          </div>
          <h3>${escapeHtml(ch.actLabel)}: ${escapeHtml(ch.title)}</h3>
          <p class="sb-motive">${escapeHtml(ch.motive)}</p>
          <div class="sb-path-preview">
            <span class="sb-step">🎬 VN Intro</span>
            <span class="sb-step">1. ${ch.minion.icon} ${escapeHtml(ch.minion.short)}</span>
            <span class="sb-step">2. ✨ Relic &amp; Event</span>
            ${ch.turningPoint ? `<span class="sb-step">⚡ Turning Point</span>` : ''}
            <span class="sb-step">3. ${bossDef.icon} ${escapeHtml(bossDef.short)} (${bossHp} HP)</span>
          </div>
          ${isCleared ? `
            <div class="sb-rematch-row">
              <button type="button" id="storyQuickRematchBtn" class="sb-rematch-toggle ${storyQuickRematch ? 'on' : ''}">
                ${storyQuickRematch ? '⚡ DIRECT BOSS REMATCH: ON (SKIP MINION)' : '⚡ DIRECT BOSS REMATCH: OFF'}
              </button>
            </div>
          ` : ''}
        </div>
      `;
      if ($('storyQuickRematchBtn')) {
        onTap($('storyQuickRematchBtn'), () => {
          QF.Audio.blip();
          storyQuickRematch = !storyQuickRematch;
          renderBossPicker();
          syncBossModeTabUI();
        });
      }
    }

    const activeIdx = Math.max(0, activeStoryChapter - 1);
    QF.STATE.settings.bossIndex = activeIdx;
    const activeBoss = QF.BOSSES[activeIdx] || QF.BOSSES[0];
    if (activeBoss && QF.Stage3D) {
      const lbl = QF.STATE.screen === 'modeBoss' ? QF.Stage3D.setWorld(activeBoss.id) : QF.Stage3D.getWorldLabel(activeBoss.id);
      if ($('bossWorldBadge')) $('bossWorldBadge').textContent = `${activeBoss.icon} ${lbl}`;
    }
    syncBossModeTabUI();
  }

  function initStudentAndBossControls() {
    const nameEl = $('studentNameInput');
    const classNoEl = $('studentClassNoInput');
    const clsEl = $('studentClassSelect');
    const streamEl = $('studentStreamClassSelect');
    const savedName = (QF.STATE.settings.studentName || '').trim();
    const savedClassNo = (QF.STATE.settings.studentClassNo || '').trim();
    const savedClass = (QF.STATE.settings.studentClass || 'Junior 1A').trim();
    const savedStreamClass = (QF.STATE.settings.studentStreamClass || 'J1 Class 1').trim();
    if (nameEl) {
      nameEl.value = savedName;
      if (savedName && !isUnsafeStudentName(savedName)) {
        QF.STATE.players[0].name = savedName.toUpperCase().slice(0, 16);
      } else if (isUnsafeStudentName(savedName)) {
        QF.STATE.settings.studentName = '';
        nameEl.value = '';
        try { if (window.localStorage) window.localStorage.removeItem('qf_name'); } catch (_) {}
      }
      nameEl.addEventListener('input', () => {
        if ($('profileErr')) $('profileErr').style.display = 'none';
      });
    }
    if (classNoEl) {
      classNoEl.value = savedClassNo;
      classNoEl.addEventListener('input', () => {
        if ($('profileErr')) $('profileErr').style.display = 'none';
      });
    }
    if (clsEl) {
      clsEl.value = savedClass;
      clsEl.addEventListener('change', () => {
        QF.STATE.settings.studentClass = clsEl.value;
        try { if (window.localStorage) window.localStorage.setItem('qf_class', clsEl.value); } catch (_) {}
        syncProfileHeader();
      });
    }
    if (streamEl) {
      streamEl.value = savedStreamClass;
      streamEl.addEventListener('change', () => {
        QF.STATE.settings.studentStreamClass = streamEl.value;
        try { if (window.localStorage) window.localStorage.setItem('qf_stream_class', streamEl.value); } catch (_) {}
        syncProfileHeader();
      });
    }
    syncProfileHeader();

    const closeProfileClean = () => {
      if (!isAccountUnlocked()) {
        openAccountGate();
        return;
      }
      if ($('profileWelcome')) $('profileWelcome').style.display = 'none';
      if ($('profileErr')) $('profileErr').style.display = 'none';
      $('profileModal')?.classList.remove('show');
      syncProfileHeader();
    };

    if ($('accModeTabs')) {
      $('accModeTabs').querySelectorAll('button').forEach(b => {
        onTap(b, () => {
          QF.Audio.blip();
          const m = b.dataset.accmode;
          accModalMode = m === 'login' ? 'login' : m === 'teacher' ? 'teacher' : m === 'guest' ? 'guest' : 'register';
          if ($('profileErr')) $('profileErr').style.display = 'none';
          syncAccountModalState();
        });
      });
    }

    const submitRecover = () => {
      const saved = QF.Net && QF.Net.getSavedLegacyAccount ? QF.Net.getSavedLegacyAccount() : null;
      const pin = ($('recoverPinInput')?.value || '').trim();
      if (!saved || pin.length < 4) {
        QF.Audio.wrong();
        if ($('profileErr')) {
          $('profileErr').textContent = '⚠ Enter a PIN (at least 4 characters) to restore your saved account.';
          $('profileErr').style.display = 'block';
        }
        $('recoverPinInput')?.focus();
        return;
      }
      QF.Audio.unlock();
      QF.Audio.select();
      if ($('profileErr')) $('profileErr').style.display = 'none';
      if (QF.Net && QF.Net.restoreLegacyAccount) QF.Net.restoreLegacyAccount(pin, saved);
    };
    if ($('recoverSubmitBtn')) onTap($('recoverSubmitBtn'), submitRecover);
    if ($('recoverPinInput')) {
      $('recoverPinInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submitRecover(); } });
    }
    if ($('recoverDismissBtn')) onTap($('recoverDismissBtn'), () => {
      QF.Audio.blip();
      if (QF.Net && QF.Net.clearSavedLegacyAccount) QF.Net.clearSavedLegacyAccount();
      syncAccountModalState();
    });

    const submitLogin = () => {
      const u = ($('loginUserInput')?.value || '').trim();
      const p = ($('loginPinInput')?.value || '').trim();
      if (!u || p.length < 4) {
        QF.Audio.wrong();
        if ($('profileErr')) {
          $('profileErr').textContent = '⚠ Enter your username and PIN (at least 4 characters).';
          $('profileErr').style.display = 'block';
        }
        return;
      }
      QF.Audio.unlock();
      QF.Audio.select();
      if ($('profileErr')) $('profileErr').style.display = 'none';
      if (QF.Net && QF.Net.loginAccount) QF.Net.loginAccount(u, p);
    };
    if ($('loginSubmitBtn')) onTap($('loginSubmitBtn'), submitLogin);
    if ($('loginPinInput')) {
      $('loginPinInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submitLogin(); } });
    }

    const submitTeacherLogin = () => {
      const u = ($('teacherUserInput')?.value || 'Teacher').trim() || 'Teacher';
      const p = ($('teacherPinInput')?.value || '').trim();
      if (p.length < 4) {
        QF.Audio.wrong();
        if ($('profileErr')) {
          $('profileErr').textContent = '⚠ Enter your Teacher PIN (at least 4 characters).';
          $('profileErr').style.display = 'block';
        }
        return;
      }
      QF.Audio.unlock();
      QF.Audio.select();
      if ($('profileErr')) $('profileErr').style.display = 'none';
      if (QF.Net && QF.Net.loginTeacherAccount) QF.Net.loginTeacherAccount(u, p);
    };
    if ($('teacherLoginSubmitBtn')) onTap($('teacherLoginSubmitBtn'), submitTeacherLogin);
    if ($('teacherGuestSubmitBtn')) onTap($('teacherGuestSubmitBtn'), () => {
      const p = ($('teacherPinInput')?.value || '').trim();
      if (p.length < 4) {
        QF.Audio.wrong();
        if ($('profileErr')) {
          $('profileErr').textContent = '⚠ Enter your Teacher PIN to unlock Classroom Guest Mode.';
          $('profileErr').style.display = 'block';
        }
        $('teacherPinInput')?.focus();
        return;
      }
      QF.Audio.unlock();
      QF.Audio.select();
      pendingTeacherGuestMode = true;
      if ($('profileErr')) $('profileErr').style.display = 'none';
      if (QF.Net && QF.Net.teacherLogin) QF.Net.teacherLogin(p);
    });
    if ($('exitTeacherGuestBtn')) onTap($('exitTeacherGuestBtn'), () => {
      QF.Audio.blip();
      teacherGuestUnlocked = false;
      pendingTeacherGuestMode = false;
      if (QF.Battle && QF.Battle.stopMatch) QF.Battle.stopMatch();
      if (QF.Net && QF.Net.teacherLogout) QF.Net.teacherLogout();
      showScreen('title');
      syncProfileHeader();
      openAccountGate();
    });
    if ($('teacherPinInput')) {
      $('teacherPinInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submitTeacherLogin(); } });
    }

    const submitGuestDemo = () => {
      const nick = ($('guestDemoNameInput')?.value || '').trim();
      const code = ($('guestDemoCodeInput')?.value || '').trim();
      if (!code) {
        QF.Audio.wrong();
        if ($('profileErr')) {
          $('profileErr').textContent = '⚠ Enter the Visitor Demo Passcode (ask Mr. Rene)!';
          $('profileErr').style.display = 'block';
        }
        $('guestDemoCodeInput')?.focus();
        return;
      }
      QF.Audio.unlock();
      QF.Audio.select();
      if ($('profileErr')) $('profileErr').style.display = 'none';
      if (QF.Net && QF.Net.loginGuestDemo) QF.Net.loginGuestDemo(nick, code);
    };
    if ($('guestDemoSubmitBtn')) onTap($('guestDemoSubmitBtn'), submitGuestDemo);
    if ($('guestDemoCodeInput')) {
      $('guestDemoCodeInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submitGuestDemo(); } });
    }
    if ($('guestDemoNameInput')) {
      $('guestDemoNameInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submitGuestDemo(); } });
    }

    if ($('tQuickCopyDemoBtn')) onTap($('tQuickCopyDemoBtn'), async () => {
      QF.Audio.select();
      const code = (QF.Net && QF.Net.getGuestDemoCode) ? QF.Net.getGuestDemoCode() : 'J1DEMO';
      const url = `${window.location.origin}${window.location.pathname}?demo=${encodeURIComponent(code)}`;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(url);
        }
        showTipToast(`🔗 Copied Friend Demo Link! (${url})`);
      } catch (_) {
        showTipToast(`🔗 Share link: ${url}`);
      }
    });

    if ($('tQuickLbBtn')) onTap($('tQuickLbBtn'), () => {
      QF.Audio.blip();
      $('profileModal')?.classList.remove('show');
      openLeaderboardModal('classes');
    });
    if ($('tQuickRadarBtn')) onTap($('tQuickRadarBtn'), () => {
      QF.Audio.blip();
      $('profileModal')?.classList.remove('show');
      openLeaderboardModal('analytics');
    });
    if ($('tQuickAccBtn')) onTap($('tQuickAccBtn'), () => {
      QF.Audio.blip();
      $('profileModal')?.classList.remove('show');
      openLeaderboardModal('accounts');
    });

    // Profile Modal wiring
    if ($('profileChipBtn')) onTap($('profileChipBtn'), () => {
      QF.Audio.unlock(); QF.Audio.blip();
      if ($('profileWelcome')) $('profileWelcome').style.display = 'none';
      if ($('profileErr')) $('profileErr').style.display = 'none';
      const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
      const loggedIn = Boolean(QF.Net && QF.Net.isLoggedIn && QF.Net.isLoggedIn() && acc);
      if ($('studentNameInput')) $('studentNameInput').value = loggedIn ? acc.username : (QF.STATE.settings.studentName || '');
      if (classNoEl) classNoEl.value = (loggedIn ? acc.classNo : QF.STATE.settings.studentClassNo) || '';
      if (clsEl) clsEl.value = (loggedIn ? acc.className : QF.STATE.settings.studentClass) || 'Junior 1A';
      if (streamEl) streamEl.value = (loggedIn ? acc.streamClass : QF.STATE.settings.studentStreamClass) || 'J1 Class 1';
      if ($('studentPinInput')) $('studentPinInput').value = '';
      if ($('loginPinInput')) $('loginPinInput').value = '';
      if ($('teacherPinInput')) $('teacherPinInput').value = '';
      syncAccountModalState();
      $('profileModal')?.classList.add('show');
    });
    if ($('profileSaveBtn')) onTap($('profileSaveBtn'), () => {
      const loggedIn = Boolean(QF.Net && QF.Net.isLoggedIn && QF.Net.isLoggedIn());
      const raw = ($('studentNameInput')?.value || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (!raw || raw.length < 2 || isUnsafeStudentName(raw)) {
        QF.Audio.wrong();
        if ($('profileErr')) {
          $('profileErr').textContent = '⚠ Please enter a classroom-appropriate username (2–20 chars).';
          $('profileErr').style.display = 'block';
        }
        $('studentNameInput')?.focus();
        return;
      }
      const rawNo = ($('studentClassNoInput')?.value || '').trim();
      const parsedNo = /^\d{1,2}$/.test(rawNo) ? Number(rawNo) : NaN;
      const validNo = (Number.isInteger(parsedNo) && parsedNo >= 1 && parsedNo <= 38) ? String(parsedNo) : '';
      if (!validNo) {
        QF.Audio.wrong();
        if ($('profileErr')) {
          $('profileErr').textContent = '⚠ Please enter your Class Number (1–38).';
          $('profileErr').style.display = 'block';
        }
        $('studentClassNoInput')?.focus();
        return;
      }

      const clsVal = clsEl ? clsEl.value : 'Junior 1A';
      const streamVal = streamEl ? streamEl.value : 'J1 Class 1';

      if (loggedIn) {
        QF.Audio.select();
        if (QF.Net && QF.Net.updateAccountProfile) {
          QF.Net.updateAccountProfile({ classNo: validNo, className: clsVal, streamClass: streamVal });
        }
        closeProfileClean();
        return;
      }

      const pin = ($('studentPinInput')?.value || '').trim();
      if (pin.length < 4 || pin.length > 16) {
        QF.Audio.wrong();
        if ($('profileErr')) {
          $('profileErr').textContent = '⚠ Create a secret PIN (4–16 characters) so only you can log into your account.';
          $('profileErr').style.display = 'block';
        }
        $('studentPinInput')?.focus();
        return;
      }
      QF.Audio.unlock();
      QF.Audio.select();
      if ($('profileErr')) $('profileErr').style.display = 'none';
      if (QF.Net && QF.Net.registerAccount) {
        QF.Net.registerAccount({
          username: raw.slice(0, 20),
          pin,
          classNo: validNo,
          className: clsVal,
          streamClass: streamVal
        });
      }
    });
    if ($('profileLogoutBtn')) onTap($('profileLogoutBtn'), () => {
      QF.Audio.blip();
      if (QF.Net && QF.Net.logoutAccount) QF.Net.logoutAccount();
    });
    if ($('profileOpenRewardsBtn')) onTap($('profileOpenRewardsBtn'), () => {
      QF.Audio.blip();
      $('profileModal')?.classList.remove('show');
      openRewardsModal('daily');
    });
    if ($('rewardsBtn')) onTap($('rewardsBtn'), () => {
      QF.Audio.unlock(); QF.Audio.blip();
      if (!requireAccountUnlocked()) return;
      openRewardsModal('daily');
    });
    if ($('rewardsCloseBtn')) onTap($('rewardsCloseBtn'), () => {
      QF.Audio.blip();
      $('rewardsModal')?.classList.remove('show');
    });
    if ($('rmTabs')) {
      $('rmTabs').querySelectorAll('button').forEach(b => {
        onTap(b, () => {
          QF.Audio.blip();
          openRewardsModal(b.dataset.rmtab || 'daily');
        });
      });
    }
    if ($('profileCloseBtn')) onTap($('profileCloseBtn'), () => {
      QF.Audio.blip();
      closeProfileClean();
    });

    // Home Hub Hero Showcase switcher + Fullscreen Toggle
    const isFullscreenActive = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    const syncFullscreenButtons = () => {
      const active = isFullscreenActive();
      [$('fullscreenBtn'), $('battleFullscreenBtn')].forEach(btn => {
        if (!btn) return;
        btn.classList.toggle('fs-on', active);
        btn.textContent = active ? '⤢' : '⛶';
        btn.title = active ? 'Exit Fullscreen' : 'Enter Fullscreen';
      });
    };
    const toggleFullscreen = () => {
      QF.Audio.unlock(); QF.Audio.blip();
      const docEl = document.documentElement;
      const failTip = () => showStageToast('📱 Tip: On iPhone Safari tap Share → Add to Home Screen for fullscreen!');
      try {
        if (isFullscreenActive()) {
          const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
          if (exitFn) Promise.resolve(exitFn.call(document)).catch(() => {});
        } else {
          const reqFn = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
          if (!reqFn) {
            failTip();
            return;
          }
          Promise.resolve(reqFn.call(docEl)).catch(failTip);
        }
      } catch (_) {
        failTip();
      }
    };
    if ($('fullscreenBtn')) onTap($('fullscreenBtn'), toggleFullscreen);
    if ($('battleFullscreenBtn')) onTap($('battleFullscreenBtn'), toggleFullscreen);
    document.addEventListener('fullscreenchange', () => {
      syncFullscreenButtons();
      syncArenaLayout(true);
    });
    document.addEventListener('webkitfullscreenchange', () => {
      syncFullscreenButtons();
      syncArenaLayout(true);
    });
    syncFullscreenButtons();

    renderHubHero();
    if ($('hubPetFloat')) onTap($('hubPetFloat'), () => {
      const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
      const petId = (acc && acc.equippedPet) || 'pet_none';
      if (petId !== 'pet_none') playPetTapToy(petId, $('hubPetFloat'), $('hubPetImg'), true);
    });
    if ($('hubPrevHero')) onTap($('hubPrevHero'), () => {
      QF.Audio.unlock(); QF.Audio.blip();
      hubHeroIdx--;
      renderHubHero();
    });
    if ($('hubNextHero')) onTap($('hubNextHero'), () => {
      QF.Audio.unlock(); QF.Audio.blip();
      hubHeroIdx++;
      renderHubHero();
    });
    const heroStageEl = $('hubHeroStage');
    if (heroStageEl) {
      let swipeX = 0;
      heroStageEl.addEventListener('touchstart', e => {
        if (e.touches && e.touches[0]) swipeX = e.touches[0].clientX;
      }, { passive: true });
      heroStageEl.addEventListener('touchend', e => {
        if (!swipeX || !e.changedTouches || !e.changedTouches[0]) return;
        const dx = e.changedTouches[0].clientX - swipeX;
        swipeX = 0;
        if (Math.abs(dx) > 36) {
          QF.Audio.unlock(); QF.Audio.blip();
          hubHeroIdx += dx < 0 ? 1 : -1;
          renderHubHero();
        }
      }, { passive: true });
    }

    // Segmented Hub Navigation
    const dismissModalEl = m => {
      if (!m || !m.classList.contains('show')) return false;
      if (m.id === 'profileModal' && !isAccountUnlocked()) return false;
      m.classList.remove('show');
      if (m.id === 'profileModal') {
        if ($('profileWelcome')) $('profileWelcome').style.display = 'none';
        if ($('profileErr')) $('profileErr').style.display = 'none';
      }
      return true;
    };

    const closeAllModals = () => {
      ['leaderboardModal', 'rewardsModal', 'friendsModal', 'settingsModal', 'onlineModal', 'pasteModal', 'kothModal', 'profileModal', 'guideModal', 'cheatSheetModal', 'blitzModal', 'kbModal'].forEach(id => {
        dismissModalEl($(id));
      });
    };

    ['leaderboardModal', 'rewardsModal', 'friendsModal', 'settingsModal', 'onlineModal', 'pasteModal', 'kothModal', 'profileModal', 'guideModal', 'cheatSheetModal', 'blitzModal'].forEach(id => {
      const m = $(id);
      if (!m) return;
      m.addEventListener('pointerdown', e => {
        if (e.target === m) {
          QF.Audio.blip();
          dismissModalEl(m);
        }
      });
    });

    if ($('guideBtn')) onTap($('guideBtn'), () => {
      QF.Audio.unlock(); QF.Audio.blip();
      $('guideModal')?.classList.add('show');
    });
    const closeGuide = () => { QF.Audio.blip(); $('guideModal')?.classList.remove('show'); };
    if ($('guideCloseBtn')) onTap($('guideCloseBtn'), closeGuide);
    if ($('guideOkBtn')) onTap($('guideOkBtn'), closeGuide);

    const CHEAT_SHEET_UNITS = {
      U1: {
        title: 'Unit 1 — Simple Present & Adverbs of Frequency',
        badge: 'HABITS • FACTS • ROUTINES',
        formula: 'He / She / It + Verb-s / -es / -ies • I / You / We / They + Base Verb • Negatives: do not / does not + Base Verb',
        signals: ['always', 'usually', 'often', 'sometimes', 'seldom', 'never', 'every day', 'on Mondays'],
        examples: [
          'Water boils at 100°C. (General truth)',
          'Does Tom play basketball? Yes, he plays every Friday.',
          'She is always cheerful, and she rarely arrives late.'
        ],
        trap: 'Never add -s after does / doesn’t! Frequency adverbs go AFTER am/is/are, but BEFORE main verbs.'
      },
      U2: {
        title: 'Unit 2 — Present Continuous Tense',
        badge: 'HAPPENING RIGHT NOW',
        formula: 'am / is / are + Verb-ing (Questions: Am / Is / Are + Subject + Verb-ing?)',
        signals: ['now', 'right now', 'at the moment', 'at present', 'Look!', 'Listen!'],
        examples: [
          'Look! The students are cheering in the arena right now.',
          'I am writing my revision notes at the moment.',
          'Why is he running so fast?'
        ],
        trap: 'Drop silent -e (write → writing) & double short CVC endings (sit → sitting). Stative verbs (know, like, want, need, believe) normally do NOT use -ing!'
      },
      U3: {
        title: 'Unit 3 — Simple Past Tense',
        badge: 'FINISHED PAST ACTIONS',
        formula: 'Regular: Verb-ed / Irregular: V2 (ate, went, saw, taught) • Neg/Q: did not (didn’t) / Did + Base Verb • Be: was / were',
        signals: ['yesterday', 'last night / week', 'two days ago', 'in 2022', 'this morning (finished)'],
        examples: [
          'Did you finish the grammar worksheet last night? Yes, I finished it early.',
          'Ms. Chan taught us ten new irregular verbs yesterday.',
          'They weren’t late for the competition.'
        ],
        trap: 'After did or didn’t, ALWAYS reset the verb back to Base Form (Did he went? ❌ → Did he go? ✓)!'
      },
      U4: {
        title: 'Unit 4 — Past Continuous Tense',
        badge: 'IN PROGRESS AT A PAST MOMENT',
        formula: 'was / were + Verb-ing (Interrupted action: Past Continuous + WHEN + Simple Past)',
        signals: ['at 8 p.m. yesterday', 'all afternoon', 'while (+ long action)', 'when (+ short interruption)'],
        examples: [
          'I was studying English when the doorbell rang.',
          'While Dad was cooking dinner, Mum was marking papers.',
          'What were you doing at 9 o’clock last night?'
        ],
        trap: 'Use WHILE for the longer ongoing action (was/were + V-ing). Use Simple Past for the sudden short action!'
      },
      U5: {
        title: 'Unit 5 — Future Tense: will & be going to',
        badge: 'PREDICTIONS • PLANS • INSTANT DECISIONS',
        formula: 'will / won’t + Base Verb  •  am / is / are + going to + Base Verb',
        signals: ['tomorrow', 'next week / year', 'soon', 'in the future', 'I think / probably', 'Look at those dark clouds!'],
        examples: [
          'Look at the dark clouds! It is going to rain soon. (Visible evidence)',
          'Oh, your bag looks heavy — I will carry it for you! (Instant decision)',
          'We are going to visit the Science Museum next Saturday. (Prior plan)'
        ],
        trap: 'Use WILL for instant decisions, promises, or "I think..." guesses. Use BE GOING TO for existing plans or visible clues happening right in front of you!'
      },
      U14: {
        title: 'Unit 14 — Subject & Object Pronouns',
        badge: 'TEST 1 • DOER VS. RECEIVER',
        formula: 'Subject (before verb): I, you, he, she, it, we, they  •  Object (after verb / prep.): me, you, him, her, it, us, them',
        signals: ['to / for / with / at / of', 'between you and me', 'each of them', 'Tom and I (subject)', 'Tom and me (object)'],
        examples: [
          'Tom and I are classmates. We play basketball after school. (Subject)',
          'The boys are playing football. We are watching them. (Object of verb)',
          'Between you and me, this secret is safe with us. (After preposition)'
        ],
        trap: 'Never use "me/him/her/us/them" as the subject ("Him and I went" ❌ → "He and I went" ✓). Always use object pronouns after prepositions ("between you and I" ❌ → "between you and me" ✓)!'
      },
      U15: {
        title: 'Unit 15 — Possessives (Adjectives, Pronouns & \'s)',
        badge: 'TEST 1 • WHO OWNS IT?',
        formula: 'Possessive Adj. + NOUN (my/your/his/her/its/our/their)  •  Possessive Pronoun (mine/yours/his/hers/ours/theirs — NO noun)  •  Noun \'s (Tom\'s, children\'s, the girls\')',
        signals: ['Whose...?', 'a friend of mine / hers', 'its (+ noun)', 'it\'s (= it is)', 'singular + \'s', 'plural -s + \''],
        examples: [
          'This is my umbrella; the blue one is mine. (Adj. + noun vs. stands alone)',
          'The cat washed its paws. (NO apostrophe for possessive "its"!)',
          'The children\'s toys are next to the girls\' changing room. (Irregular vs. -s plural)'
        ],
        trap: '"It\'s" ALWAYS means "it is" — possessive is "its". Don\'t write "a friend of me" (use "of mine/hers") or "the girls\'s" (use "the girls\'")!'
      },
      U16: {
        title: 'Unit 16 — Reflexive & Reciprocal Pronouns',
        badge: 'TEST 1 • SAME SUBJECT & OBJECT',
        formula: 'Singular: myself, yourself, himself, herself, itself  •  Plural: ourselves, yourselves, themselves  •  Two people acting on each other: each other',
        signals: ['by myself (= alone)', 'enjoy oneself', 'help yourself / yourselves', 'hurt / cut / teach oneself', 'each other (mutual)'],
        examples: [
          'Fred is teaching himself to play the guitar. (Same person)',
          'My grandfather lives by himself now. ("by + reflexive" = alone)',
          'The twins waved to each other across the room. (Reciprocal, not "themselves")'
        ],
        trap: '"ourself", "themself", "hisself", "theirself", and "itselves" are NOT English words! Use "Look at them!" (not "themselves") when pointing at someone else.'
      }
    };
    let activeCheatUnit = 'U1';
    function renderCheatSheet(unitCode) {
      if (unitCode && CHEAT_SHEET_UNITS[unitCode]) activeCheatUnit = unitCode;
      const u = CHEAT_SHEET_UNITS[activeCheatUnit] || CHEAT_SHEET_UNITS.U1;
      const tabsEl = $('cheatSheetTabs');
      if (tabsEl) {
        tabsEl.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.cs === activeCheatUnit));
      }
      const body = $('cheatSheetBody');
      if (!body) return;
      body.innerHTML = `
        <div class="cs-card">
          <div class="cs-card-head">
            <span class="cs-badge">${escapeHtml(u.badge)}</span>
            <h3>${escapeHtml(u.title)}</h3>
          </div>
          <div class="cs-block">
            <label>⚡ KEY FORMULA</label>
            <p class="cs-formula">${escapeHtml(u.formula)}</p>
          </div>
          <div class="cs-block">
            <label>🔎 SIGNAL TIME WORDS</label>
            <div class="cs-chips">${u.signals.map(s => `<span>${escapeHtml(s)}</span>`).join('')}</div>
          </div>
          <div class="cs-block">
            <label>✅ MODEL EXAMPLES</label>
            <ul class="cs-ex">${u.examples.map(ex => `<li>${escapeHtml(ex)}</li>`).join('')}</ul>
          </div>
          <div class="cs-trap">
            <b>⚠️ EXAM TRAP TO AVOID:</b>
            <span>${escapeHtml(u.trap)}</span>
          </div>
        </div>
      `;
    }
    const openCheatSheet = (unitOpt) => {
      QF.Audio.unlock(); QF.Audio.blip();
      renderCheatSheet(unitOpt || activeCheatUnit);
      $('cheatSheetModal')?.classList.add('show');
    };
    const closeCheatSheet = () => { QF.Audio.blip(); $('cheatSheetModal')?.classList.remove('show'); };
    if ($('openCheatSheetBtn')) onTap($('openCheatSheetBtn'), () => openCheatSheet());
    if ($('resCheatSheetBtn')) onTap($('resCheatSheetBtn'), () => openCheatSheet());
    if ($('cheatSheetCloseBtn')) onTap($('cheatSheetCloseBtn'), closeCheatSheet);
    if ($('cheatSheetOkBtn')) onTap($('cheatSheetOkBtn'), closeCheatSheet);
    if ($('cheatSheetTabs')) {
      $('cheatSheetTabs').querySelectorAll('button').forEach(b => {
        onTap(b, () => { QF.Audio.blip(); renderCheatSheet(b.dataset.cs); });
      });
    }

    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        const order = ['pasteModal', 'kbModal', 'blitzModal', 'cheatSheetModal', 'guideModal', 'settingsModal', 'friendsModal', 'rewardsModal', 'onlineModal', 'leaderboardModal', 'profileModal'];
        for (const id of order) {
          if (dismissModalEl($(id))) {
            QF.Audio.blip();
            break;
          }
        }
      }
    });

    const navigateTo = target => {
      QF.Audio.unlock(); QF.Audio.blip();
      if (!requireAccountUnlocked()) return;
      document.body.classList.remove('teacher-drawer-open');
      closeAllModals();
      if (target === 'leaderboard') {
        openLeaderboardModal();
        return;
      }
      if (target === 'shop') {
        openRewardsModal('shop');
        return;
      }
      if ($('storyRunQuitBtn') && !$('storyRunQuitBtn').dataset.bound) {
        $('storyRunQuitBtn').dataset.bound = '1';
        onTap($('storyRunQuitBtn'), () => {
          QF.Audio.blip();
          if (typeof stopVnTyping === 'function') stopVnTyping();
          activeStoryRun = null;
          pendingStoryLaunch = false;
          QF.Battle.stopMatch();
          $('storyRunModal')?.classList.remove('show');
          renderBossPicker();
          showScreen('modeBoss');
        });
      }
      if (target === 'modeVersus') {
        pendingStoryLaunch = false;
        activeStoryRun = null;
        QF.STATE.settings.bossMode = false;
      } else if (target === 'modeBoss') {
        QF.STATE.settings.bossMode = true;
        renderBossPicker();
        syncBossModeTabUI();
        if (QF.Net && QF.Net.requestWorldBoss) QF.Net.requestWorldBoss();
        renderWorldBossCard();
      } else if (target === 'modeBrawl') {
        renderBrawlLobby();
      }
      syncViewportMode();
      showScreen(target);
    };

    if ($('cwTrackToggle')) onTap($('cwTrackToggle'), () => {
      QF.Audio.blip();
      cwTrackMode = cwTrackMode === 'original' ? 'streaming' : 'original';
      renderClassWarStrip();
    });
    if ($('cwBarsWrap')) onTap($('cwBarsWrap'), () => {
      QF.Audio.blip();
      if (!requireAccountUnlocked()) return;
      openLeaderboardModal('classes');
    });

    if ($('startRevengeBtn')) onTap($('startRevengeBtn'), () => {
      QF.Audio.unlock();
      if (!requireAccountUnlocked()) return;
      const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
      const list = (acc && Array.isArray(acc.mistakes)) ? acc.mistakes : [];
      if (!list.length) {
        QF.Audio.blip();
        showTipToast('🌟 Zero saved mistakes right now — miss a Q in Battle/Sprint to add it here!');
        return;
      }
      QF.Audio.select();
      if (QF.Net && QF.Net.isOnline && QF.Net.isOnline()) QF.Net.leaveRoom();
      const showcaseFighter = (Array.isArray(QF.FIGHTERS) && QF.FIGHTERS[hubHeroIdx % QF.FIGHTERS.length]) || QF.FIGHTERS[0];
      if (showcaseFighter && !isFighterUnlocked(showcaseFighter)) {
        QF.Audio.blip();
        showTipToast(`🔒 Unlock ${showcaseFighter.short} FREE in Shop → HEROES!`);
        openHeroUnlockShop(showcaseFighter.id);
        return;
      }
      if (showcaseFighter) QF.STATE.players[0].fighterId = showcaseFighter.id;
      QF.Battle.startCloudRevengeDrill();
    });

    if ($('startSprintBtn')) onTap($('startSprintBtn'), () => {
      QF.Audio.unlock();
      if (!requireAccountUnlocked()) return;
      const showcaseFighter = (Array.isArray(QF.FIGHTERS) && QF.FIGHTERS[hubHeroIdx % QF.FIGHTERS.length]) || QF.FIGHTERS[0];
      if (showcaseFighter && !isFighterUnlocked(showcaseFighter)) {
        QF.Audio.blip();
        showTipToast(`🔒 Unlock ${showcaseFighter.short} FREE in Shop → HEROES!`);
        openHeroUnlockShop(showcaseFighter.id);
        return;
      }
      QF.Audio.select();
      if (QF.Net && QF.Net.isOnline && QF.Net.isOnline()) QF.Net.leaveRoom();
      if (showcaseFighter) QF.STATE.players[0].fighterId = showcaseFighter.id;
      QF.STATE.settings.bossMode = false;
      QF.STATE.settings.playMode = 'solo';
      syncViewportMode();
      showScreen('battle');
      QF.Battle.startExamSprint();
    });
    if ($('startTowerBtn')) onTap($('startTowerBtn'), () => {
      QF.Audio.unlock();
      if (!requireAccountUnlocked()) return;
      const showcaseFighter = (Array.isArray(QF.FIGHTERS) && QF.FIGHTERS[hubHeroIdx % QF.FIGHTERS.length]) || QF.FIGHTERS[0];
      if (showcaseFighter && !isFighterUnlocked(showcaseFighter)) {
        QF.Audio.blip();
        showTipToast(`🔒 Unlock ${showcaseFighter.short} FREE in Shop → HEROES!`);
        openHeroUnlockShop(showcaseFighter.id);
        return;
      }
      QF.Audio.select();
      if (QF.Net && QF.Net.isOnline && QF.Net.isOnline()) QF.Net.leaveRoom();
      if (showcaseFighter) QF.STATE.players[0].fighterId = showcaseFighter.id;
      QF.STATE.settings.bossMode = false;
      QF.STATE.settings.playMode = 'solo';
      syncViewportMode();
      showScreen('battle');
      if (QF.Battle.startGrammarTower) QF.Battle.startGrammarTower();
    });

    function renderBlitzModal(blitz) {
      const body = $('blitzBody');
      if (!body) return;
      const isT = Boolean(QF.Net && QF.Net.isTeacher && QF.Net.isTeacher());
      const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
      const myName = (acc && acc.username) || QF.STATE.settings.studentName || 'STUDENT';
      const myClass = (acc && acc.className) || QF.STATE.settings.studentClass || 'Junior 1A';
      if (blitz && blitz.qIdx !== blitzAnsQIdx) {
        blitzAnsQIdx = blitz.qIdx;
        blitzAnsChoice = -1;
      }

      if (!blitz || blitz.status === 'ended') {
        const finalBoard = (blitz && Array.isArray(blitz.leaderboard) && blitz.leaderboard.length)
          ? `
            <div class="bz-podium">
              <div class="bz-pod-head">🏆 FINAL STORM BLITZ PODIUM — ${escapeHtml(blitz.deckName || '')}</div>
              ${blitz.leaderboard.map((p, i) => `
                <div class="bz-pod-row ${i < 3 ? 'top' : ''}">
                  <span><b>#${i + 1}</b> ${escapeHtml(p.name)} <small>${escapeHtml(p.className || '')}</small></span>
                  <span>🔥 ${p.streak || 0} • <b>${p.score} PTS</b></span>
                </div>
              `).join('')}
            </div>
          `
          : '';
        if (isT) {
          const sel = QF.getSelectedDeck ? QF.getSelectedDeck(QF.STATE.settings) : { name: 'All J1 Units', questions: [] };
          body.innerHTML = `
            ${finalBoard}
            <div class="bz-setup">
              <div class="bz-deck-tag">📚 ACTIVE DECK: <b>${escapeHtml(sel.name)}</b> (${(sel.questions || []).length} Qs)</div>
              <div class="seg compact bz-len-seg">
                ${[5, 10, 15].map(n => `<button type="button" class="${blitzDeckLen === n ? 'on' : ''}" data-bzlen="${n}">${n} QUESTIONS</button>`).join('')}
              </div>
              <button type="button" id="bzLaunchBtn" class="btn huge">⚡ OPEN LIVE CLASS BLITZ ROOM</button>
              ${blitz && blitz.status === 'ended' ? '<button type="button" id="bzClearBtn" class="btn small alt">CLOSE ROOM</button>' : ''}
            </div>
          `;
          body.querySelectorAll('.bz-len-seg button').forEach(b => {
            onTap(b, () => {
              QF.Audio.blip();
              blitzDeckLen = Number(b.dataset.bzlen) || 10;
              renderBlitzModal(blitz);
            });
          });
          onTap(body.querySelector('#bzLaunchBtn'), () => {
            QF.Audio.unlock(); QF.Audio.select();
            const pool = (sel.questions || []).slice();
            for (let i = pool.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [pool[i], pool[j]] = [pool[j], pool[i]];
            }
            const qs = pool.slice(0, Math.min(blitzDeckLen, pool.length)).map(q => ({
              prompt: String(q.esent || q.question || '').replace(/\[\[BLANK\]\]/g, '_____').replace(/@@([^@]+)@@/g, '$1'),
              unit: q.unit || '',
              part: q.part || '',
              choices: (q.choices || []).slice(0, 4),
              answer: Number(q.answer) || 0,
              ruleHint: QF.Battle && QF.Battle.getGrammarRuleHint ? QF.Battle.getGrammarRuleHint(q) : ''
            }));
            QF.Net.teacherBlitzCreate({ deckName: sel.name, qDurationSec: 15, questions: qs });
          });
          const clrBtn = body.querySelector('#bzClearBtn');
          if (clrBtn) onTap(clrBtn, () => { QF.Audio.blip(); QF.Net.teacherBlitzEnd(true); });
        } else {
          body.innerHTML = `${finalBoard || '<div class="lb-empty">No live Classroom Storm Blitz active right now. Wait for your teacher to launch one!</div>'}`;
        }
        return;
      }

      const roster = Array.isArray(blitz.roster) ? blitz.roster : [];
      const me = roster.find(r => r.name.toUpperCase() === myName.toUpperCase());
      const letters = ['A', 'B', 'C', 'D'];
      const curQ = blitz.question;
      const maxBar = Math.max(1, ...(blitz.choiceCounts || [1]));

      if (isT) {
        body.innerHTML = `
          <div class="bz-host-bar">
            <span>📚 <b>${escapeHtml(blitz.deckName)}</b> • Q ${Math.max(0, blitz.qIdx + 1)}/${blitz.totalQ}</span>
            <span>👥 ${blitz.playerCount} Joined • ✓ ${blitz.answeredCount}/${blitz.playerCount} Answered</span>
          </div>
          ${blitz.status === 'lobby' ? `
            <div class="bz-lobby-chips">
              ${roster.length ? roster.map(r => `<span class="bz-chip">${escapeHtml(r.name)}</span>`).join('') : '<small>Waiting for students to tap ⚡ JOIN BLITZ on their phones...</small>'}
            </div>
          ` : curQ ? `
            <div class="bz-qcard">
              <small>${escapeHtml([curQ.unit, curQ.part].filter(Boolean).join(' • '))}</small>
              <h3>${escapeHtml(curQ.prompt)}</h3>
              ${blitz.status === 'reveal' ? `
                <div class="bz-hist">
                  ${curQ.choices.map((c, idx) => {
                    const cnt = (blitz.choiceCounts && blitz.choiceCounts[idx]) || 0;
                    const pct = Math.round((cnt / maxBar) * 100);
                    return `
                      <div class="bz-hbar ${idx === curQ.answer ? 'right' : ''}">
                        <span><b>${letters[idx]}</b> ${escapeHtml(c)}</span>
                        <div class="bz-track"><i style="width:${pct}%"></i></div>
                        <em>${cnt}</em>
                      </div>
                    `;
                  }).join('')}
                </div>
                ${curQ.ruleHint ? `<div class="bz-tip">💡 ${escapeHtml(curQ.ruleHint)}</div>` : ''}
              ` : `
                <div class="bz-opts-preview">
                  ${curQ.choices.map((c, i) => `<span><b>${letters[i]}</b> ${escapeHtml(c)}</span>`).join('')}
                </div>
              `}
            </div>
          ` : ''}
          ${blitz.leaderboard && blitz.leaderboard.length ? `
            <div class="bz-podium compact">
              ${blitz.leaderboard.slice(0, 5).map((p, i) => `
                <div class="bz-pod-row ${i < 3 ? 'top' : ''}"><span>#${i + 1} ${escapeHtml(p.name)}</span><b>${p.score} PTS</b></div>
              `).join('')}
            </div>
          ` : ''}
          <div class="bz-host-actions">
            ${blitz.status === 'question' ? '<button type="button" id="bzRevealBtn" class="btn small">📊 REVEAL ANSWER</button>' : `<button type="button" id="bzNextBtn" class="btn small">${blitz.qIdx + 1 >= blitz.totalQ ? '🏆 FINISH & AWARD COINS' : (blitz.status === 'lobby' ? '▶ START QUESTION 1' : '▶ NEXT QUESTION →')}</button>`}
            <button type="button" id="bzEndBtn" class="btn small alt lb-danger">⏹ END & AWARD</button>
          </div>
        `;
        const revBtn = body.querySelector('#bzRevealBtn');
        if (revBtn) onTap(revBtn, () => { QF.Audio.select(); QF.Net.teacherBlitzReveal(); });
        const nxtBtn = body.querySelector('#bzNextBtn');
        if (nxtBtn) onTap(nxtBtn, () => {
          QF.Audio.select();
          if (blitz.qIdx + 1 >= blitz.totalQ) QF.Net.teacherBlitzEnd(false);
          else QF.Net.teacherBlitzNext();
        });
        const endBtn = body.querySelector('#bzEndBtn');
        if (endBtn) onTap(endBtn, () => { QF.Audio.blip(); QF.Net.teacherBlitzEnd(false); });
      } else {
        if (!me) {
          body.innerHTML = `
            <div class="bz-setup">
              <div class="bz-deck-tag">⚡ <b>${escapeHtml(blitz.deckName)}</b> • ${blitz.totalQ} Questions • ${blitz.playerCount} Players Joined</div>
              <button type="button" id="bzJoinBtn" class="btn huge">⚡ JOIN AS ${escapeHtml(myName)}!</button>
            </div>
          `;
          onTap(body.querySelector('#bzJoinBtn'), () => {
            QF.Audio.unlock(); QF.Audio.select();
            QF.Net.blitzJoin({ name: myName, className: myClass, fighterId: QF.STATE.players[0].fighterId });
          });
        } else if (blitz.status === 'lobby') {
          body.innerHTML = `
            <div class="bz-wait">
              <b>✓ YOU ARE IN! (${escapeHtml(myName)})</b>
              <p>Watch the smartboard — Question 1 is about to start! (${blitz.playerCount} classmates ready)</p>
            </div>
          `;
        } else if (curQ) {
          const isRev = blitz.status === 'reveal';
          body.innerHTML = `
            <div class="bz-stu-meta">
              <span>Q ${blitz.qIdx + 1}/${blitz.totalQ}</span>
              <span>🔥 ${me.streak || 0} Streak • <b>${me.score || 0} PTS</b></span>
            </div>
            <div class="bz-qcard">
              <h3>${escapeHtml(curQ.prompt)}</h3>
              <div class="bz-choices">
                ${curQ.choices.map((c, idx) => {
                  let cls = '';
                  if (isRev) cls = idx === curQ.answer ? 'right' : (blitzAnsChoice === idx ? 'wrong' : 'dim');
                  else if (blitzAnsChoice === idx) cls = 'picked';
                  return `<button type="button" class="bz-ans ${cls}" data-bzc="${idx}" ${isRev || blitzAnsChoice >= 0 ? 'disabled' : ''}><b>${letters[idx]}</b><span>${escapeHtml(c)}</span></button>`;
                }).join('')}
              </div>
              ${!isRev && blitzAnsChoice >= 0 ? '<div class="bz-locked">⚡ Answer locked in! Waiting for classmates...</div>' : ''}
              ${isRev && curQ.ruleHint ? `<div class="bz-tip">${blitzAnsChoice === curQ.answer ? '✓ CORRECT! ' : '✗ '}💡 ${escapeHtml(curQ.ruleHint)}</div>` : ''}
            </div>
          `;
          body.querySelectorAll('.bz-ans[data-bzc]').forEach(btn => {
            onTap(btn, () => {
              if (blitzAnsChoice >= 0 || blitz.status !== 'question') return;
              QF.Audio.unlock(); QF.Audio.blip();
              blitzAnsChoice = Number(btn.dataset.bzc);
              QF.Net.blitzAnswer(blitzAnsChoice);
              renderBlitzModal(blitz);
            });
          });
        }
      }
    }
    if ($('tLiveBlitzBtn')) onTap($('tLiveBlitzBtn'), () => {
      QF.Audio.unlock(); QF.Audio.blip();
      renderBlitzModal(QF.Net && QF.Net.getLiveBlitz ? QF.Net.getLiveBlitz() : null);
      $('blitzModal')?.classList.add('show');
    });
    if ($('joinBlitzBannerBtn')) onTap($('joinBlitzBannerBtn'), () => {
      QF.Audio.unlock(); QF.Audio.select();
      const bz = QF.Net && QF.Net.getLiveBlitz ? QF.Net.getLiveBlitz() : null;
      const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
      const myName = (acc && acc.username) || QF.STATE.settings.studentName || 'STUDENT';
      const myClass = (acc && acc.className) || QF.STATE.settings.studentClass || 'Junior 1A';
      if (bz && QF.Net && QF.Net.blitzJoin) QF.Net.blitzJoin({ name: myName, className: myClass, fighterId: QF.STATE.players[0].fighterId });
      renderBlitzModal(bz);
      $('blitzModal')?.classList.add('show');
    });
    if ($('blitzCloseBtn')) onTap($('blitzCloseBtn'), () => {
      QF.Audio.blip();
      $('blitzModal')?.classList.remove('show');
    });
    if ($('goBrawlBtn')) onTap($('goBrawlBtn'), () => navigateTo('modeBrawl'));
    if ($('goVersusBtn')) onTap($('goVersusBtn'), () => navigateTo('modeVersus'));
    if ($('goBossBtn')) onTap($('goBossBtn'), () => navigateTo('modeBoss'));
    if ($('openShopBtn')) onTap($('openShopBtn'), () => navigateTo('shop'));
    if ($('goDecksBtn')) onTap($('goDecksBtn'), () => navigateTo('modeDecks'));
    if ($('deckChipBtn')) onTap($('deckChipBtn'), () => navigateTo('modeDecks'));
    if ($('decksDoneBtn')) onTap($('decksDoneBtn'), () => navigateTo('title'));
    document.querySelectorAll('.hub-back-btn').forEach(b => onTap(b, () => navigateTo(b.dataset.nav || 'title')));
    document.querySelectorAll('.goto-decks-btn').forEach(b => onTap(b, () => navigateTo('modeDecks')));
    document.querySelectorAll('#bottomNav .bn-btn').forEach(b => onTap(b, () => navigateTo(b.dataset.nav || 'title')));

    // Boss Raid Squad & Difficulty Selectors
    const sqSeg = $('bossSquadSeg');
    if (sqSeg) {
      sqSeg.querySelectorAll('button').forEach(b => {
        onTap(b, () => {
          QF.Audio.unlock(); QF.Audio.blip();
          QF.STATE.settings.bossMode = true;
          QF.STATE.settings.playMode = b.dataset.pm || '2p';
          renderBossPicker();
          syncViewportMode();
        });
      });
    }
    const bdSeg = $('bossDiffSeg');
    if (bdSeg) {
      bdSeg.querySelectorAll('button').forEach(b => {
        onTap(b, () => {
          QF.Audio.unlock(); QF.Audio.blip();
          QF.STATE.settings.bossDiff = b.dataset.bd === 'heroic' ? 'heroic' : 'normal';
          renderBossPicker();
          syncViewportMode();
        });
      });
    }
    renderBossPicker();

    // Street Brawl (60 FPS Action Fighter) Lobby State & Wiring
    const brawlCfg = {
      mode: 'duel',
      diff: 'brawler',
      bossId: 'tense_rex',
      grammarLock: false,
      p1Id: (QF.STATE.players[0] && QF.STATE.players[0].fighterId) || 'brucelee',
      p2Id: 'elon'
    };

    function renderBrawlLobby() {
      const mSeg = $('brawlModeSeg');
      if (mSeg) mSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.bm === brawlCfg.mode));
      const qrSec = $('brawlQuizRuleSection');
      if (qrSec) qrSec.style.display = brawlCfg.mode === 'dojo' ? 'none' : '';
      const qrSeg = $('brawlQuizRuleSeg');
      if (qrSeg) qrSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.dataset.bql === 'mandatory') === Boolean(brawlCfg.grammarLock)));
      const dSeg = $('brawlDiffSeg');
      if (dSeg) dSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.bd === brawlCfg.diff));

      const isBoss = brawlCfg.mode === 'boss';
      const isBoard2p = brawlCfg.mode === 'smartboard2p';
      const isTvPad = brawlCfg.mode === 'tvpad2p';
      const is2p = brawlCfg.mode === 'local2p' || isBoard2p || isTvPad;
      const isLadder = brawlCfg.mode === 'ladder';
      const hdSet = QF.Brawl && QF.Brawl.HD_ACTION_FIGHTERS;
      if (hdSet && hdSet.size) {
        if (!hdSet.has(brawlCfg.p1Id)) brawlCfg.p1Id = 'brucelee';
        if (!hdSet.has(brawlCfg.p2Id)) brawlCfg.p2Id = 'elon';
      }
      if ($('brawlDiffSection')) $('brawlDiffSection').style.display = (isBoss || is2p) ? 'none' : '';
      if ($('brawlBossSection')) $('brawlBossSection').style.display = isBoss ? '' : 'none';
      if ($('brawlOppSection')) $('brawlOppSection').style.display = (isBoss || isLadder) ? 'none' : '';
      if ($('brawlOppLabel')) {
        $('brawlOppLabel').textContent = isTvPad
          ? '4. DEFAULT P2 FIGHTER (PHONE P2 CAN CHANGE ON PAD)'
          : (isBoard2p
              ? '4. PLAYER 2 FIGHTER (RIGHT SMARTBOARD PAD)'
              : (brawlCfg.mode === 'local2p' ? '4. PLAYER 2 FIGHTER (I/J/K/L + P/[/]/\\ • 8/9/0)' : '4. OPPONENT / RIVAL (8 AAA FIGHTERS)'));
      }
      if ($('brawlPickLabel')) {
        $('brawlPickLabel').textContent = isTvPad
          ? '3. DEFAULT P1 FIGHTER (PHONE P1 CAN CHANGE ON PAD)'
          : (isBoard2p
              ? '3. PLAYER 1 FIGHTER (LEFT SMARTBOARD PAD)'
              : (brawlCfg.mode === 'local2p' ? '3. PLAYER 1 FIGHTER (W/A/S/D + Z/X/C/V • 1/2/3)' : '3. CHOOSE YOUR AAA ACTION FIGHTER (8 HD FIGHTERS)'));
      }

      const bGrid = $('brawlBossGrid');
      if (bGrid && QF.Brawl && QF.Brawl.BOSS_SPECS) {
        const specs = Object.values(QF.Brawl.BOSS_SPECS);
        bGrid.innerHTML = specs.map(sp => `
          <button type="button" class="bb-card ${brawlCfg.bossId === sp.id ? 'on' : ''}" data-bid="${sp.id}" style="--bc:${sp.color}">
            <img src="${sp.idle}" alt="${escapeHtml(sp.name)}">
            <div>
              <b>${escapeHtml(sp.name)}</b>
              <small>${escapeHtml(sp.tag)}</small>
              <em>${escapeHtml(sp.gimmick)}</em>
            </div>
          </button>
        `).join('');
        bGrid.querySelectorAll('.bb-card').forEach(btn => {
          onTap(btn, () => {
            QF.Audio.blip();
            brawlCfg.bossId = btn.dataset.bid;
            if (QF.Stage3D) QF.Stage3D.setWorld(brawlCfg.bossId);
            renderBrawlLobby();
          });
        });
      }

      const allFighters = Array.isArray(QF.FIGHTERS) ? QF.FIGHTERS : [];
      const fighters = (hdSet && hdSet.size) ? allFighters.filter(f => hdSet.has(f.id)) : allFighters;
      const renderGrid = (elId, selectedId, onPick) => {
        const grid = $(elId);
        if (!grid) return;
        grid.innerHTML = fighters.map(f => {
          const sp = QF.Brawl && QF.Brawl.getSpecialSpec ? QF.Brawl.getSpecialSpec(f.id) : { name: 'SPECIAL' };
          const url = QF.Characters.getSpriteUrl(f.id, 'idle', false, QF.Characters.getEquippedSkinId(f.id));
          const isHd = Boolean(hdSet && hdSet.has(f.id));
          return `
            <button type="button" class="brf-card ${selectedId === f.id ? 'on' : ''}" data-fid="${f.id}" style="--fc:${f.color || '#38bdf8'}">
              ${isHd ? '<span class="brf-hd-badge">⚡ 20F HD</span>' : ''}
              <img src="${url}" alt="${escapeHtml(f.short || f.name)}">
              <b>${escapeHtml(f.short || f.name)}</b>
              <small>${escapeHtml(sp.name)}</small>
            </button>
          `;
        }).join('');
        grid.querySelectorAll('.brf-card').forEach(btn => {
          onTap(btn, () => {
            QF.Audio.blip();
            onPick(btn.dataset.fid);
            renderBrawlLobby();
          });
        });
      };

      renderGrid('brawlRosterGrid', brawlCfg.p1Id, fid => {
        brawlCfg.p1Id = fid;
        if (QF.Stage3D) QF.Stage3D.setWorld(fid);
      });
      renderGrid('brawlOppGrid', brawlCfg.p2Id, fid => { brawlCfg.p2Id = fid; });

      const dkBtn = $('brawlChangeDeckBtn');
      if (dkBtn && QF.getSelectedDeck) {
        const d = QF.getSelectedDeck(QF.STATE.settings);
        dkBtn.textContent = `📚 ${d && d.short ? d.short : 'ACTIVE DECK'} (${d && d.questions ? d.questions.length : 0} Qs)`;
      }
      const goBtn = $('brawlStartBtn');
      if (goBtn) {
        const labels = {
          duel: '🥊 START SOLO DUEL',
          ladder: '🏆 START 6-STAGE LADDER',
          boss: `👹 FIGHT ${(QF.Brawl && QF.Brawl.BOSS_SPECS[brawlCfg.bossId] && QF.Brawl.BOSS_SPECS[brawlCfg.bossId].name) || 'BOSS'}`,
          local2p: '⌨️ START 2P VERSUS',
          smartboard2p: '📺 START 2P SMARTBOARD',
          tvpad2p: '📱 HOST TV + PHONE PAD',
          dojo: '🥋 ENTER COMBO DOJO'
        };
        goBtn.textContent = labels[brawlCfg.mode] || '🥊 START STREET BRAWL';
      }
    }

    if ($('brawlModeSeg')) {
      $('brawlModeSeg').querySelectorAll('button').forEach(b => onTap(b, () => {
        QF.Audio.unlock(); QF.Audio.blip();
        brawlCfg.mode = b.dataset.bm || 'duel';
        brawlCfg.grammarLock = (brawlCfg.mode === 'smartboard2p' || brawlCfg.mode === 'tvpad2p' || brawlCfg.mode === 'local2p');
        renderBrawlLobby();
      }));
    }
    if ($('brawlQuizRuleSeg')) {
      $('brawlQuizRuleSeg').querySelectorAll('button').forEach(b => onTap(b, () => {
        QF.Audio.unlock(); QF.Audio.blip();
        brawlCfg.grammarLock = b.dataset.bql === 'mandatory';
        renderBrawlLobby();
      }));
    }
    if ($('brawlDiffSeg')) {
      $('brawlDiffSeg').querySelectorAll('button').forEach(b => onTap(b, () => {
        QF.Audio.unlock(); QF.Audio.blip();
        brawlCfg.diff = b.dataset.bd || 'brawler';
        renderBrawlLobby();
      }));
    }
    if ($('brawlStartBtn')) {
      onTap($('brawlStartBtn'), () => {
        QF.Audio.unlock(); QF.Audio.select();
        if (!requireAccountUnlocked()) return;
        if (QF.Brawl && QF.Brawl.start) {
          if (brawlCfg.mode === 'tvpad2p') {
            QF.Brawl.start({
              mode: 'tvpad2p',
              diff: brawlCfg.diff,
              p1Id: brawlCfg.p1Id,
              p2Id: brawlCfg.p2Id,
              grammarLock: Boolean(brawlCfg.grammarLock),
              openPairOverlay: true,
              tvP2Ai: true
            });
            if (QF.Net && QF.Net.hostPadSession) QF.Net.hostPadSession();
          } else {
            QF.Brawl.start({
              mode: brawlCfg.mode,
              diff: brawlCfg.diff,
              bossId: brawlCfg.bossId,
              grammarLock: Boolean(brawlCfg.grammarLock),
              p1Id: brawlCfg.p1Id,
              p2Id: brawlCfg.p2Id
            });
          }
        }
      });
    }

    // ===== Wireless Phone/iPad Gamepad Wiring (AirConsole Mode) =====
    let tvPadState = { code: '', slots: [{ connected: false, name: '' }, { connected: false, name: '' }] };
    let padClient = { code: '', side: 0, slotPref: -1, holds: new Map() };

    function renderTvPairUi() {
      const code = tvPadState.code || '----';
      if ($('tvPadCode')) $('tvPadCode').textContent = code;
      if ($('tvPadBadgeCode')) $('tvPadBadgeCode').textContent = code;
      const url = (code !== '----' && QF.Net && QF.Net.getPadJoinUrl) ? QF.Net.getPadJoinUrl(code) : '';
      if ($('tvPadUrlHint')) $('tvPadUrlHint').textContent = url ? url.replace(/^https?:\/\//, '') : 'Connecting...';
      if (url && $('tvQrCanvas') && QF.QR && QF.QR.renderToCanvas) {
        QF.QR.renderToCanvas($('tvQrCanvas'), url, 210);
      }
      const st = QF.Brawl && QF.Brawl.getState ? QF.Brawl.getState() : null;
      [0, 1].forEach(s => {
        const slot = tvPadState.slots[s] || { connected: false, name: '' };
        const el = $('tvSlot' + s);
        const nm = $('tvSlotName' + s);
        const fg = $('tvSlotFight' + s);
        const kb = $('tvKick' + s);
        if (el) el.classList.toggle('connected', Boolean(slot.connected));
        if (nm) nm.textContent = slot.connected ? `✅ ${slot.name || ('PLAYER ' + (s + 1))}` : (s === 0 ? 'Waiting for phone...' : 'Waiting (or AI Rival)');
        if (fg && st && st.fighters && st.fighters[s]) fg.textContent = st.fighters[s].name;
        if (kb) kb.style.display = slot.connected ? '' : 'none';
      });
    }

    function openPhonePadScreen(prefillCode) {
      $('accountModal')?.classList.remove('show');
      if (QF.Audio && QF.Audio.unlock) QF.Audio.unlock();
      showScreen('brawlPadScreen');
      const sel = $('padFighterSel');
      if (sel && !sel.options.length && QF.Brawl && QF.Brawl.HD_ACTION_FIGHTERS) {
        const hd = Array.from(QF.Brawl.HD_ACTION_FIGHTERS);
        sel.innerHTML = hd.map(id => {
          const f = (QF.FIGHTERS || []).find(x => x.id === id);
          return `<option value="${id}">${escapeHtml(f ? (f.short || f.name) : id.toUpperCase())}</option>`;
        }).join('');
      }
      if (prefillCode && $('padCodeInput')) $('padCodeInput').value = prefillCode;
      if ($('padJoinErr')) $('padJoinErr').textContent = '';
      if ($('padJoinPanel')) $('padJoinPanel').style.display = '';
      if ($('padLivePanel')) $('padLivePanel').style.display = 'none';
    }

    function updatePhonePadHud(data) {
      if (!data) return;
      const side = padClient.side === 1 ? 1 : 0;
      const hpEl = $('padHpFill');
      const exEl = $('padExFill');
      if (hpEl && Array.isArray(data.hp)) hpEl.style.width = `${Math.max(0, Math.min(100, data.hp[side] || 0))}%`;
      if (exEl && Array.isArray(data.ex)) exEl.style.width = `${Math.max(0, Math.min(100, data.ex[side] || 0))}%`;
      const fSel = $('padFighterSel');
      if (fSel && Array.isArray(data.fighters) && data.fighters[side] && document.activeElement !== fSel && fSel.value !== data.fighters[side]) {
        fSel.value = data.fighters[side];
      }
      if ($('padPowerBtn') && Array.isArray(data.canPower)) {
        $('padPowerBtn').classList.toggle('ready', Boolean(data.canPower[side]));
      }
      const gLocked = Boolean(data.grammarLock);
      const myAmmo = Array.isArray(data.ammo) ? (Number(data.ammo[side]) || 0) : 6;
      const maxAmmo = Number(data.maxAmmo) || 6;
      const myWrongLock = Array.isArray(data.wrongLock) ? (Number(data.wrongLock[side]) || 0) : 0;
      const padScreen = $('brawlPadScreen');
      if (padScreen) padScreen.classList.toggle('grammar-locked', gLocked);
      const ammoPill = $('padAmmoPill');
      if (ammoPill) {
        ammoPill.style.display = gLocked ? '' : 'none';
        if (myWrongLock > 0) {
          ammoPill.textContent = `❌ ${myWrongLock.toFixed(1)}s`;
          ammoPill.className = 'pad-ammo-pill lockout';
        } else if (myAmmo <= 0) {
          ammoPill.textContent = `🔒 0/${maxAmmo} ANSWER!`;
          ammoPill.className = 'pad-ammo-pill empty';
        } else {
          ammoPill.textContent = `⚡ ${myAmmo}/${maxAmmo}`;
          ammoPill.className = 'pad-ammo-pill';
        }
      }
      const padCtrl = $('padControllerGrid');
      if (padCtrl) {
        const lightBtn = padCtrl.querySelector('[data-pact="light"]');
        const heavyBtn = padCtrl.querySelector('[data-pact="heavy"]');
        const specBtn = padCtrl.querySelector('[data-pact="special"]');
        if (lightBtn) lightBtn.classList.toggle('ammo-locked', gLocked && myAmmo < 1);
        if (heavyBtn) heavyBtn.classList.toggle('ammo-locked', gLocked && myAmmo < 2);
        if (specBtn) specBtn.classList.toggle('ammo-locked', gLocked && myAmmo < 2);
      }
      const gBox = $('padGrammarBox');
      const gTag = $('padGTag');
      const gPr = $('padGPrompt');
      const gCh = $('padGChoices');
      if (!gBox || !gPr || !gCh) return;
      const qte = data.qte && (data.qte.side === -1 || data.qte.side === side) ? data.qte : null;
      gBox.classList.toggle('qte', Boolean(qte));
      gBox.classList.toggle('urgent', gLocked && myAmmo <= 0 && myWrongLock <= 0);
      gBox.classList.toggle('lockout', myWrongLock > 0);
      if (data.phase === 'match_end') {
        if (gTag) gTag.textContent = data.winnerSide === side ? '🏆 YOU WIN!' : '💀 DEFEATED';
        gPr.textContent = 'Ready for another round?';
        gCh.innerHTML = `<button type="button" class="pad-g-btn rematch" id="padRematchBtn">↻ REMATCH</button>`;
        if ($('padRematchBtn')) $('padRematchBtn').addEventListener('pointerdown', ev => { ev.preventDefault(); QF.Net.sendPadInput({ kind: 'rematch' }); });
        return;
      }
      const activeQ = qte || data.prompt;
      if (!activeQ) {
        if (gTag) gTag.textContent = '⚡ OVERDRIVE';
        gPr.textContent = 'Waiting for TV match...';
        gCh.innerHTML = '';
        return;
      }
      if (gTag) gTag.textContent = qte ? `★ ${qte.kind}!` : (gLocked ? '🔒 ANSWER (+3⚡)' : '⚡ OVERDRIVE');
      gPr.textContent = activeQ.prompt || '';
      const keyStr = (activeQ.choices || []).join('|');
      if (gCh.dataset.keyStr !== keyStr) {
        gCh.dataset.keyStr = keyStr;
        gCh.innerHTML = (activeQ.choices || []).map((c, idx) => `<button type="button" class="pad-g-btn" data-pidx="${idx}">${escapeHtml(c)}</button>`).join('');
        gCh.querySelectorAll('.pad-g-btn').forEach(btn => {
          btn.addEventListener('pointerdown', ev => {
            ev.preventDefault();
            if (QF.Audio && QF.Audio.unlock) QF.Audio.unlock();
            QF.Net.sendPadInput({ kind: 'quiz', idx: Number(btn.dataset.pidx) });
          });
        });
      }
    }

    if ($('brawlJoinPadBtn')) onTap($('brawlJoinPadBtn'), () => openPhonePadScreen(''));
    if ($('padJoinBackBtn')) onTap($('padJoinBackBtn'), () => {
      if (QF.Net && QF.Net.leavePadSession) QF.Net.leavePadSession();
      showScreen('title');
    });
    if ($('padSlotSeg')) {
      $('padSlotSeg').querySelectorAll('button').forEach(b => onTap(b, () => {
        padClient.slotPref = Number(b.dataset.pslot);
        $('padSlotSeg').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      }));
    }
    if ($('padConnectBtn')) onTap($('padConnectBtn'), () => {
      const code = ($('padCodeInput')?.value || '').trim().toUpperCase();
      const nick = ($('padNameInput')?.value || '').trim();
      if (!code) { if ($('padJoinErr')) $('padJoinErr').textContent = 'Enter the 4-letter TV code first!'; return; }
      if ($('padJoinErr')) $('padJoinErr').textContent = 'Connecting...';
      if (QF.Net && QF.Net.joinPadSession) QF.Net.joinPadSession(code, padClient.slotPref, nick);
    });
    if ($('padExitBtn')) onTap($('padExitBtn'), () => {
      padClient.holds.clear();
      if (QF.Net && QF.Net.leavePadSession) QF.Net.leavePadSession();
      showScreen('title');
    });
    if ($('padFighterSel')) $('padFighterSel').addEventListener('change', ev => {
      if (QF.Net && QF.Net.sendPadInput) QF.Net.sendPadInput({ kind: 'fighter', fid: ev.target.value });
    });

    // Phone Pad Multi-Touch Controls
    const padCtrl = $('padControllerGrid');
    if (padCtrl) {
      const recomputeLocal = key => {
        let on = false;
        padClient.holds.forEach(k => { if (k === key) on = true; });
        return on;
      };
      padCtrl.querySelectorAll('[data-phold]').forEach(btn => {
        const act = btn.dataset.phold;
        btn.addEventListener('pointerdown', ev => {
          ev.preventDefault();
          try { btn.setPointerCapture(ev.pointerId); } catch (_) {}
          padClient.holds.set(ev.pointerId, act);
          btn.classList.add('pressed');
          if (QF.Net && QF.Net.sendPadInput) QF.Net.sendPadInput({ kind: 'hold', act, on: true });
        });
        const release = ev => {
          if (padClient.holds.has(ev.pointerId)) {
            padClient.holds.delete(ev.pointerId);
            if (!recomputeLocal(act)) {
              btn.classList.remove('pressed');
              if (QF.Net && QF.Net.sendPadInput) QF.Net.sendPadInput({ kind: 'hold', act, on: false });
            }
          } else {
            btn.classList.remove('pressed');
          }
        };
        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointercancel', release);
        btn.addEventListener('lostpointercapture', release);
      });
      padCtrl.querySelectorAll('[data-pact]').forEach(btn => {
        const act = btn.dataset.pact;
        btn.addEventListener('pointerdown', ev => {
          ev.preventDefault();
          btn.classList.add('pressed');
          if (QF.Audio && QF.Audio.unlock) QF.Audio.unlock();
          if (QF.Net && QF.Net.sendPadInput) QF.Net.sendPadInput({ kind: 'tap', act });
          setTimeout(() => btn.classList.remove('pressed'), 100);
        });
      });
    }

    // TV Pairing Overlay buttons
    if ($('tvPadCodeBadge')) onTap($('tvPadCodeBadge'), () => {
      renderTvPairUi();
      $('brawlTvPairOv')?.classList.add('show');
    });
    if ($('tvPairCloseBtn')) onTap($('tvPairCloseBtn'), () => {
      $('brawlTvPairOv')?.classList.remove('show');
    });
    if ($('tvSwapBtn')) onTap($('tvSwapBtn'), () => {
      if (QF.Net && QF.Net.swapPadSlots) QF.Net.swapPadSlots();
    });
    if ($('tvKick0')) onTap($('tvKick0'), () => QF.Net && QF.Net.kickPadSlot && QF.Net.kickPadSlot(0));
    if ($('tvKick1')) onTap($('tvKick1'), () => QF.Net && QF.Net.kickPadSlot && QF.Net.kickPadSlot(1));
    if ($('tvStartFightBtn')) onTap($('tvStartFightBtn'), () => {
      if (QF.Brawl && QF.Brawl.startTvFight) {
        QF.Brawl.startTvFight(Boolean(tvPadState.slots[1] && tvPadState.slots[1].connected));
      }
    });

    if (QF.Net && QF.Net.onEvent) {
      QF.Net.onEvent(ev => {
        if (ev.t === 'pad_hosted') {
          tvPadState.code = ev.code || '';
          tvPadState.slots = ev.slots || [{ connected: false, name: '' }, { connected: false, name: '' }];
          renderTvPairUi();
        } else if (ev.t === 'pad_slot_update') {
          tvPadState.slots = ev.slots || tvPadState.slots;
          renderTvPairUi();
          if (QF.Brawl && QF.Brawl.setTvP2Connected) QF.Brawl.setTvP2Connected(Boolean(tvPadState.slots[1] && tvPadState.slots[1].connected));
        } else if (ev.t === 'pad_input') {
          if (QF.Brawl && QF.Brawl.applyRemotePadInput) QF.Brawl.applyRemotePadInput(ev);
        } else if (ev.t === 'pad_joined') {
          padClient.code = ev.code || '';
          padClient.side = ev.side === 1 ? 1 : 0;
          if ($('padJoinPanel')) $('padJoinPanel').style.display = 'none';
          if ($('padLivePanel')) $('padLivePanel').style.display = 'flex';
          const badge = $('padSideBadge');
          if (badge) {
            badge.textContent = padClient.side === 1 ? '🔴 P2' : '🔵 P1';
            badge.className = 'pad-side-badge ' + (padClient.side === 1 ? 'p2' : 'p1');
          }
          if ($('padCodePill')) $('padCodePill').textContent = padClient.code;
        } else if (ev.t === 'pad_join_err') {
          if ($('padJoinErr')) $('padJoinErr').textContent = ev.message || 'Could not join TV.';
        } else if (ev.t === 'pad_tv_state') {
          updatePhonePadHud(ev.data);
        } else if (ev.t === 'pad_host_closed') {
          padClient.holds.clear();
          if ($('padLivePanel')) $('padLivePanel').style.display = 'none';
          if ($('padJoinPanel')) $('padJoinPanel').style.display = '';
          if ($('padJoinErr')) $('padJoinErr').textContent = ev.message || 'Disconnected from TV.';
        }
      });
    }
    window.__qfOpenPhonePad = openPhonePadScreen;

    // Teacher Smartboard & Keyboard Mode Controls
    const launchSmartboard = isBoss => {
      QF.Audio.unlock(); QF.Audio.select();
      if (!requireAccountUnlocked()) return;
      if (QF.Net && QF.Net.isOnline && QF.Net.isOnline()) QF.Net.leaveRoom();
      QF.STATE.settings.smartboardMode = true;
      QF.STATE.settings.phoneView = 'desktop';
      QF.STATE.settings.playMode = '2p';
      QF.STATE.settings.bossMode = Boolean(isBoss);
      try { if (window.localStorage) window.localStorage.setItem('qf_smartboard', '1'); } catch (_) {}
      closeAllModals();
      syncClassroomControls();
      syncViewportMode();
      QF.STATE.players[0].ready = false;
      QF.STATE.players[1].ready = false;
      QF.STATE.players[1].name = 'TEAM BRAVO';
      renderSelectScreen();
      showScreen('select');
    };
    const toggleKeyboardMode = () => {
      QF.Audio.unlock(); QF.Audio.blip();
      QF.STATE.settings.keyboardMode = !QF.STATE.settings.keyboardMode;
      if (QF.STATE.settings.keyboardMode) {
        document.body.classList.remove('kb-legend-hidden');
      }
      try { if (window.localStorage) window.localStorage.setItem('qf_keyboard', QF.STATE.settings.keyboardMode ? '1' : '0'); } catch (_) {}
      syncClassroomControls();
    };
    const openKothModal = () => {
      QF.Audio.unlock(); QF.Audio.blip();
      if (!requireAccountUnlocked()) return;
      closeAllModals();
      $('kothModal')?.classList.add('show');
    };
    const launchKothMatch = (p1Name, p2Name, isFirst = false) => {
      QF.STATE.settings.smartboardMode = true;
      QF.STATE.settings.phoneView = 'desktop';
      QF.STATE.settings.playMode = '2p';
      QF.STATE.settings.bossMode = false;
      QF.STATE.settings.teamMode = '1v1';
      QF.STATE.settings.winsRequired = 1;
      QF.STATE.settings.roundTime = 60;
      try { if (window.localStorage) window.localStorage.setItem('qf_smartboard', '1'); } catch (_) {}
      QF.STATE.players[0].name = String(p1Name || 'CHAMPION').toUpperCase().slice(0, 16);
      QF.STATE.players[1].name = String(p2Name || 'CHALLENGER').toUpperCase().slice(0, 16);
      QF.STATE.players[0].ready = false;
      QF.STATE.players[1].ready = false;
      if (!isFirst && kothState) {
        const pool = (QF.FIGHTERS || []).filter(f => f.id !== QF.STATE.players[0].fighterId && isFighterUnlocked(f));
        const pick = pool.length ? pool[Math.floor(Math.random() * pool.length)] : QF.FIGHTERS[1];
        if (pick) QF.STATE.players[1].fighterId = pick.id;
      }
      syncClassroomControls();
      syncViewportMode();
      renderSelectScreen();
      showScreen('select');
    };
    if ($('tKothBtn')) onTap($('tKothBtn'), openKothModal);
    if ($('versusKothBtn')) onTap($('versusKothBtn'), openKothModal);
    if ($('kothCloseBtn')) onTap($('kothCloseBtn'), () => $('kothModal')?.classList.remove('show'));
    document.querySelectorAll('.koth-preset').forEach(btn => {
      onTap(btn, () => {
        QF.Audio.blip();
        const inp = $('kothRosterInput');
        if (!inp) return;
        if (btn.dataset.rows) {
          inp.value = ['Row 1', 'Row 2', 'Row 3', 'Row 4', 'Row 5', 'Row 6'].join('\n');
        } else {
          const cnt = Math.max(3, Number(btn.dataset.count) || 6);
          inp.value = Array.from({ length: cnt }, (_, i) => `Player ${i + 1}`).join('\n');
        }
      });
    });
    if ($('kothStartBtn')) onTap($('kothStartBtn'), () => {
      const raw = ($('kothRosterInput')?.value || '').trim();
      const names = raw.split(/[\n,;]+/).map(x => x.trim()).filter(Boolean).slice(0, 32);
      if (names.length < 2) {
        QF.Audio.wrong();
        showTipToast('⚠ Enter at least 2 challenger names to start King of the Hill!');
        return;
      }
      QF.Audio.select();
      kothState = {
        active: true,
        championName: names[0].toUpperCase(),
        streak: 0,
        bestHolder: names[0],
        bestStreak: 0,
        challengers: names.slice(1)
      };
      $('kothModal')?.classList.remove('show');
      launchKothMatch(kothState.championName, kothState.challengers[0], true);
    });

    if ($('tSmartboardVsBtn')) onTap($('tSmartboardVsBtn'), () => { kothState = null; launchSmartboard(false); });
    if ($('tSmartboardRaidBtn')) onTap($('tSmartboardRaidBtn'), () => { kothState = null; launchSmartboard(true); });
    if ($('tPushFocusBtn')) onTap($('tPushFocusBtn'), () => {
      QF.Audio.unlock(); QF.Audio.select();
      if (!QF.Net || !QF.Net.isTeacher || !QF.Net.isTeacher()) {
        openAccountGate();
        return;
      }
      const curFocus = QF.Net.getClassFocus ? QF.Net.getClassFocus() : null;
      const sel = QF.getSelectedDeck ? QF.getSelectedDeck(QF.STATE.settings) : { name: 'All J1 Units' };
      const tIdx = Number(QF.STATE.settings.topicIndex) || 0;
      const parts = Array.isArray(QF.STATE.settings.selectedParts) ? QF.STATE.settings.selectedParts.slice() : [];
      if (curFocus && curFocus.topicIndex === tIdx && JSON.stringify(curFocus.selectedParts || []) === JSON.stringify(parts)) {
        QF.Net.teacherSetFocus({ clear: true });
        showStageToast('📡 Cleared live Teacher Focus Deck');
      } else {
        QF.Net.teacherSetFocus({ topicIndex: tIdx, topicName: sel.name, selectedParts: parts, message: 'Teacher Focus Deck' });
        showStageToast(`📡 Pushed Focus Deck: ${sel.name}`);
      }
    });
    if ($('applyFocusDeckBtn')) onTap($('applyFocusDeckBtn'), () => {
      const f = QF.Net && QF.Net.getClassFocus ? QF.Net.getClassFocus() : null;
      if (!f) return;
      QF.Audio.unlock(); QF.Audio.select();
      const topics = QF.getTopics ? QF.getTopics() : [];
      if (typeof f.topicIndex === 'number' && topics[f.topicIndex]) {
        QF.STATE.settings.topicIndex = f.topicIndex;
      }
      QF.STATE.settings.selectedParts = Array.isArray(f.selectedParts) ? f.selectedParts.slice() : [];
      renderTopicControls();
      if ($('classFocusBanner')) $('classFocusBanner').style.display = 'none';
      const sel = QF.getSelectedDeck ? QF.getSelectedDeck(QF.STATE.settings) : { name: f.topicName };
      showStageToast(`📚 Deck synced to Teacher Focus: ${sel.name}`);
    });
    if ($('dismissFocusDeckBtn')) onTap($('dismissFocusDeckBtn'), () => {
      QF.Audio.blip();
      if ($('classFocusBanner')) $('classFocusBanner').style.display = 'none';
    });
    if ($('tKeyboardToggleBtn')) onTap($('tKeyboardToggleBtn'), toggleKeyboardMode);
    if ($('kbHudBtn')) onTap($('kbHudBtn'), toggleKeyboardMode);
    if ($('emoteHudBtn')) onTap($('emoteHudBtn'), () => {
      QF.Audio.unlock();
      QF.Audio.blip();
      $('emoteTray')?.classList.toggle('show');
    });
    document.querySelectorAll('#emoteTray .em-btn').forEach(btn => {
      onTap(btn, () => {
        QF.Audio.unlock();
        const emoji = btn.dataset.em || '🔥';
        const text = btn.dataset.txt || 'NICE!';
        const localSide = (QF.Net && QF.Net.isGuest && QF.Net.isGuest()) ? 1 : 0;
        showEmoteBubble(localSide, emoji, text);
        $('emoteTray')?.classList.remove('show');
        if (QF.Net && QF.Net.isOnline && QF.Net.isOnline()) {
          QF.Net.sendRelay({ ev: 'emote', side: localSide, emoji, text });
        }
      });
    });
    if ($('kbLegendHideBtn')) onTap($('kbLegendHideBtn'), () => {
      QF.Audio.blip();
      document.body.classList.add('kb-legend-hidden');
      const stEl = $('stageToast');
      if (stEl) {
        stEl.textContent = '⌨️ Hint bar hidden (keys stay active — toggle ⌨️ to restore)';
        stEl.classList.remove('show');
        void stEl.offsetWidth;
        stEl.classList.add('show');
        clearTimeout(stageToastTimer);
        stageToastTimer = setTimeout(() => stEl.classList.remove('show'), 2200);
      }
      requestAnimationFrame(() => syncArenaLayout(true));
    });
    document.querySelectorAll('.t-quick-smartboard').forEach(b => onTap(b, () => launchSmartboard(false)));
    document.querySelectorAll('.t-quick-kb').forEach(b => onTap(b, toggleKeyboardMode));

    const openLb = () => {
      QF.Audio.unlock();
      QF.Audio.blip();
      if (!requireAccountUnlocked()) return;
      openLeaderboardModal();
    };
    if ($('openLeaderboardBtn')) onTap($('openLeaderboardBtn'), openLb);
    if ($('resLeaderboardBtn')) onTap($('resLeaderboardBtn'), openLb);
    if ($('lbCloseBtn')) onTap($('lbCloseBtn'), () => $('leaderboardModal')?.classList.remove('show'));
    if ($('lbRefreshBtn')) onTap($('lbRefreshBtn'), () => {
      QF.Audio.blip();
      if (activeLbTab === 'accounts') {
        if (QF.Net && QF.Net.teacherListAccounts) QF.Net.teacherListAccounts();
      } else if (activeLbTab === 'vouchers') {
        if (QF.Net && QF.Net.teacherGetVouchers) QF.Net.teacherGetVouchers();
      } else if (QF.Net && QF.Net.requestLeaderboard) {
        QF.Net.requestLeaderboard();
      }
    });
    const tabsEl = $('lbTabs');
    if (tabsEl) {
      tabsEl.querySelectorAll('button').forEach(b => {
        onTap(b, () => {
          QF.Audio.blip();
          switchLbTab(b.dataset.tab || 'classes');
        });
      });
    }
    if ($('lbFilterClass')) {
      $('lbFilterClass').addEventListener('change', () => {
        if (activeLbTab === 'accounts') renderTeacherAccounts(teacherAccountsCache);
        else if (activeLbTab === 'vouchers') renderTeacherVouchers();
        else if (lbDataCache) renderLeaderboard(lbDataCache);
      });
    }

    // Teacher-Only Leaderboard Controls
    if ($('lbTeacherBtn')) onTap($('lbTeacherBtn'), () => {
      QF.Audio.blip();
      if ($('lbPinErr')) $('lbPinErr').textContent = '';
      if ($('lbPinInput')) { $('lbPinInput').value = ''; }
      if ($('lbAuthBar')) $('lbAuthBar').style.display = 'flex';
      setTimeout(() => $('lbPinInput')?.focus(), 20);
    });
    if ($('lbPinCancelBtn')) onTap($('lbPinCancelBtn'), () => {
      QF.Audio.blip();
      if ($('lbAuthBar')) $('lbAuthBar').style.display = 'none';
      if ($('lbPinErr')) $('lbPinErr').textContent = '';
    });
    const submitPin = () => {
      QF.Audio.unlock();
      if ($('lbPinErr')) $('lbPinErr').textContent = '';
      const pin = $('lbPinInput') ? $('lbPinInput').value : '';
      if (QF.Net && QF.Net.teacherLogin) QF.Net.teacherLogin(pin);
    };
    if ($('lbPinSubmitBtn')) onTap($('lbPinSubmitBtn'), submitPin);
    if ($('lbPinInput')) {
      $('lbPinInput').addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); submitPin(); }
      });
    }
    if ($('lbLockBtn')) onTap($('lbLockBtn'), () => {
      QF.Audio.blip();
      if (QF.Net && QF.Net.isTeacherAccount && QF.Net.isTeacherAccount()) {
        QF.Net.logoutAccount();
      } else if (QF.Net && QF.Net.teacherLogout) {
        QF.Net.teacherLogout();
      }
    });
    if ($('lbAddBtn')) onTap($('lbAddBtn'), () => {
      QF.Audio.blip();
      openLbEditForm(null);
    });
    if ($('lbEdCancelBtn')) onTap($('lbEdCancelBtn'), () => {
      QF.Audio.blip();
      if ($('lbEditForm')) $('lbEditForm').style.display = 'none';
    });
    if ($('lbEdSaveBtn')) onTap($('lbEdSaveBtn'), () => {
      QF.Audio.select();
      const name = ($('lbEdName')?.value || '').trim();
      if (!name) {
        QF.Audio.wrong();
        $('lbEdName')?.focus();
        return;
      }
      if (QF.Net && QF.Net.teacherUpsertPlayer) {
        QF.Net.teacherUpsertPlayer({
          origKey: $('lbEdOrigKey')?.value || '',
          name,
          classNo: $('lbEdClassNo')?.value || '',
          className: $('lbEdClass')?.value || 'Junior 1A',
          streamClass: $('lbEdStreamClass')?.value || 'J1 Class 1',
          fighterShort: $('lbEdHero')?.value || 'HERO',
          points: Number($('lbEdPoints')?.value) || 0,
          wins: Number($('lbEdWins')?.value) || 0,
          bossClears: Number($('lbEdBoss')?.value) || 0,
          accuracy: Number($('lbEdAcc')?.value) || 0
        });
      }
      if ($('lbEditForm')) $('lbEditForm').style.display = 'none';
    });
    if ($('lbResetBtn')) onTap($('lbResetBtn'), () => {
      const btn = $('lbResetBtn');
      if (!lbResetArmed) {
        QF.Audio.blip();
        lbResetArmed = true;
        btn.textContent = '⚠ CONFIRM RESET?';
        clearTimeout(lbResetConfirmTimer);
        lbResetConfirmTimer = setTimeout(() => {
          lbResetArmed = false;
          if (btn) btn.textContent = '🗑 RESET ALL';
        }, 4000);
        return;
      }
      lbResetArmed = false;
      clearTimeout(lbResetConfirmTimer);
      btn.textContent = '🗑 RESET ALL';
      QF.Audio.select();
      if (QF.Net && QF.Net.teacherResetLeaderboard) QF.Net.teacherResetLeaderboard();
    });
    if ($('backupRestoreBtn') && $('backupFileInput')) {
      onTap($('backupRestoreBtn'), () => {
        QF.Audio.blip();
        $('backupFileInput').value = '';
        $('backupFileInput').click();
      });
      $('backupFileInput').addEventListener('change', e => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || ''));
            if (!parsed || typeof parsed !== 'object' || (!parsed.leaderboard && !parsed.accounts)) {
              QF.Audio.wrong();
              lbAccNoticeMsg = '⚠ Invalid backup JSON file.';
              if ($('lbStorageBanner')) {
                $('lbStorageBanner').style.display = 'block';
                $('lbStorageBanner').textContent = '⚠ Selected JSON is not a valid Quiz Fighter backup.';
              }
              return;
            }
            if (QF.Net && QF.Net.teacherRestoreBackup) {
              QF.Net.teacherRestoreBackup(parsed);
            }
          } catch (_) {
            QF.Audio.wrong();
          }
        };
        reader.readAsText(f);
      });
    }
    if ($('recoverCacheLbBtn')) onTap($('recoverCacheLbBtn'), () => {
      QF.Audio.select();
      if (QF.Net && QF.Net.teacherMergeLocalLeaderboard) {
        QF.Net.teacherMergeLocalLeaderboard();
      }
    });
    syncTeacherModalUI();
  }

  function openLeaderboardModal(initialTab) {
    const ov = $('leaderboardModal');
    if (!ov) return;
    if (QF.Net && QF.Net.requestLeaderboard) {
      const initial = QF.Net.requestLeaderboard();
      renderLeaderboard(initial);
    } else if (lbDataCache) {
      renderLeaderboard(lbDataCache);
    }
    syncTeacherModalUI();
    if (initialTab) switchLbTab(initialTab);
    ov.classList.add('show');
  }

  function renderLeaderboard(data) {
    if (!data) return;
    lbDataCache = data;
    renderClassWarStrip(data);
    const totalEl = $('lbTotalMatches');
    if (totalEl) totalEl.textContent = `${data.totalMatches || 0} MATCHES`;

    const clsView = $('lbClassView');
    if (clsView && data.classes) {
      const renderTrack = (title, tag, list) => `
        <div class="lb-track-box">
          <div class="lb-track-head"><b>${escapeHtml(title)}</b><span>${escapeHtml(tag)}</span></div>
          <div class="lb-class-list">
            ${(list || []).map((c, idx) => `
              <div class="lb-class-row rank-${idx + 1}">
                <span class="lb-rank">${idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '#' + (idx + 1)}</span>
                <span class="lb-cname">${escapeHtml(c.className)}</span>
                <span class="lb-cmeta">${c.playerCount || 0} players • ${c.avgAccuracy || 0}% acc • 👹${c.bossClears || 0}</span>
                <span class="lb-cpts">${(c.totalPoints || 0).toLocaleString()} <small>PTS</small></span>
              </div>
            `).join('')}
          </div>
        </div>
      `;
      clsView.innerHTML =
        renderTrack('ORIGINAL CLASS', 'Junior 1A–1D', data.classes.original) +
        renderTrack('STREAMING CLASS', 'J1 Class 1–4', data.classes.streaming);
    }

    const pView = $('lbPlayerView');
    if (pView) {
      const isT = Boolean(QF.Net && QF.Net.isTeacher && QF.Net.isTeacher());
      const filterCls = $('lbFilterClass') ? $('lbFilterClass').value : 'all';
      const rows = (data.players || []).filter(p => filterCls === 'all' || p.className === filterCls || p.streamClass === filterCls);
      if (!rows.length) {
        pView.innerHTML = '<div class="lb-empty">No match scores recorded here yet — finish a battle or Boss Raid to claim #1!</div>';
      } else {
        pView.innerHTML = `
          <div class="lb-player-table ${isT ? 'teacher-on' : ''}">
            <div class="lb-pr-head">
              <span>#</span><span>STUDENT</span><span>CLASS</span><span>HERO</span><span>W</span><span>👹</span><span>ACC</span><span>PTS</span>${isT ? '<span>EDIT</span>' : ''}
            </div>
            ${rows.slice(0, 60).map((p, idx) => {
              const pk = p.key || `${String(p.name || '').toLowerCase()}|${p.className}`;
              const clsBase = p.classNo ? `${p.className} #${p.classNo}` : p.className;
              const clsLabel = p.streamClass ? `${clsBase} · ${p.streamClass}` : clsBase;
              const lvBadge = p.level ? `<em class="lb-lv">LV.${p.level}</em>` : '';
              const titleBadge = p.title ? `<small class="lb-utitle">${escapeHtml(p.title)}</small>` : '';
              return `
                <div class="lb-pr-row ${idx < 3 ? 'top' : ''}">
                  <span class="lb-rank">${idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}</span>
                  <span class="lb-pname">${lvBadge}${escapeHtml(p.name)}${titleBadge}</span>
                  <span class="lb-pcls" title="${escapeAttr(clsLabel)}">${escapeHtml(clsLabel)}</span>
                  <span class="lb-phero">${escapeHtml(p.fighterShort || '')}</span>
                  <span>${p.wins || 0}</span>
                  <span>${p.bossClears || 0}</span>
                  <span>${p.accuracy || 0}%</span>
                  <span class="lb-ppts">${(p.points || 0).toLocaleString()}</span>
                  ${isT ? `<span class="lb-row-act"><button type="button" class="lb-act-btn edit" data-key="${escapeAttr(pk)}" title="Edit Student">✎</button><button type="button" class="lb-act-btn del" data-key="${escapeAttr(pk)}" title="Delete Student">✕</button></span>` : ''}
                </div>
              `;
            }).join('')}
          </div>
        `;
        if (isT) {
          pView.querySelectorAll('.lb-act-btn.edit').forEach(btn => {
            onTap(btn, () => {
              QF.Audio.blip();
              const k = btn.dataset.key;
              const matchP = rows.find(r => (r.key || `${String(r.name || '').toLowerCase()}|${r.className}`) === k);
              if (matchP) openLbEditForm({ ...matchP, key: k });
            });
          });
          pView.querySelectorAll('.lb-act-btn.del').forEach(btn => {
            onTap(btn, () => {
              QF.Audio.blip();
              const k = btn.dataset.key;
              if (k && QF.Net && QF.Net.teacherDeletePlayer) QF.Net.teacherDeletePlayer(k);
            });
          });
        }
      }
    }

    const aView = $('lbAnalyticsView');
    if (aView) {
      const filterCls = $('lbFilterClass') ? $('lbFilterClass').value : 'all';
      const analytics = (data && data.analytics) || { all: [], byClass: {}, topMissed: [], topMissedByClass: {}, matrix: null };
      const items = filterCls === 'all'
        ? (analytics.all || [])
        : ((analytics.byClass && analytics.byClass[filterCls]) || []);
      const topMissed = filterCls === 'all'
        ? (analytics.topMissed || [])
        : ((analytics.topMissedByClass && analytics.topMissedByClass[filterCls]) || []);
      const matrix = analytics.matrix;
      const matrixCols = heatmapMatrixTrack === 'streaming'
        ? ['J1 Class 1', 'J1 Class 2', 'J1 Class 3', 'J1 Class 4']
        : ['Junior 1A', 'Junior 1B', 'Junior 1C', 'Junior 1D'];
      const matrixRows = matrix ? (matrix[heatmapMatrixTrack] || []) : [];

      if (!items.length && !topMissed.length) {
        aView.innerHTML = `<div class="lb-empty">No part accuracy data recorded for ${escapeHtml(filterCls === 'all' ? 'All Classes' : filterCls)} yet — have students complete an Exam Sprint or Battle!</div>`;
      } else {
        const weakest = items[0];
        const weakName = weakest ? (ANALYTICS_PART_NAMES[weakest.part] || `Part ${weakest.part}`) : 'No weak part yet';
        const matrixHtml = matrixRows.length ? `
          <div class="hm-box">
            <div class="hm-head">
              <span>🗺️ CLASS ACCURACY HEATMAP</span>
              <button type="button" id="hmTrackToggle" class="btn small alt">${heatmapMatrixTrack === 'streaming' ? 'STREAMING (C1–C4) ↻' : 'ORIGINAL (1A–1D) ↻'}</button>
            </div>
            <div class="hm-table">
              <div class="hm-row hm-hdr">
                <span>PART</span>
                ${matrixCols.map(c => `<span>${escapeHtml(c.replace('Junior ', '').replace('J1 Class ', 'C'))}</span>`).join('')}
              </div>
              ${matrixRows.map(r => `
                <div class="hm-row">
                  <button type="button" class="hm-part hm-part-btn" data-pushpart="${escapeAttr(r.part)}" title="Click to push ${escapeAttr(ANALYTICS_PART_NAMES[r.part] || r.part)} to students Live!">📡 ${escapeHtml(r.part)}</button>
                  ${matrixCols.map(c => {
                    const v = r.cells && r.cells[c];
                    const cls = v === null || v === undefined ? 'empty' : v < 60 ? 'weak' : v < 80 ? 'mid' : 'strong';
                    return `<span class="hm-cell ${cls}">${v === null || v === undefined ? '—' : `${v}%`}</span>`;
                  }).join('')}
                </div>
              `).join('')}
            </div>
          </div>
        ` : '';

        const drillableQs = topMissed.map(q => q.rawQuestion).filter(Boolean);
        const topMissedHtml = topMissed.length ? `
          <div class="tm-box">
            <div class="tm-head">
              <span>🔥 TOP MISSED QUESTIONS (${escapeHtml(filterCls === 'all' ? 'ALL J1' : filterCls)})</span>
              ${drillableQs.length ? `<button type="button" id="drillTopMissedBtn" class="btn small">📺 DRILL TOP ${drillableQs.length} IN CLASS →</button>` : ''}
            </div>
            <div class="tm-list">
              ${topMissed.slice(0, 10).map((q, idx) => `
                <div class="tm-item">
                  <div class="tm-meta">
                    <span class="tm-rank">#${idx + 1}</span>
                    ${q.part ? `<span class="lbr-code">${escapeHtml(q.part)}</span>` : ''}
                    ${q.pageTag ? `<span class="rm-page">${escapeHtml(q.pageTag)}</span>` : ''}
                    <span class="tm-stat">✗ ${q.wrong}/${q.total} missed (${q.missRate}%)</span>
                  </div>
                  <div class="tm-prompt">${escapeHtml(q.prompt)}</div>
                  ${q.correctText ? `<div class="tm-ans">✓ Answer: <b>${escapeHtml(q.correctText)}</b></div>` : ''}
                </div>
              `).join('')}
            </div>
          </div>
        ` : '';

        aView.innerHTML = `
          ${weakest ? `
            <div class="lb-radar-focus">
              <div class="lrf-text">
                <span>🎯 PRIORITY FOCUS (${escapeHtml(filterCls === 'all' ? 'ALL J1 CLASSES' : filterCls)}):</span>
                <b>${escapeHtml(weakName)} — ${weakest.accuracy}% (${weakest.correct}/${weakest.total})</b>
              </div>
              <button type="button" class="btn small lbr-push-btn" data-pushpart="${escapeAttr(weakest.part)}">📡 PUSH FOCUS DRILL</button>
            </div>
          ` : ''}
          ${matrixHtml}
          ${items.length ? `
            <div class="lb-radar-list">
              ${items.map(item => {
                const tier = item.accuracy < 60 ? 'weak' : item.accuracy < 80 ? 'mid' : 'strong';
                const title = ANALYTICS_PART_NAMES[item.part] || `Part ${item.part}`;
                return `
                  <div class="lb-radar-row ${tier}">
                    <div class="lbr-head">
                      <span class="lbr-code">${escapeHtml(item.part)}</span>
                      <span class="lbr-name">${escapeHtml(title)}</span>
                      <span class="lbr-score">${item.accuracy}% <small>(${item.correct}/${item.total})</small></span>
                      <button type="button" class="lbr-push-btn mini" data-pushpart="${escapeAttr(item.part)}" title="Push this topic live to student decks">📡 DRILL</button>
                    </div>
                    <div class="lbr-bar"><i style="width:${item.accuracy}%"></i></div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : ''}
          ${topMissedHtml}
        `;
        const pushWeakPartFocus = (partCode, triggerBtn) => {
          const code = String(partCode || '').trim().toUpperCase();
          if (!code || !QF.Net || !QF.Net.isTeacher || !QF.Net.isTeacher()) return;
          const topics = QF.getTopics ? QF.getTopics() : [];
          let tIdx = -1;
          let selectedParts = [];
          if (/^U[1-5]$/.test(code)) {
            const idx = Number(code.slice(1)) - 1;
            if (topics[idx]) tIdx = idx;
          } else {
            tIdx = topics.findIndex(t => Array.isArray(t.parts) && t.parts.some(p => String(p.id).toUpperCase() === code));
            if (tIdx >= 0) selectedParts = [code];
          }
          if (tIdx < 0) tIdx = 0;
          const selTopic = topics[tIdx] || { name: 'J1 Grammar' };
          const partLabel = ANALYTICS_PART_NAMES[code] || selTopic.name || code;
          QF.STATE.settings.topicIndex = tIdx;
          QF.STATE.settings.selectedParts = selectedParts.slice();
          renderTopicControls();
          if (QF.Net.teacherSetFocus) {
            QF.Net.teacherSetFocus({
              topicIndex: tIdx,
              topicName: selTopic.name || partLabel,
              selectedParts,
              message: `Weak-Spot Drill: ${partLabel}`
            });
          }
          QF.Audio.select();
          showStageToast(`📡 Pushed Weak-Spot Drill: ${partLabel}`);
          if (triggerBtn) {
            triggerBtn.textContent = '✓ PUSHED!';
            triggerBtn.classList.add('pushed');
          }
        };
        aView.querySelectorAll('[data-pushpart]').forEach(btn => {
          onTap(btn, () => pushWeakPartFocus(btn.dataset.pushpart, btn));
        });
        const hmTog = aView.querySelector('#hmTrackToggle');
        if (hmTog) {
          onTap(hmTog, () => {
            QF.Audio.blip();
            heatmapMatrixTrack = heatmapMatrixTrack === 'original' ? 'streaming' : 'original';
            renderLeaderboard(lbDataCache);
          });
        }
        const drillBtn = aView.querySelector('#drillTopMissedBtn');
        if (drillBtn && drillableQs.length) {
          onTap(drillBtn, () => {
            QF.Audio.select();
            $('leaderboardModal')?.classList.remove('show');
            QF.Battle.startMistakeRetry(drillableQs);
          });
        }
      }
    }
  }

  function renderTeacherAccounts(list, noticeMsg) {
    const view = $('lbAccountsView');
    if (!view) return;
    if (Array.isArray(list)) teacherAccountsCache = list;
    if (typeof noticeMsg === 'string') lbAccNoticeMsg = noticeMsg;
    const isT = Boolean(QF.Net && QF.Net.isTeacher && QF.Net.isTeacher());
    if (!isT) {
      view.innerHTML = '<div class="lb-empty">Teacher login required to manage student accounts.</div>';
      return;
    }
    const filterCls = $('lbFilterClass') ? $('lbFilterClass').value : 'all';
    const rows = (teacherAccountsCache || []).filter(a => filterCls === 'all' || a.className === filterCls || a.streamClass === filterCls);
    const tTok = (QF.Net && QF.Net.getTeacherToken && QF.Net.getTeacherToken()) || '';
    view.innerHTML = `
      <div class="lb-acc-head">
        <div>
          <span>👥 ${rows.length} STUDENT ACCOUNT${rows.length === 1 ? '' : 'S'}${filterCls === 'all' ? '' : ` IN ${escapeHtml(filterCls)}`}</span>
          <small>Reset forgotten PINs, award Storm Coins, or export full class diagnostics.</small>
        </div>
        <a id="lbStudentsCsvBtn" class="btn small alt" href="/api/students-report.csv?token=${encodeURIComponent(tTok)}" download="j1_students_diagnostic_report.csv">📊 DIAGNOSTIC CSV</a>
      </div>
      ${lbAccNoticeMsg ? `<div id="lbAccNotice" class="lb-acc-notice">✓ ${escapeHtml(lbAccNoticeMsg)}</div>` : ''}
      ${pinResetTarget ? `
        <div class="lb-pin-reset-bar">
          <span>🔑 New PIN for <b>${escapeHtml(pinResetTarget.username)}</b>:</span>
          <input id="lbResetPinInput" type="text" maxlength="16" value="1234" placeholder="4–16 chars">
          <button id="lbResetPinSaveBtn" type="button" class="btn small">✓ SET PIN</button>
          <button id="lbResetPinCancelBtn" type="button" class="btn small alt">CANCEL</button>
        </div>
      ` : ''}
      ${!rows.length ? '<div class="lb-empty">No registered student accounts match this filter yet.</div>' : `
        <div class="lb-acc-list">
          ${rows.map(a => {
            const clsTag = `${a.className || 'Junior 1A'}${a.classNo ? ` #${a.classNo}` : ''} · ${a.streamClass || 'J1 Class 1'}`;
            const delArmed = lbAccDelArmedKey === a.userKey;
            return `
              <div class="lb-acc-row">
                <div class="lba-main">
                  <div class="lba-top">
                    <span class="lb-lv">LV.${a.level || 1}</span>
                    <b>${escapeHtml(a.username)}</b>
                    <span class="lba-cls">${escapeHtml(clsTag)}</span>
                  </div>
                  <div class="lba-meta">
                    <span>🪙 ${a.coins || 0} Coins</span>
                    <span>🔥 ${a.loginStreak || 1}d streak</span>
                    <span>⚔️ ${a.matches || 0} matches (${a.wins || 0} W)</span>
                  </div>
                </div>
                <div class="lb-acc-actions">
                  <button type="button" class="btn small lba-gift" data-ukey="${escapeAttr(a.userKey)}" title="Award +100 Coins">🪙 +100</button>
                  <button type="button" class="btn small alt lba-pin" data-ukey="${escapeAttr(a.userKey)}" data-uname="${escapeAttr(a.username)}" title="Reset Forgotten PIN">🔑 PIN</button>
                  <button type="button" class="btn small alt lb-danger lba-del" data-ukey="${escapeAttr(a.userKey)}" title="Delete Account">${delArmed ? 'CONFIRM?' : '✕'}</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    `;

    const pinSaveBtn = view.querySelector('#lbResetPinSaveBtn');
    if (pinSaveBtn && pinResetTarget) {
      const saveNewPin = () => {
        const val = (view.querySelector('#lbResetPinInput')?.value || '').trim();
        if (val.length < 4 || val.length > 16) {
          QF.Audio.wrong();
          lbAccNoticeMsg = '';
          renderTeacherAccounts(teacherAccountsCache, 'PIN must be 4–16 characters.');
          return;
        }
        QF.Audio.select();
        const targetKey = pinResetTarget.userKey;
        pinResetTarget = null;
        if (QF.Net && QF.Net.teacherResetStudentPin) QF.Net.teacherResetStudentPin(targetKey, val);
      };
      onTap(pinSaveBtn, saveNewPin);
      const pinInp = view.querySelector('#lbResetPinInput');
      if (pinInp) {
        pinInp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveNewPin(); } });
        setTimeout(() => { pinInp.focus(); pinInp.select(); }, 20);
      }
    }
    const pinCancelBtn = view.querySelector('#lbResetPinCancelBtn');
    if (pinCancelBtn) {
      onTap(pinCancelBtn, () => {
        QF.Audio.blip();
        pinResetTarget = null;
        renderTeacherAccounts(teacherAccountsCache);
      });
    }
    view.querySelectorAll('.lba-gift').forEach(btn => {
      onTap(btn, () => {
        QF.Audio.select();
        if (QF.Net && QF.Net.teacherGrantCoins) QF.Net.teacherGrantCoins(btn.dataset.ukey, 100);
      });
    });
    view.querySelectorAll('.lba-pin').forEach(btn => {
      onTap(btn, () => {
        QF.Audio.blip();
        pinResetTarget = { userKey: btn.dataset.ukey, username: btn.dataset.uname || btn.dataset.ukey };
        lbAccDelArmedKey = '';
        renderTeacherAccounts(teacherAccountsCache);
      });
    });
    view.querySelectorAll('.lba-del').forEach(btn => {
      onTap(btn, () => {
        const key = btn.dataset.ukey;
        if (lbAccDelArmedKey !== key) {
          QF.Audio.blip();
          lbAccDelArmedKey = key;
          renderTeacherAccounts(teacherAccountsCache);
          return;
        }
        lbAccDelArmedKey = '';
        QF.Audio.select();
        if (QF.Net && QF.Net.teacherDeleteAccount) QF.Net.teacherDeleteAccount(key);
      });
    });
  }

  function renderTeacherVouchers(noticeMsg) {
    const view = $('lbVouchersView');
    if (!view) return;
    if (typeof noticeMsg === 'string') lbVoucherNoticeMsg = noticeMsg;
    const isT = Boolean(QF.Net && QF.Net.isTeacher && QF.Net.isTeacher());
    if (!isT) {
      view.innerHTML = '<div class="lb-empty">Teacher login required to manage classroom vouchers.</div>';
      return;
    }
    const vouchers = (teacherVouchersData && teacherVouchersData.vouchers && teacherVouchersData.vouchers.length)
      ? teacherVouchersData.vouchers
      : ((QF.PROGRESSION && QF.PROGRESSION.DEFAULT_VOUCHERS) || []);
    const filterCls = $('lbFilterClass') ? $('lbFilterClass').value : 'all';
    const redemptions = ((teacherVouchersData && teacherVouchersData.redemptions) || []).filter(r =>
      filterCls === 'all' || r.className === filterCls || r.streamClass === filterCls
    );
    view.innerHTML = `
      <div class="lb-acc-head">
        <span>🎟️ STUDENT VOUCHER REQUESTS (${redemptions.filter(r => r.status === 'pending').length} PENDING)</span>
        <small>Approve passes handed out in class, or refund Coins.</small>
      </div>
      ${lbVoucherNoticeMsg ? `<div class="lb-acc-notice">✓ ${escapeHtml(lbVoucherNoticeMsg)}</div>` : ''}
      ${!redemptions.length ? '<div class="lb-empty" style="padding:12px">No student voucher redemptions yet.</div>' : `
        <div class="lb-acc-list">
          ${redemptions.slice(0, 40).map(r => {
            const clsTag = `${r.className || 'Junior 1A'}${r.classNo ? ` #${r.classNo}` : ''} · ${r.streamClass || 'J1 Class 1'}`;
            return `
              <div class="lb-acc-row">
                <div class="lba-main">
                  <div class="lba-top">
                    <span>${escapeHtml(r.icon || '🎟️')}</span>
                    <b>${escapeHtml(r.title)}</b>
                    <span class="lba-cls">${escapeHtml(r.username)} (${escapeHtml(clsTag)})</span>
                  </div>
                  <div class="lba-meta">
                    <span>🪙 ${r.cost} Coins</span>
                    <span class="tr-status ${r.status === 'approved' ? 'ok' : r.status === 'refunded' ? 'ref' : 'pend'}">${r.status.toUpperCase()}</span>
                  </div>
                </div>
                ${r.status === 'pending' ? `
                  <div class="lb-acc-actions">
                    <button type="button" class="btn small lbv-approve" data-tid="${escapeAttr(r.id)}">✓ APPROVE</button>
                    <button type="button" class="btn small alt lb-danger lbv-refund" data-tid="${escapeAttr(r.id)}">↩ REFUND</button>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      `}
      <div class="lb-acc-head" style="margin-top:6px">
        <span>🛠️ CLASSROOM PERKS CATALOG (${vouchers.length})</span>
        <small>Add or remove rewards students can redeem.</small>
      </div>
      <div class="lb-vadd-row">
        <input id="lbVIcon" type="text" maxlength="4" value="🎁" aria-label="Voucher icon">
        <input id="lbVTitle" type="text" maxlength="40" placeholder="Reward title (e.g. Homework Pass)" aria-label="Voucher title">
        <input id="lbVCost" type="number" min="50" max="10000" value="500" aria-label="Voucher coin cost">
        <input id="lbVDesc" type="text" maxlength="90" placeholder="Short description..." aria-label="Voucher description">
        <button id="lbVSaveBtn" type="button" class="btn small">➕ ADD</button>
      </div>
      <div class="lb-acc-list">
        ${vouchers.map(v => `
          <div class="lb-acc-row">
            <div class="lba-main">
              <div class="lba-top"><span>${escapeHtml(v.icon || '🎟️')}</span><b>${escapeHtml(v.title)}</b><span class="lba-cls">🪙 ${v.cost} Coins</span></div>
              <div class="lba-meta"><span>${escapeHtml(v.desc || '')}</span></div>
            </div>
            <div class="lb-acc-actions">
              <button type="button" class="btn small alt lb-danger lbv-del" data-vid="${escapeAttr(v.id)}">✕</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    view.querySelectorAll('.lbv-approve').forEach(btn => {
      onTap(btn, () => {
        QF.Audio.select();
        if (QF.Net && QF.Net.teacherResolveRedemption) QF.Net.teacherResolveRedemption(btn.dataset.tid, 'approve');
      });
    });
    view.querySelectorAll('.lbv-refund').forEach(btn => {
      onTap(btn, () => {
        QF.Audio.blip();
        if (QF.Net && QF.Net.teacherResolveRedemption) QF.Net.teacherResolveRedemption(btn.dataset.tid, 'refund');
      });
    });
    view.querySelectorAll('.lbv-del').forEach(btn => {
      onTap(btn, () => {
        QF.Audio.blip();
        if (QF.Net && QF.Net.teacherDeleteVoucher) QF.Net.teacherDeleteVoucher(btn.dataset.vid);
      });
    });
    const addBtn = view.querySelector('#lbVSaveBtn');
    if (addBtn) {
      onTap(addBtn, () => {
        const title = (view.querySelector('#lbVTitle')?.value || '').trim();
        if (!title) {
          QF.Audio.wrong();
          view.querySelector('#lbVTitle')?.focus();
          return;
        }
        QF.Audio.select();
        if (QF.Net && QF.Net.teacherUpsertVoucher) {
          QF.Net.teacherUpsertVoucher({
            icon: (view.querySelector('#lbVIcon')?.value || '🎁').trim() || '🎁',
            title,
            cost: Number(view.querySelector('#lbVCost')?.value) || 500,
            desc: (view.querySelector('#lbVDesc')?.value || '').trim() || 'Teacher-approved classroom reward!'
          });
        }
      });
    }
  }

  function initTitleScreen() {
    initStudentAndBossControls();
    renderTopicControls();
    renderStageControls();
    bindSettingsSegments();

    // Seamless Render -> Cloudflare redirect arrival handler (pre-fill username only)
    try {
      const qs = new URLSearchParams(window.location.search || '');
      if (qs.get('moved') === '1') {
        const preName = String(qs.get('u') || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 20);
        if (preName && $('loginUserInput') && !$('loginUserInput').value) {
          $('loginUserInput').value = preName;
        }
        if (typeof showTipToast === 'function') {
          showTipToast('⚡ Moved to our new ultra-fast server! Your coins, skins, pets, story & friends are all here — enter your PIN once to log in!', 6500);
        }
        if (window.history && window.history.replaceState) {
          window.history.replaceState({}, '', window.location.pathname);
        }
      }
    } catch (_) {}

    $('loadCsvBtn').addEventListener('click', () => {
      QF.Audio.unlock();
      $('topicFileInput').click();
    });

    $('topicFileInput').addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => loadTopicFromText(file.name, String(reader.result || ''));
      reader.readAsText(file);
      e.target.value = '';
    });

    window.addEventListener('dragover', e => e.preventDefault());
    window.addEventListener('drop', e => {
      e.preventDefault();
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => loadTopicFromText(file.name, String(reader.result || ''));
      reader.readAsText(file);
    });

    $('pasteTopicBtn').addEventListener('click', () => {
      QF.Audio.unlock();
      QF.Audio.blip();
      $('pasteModal').classList.add('show');
    });
    $('pasteCloseBtn').addEventListener('click', () => $('pasteModal').classList.remove('show'));
    $('pasteSampleBtn').addEventListener('click', () => {
      $('pasteArea').value =
        'question,A,B,C,D,answer\n' +
        'What is the boiling point of water?,50°C,80°C,100°C,120°C,C\n' +
        'Which planet has rings?,Mars,Saturn,Venus,Mercury,B\n' +
        'What is 8 × 9?,64,72,81,63,B\n' +
        'Which gas do plants absorb?,Oxygen,Nitrogen,Carbon dioxide,Helium,C';
    });
    $('pasteSaveBtn').addEventListener('click', () => {
      const name = ($('pasteNameInput').value || 'Custom Quiz').trim();
      const raw = $('pasteArea').value || '';
      if (loadTopicFromText(`${name}.csv`, raw)) {
        $('pasteModal').classList.remove('show');
      }
    });

    onTap($('partsAllBtn'), () => {
      QF.Audio.unlock();
      QF.Audio.blip();
      const topic = QF.topics[QF.STATE.settings.topicIndex] || QF.topics[0];
      const parts = Array.isArray(topic.parts) ? topic.parts : [];
      if (parts.length) {
        const key = topic.short || topic.name;
        QF.STATE.settings.selectedParts[key] = parts.map(p => p.code);
        renderPartControls();
      }
    });

    onTap($('partsClearBtn'), () => {
      QF.Audio.unlock();
      QF.Audio.blip();
      const topic = QF.topics[QF.STATE.settings.topicIndex] || QF.topics[0];
      const key = topic.short || topic.name;
      QF.STATE.settings.selectedParts[key] = [];
      renderPartControls();
    });

    const launchSelectedSetup = isBoss => {
      QF.Audio.unlock();
      if (!requireAccountUnlocked()) return;
      QF.STATE.settings.bossMode = Boolean(isBoss);
      const sel = QF.getSelectedDeck(QF.STATE.settings);
      if (!sel.questions.length) {
        QF.Audio.wrong();
        return;
      }
      QF.Audio.select();
      const pm = QF.STATE.settings.playMode || '2p';
      pendingStoryLaunch = Boolean(isBoss && pm !== 'online');
      if (pendingStoryLaunch) {
        const chObj = (QF.STORY_CHAPTERS || []).find(c => c.chapter === activeStoryChapter);
        QF.STATE.settings.bossIndex = chObj ? chObj.bossIndex : Math.max(0, activeStoryChapter - 1);
      } else {
        activeStoryRun = null;
      }
      if (pm === 'online') {
        openOnlineModal();
        return;
      }
      if (pm === 'solo') {
        const diff = (QF.STATE.settings.aiDiff || 'normal').toUpperCase();
        QF.STATE.players[1].name = `CPU (${diff})`;
        QF.STATE.players[1].ready = true;
        randomizeSideRoster(1);
      } else {
        QF.STATE.players[1].name = QF.STATE.players[1].name || 'TEAM BRAVO';
        QF.STATE.players[1].ready = false;
      }
      QF.STATE.players[0].ready = false;
      renderSelectScreen();
      showScreen('select');
    };

    if ($('startBtn')) onTap($('startBtn'), () => launchSelectedSetup(false));
    if ($('startBossBtn')) onTap($('startBossBtn'), () => launchSelectedSetup(true));

    onTap($('selBackBtn'), () => {
      QF.Audio.blip();
      if (QF.Net && QF.Net.isOnline && QF.Net.isOnline()) {
        QF.Net.leaveRoom();
        QF.STATE.settings.playMode = '2p';
        syncViewportMode();
      }
      showScreen('title');
    });

    onTap($('settingsBtn'), () => {
      QF.Audio.unlock();
      QF.Audio.blip();
      if (!requireAccountUnlocked()) return;
      $('settingsModal').classList.add('show');
    });
    onTap($('settingsCloseBtn'), () => {
      QF.Audio.blip();
      $('settingsModal').classList.remove('show');
    });

    const toggleBgm = () => {
      QF.Audio.unlock();
      if (QF.STATE.settings.bgmVolume === 'off') {
        QF.STATE.settings.bgmVolume = 'med';
        QF.STATE.settings.bgmEnabled = true;
      } else {
        QF.STATE.settings.bgmEnabled = !QF.STATE.settings.bgmEnabled;
      }
      if (QF.Audio.applySettings) QF.Audio.applySettings();
      QF.Audio.blip();
      syncAudioButtons();
    };
    const toggleMute = () => {
      QF.STATE.settings.muted = !QF.STATE.settings.muted;
      if (!QF.STATE.settings.muted) QF.Audio.unlock();
      if (QF.Audio.applySettings) QF.Audio.applySettings();
      syncAudioButtons();
    };
    if ($('titleBgmBtn')) onTap($('titleBgmBtn'), toggleBgm);
    if ($('titleMuteBtn')) onTap($('titleMuteBtn'), toggleMute);
    if ($('bgmBtn')) onTap($('bgmBtn'), toggleBgm);
    if ($('titleDraftBtn')) {
      onTap($('titleDraftBtn'), () => {
        QF.Audio.unlock();
        QF.Audio.blip();
        QF.STATE.settings.powerDraft = QF.STATE.settings.powerDraft === false;
        syncDraftControls();
      });
    }
    syncDraftControls();
    syncAudioButtons();
    initOnlineLobby();
  }

  function randomizeSideRoster(sideIdx) {
    const p = QF.STATE.players[sideIdx];
    const other = QF.STATE.players[1 - sideIdx];
    const teamSize = QF.getTeamSize ? QF.getTeamSize(QF.STATE.settings) : 1;
    const forbidden = new Set(teamSize > 1 ? other.team.slice(0, teamSize) : [other.fighterId]);
    const pool = QF.FIGHTERS.filter(f => !forbidden.has(f.id));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const picked = (pool.length >= teamSize ? pool : QF.FIGHTERS).slice(0, teamSize);
    p.team = picked.map(f => f.id);
    p.fighterId = picked[0].id;
    p.activeSlot = 0;
  }

  let guestPickedInLobby = false;
  let vsGuestFallbackTimer = null;
  let vsGuestPollTimer = null;

  function clearVsGuestFallback() {
    clearTimeout(vsGuestFallbackTimer);
    clearInterval(vsGuestPollTimer);
    vsGuestFallbackTimer = null;
    vsGuestPollTimer = null;
  }

  function updateNetSyncBadge(state, rttMs = 0) {
    const el = $('netSyncBadge');
    if (!el) return;
    el.classList.remove('live', 'syncing', 'reconnecting');
    if (state === 'reconnecting') {
      el.classList.add('reconnecting');
      el.textContent = '🔴 RECONNECTING...';
    } else if (state === 'syncing') {
      el.classList.add('syncing');
      el.textContent = '🟡 SYNCING...';
    } else {
      el.classList.add('live');
      el.textContent = rttMs > 0 ? `🟢 LIVE · ${rttMs}ms` : '🟢 LIVE';
    }
  }

  function clearQuickFallbackTimer() {
    clearTimeout(quickFallbackTimer);
    quickFallbackTimer = null;
    if ($('quickFallbackBox')) $('quickFallbackBox').style.display = 'none';
  }

  function renderOpenRooms(rooms) {
    const listEl = $('openRoomsList');
    if (!listEl) return;
    const list = Array.isArray(rooms) ? rooms : [];
    if (!list.length) {
      listEl.innerHTML = '<div class="or-empty">No open rooms right now — create one or tap Quick Match!</div>';
      return;
    }
    listEl.innerHTML = list.map(r => {
      const modeTxt = r.bossMode ? '👹 BOSS RAID' : `${String(r.teamMode || '1v1').toUpperCase()} VS`;
      return `
        <button type="button" class="or-item" data-code="${escapeAttr(r.code)}">
          <span class="or-code">${escapeHtml(r.code)}</span>
          <span class="or-host"><b>${escapeHtml(r.hostName || 'PLAYER 1')}</b><small>${escapeHtml(modeTxt)}</small></span>
          <span class="or-join">JOIN →</span>
        </button>
      `;
    }).join('');
    listEl.querySelectorAll('.or-item').forEach(btn => {
      onTap(btn, () => {
        const rawName = ($('onlineNameInput')?.value || 'PLAYER 2').trim();
        if (isUnsafeStudentName(rawName)) {
          QF.Audio.wrong();
          if ($('onlineWarn')) {
            $('onlineWarn').style.display = 'block';
            $('onlineWarn').textContent = '⚠ Please use a classroom-appropriate name before joining.';
          }
          return;
        }
        QF.Audio.unlock();
        QF.Audio.select();
        if ($('onlineWarn')) $('onlineWarn').style.display = 'none';
        QF.Net.joinRoom(btn.dataset.code, rawName);
      });
    });
  }

  function openOnlineModal(prefillCode = '', autoJoin = false) {
    const ov = $('onlineModal');
    if (!ov) return;
    clearQuickFallbackTimer();
    if ($('onlineNameInput') && !$('onlineNameInput').value.trim()) {
      const sName = (QF.STATE.settings.studentName || '').trim();
      $('onlineNameInput').value = sName ? sName.toUpperCase().slice(0, 16) : (QF.STATE.players[0].name === 'TEAM ALPHA' ? 'STUDENT' : QF.STATE.players[0].name);
    }
    if (prefillCode && $('joinCodeInput')) {
      $('joinCodeInput').value = prefillCode;
    }
    const warn = $('onlineWarn');
    const available = QF.Net && QF.Net.isServerAvailable && QF.Net.isServerAvailable();
    if (!available) {
      if (warn) {
        warn.style.display = 'block';
        warn.textContent = 'To battle classmates live on phones, open the hosted online link or run "node server.js" on your Wi-Fi! (Solo vs CPU works offline right now.)';
      }
      renderOpenRooms([]);
    } else {
      if (warn) warn.style.display = 'none';
      QF.Net.connect();
      if (QF.Net.requestOpenRooms) QF.Net.requestOpenRooms();
      renderOpenRooms(QF.Net.getOpenRooms ? QF.Net.getOpenRooms() : []);
      if (autoJoin && prefillCode) {
        QF.Net.joinRoom(prefillCode, $('onlineNameInput')?.value || 'PLAYER 2');
      }
    }
    if ($('onlineForm')) $('onlineForm').style.display = '';
    if ($('onlineWaitBox')) $('onlineWaitBox').style.display = 'none';
    ov.classList.add('show');
  }

  function initOnlineLobby() {
    if (!QF.Net) return;

    QF.Net.onEvent(evt => {
      const badge = $('onlineCountBadge');
      if (badge && typeof evt.online === 'number') {
        badge.textContent = `🟢 ${evt.online} ONLINE`;
      }
      if (evt.t === 'stats') {
        if (badge) badge.textContent = `🟢 ${evt.online} ONLINE`;
        if (typeof evt.rtt === 'number' && evt.rtt > 0 && QF.STATE.screen === 'battle' && QF.Net && QF.Net.isOnline && QF.Net.isOnline() && !(QF.Net.isReconnecting && QF.Net.isReconnecting())) {
          updateNetSyncBadge('live', evt.rtt);
        }
      } else if (evt.t === 'open_rooms') {
        renderOpenRooms(evt.rooms);
      } else if (evt.t === 'auth_ok') {
        if (authResumeGuardTimer) { clearTimeout(authResumeGuardTimer); authResumeGuardTimer = null; }
        teacherGuestUnlocked = false;
        pendingTeacherGuestMode = false;
        applyAccountToSettings(evt.account);
        renderHubHero();
        if (QF.STATE.screen === 'modeBoss') renderBossPicker();
        if (QF.Net.requestLeaderboard) QF.Net.requestLeaderboard();
        if (QF.Net.requestWorldBoss) QF.Net.requestWorldBoss();
        if (QF.Net.requestFriends) QF.Net.requestFriends();
        $('profileModal')?.classList.remove('show');
        if ($('profileWelcome')) $('profileWelcome').style.display = 'none';
        if ($('profileErr')) $('profileErr').style.display = 'none';
        if ((evt.restored || evt.isGuestDemo) && $('stageToast')) {
          $('stageToast').textContent = evt.isGuestDemo
            ? '🎭 Visitor Demo Active — Student records are 100% isolated!'
            : '✅ Account restored & synced!';
          $('stageToast').classList.add('show');
          setTimeout(() => $('stageToast')?.classList.remove('show'), 3200);
        }
        if (pendingRoomInvite) {
          const code = pendingRoomInvite;
          pendingRoomInvite = '';
          openOnlineModal(code, true);
        } else if (evt.account && evt.account.canClaimDaily && !evt.resumed) {
          openRewardsModal('daily');
        }
        if ($('rewardsModal')?.classList.contains('show')) renderRewardsModal();
      } else if (evt.t === 'auth_err') {
        QF.Audio.wrong();
        if (!isAccountUnlocked() && !$('profileModal')?.classList.contains('show')) {
          accModalMode = 'guest';
          openAccountGate('🎭 <b>Visitor Demo</b>', 'guest');
        }
        if ($('profileErr')) {
          $('profileErr').textContent = '⚠ ' + (evt.message || 'Account error.');
          $('profileErr').style.display = 'block';
        }
      } else if (evt.t === 'auth_needs_legacy_restore') {
        if (authResumeGuardTimer) { clearTimeout(authResumeGuardTimer); authResumeGuardTimer = null; }
        teacherGuestUnlocked = false;
        pendingTeacherGuestMode = false;
        syncProfileHeader();
        renderHubHero();
        openAccountGate('🔄 <b>Saved Device Account Found!</b> Enter your PIN below to restore your coins, level &amp; skins onto the server.');
        syncLegacyRecoverBox(evt.savedAccount);
      } else if (evt.t === 'auth_logged_out' || evt.t === 'auth_invalid') {
        if (authResumeGuardTimer) { clearTimeout(authResumeGuardTimer); authResumeGuardTimer = null; }
        teacherGuestUnlocked = false;
        pendingTeacherGuestMode = false;
        teacherAccountsCache = [];
        myRedemptionsCache = [];
        teacherVouchersData = { vouchers: [], redemptions: [] };
        pinResetTarget = null;
        lbAccNoticeMsg = '';
        lbVoucherNoticeMsg = '';
        ['rewardsModal', 'leaderboardModal', 'onlineModal', 'settingsModal'].forEach(id => $(id)?.classList.remove('show'));
        if (QF.STATE.screen === 'battle' && QF.Battle && QF.Battle.stopMatch) {
          QF.Battle.stopMatch();
        }
        if (QF.STATE.screen !== 'title') showScreen('title');
        syncProfileHeader();
        syncTeacherModalUI();
        renderHubHero();
        if ($('rewardsModal')?.classList.contains('show')) renderRewardsModal();
        openAccountGate();
      } else if (evt.t === 'account_state') {
        if (evt.account) applyAccountToSettings(evt.account);
        renderHubHero();
        if (evt.message && $('rmNotice')) {
          $('rmNotice').textContent = '🎁 ' + evt.message;
          $('rmNotice').style.display = 'block';
        }
        if (evt.message && $('rewardsBtn')) {
          $('rewardsBtn').classList.add('pulse-gift');
          setTimeout(() => $('rewardsBtn')?.classList.remove('pulse-gift'), 3000);
        }
        if ($('rewardsModal')?.classList.contains('show')) renderRewardsModal();
      } else if (evt.t === 'vouchers_state') {
        vouchersCache = Array.isArray(evt.vouchers) ? evt.vouchers : [];
        myRedemptionsCache = Array.isArray(evt.myRedemptions) ? evt.myRedemptions : [];
        if ($('rewardsModal')?.classList.contains('show')) renderRewardsModal();
      } else if (evt.t === 'voucher_redeemed') {
        if (QF.Audio.win) QF.Audio.win();
        if ($('rmNotice') && evt.ticket) {
          $('rmNotice').textContent = `🎟️ Redeemed "${evt.ticket.title}"! Show this pass to your teacher for approval.`;
          $('rmNotice').style.display = 'block';
        }
        if ($('rewardsModal')?.classList.contains('show')) renderRewardsModal();
      } else if (evt.t === 'teacher_vouchers') {
        teacherVouchersData = {
          vouchers: Array.isArray(evt.vouchers) ? evt.vouchers : [],
          redemptions: Array.isArray(evt.redemptions) ? evt.redemptions : []
        };
        vouchersCache = teacherVouchersData.vouchers.slice();
        if (activeLbTab === 'vouchers') renderTeacherVouchers();
      } else if (evt.t === 'hero_quiz_result') {
        if (evt.account) applyAccountToSettings(evt.account);
        if (evt.heroId) heroQuizFeedback[evt.heroId] = evt;
        if (evt.passed) {
          if (QF.Audio.win) QF.Audio.win();
        } else {
          QF.Audio.wrong();
        }
        if ($('rmNotice')) {
          $('rmNotice').textContent = evt.passed
            ? `🎉 ${evt.score}/${evt.total} PERFECT! Quiz Task Complete — finish Task 1 & click UNLOCK FREE!`
            : `📝 Scored ${evt.score}/${evt.total} — fix the highlighted red question(s) and submit again!`;
          $('rmNotice').style.display = 'block';
        }
        if ($('rewardsModal')?.classList.contains('show')) renderRewardsModal();
      } else if (evt.t === 'reward_claimed') {
        if (evt.account) applyAccountToSettings(evt.account);
        if (QF.Audio.win) QF.Audio.win();
        if (evt.kind === 'hero_unlock') {
          activeHeroQuizId = '';
          if ($('rmNotice')) {
            const unlockedHero = (QF.FIGHTERS || []).find(x => x.id === evt.heroId);
            const heroIcon = (unlockedHero && unlockedHero.skillIcon) ? unlockedHero.skillIcon : '🌟';
            const heroLabel = unlockedHero ? unlockedHero.name : 'HERO';
            $('rmNotice').textContent = `${heroIcon} ${heroLabel} UNLOCKED (+50 XP)! Tap PLAY NOW or select in Arena!`;
            $('rmNotice').style.display = 'block';
          }
          if (QF.STATE.screen === 'select') renderSelectScreen();
        } else if ($('rmNotice') && evt.delta) {
          $('rmNotice').textContent = `🎉 Claimed +${evt.delta.coins || 0} 🪙 & +${evt.delta.xp || 0} XP!${evt.delta.levelsGained ? ` (+${evt.delta.levelsGained} LEVEL UP!)` : ''}`;
          $('rmNotice').style.display = 'block';
        }
        renderRewardsModal();
        if (QF.STATE.screen === 'result') renderResultRewardsStrip();
      } else if (evt.t === 'match_reward') {
        if (evt.account) applyAccountToSettings(evt.account);
        if (QF.STATE.screen === 'result') renderResultRewardsStrip();
        if (QF.STATE.screen === 'modeBoss') renderBossPicker();
      } else if (evt.t === 'leaderboard') {
        renderLeaderboard(evt.data);
        syncTeacherModalUI();
      } else if (evt.t === 'world_boss_state') {
        renderWorldBossCard(evt.data);
      } else if (evt.t === 'friends_state') {
        syncFriendsUI();
      } else if (evt.t === 'player_search_results') {
        if ($('friendsModal')?.classList.contains('show') && activeFriendsTab === 'find') {
          renderFriendsFindResults(evt.players || []);
        }
      } else if (evt.t === 'friend_request_received') {
        QF.Audio.blip();
        showTipToast(`📩 Friend request from ${evt.fromName || 'classmate'}!`);
        syncFriendsUI();
      } else if (evt.t === 'friend_accepted') {
        QF.Audio.select();
        showTipToast(`🤝 ${evt.byName || 'Classmate'} accepted your friend request!`);
        syncFriendsUI();
      } else if (evt.t === 'battle_invite') {
        showBattleInviteBanner(evt);
      } else if (evt.t === 'invite_sent') {
        $('friendsModal')?.classList.remove('show');
        showTipToast(`📨 Battle invite sent to ${evt.toName || 'friend'}!`);
      } else if (evt.t === 'invite_declined') {
        showTipToast(`⚠ ${evt.byName || 'Friend'} declined your battle invite.`);
      } else if (evt.t === 'invite_dismissed') {
        if (!pendingBattleInvite || pendingBattleInvite.inviteId === evt.inviteId) {
          dismissBattleInviteBanner();
        }
      } else if (evt.t === 'teacher_auth_ok') {
        syncTeacherModalUI();
        renderWorldBossCard();
        if (QF.STATE.screen === 'modeBoss') renderBossPicker();
        if (pendingTeacherGuestMode) {
          pendingTeacherGuestMode = false;
          teacherGuestUnlocked = true;
          QF.STATE.settings.playMode = '2p';
          QF.STATE.settings.phoneView = 'desktop';
          $('profileModal')?.classList.remove('show');
          if ($('profileWelcome')) $('profileWelcome').style.display = 'none';
          if ($('profileErr')) $('profileErr').style.display = 'none';
          syncProfileHeader();
          syncViewportMode();
          const stEl = $('stageToast');
          if (stEl) {
            stEl.textContent = '📺 Classroom Guest Mode unlocked (Teacher Only)';
            stEl.classList.remove('show');
            void stEl.offsetWidth;
            stEl.classList.add('show');
            clearTimeout(stageToastTimer);
            stageToastTimer = setTimeout(() => stEl.classList.remove('show'), 2200);
          }
          if (pendingRoomInvite) {
            const code = pendingRoomInvite;
            pendingRoomInvite = '';
            openOnlineModal(code, true);
          }
        }
      } else if (evt.t === 'teacher_auth_err') {
        if (pendingTeacherGuestMode) {
          pendingTeacherGuestMode = false;
          if ($('profileErr')) {
            $('profileErr').textContent = '⚠ ' + (evt.message || 'Incorrect Teacher PIN.');
            $('profileErr').style.display = 'block';
          }
        }
        if ($('lbPinErr')) $('lbPinErr').textContent = evt.message || 'Incorrect Teacher PIN.';
        QF.Audio.wrong();
      } else if (evt.t === 'teacher_logged_out') {
        teacherAccountsCache = [];
        teacherVouchersData = { vouchers: [], redemptions: [] };
        pinResetTarget = null;
        lbAccNoticeMsg = '';
        lbVoucherNoticeMsg = '';
        syncTeacherModalUI();
        if (teacherGuestUnlocked && !(QF.Net && QF.Net.isLoggedIn && QF.Net.isLoggedIn())) {
          teacherGuestUnlocked = false;
          syncProfileHeader();
          openAccountGate();
        }
      } else if (evt.t === 'teacher_accounts') {
        renderTeacherAccounts(evt.accounts || []);
      } else if (evt.t === 'class_focus') {
        const focus = evt.focus || null;
        const banner = $('classFocusBanner');
        const btn = $('tPushFocusBtn');
        if (btn) {
          btn.classList.toggle('on', Boolean(focus));
          btn.textContent = focus ? '📡 FOCUS LIVE' : '📡 PUSH DECK';
        }
        if (banner) {
          if (focus && focus.topicName) {
            if ($('cfbText')) $('cfbText').textContent = `📡 TEACHER FOCUS: ${focus.topicName}`;
            banner.style.display = 'flex';
          } else {
            banner.style.display = 'none';
          }
        }
      } else if (evt.t === 'blitz_state') {
        const bz = evt.blitz || null;
        const jb = $('blitzJoinBanner');
        const isT = Boolean(QF.Net && QF.Net.isTeacher && QF.Net.isTeacher());
        if (jb) {
          if (bz && bz.status !== 'ended' && !isT && QF.STATE.screen !== 'battle') {
            if ($('bjbText')) $('bjbText').textContent = `⚡ LIVE BLITZ: ${bz.deckName} (${bz.playerCount} In)`;
            jb.style.display = 'flex';
          } else {
            jb.style.display = 'none';
          }
        }
        if ($('blitzModal')?.classList.contains('show')) {
          renderBlitzModal(bz);
        }
      } else if (evt.t === 'teacher_action_ok') {
        QF.Audio.select();
        if (activeLbTab === 'vouchers') renderTeacherVouchers(evt.message || '');
        else renderTeacherAccounts(teacherAccountsCache, evt.message || '');
      } else if (evt.t === 'unavailable' || evt.t === 'err') {
        if ($('leaderboardModal')?.classList.contains('show') && activeLbTab === 'accounts') {
          lbAccNoticeMsg = evt.message || 'Action failed.';
          renderTeacherAccounts(teacherAccountsCache, lbAccNoticeMsg);
        } else if ($('leaderboardModal')?.classList.contains('show') && activeLbTab === 'vouchers') {
          lbVoucherNoticeMsg = evt.message || 'Action failed.';
          renderTeacherVouchers(lbVoucherNoticeMsg);
        } else if ($('rewardsModal')?.classList.contains('show') && $('rmNotice')) {
          $('rmNotice').textContent = '⚠ ' + (evt.message || 'Action failed.');
          $('rmNotice').style.display = 'block';
        }
        clearQuickFallbackTimer();
        if (!$('onlineModal')?.classList.contains('show')) {
          showTipToast('⚠ ' + (evt.message || 'Action failed.'));
        }
        const warn = $('onlineWarn');
        if (warn) {
          warn.style.display = 'block';
          warn.textContent = evt.message || 'Connection error.';
        }
        if ($('onlineForm')) $('onlineForm').style.display = '';
        if ($('onlineWaitBox')) $('onlineWaitBox').style.display = 'none';
      } else if (evt.t === 'room_created') {
        clearQuickFallbackTimer();
        if ($('onlineForm')) $('onlineForm').style.display = 'none';
        if ($('onlineWaitBox')) $('onlineWaitBox').style.display = 'flex';
        if ($('onlineRoomCode')) $('onlineRoomCode').textContent = evt.code;
        if ($('copyInviteBtn')) $('copyInviteBtn').style.display = '';
        if ($('onlineStatusMsg')) $('onlineStatusMsg').textContent = 'Send this code or invite a friend below! Waiting for rival...';
        renderOnlineWaitFriends(evt.code);
        syncFriendsUI();
      } else if (evt.t === 'queued') {
        clearQuickFallbackTimer();
        if ($('onlineForm')) $('onlineForm').style.display = 'none';
        if ($('onlineWaitBox')) $('onlineWaitBox').style.display = 'flex';
        if ($('onlineRoomCode')) $('onlineRoomCode').textContent = '⚡ MATCH';
        if ($('copyInviteBtn')) $('copyInviteBtn').style.display = 'none';
        if ($('onlineStatusMsg')) $('onlineStatusMsg').textContent = 'Looking for an online classmate...';
        quickFallbackTimer = setTimeout(() => {
          if ($('quickFallbackBox')) $('quickFallbackBox').style.display = 'flex';
        }, 12000);
      } else if (evt.t === 'left') {
        clearQuickFallbackTimer();
        if ($('onlineForm')) $('onlineForm').style.display = '';
        if ($('onlineWaitBox')) $('onlineWaitBox').style.display = 'none';
      } else if (evt.t === 'room_ready') {
        clearQuickFallbackTimer();
        clearVsGuestFallback();
        dismissBattleInviteBanner();
        $('friendsModal')?.classList.remove('show');
        guestPickedInLobby = false;
        $('onlineModal')?.classList.remove('show');
        QF.STATE.settings.playMode = 'online';
        QF.STATE.settings.bossMode = Boolean(evt.bossMode);
        if (typeof evt.bossIndex === 'number') QF.STATE.settings.bossIndex = evt.bossIndex;
        QF.STATE.settings.teamMode = evt.bossMode ? '1v1' : (evt.teamMode || QF.STATE.settings.teamMode || '1v1');
        QF.STATE.players[0].name = evt.hostName || 'PLAYER 1';
        QF.STATE.players[1].name = evt.guestName || 'PLAYER 2';
        QF.STATE.players[0].ready = false;
        QF.STATE.players[1].ready = false;
        sanitizeTeamSelection();
        renderBossPicker();
        syncViewportMode();
        renderSelectScreen();
        showScreen('select');
        updateNetSyncBadge('live', QF.Net && QF.Net.getPingMs ? QF.Net.getPingMs() : 0);
        if (evt.side === 0) {
          QF.Net.sendRelay({
            ev: 'sync_lobby',
            p0: QF.STATE.players[0],
            p1: QF.STATE.players[1],
            topicIndex: QF.STATE.settings.topicIndex,
            selectedParts: QF.STATE.settings.selectedParts,
            teamMode: QF.STATE.settings.teamMode,
            bossMode: Boolean(QF.STATE.settings.bossMode),
            bossIndex: Number(QF.STATE.settings.bossIndex) || 0,
            powerDraft: QF.STATE.settings.powerDraft,
            arenaEvents: QF.STATE.settings.arenaEvents
          });
        }
      } else if (evt.t === 'reconnecting') {
        updateNetSyncBadge('reconnecting', 0);
        if (QF.STATE.screen === 'battle') showBanner('🟡 RECONNECTING TO MATCH...', 1800);
      } else if (evt.t === 'room_rejoined') {
        updateNetSyncBadge('syncing', 0);
        QF.STATE.settings.playMode = 'online';
        syncViewportMode();
        if (evt.side === 1) {
          QF.Net.sendRelay({ ev: 'req_snap' });
        } else if (QF.STATE.screen === 'battle' && QF.Battle && QF.Battle.handleSyncRequest) {
          QF.Battle.handleSyncRequest();
        }
      } else if (evt.t === 'peer_reconnecting') {
        if (QF.STATE.screen === 'battle') showBanner('🟡 RIVAL RECONNECTING...', 2200);
      } else if (evt.t === 'peer_reconnected') {
        if (QF.STATE.screen === 'battle') showBanner('🟢 RIVAL RECONNECTED!', 1400);
        if (QF.Net && QF.Net.isHost && QF.Net.isHost()) {
          if (QF.STATE.screen === 'battle' || QF.STATE.screen === 'result') {
            if (QF.Battle && QF.Battle.handleSyncRequest) QF.Battle.handleSyncRequest();
          } else if (QF.STATE.screen === 'vsScreen') {
            QF.Net.sendRelay({ ev: 'vs_intro', p0: QF.STATE.players[0], p1: QF.STATE.players[1] });
          } else if (QF.STATE.screen === 'select') {
            QF.Net.sendRelay({
              ev: 'sync_lobby',
              p0: QF.STATE.players[0],
              p1: QF.STATE.players[1],
              topicIndex: QF.STATE.settings.topicIndex,
              selectedParts: QF.STATE.settings.selectedParts,
              teamMode: QF.STATE.settings.teamMode,
              bossMode: Boolean(QF.STATE.settings.bossMode),
              bossIndex: Number(QF.STATE.settings.bossIndex) || 0,
              powerDraft: QF.STATE.settings.powerDraft,
              arenaEvents: QF.STATE.settings.arenaEvents
            });
          }
        }
      } else if (evt.t === 'peer_left' || (evt.t === 'disconnected' && evt.wasMatched)) {
        clearVsGuestFallback();
        if (QF.STATE.screen === 'select' || QF.STATE.screen === 'vsScreen' || QF.STATE.screen === 'battle' || QF.STATE.screen === 'result') {
          QF.Battle.stopMatch();
          QF.STATE.settings.playMode = 'solo';
          syncViewportMode();
          showScreen('title');
          openOnlineModal();
          const warn = $('onlineWarn');
          if (warn) {
            warn.style.display = 'block';
            warn.textContent = evt.message || 'Your opponent disconnected! Start another room or Quick Match.';
          }
        }
      } else if (evt.t === 'relay' && evt.data) {
        handleNetRelay(evt.data);
      }
    });

    const checkOnlineName = fallback => {
      const val = ($('onlineNameInput')?.value || fallback).trim();
      if (isUnsafeStudentName(val)) {
        QF.Audio.wrong();
        if ($('onlineWarn')) {
          $('onlineWarn').style.display = 'block';
          $('onlineWarn').textContent = '⚠ Please enter a classroom-appropriate name.';
        }
        return null;
      }
      return val || fallback;
    };

    onTap($('onlineCloseBtn'), () => {
      QF.Audio.blip();
      clearQuickFallbackTimer();
      $('onlineModal')?.classList.remove('show');
    });
    if ($('refreshRoomsBtn')) onTap($('refreshRoomsBtn'), () => {
      QF.Audio.blip();
      if (QF.Net && QF.Net.requestOpenRooms) QF.Net.requestOpenRooms();
    });
    onTap($('quickMatchBtn'), () => {
      const nm = checkOnlineName('STUDENT');
      if (!nm) return;
      QF.Audio.unlock();
      QF.Audio.select();
      if ($('onlineWarn')) $('onlineWarn').style.display = 'none';
      const bossOpts = { bossMode: Boolean(QF.STATE.settings.bossMode), bossIndex: Number(QF.STATE.settings.bossIndex) || 0 };
      QF.Net.quickMatch(nm, QF.STATE.settings.teamMode, bossOpts);
    });
    onTap($('createRoomBtn'), () => {
      const nm = checkOnlineName('PLAYER 1');
      if (!nm) return;
      QF.Audio.unlock();
      QF.Audio.select();
      if ($('onlineWarn')) $('onlineWarn').style.display = 'none';
      const bossOpts = { bossMode: Boolean(QF.STATE.settings.bossMode), bossIndex: Number(QF.STATE.settings.bossIndex) || 0 };
      QF.Net.createRoom(nm, QF.STATE.settings.teamMode, bossOpts);
    });
    onTap($('joinRoomBtn'), () => {
      const nm = checkOnlineName('PLAYER 2');
      if (!nm) return;
      QF.Audio.unlock();
      QF.Audio.select();
      if ($('onlineWarn')) $('onlineWarn').style.display = 'none';
      QF.Net.joinRoom($('joinCodeInput')?.value || '', nm);
    });
    onTap($('copyInviteBtn'), () => {
      const link = QF.Net.getInviteUrl();
      if (!link) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(() => {
          if ($('copyInviteBtn')) $('copyInviteBtn').textContent = '✓ LINK COPIED!';
          setTimeout(() => { if ($('copyInviteBtn')) $('copyInviteBtn').textContent = '📋 COPY INVITE LINK'; }, 1800);
        }).catch(() => {});
      }
      if ($('onlineStatusMsg')) $('onlineStatusMsg').textContent = `Invite: ${link}`;
    });
    onTap($('onlineCancelBtn'), () => {
      QF.Audio.blip();
      clearQuickFallbackTimer();
      QF.Net.leaveRoom();
      if ($('onlineForm')) $('onlineForm').style.display = '';
      if ($('onlineWaitBox')) $('onlineWaitBox').style.display = 'none';
    });
    if ($('quickFallbackSoloBtn')) onTap($('quickFallbackSoloBtn'), () => {
      QF.Audio.unlock();
      QF.Audio.select();
      clearQuickFallbackTimer();
      QF.Net.leaveRoom();
      $('onlineModal')?.classList.remove('show');
      QF.STATE.settings.playMode = 'solo';
      syncViewportMode();
      const diff = (QF.STATE.settings.aiDiff || 'normal').toUpperCase();
      QF.STATE.players[1].name = `CPU (${diff})`;
      QF.STATE.players[1].ready = true;
      randomizeSideRoster(1);
      QF.STATE.players[0].ready = false;
      renderSelectScreen();
      showScreen('select');
    });
    initFriendsUI();
  }

  let activeFriendsTab = 'friends';
  let activeInviteFormat = '1v1';
  let activeFriendClassFilter = 'all';
  let friendSearchTimer = null;
  let removeConfirmKey = '';
  let removeConfirmTimer = null;
  let pendingBattleInvite = null;
  let inviteBannerTimer = null;

  function formatPresenceLabel(status) {
    if (status === 'online') return 'ONLINE';
    if (status === 'in_lobby') return 'IN LOBBY';
    if (status === 'in_battle') return 'IN BATTLE';
    return 'OFFLINE';
  }

  function sendQuickFriendInvite(targetKey, modeChoice = '1v1', existingCode = '') {
    if (!requireAccountUnlocked() || !targetKey) return;
    if (!QF.Net || !QF.Net.inviteFriend) return;
    QF.Audio.unlock();
    QF.Audio.select();
    const isBoss = modeChoice === 'boss';
    const teamMode = modeChoice === '2v2' ? '2v2' : (modeChoice === '3v3' ? '3v3' : '1v1');
    QF.Net.inviteFriend(targetKey, {
      teamMode,
      bossMode: isBoss,
      bossIndex: Number(QF.STATE.settings.bossIndex) || 0,
      existingCode
    });
  }

  function syncFriendsUI() {
    const loggedIn = Boolean(QF.Net && QF.Net.isLoggedIn && QF.Net.isLoggedIn());
    const fState = (QF.Net && QF.Net.getFriendsState) ? QF.Net.getFriendsState() : { friends: [], incoming: [], outgoing: [], onlineCount: 0, pendingCount: 0 };
    if ($('friendsOnlineNum')) $('friendsOnlineNum').textContent = loggedIn ? String(fState.onlineCount || 0) : '0';
    if ($('friendsDot')) $('friendsDot').style.display = (loggedIn && (fState.pendingCount || 0) > 0) ? 'block' : 'none';
    if ($('ftabFriendsNum')) $('ftabFriendsNum').textContent = String((fState.friends || []).length);
    if ($('ftabReqNum')) $('ftabReqNum').textContent = String(fState.pendingCount || 0);
    renderHubFriendsDock(fState, loggedIn);
    if ($('onlineWaitBox') && $('onlineWaitBox').style.display !== 'none' && QF.Net && QF.Net.getRoomCode) {
      renderOnlineWaitFriends(QF.Net.getRoomCode());
    }
    if ($('friendsModal')?.classList.contains('show')) {
      renderFriendsModal();
    }
  }

  function renderHubFriendsDock(fState, loggedIn) {
    const dock = $('hubFriendsDock');
    const listEl = $('hfdList');
    if (!dock || !listEl) return;
    if (!loggedIn || (QF.STATE && QF.STATE.screen === 'battle')) {
      dock.style.display = 'none';
      return;
    }
    dock.style.display = 'flex';
    const friends = Array.isArray(fState.friends) ? fState.friends : [];
    const reqCnt = Number(fState.pendingCount) || 0;
    if ($('hfdOnlineCount')) {
      $('hfdOnlineCount').textContent = reqCnt > 0 ? `(${fState.onlineCount || 0} ON · ${reqCnt} NEW!)` : `(${fState.onlineCount || 0} ON)`;
    }
    if (!friends.length) {
      listEl.innerHTML = `<div class="hfd-empty">${reqCnt > 0 ? `📩 ${reqCnt} pending friend request! Tap ALL →` : 'Tap + FIND to add J1 friends!'}</div>`;
      return;
    }
    listEl.innerHTML = friends.slice(0, 6).map(fr => {
      const canInvite = fr.status === 'online' || fr.status === 'in_lobby';
      return `
        <div class="hfd-row ${canInvite ? 'is-online' : ''}">
          <span class="f-dot ${escapeAttr(fr.status || 'offline')}"></span>
          <div class="hfd-meta">
            <b>${escapeHtml(fr.username)}</b>
            <small>${escapeHtml(fr.className || '')} • ${formatPresenceLabel(fr.status)}</small>
          </div>
          <div class="hfd-acts">
            ${canInvite
              ? `<button type="button" class="hfd-inv-btn" data-invkey="${escapeAttr(fr.key)}" data-invmode="1v1" title="Invite to 1v1 Duel">⚔️</button>
                 <button type="button" class="hfd-inv-btn boss" data-invkey="${escapeAttr(fr.key)}" data-invmode="boss" title="Invite to Co-op Boss Raid">👹</button>`
              : ''}
          </div>
        </div>
      `;
    }).join('');
    listEl.querySelectorAll('.hfd-inv-btn[data-invkey]').forEach(btn => {
      onTap(btn, () => sendQuickFriendInvite(btn.dataset.invkey, btn.dataset.invmode || '1v1'));
    });
  }

  function renderOnlineWaitFriends(roomCode) {
    const box = $('onlineWaitFriends');
    const listEl = $('onlineWaitFriendsList');
    if (!box || !listEl) return;
    const fState = (QF.Net && QF.Net.getFriendsState) ? QF.Net.getFriendsState() : { friends: [] };
    const onlineFriends = (fState.friends || []).filter(f => f.status === 'online' || f.status === 'in_lobby').slice(0, 6);
    if (!onlineFriends.length || !roomCode || roomCode === '⚡ MATCH') {
      box.style.display = 'none';
      return;
    }
    box.style.display = 'flex';
    listEl.innerHTML = onlineFriends.map(fr => `
      <button type="button" class="owf-chip" data-invkey="${escapeAttr(fr.key)}">
        <span class="f-dot ${escapeAttr(fr.status)}"></span>
        <span>${escapeHtml(fr.username)}</span>
        <em>📨 INVITE</em>
      </button>
    `).join('');
    listEl.querySelectorAll('.owf-chip[data-invkey]').forEach(btn => {
      onTap(btn, () => {
        const isBoss = Boolean(QF.STATE.settings.bossMode);
        const modeChoice = isBoss ? 'boss' : (QF.STATE.settings.teamMode || '1v1');
        sendQuickFriendInvite(btn.dataset.invkey, modeChoice, roomCode);
        btn.innerHTML = `<span>✓ SENT!</span>`;
      });
    });
  }

  function dismissBattleInviteBanner() {
    clearInterval(inviteBannerTimer);
    inviteBannerTimer = null;
    pendingBattleInvite = null;
    if ($('fightInviteBanner')) $('fightInviteBanner').style.display = 'none';
  }

  function showBattleInviteBanner(inv) {
    const banner = $('fightInviteBanner');
    if (!banner || !inv || !inv.inviteId) return;
    if (QF.STATE && QF.STATE.screen === 'battle') return;
    const expiresAt = Number(inv.expiresAt) || (Date.now() + 28000);
    const totalMs = Math.max(5000, expiresAt - Date.now());
    pendingBattleInvite = { ...inv, expiresAt, totalMs };
    const modeLabel = inv.bossMode ? '👹 CO-OP BOSS RAID' : `${String(inv.teamMode || '1v1').toUpperCase()} VERSUS`;
    if ($('fibModeTag')) $('fibModeTag').textContent = modeLabel;
    if ($('fibFromTxt')) {
      $('fibFromTxt').textContent = `${inv.fromName || 'Classmate'} (${inv.fromClass || 'J1'} • LV.${inv.fromLevel || 1}) challenges you!`;
    }
    if ($('fibTimerFill')) $('fibTimerFill').style.width = '100%';
    banner.style.display = 'flex';
    if (QF.Audio && QF.Audio.readyChime) QF.Audio.readyChime(false);
    clearInterval(inviteBannerTimer);
    inviteBannerTimer = setInterval(() => {
      if (!pendingBattleInvite) { dismissBattleInviteBanner(); return; }
      if (QF.STATE && QF.STATE.screen === 'battle') { dismissBattleInviteBanner(); return; }
      const rem = pendingBattleInvite.expiresAt - Date.now();
      if (rem <= 0) {
        dismissBattleInviteBanner();
        return;
      }
      if ($('fibTimerFill')) {
        $('fibTimerFill').style.width = `${Math.max(0, Math.min(100, (rem / pendingBattleInvite.totalMs) * 100))}%`;
      }
    }, 200);
  }

  function openFriendsModal(tab = 'friends') {
    if (!requireAccountUnlocked()) return;
    activeFriendsTab = tab;
    if (QF.Net && QF.Net.connect) QF.Net.connect();
    if (QF.Net && QF.Net.requestFriends) QF.Net.requestFriends();
    if (tab === 'find' && QF.Net && QF.Net.searchPlayers) {
      QF.Net.searchPlayers($('friendSearchInput')?.value || '', activeFriendClassFilter);
    }
    $('friendsModal')?.classList.add('show');
    renderFriendsModal();
  }

  function renderFriendsModal() {
    const fState = (QF.Net && QF.Net.getFriendsState) ? QF.Net.getFriendsState() : { friends: [], incoming: [], outgoing: [], onlineCount: 0, pendingCount: 0 };
    if ($('ftabFriendsNum')) $('ftabFriendsNum').textContent = String((fState.friends || []).length);
    if ($('ftabReqNum')) $('ftabReqNum').textContent = String(fState.pendingCount || 0);
    if ($('friendsTabsRow')) {
      $('friendsTabsRow').querySelectorAll('button[data-ftab]').forEach(b => {
        b.classList.toggle('on', b.dataset.ftab === activeFriendsTab);
      });
    }
    if ($('friendsModeBar')) $('friendsModeBar').style.display = activeFriendsTab === 'friends' ? 'flex' : 'none';
    if ($('friendsListView')) $('friendsListView').style.display = activeFriendsTab === 'friends' ? 'flex' : 'none';
    if ($('friendsRequestsView')) $('friendsRequestsView').style.display = activeFriendsTab === 'requests' ? 'flex' : 'none';
    if ($('friendsFindView')) $('friendsFindView').style.display = activeFriendsTab === 'find' ? 'flex' : 'none';

    if (activeFriendsTab === 'friends') {
      const box = $('friendsListView');
      if (!box) return;
      const friends = fState.friends || [];
      if (!friends.length) {
        box.innerHTML = `<div class="lb-empty" style="padding:18px">No friends added yet! Switch to <b>🔍 FIND CLASSMATES</b> to add your J1 friends and duel live!</div>`;
        return;
      }
      box.innerHTML = friends.map(fr => {
        const canInv = fr.status === 'online' || fr.status === 'in_lobby';
        const isConfirm = removeConfirmKey === fr.key;
        return `
          <div class="fr-row ${canInv ? 'is-online' : ''}">
            <div class="fr-left">
              <span class="f-dot ${escapeAttr(fr.status || 'offline')}"></span>
              <span class="fr-lv">LV.${fr.level || 1}</span>
              <div class="fr-info">
                <b>${escapeHtml(fr.username)}</b>
                <small>${escapeHtml(fr.className || '')}${fr.classNo ? ` #${escapeHtml(fr.classNo)}` : ''} • ${escapeHtml(fr.streamClass || '')}</small>
              </div>
            </div>
            <span class="fr-status-pill ${escapeAttr(fr.status || 'offline')}">${formatPresenceLabel(fr.status)}</span>
            <div class="fr-actions">
              ${canInv
                ? `<button type="button" class="btn small on fr-inv-btn" data-fkey="${escapeAttr(fr.key)}">⚔️ INVITE</button>`
                : ''}
              <button type="button" class="btn small alt fr-rm-btn ${isConfirm ? 'lb-danger' : ''}" data-fkey="${escapeAttr(fr.key)}" title="Remove Friend">${isConfirm ? 'CONFIRM ✕' : '✕'}</button>
            </div>
          </div>
        `;
      }).join('');
      box.querySelectorAll('.fr-inv-btn[data-fkey]').forEach(btn => {
        onTap(btn, () => sendQuickFriendInvite(btn.dataset.fkey, activeInviteFormat));
      });
      box.querySelectorAll('.fr-rm-btn[data-fkey]').forEach(btn => {
        onTap(btn, () => {
          const fk = btn.dataset.fkey;
          if (removeConfirmKey === fk) {
            clearTimeout(removeConfirmTimer);
            removeConfirmKey = '';
            QF.Audio.blip();
            if (QF.Net && QF.Net.removeFriend) QF.Net.removeFriend(fk);
          } else {
            removeConfirmKey = fk;
            clearTimeout(removeConfirmTimer);
            removeConfirmTimer = setTimeout(() => { removeConfirmKey = ''; if (activeFriendsTab === 'friends') renderFriendsModal(); }, 3000);
            renderFriendsModal();
          }
        });
      });
    } else if (activeFriendsTab === 'requests') {
      const box = $('friendsRequestsView');
      if (!box) return;
      const inc = fState.incoming || [];
      const out = fState.outgoing || [];
      if (!inc.length && !out.length) {
        box.innerHTML = `<div class="lb-empty" style="padding:18px">No pending friend requests right now!</div>`;
        return;
      }
      box.innerHTML = `
        ${inc.length ? `<div class="fr-section-lbl">📩 INCOMING REQUESTS (${inc.length})</div>` : ''}
        ${inc.map(r => `
          <div class="fr-row is-online">
            <div class="fr-left">
              <span class="f-dot ${escapeAttr(r.status || 'offline')}"></span>
              <span class="fr-lv">LV.${r.level || 1}</span>
              <div class="fr-info">
                <b>${escapeHtml(r.username)}</b>
                <small>${escapeHtml(r.className || '')}${r.classNo ? ` #${escapeHtml(r.classNo)}` : ''} • ${escapeHtml(r.streamClass || '')}</small>
              </div>
            </div>
            <div class="fr-actions">
              <button type="button" class="btn small on fr-acc-btn" data-fkey="${escapeAttr(r.key)}">✓ ACCEPT</button>
              <button type="button" class="btn small alt fr-dec-btn" data-fkey="${escapeAttr(r.key)}">✕</button>
            </div>
          </div>
        `).join('')}
        ${out.length ? `<div class="fr-section-lbl">⏳ SENT REQUESTS (${out.length})</div>` : ''}
        ${out.map(r => `
          <div class="fr-row">
            <div class="fr-left">
              <span class="f-dot ${escapeAttr(r.status || 'offline')}"></span>
              <span class="fr-lv">LV.${r.level || 1}</span>
              <div class="fr-info">
                <b>${escapeHtml(r.username)}</b>
                <small>${escapeHtml(r.className || '')}${r.classNo ? ` #${escapeHtml(r.classNo)}` : ''} • Pending acceptance</small>
              </div>
            </div>
            <div class="fr-actions">
              <button type="button" class="btn small alt fr-can-btn" data-fkey="${escapeAttr(r.key)}">CANCEL</button>
            </div>
          </div>
        `).join('')}
      `;
      box.querySelectorAll('.fr-acc-btn[data-fkey]').forEach(b => {
        onTap(b, () => { QF.Audio.select(); if (QF.Net && QF.Net.respondFriendRequest) QF.Net.respondFriendRequest(b.dataset.fkey, true); });
      });
      box.querySelectorAll('.fr-dec-btn[data-fkey]').forEach(b => {
        onTap(b, () => { QF.Audio.blip(); if (QF.Net && QF.Net.respondFriendRequest) QF.Net.respondFriendRequest(b.dataset.fkey, false); });
      });
      box.querySelectorAll('.fr-can-btn[data-fkey]').forEach(b => {
        onTap(b, () => { QF.Audio.blip(); if (QF.Net && QF.Net.cancelFriendRequest) QF.Net.cancelFriendRequest(b.dataset.fkey); });
      });
    } else if (activeFriendsTab === 'find') {
      const cached = (QF.Net && QF.Net.getPlayerSearchResults) ? QF.Net.getPlayerSearchResults() : [];
      renderFriendsFindResults(cached);
    }
  }

  function renderFriendsFindResults(players) {
    const list = $('friendFindList');
    if (!list) return;
    const arr = Array.isArray(players) ? players : [];
    if (!arr.length) {
      list.innerHTML = `<div class="lb-empty" style="padding:16px">No classmates found matching your filter. Try selecting <b>ALL J1</b> or another name!</div>`;
      return;
    }
    list.innerHTML = arr.map(p => {
      let actHtml = `<button type="button" class="btn small on ff-add-btn" data-fkey="${escapeAttr(p.key)}">+ ADD</button>`;
      if (p.relation === 'friend') actHtml = `<span class="fr-status-pill online">✓ FRIEND</span>`;
      else if (p.relation === 'sent') actHtml = `<span class="fr-status-pill">⏳ SENT</span>`;
      else if (p.relation === 'incoming') actHtml = `<button type="button" class="btn small on ff-acc-btn" data-fkey="${escapeAttr(p.key)}">✓ ACCEPT</button>`;
      return `
        <div class="fr-row ${p.status === 'online' || p.status === 'in_lobby' ? 'is-online' : ''}">
          <div class="fr-left">
            <span class="f-dot ${escapeAttr(p.status || 'offline')}"></span>
            <span class="fr-lv">LV.${p.level || 1}</span>
            <div class="fr-info">
              <b>${escapeHtml(p.username)}</b>
              <small>${escapeHtml(p.className || '')}${p.classNo ? ` #${escapeHtml(p.classNo)}` : ''} • ${formatPresenceLabel(p.status)}</small>
            </div>
          </div>
          <div class="fr-actions">${actHtml}</div>
        </div>
      `;
    }).join('');
    list.querySelectorAll('.ff-add-btn[data-fkey]').forEach(b => {
      onTap(b, () => {
        QF.Audio.select();
        if (QF.Net && QF.Net.sendFriendRequest) QF.Net.sendFriendRequest(b.dataset.fkey);
        b.textContent = '⏳ SENT';
        b.classList.remove('on');
        b.classList.add('alt');
        b.disabled = true;
      });
    });
    list.querySelectorAll('.ff-acc-btn[data-fkey]').forEach(b => {
      onTap(b, () => {
        QF.Audio.select();
        if (QF.Net && QF.Net.respondFriendRequest) QF.Net.respondFriendRequest(b.dataset.fkey, true);
      });
    });
  }

  function initFriendsUI() {
    if ($('friendsBtn')) onTap($('friendsBtn'), () => { QF.Audio.blip(); openFriendsModal('friends'); });
    if ($('hfdFindBtn')) onTap($('hfdFindBtn'), () => { QF.Audio.blip(); openFriendsModal('find'); });
    if ($('hfdAllBtn')) onTap($('hfdAllBtn'), () => { QF.Audio.blip(); openFriendsModal('friends'); });
    if ($('friendsCloseBtn')) onTap($('friendsCloseBtn'), () => { QF.Audio.blip(); $('friendsModal')?.classList.remove('show'); });
    if ($('friendsTabsRow')) {
      $('friendsTabsRow').querySelectorAll('button[data-ftab]').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.blip();
          activeFriendsTab = btn.dataset.ftab || 'friends';
          if (activeFriendsTab === 'find' && QF.Net && QF.Net.searchPlayers) {
            QF.Net.searchPlayers($('friendSearchInput')?.value || '', activeFriendClassFilter);
          }
          renderFriendsModal();
        });
      });
    }
    if ($('friendsInviteModeSeg')) {
      $('friendsInviteModeSeg').querySelectorAll('button[data-fmode]').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.blip();
          activeInviteFormat = btn.dataset.fmode || '1v1';
          $('friendsInviteModeSeg').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === btn));
        });
      });
    }
    if ($('friendClassFilterRow')) {
      $('friendClassFilterRow').querySelectorAll('button[data-fclass]').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.blip();
          activeFriendClassFilter = btn.dataset.fclass || 'all';
          $('friendClassFilterRow').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === btn));
          if (QF.Net && QF.Net.searchPlayers) {
            QF.Net.searchPlayers($('friendSearchInput')?.value || '', activeFriendClassFilter);
          }
        });
      });
    }
    if ($('friendSearchBtn')) {
      onTap($('friendSearchBtn'), () => {
        QF.Audio.blip();
        if (QF.Net && QF.Net.searchPlayers) QF.Net.searchPlayers($('friendSearchInput')?.value || '', activeFriendClassFilter);
      });
    }
    if ($('friendSearchInput')) {
      $('friendSearchInput').addEventListener('input', () => {
        clearTimeout(friendSearchTimer);
        friendSearchTimer = setTimeout(() => {
          if (QF.Net && QF.Net.searchPlayers) QF.Net.searchPlayers($('friendSearchInput').value || '', activeFriendClassFilter);
        }, 220);
      });
    }
    if ($('fibAcceptBtn')) {
      onTap($('fibAcceptBtn'), () => {
        if (!pendingBattleInvite) return;
        const invId = pendingBattleInvite.inviteId;
        dismissBattleInviteBanner();
        QF.Audio.unlock();
        QF.Audio.select();
        if (QF.Net && QF.Net.respondBattleInvite) QF.Net.respondBattleInvite(invId, true);
      });
    }
    if ($('fibDeclineBtn')) {
      onTap($('fibDeclineBtn'), () => {
        if (!pendingBattleInvite) return;
        const invId = pendingBattleInvite.inviteId;
        dismissBattleInviteBanner();
        QF.Audio.blip();
        if (QF.Net && QF.Net.respondBattleInvite) QF.Net.respondBattleInvite(invId, false);
      });
    }
    syncFriendsUI();
  }

  function handleNetRelay(data) {
    if (!data || !data.ev) return;
    if (data.ev === 'sync_lobby' && QF.Net.isGuest()) {
      if (typeof data.topicIndex === 'number') QF.STATE.settings.topicIndex = data.topicIndex;
      if (data.selectedParts) QF.STATE.settings.selectedParts = data.selectedParts;
      if (typeof data.bossMode === 'boolean') QF.STATE.settings.bossMode = data.bossMode;
      if (typeof data.bossIndex === 'number') QF.STATE.settings.bossIndex = data.bossIndex;
      if (data.teamMode) QF.STATE.settings.teamMode = data.teamMode;
      if (typeof data.powerDraft === 'boolean') QF.STATE.settings.powerDraft = data.powerDraft;
      if (typeof data.arenaEvents === 'boolean') QF.STATE.settings.arenaEvents = data.arenaEvents;
      if (data.p0) QF.STATE.players[0] = data.p0;
      if (data.p1 && !guestPickedInLobby) QF.STATE.players[1] = data.p1;
      renderBossPicker();
      syncViewportMode();
      renderSelectScreen();
    } else if (data.ev === 'pick') {
      const s = data.side === 1 ? 1 : 0;
      if (data.player) QF.STATE.players[s] = data.player;
      renderSelectScreen();
      if (QF.Net.isHost() && QF.STATE.players[0].ready && QF.STATE.players[1].ready) {
        QF.Net.sendRelay({ ev: 'vs_intro', p0: QF.STATE.players[0], p1: QF.STATE.players[1] });
        launchVSIntro();
      }
    } else if (data.ev === 'vs_intro' && QF.Net.isGuest()) {
      if (data.p0) QF.STATE.players[0] = data.p0;
      if (data.p1) QF.STATE.players[1] = data.p1;
      QF.STATE.settings.playMode = 'online';
      syncViewportMode();
      launchVSIntro(true);
      clearVsGuestFallback();
      vsGuestFallbackTimer = setTimeout(() => {
        if (QF.STATE.screen === 'vsScreen' && QF.Net && QF.Net.isGuest && QF.Net.isGuest()) {
          QF.Net.sendRelay({ ev: 'req_snap' });
          vsGuestPollTimer = setInterval(() => {
            if (QF.STATE.screen !== 'vsScreen' || !(QF.Net && QF.Net.isGuest && QF.Net.isGuest())) {
              clearVsGuestFallback();
              return;
            }
            QF.Net.sendRelay({ ev: 'req_snap' });
          }, 1200);
        }
      }, 3200);
    } else if (data.ev === 'match_init' && QF.Net.isGuest()) {
      clearTimeout(vsTimeout);
      clearVsGuestFallback();
      QF.STATE.settings.playMode = 'online';
      syncViewportMode();
      showScreen('battle');
      QF.Battle.startGuestMatch(data.snap);
    } else if (data.ev === 'snap' && QF.Net.isGuest()) {
      clearTimeout(vsTimeout);
      clearVsGuestFallback();
      if (QF.STATE.screen !== 'battle' && !(data.snap && data.snap.phase === 'matchOver' && QF.STATE.screen === 'result')) {
        QF.STATE.settings.playMode = 'online';
        syncViewportMode();
        showScreen('battle');
      }
      QF.Battle.applyRemoteSnapshot(data.snap);
    } else if (data.ev === 'fx' && QF.Net.isGuest()) {
      QF.Battle.handleRemoteFX(data.fx);
    } else if (data.ev === 'emote') {
      const emSide = data.side === 1 ? 1 : 0;
      showEmoteBubble(emSide, data.emoji || '🔥', data.text || 'NICE!');
    } else if (data.ev === 'action' && QF.Net.isHost()) {
      QF.Battle.handleRemoteAction(data);
    } else if (data.ev === 'req_snap' && QF.Net.isHost()) {
      if (QF.STATE.screen === 'battle' || QF.STATE.screen === 'result') {
        if (QF.Battle && QF.Battle.handleSyncRequest) QF.Battle.handleSyncRequest();
      } else if (QF.STATE.screen === 'vsScreen') {
        QF.Net.sendRelay({ ev: 'vs_intro', p0: QF.STATE.players[0], p1: QF.STATE.players[1] });
      } else if (QF.STATE.screen === 'select') {
        QF.Net.sendRelay({
          ev: 'sync_lobby',
          p0: QF.STATE.players[0],
          p1: QF.STATE.players[1],
          topicIndex: QF.STATE.settings.topicIndex,
          selectedParts: QF.STATE.settings.selectedParts,
          teamMode: QF.STATE.settings.teamMode,
          bossMode: Boolean(QF.STATE.settings.bossMode),
          bossIndex: Number(QF.STATE.settings.bossIndex) || 0,
          powerDraft: QF.STATE.settings.powerDraft,
          arenaEvents: QF.STATE.settings.arenaEvents
        });
      }
    } else if (data.ev === 'reselect') {
      clearVsGuestFallback();
      guestPickedInLobby = false;
      QF.Battle.stopMatch();
      QF.STATE.players[0].ready = false;
      QF.STATE.players[1].ready = false;
      renderSelectScreen();
      showScreen('select');
    } else if (data.ev === 'rematch' && QF.Net.isHost()) {
      QF.Net.sendRelay({ ev: 'vs_intro', p0: QF.STATE.players[0], p1: QF.STATE.players[1] });
      launchVSIntro();
    }
  }

  function renderSelectSide(sideIdx) {
    const p = QF.STATE.players[sideIdx];
    const other = QF.STATE.players[1 - sideIdx];
    const isBossMode = Boolean(QF.STATE.settings && QF.STATE.settings.bossMode);
    const teamSize = isBossMode ? 1 : (QF.getTeamSize ? QF.getTeamSize(QF.STATE.settings) : 1);
    const isRelay = teamSize > 1;
    if (isRelay) sanitizeTeamSelection();

    const activeSlot = isRelay ? Math.min(teamSize - 1, p.activeSlot || 0) : 0;
    const currentRawId = isRelay ? p.team[activeSlot] : p.fighterId;
    const rawFighter = QF.FIGHTERS.find(f => f.id === currentRawId) || QF.FIGHTERS[0];
    const currentId = (!isFighterUnlocked(rawFighter) && sideIdx === (QF.getLocalSide ? QF.getLocalSide() : 0))
      ? (QF.FIGHTERS.find(f => isFighterUnlocked(f)) || QF.FIGHTERS[0]).id
      : currentRawId;
    p.fighterId = currentId;
    if (isRelay && p.team) p.team[activeSlot] = currentId;

    const fighter = QF.FIGHTERS.find(f => f.id === currentId) || QF.FIGHTERS[0];
    const localIdx = QF.getLocalSide ? QF.getLocalSide() : 0;
    const sideSkinId = sideIdx === localIdx ? null : '';
    const imgUrl = QF.Characters.getSpriteUrl(fighter.id, 'idle', false, sideSkinId);
    const skMeta = (isBossMode && QF.Battle && QF.Battle.getBossSkillMeta)
      ? QF.Battle.getBossSkillMeta(fighter)
      : { icon: fighter.skillIcon, short: fighter.skillName, desc: fighter.skillDesc };
    const el = $(sideIdx === 0 ? 'sel1' : 'sel2');
    el.classList.toggle('is-relay', isRelay);
    const arch = (QF.ARCHETYPES && QF.ARCHETYPES[fighter.archetype]) || (QF.ARCHETYPES && QF.ARCHETYPES.balance) || { icon: '⚖️', label: 'BALANCE', color: '#10b981', desc: '' };
    const trueHp = Math.max(40, Math.round(QF.STATE.settings.hp * (fighter.hpMult || 1)));
    const st = fighter.stats || { hp: 85, atk: 88, spd: 88 };

    let slotsHtml = '';
    if (isRelay) {
      slotsHtml = `
        <div class="team-slots" aria-label="Team Roster Slots">
          ${p.team.slice(0, teamSize).map((fid, sIdx) => {
            const sf = QF.FIGHTERS.find(x => x.id === fid) || QF.FIGHTERS[0];
            const sfHp = Math.max(40, Math.round(QF.STATE.settings.hp * (sf.hpMult || 1)));
            const sfArchKey = sf.archetype || 'balance';
            return `
              <button type="button" class="team-slot ${sIdx === activeSlot ? 'active' : ''}" data-slot="${sIdx}" data-arch="${sfArchKey}">
                <span class="ts-num">#${sIdx + 1}</span>
                <span class="ts-pic face-crop">${faceImgHtml(sf)}</span>
                <span class="ts-meta"><b>${escapeHtml(sf.short)}</b><small>${sfHp} HP</small></span>
              </button>
            `;
          }).join('')}
        </div>
      `;
    }

    const accSel = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    const eqPetSel = (sideIdx === localIdx && accSel && accSel.equippedPet) || 'pet_none';
    const selPetDef = (QF.Characters && QF.Characters.getPetDef) ? QF.Characters.getPetDef(eqPetSel) : null;
    const selPetUrl = selPetDef ? QF.Characters.getPetSpriteUrl(eqPetSel, 'idle') : '';
    const selPetHtml = selPetUrl
      ? `<img class="sel-pet-float" src="${escapeAttr(selPetUrl)}" alt="${escapeAttr(selPetDef.name)}" style="--pc:${escapeAttr(selPetDef.color || '#38bdf8')}">`
      : '';

    el.innerHTML = `
      <div class="pn">
        <b>P${sideIdx + 1}</b>
        <input type="text" maxlength="16" value="${escapeAttr(p.name)}" aria-label="Player ${sideIdx + 1} Name">
        <button class="btn small alt kb-open-btn" title="On-screen Keyboard">EDIT</button>
      </div>
      <div class="quote-bubble">“${escapeHtml(fighter.quote)}”</div>
      <div class="sel-hero">
        <div class="sel-kanji">${fighter.seal}</div>
        <div class="preview" style="--glow:${fighter.glow}">
          <div class="sel-ring"></div>
          <img src="${imgUrl}" alt="${fighter.name}">
          ${selPetHtml}
        </div>
        <div class="cinfo" data-arch="${fighter.archetype || 'balance'}">
          <div class="cinfo-badges">
            <span class="arch-tag" data-arch="${fighter.archetype || 'balance'}" style="--ac:${arch.color}">${arch.icon} ${arch.label}</span>
            <span class="elem-tag" style="background:${fighter.color}">${fighter.element}</span>
            <span class="hp-tag">${trueHp} HP</span>
            ${(() => { const m = getMasteryInfoForFighter(fighter.id); return m.xp > 0 ? `<span class="mastery-tag" style="--mc:${m.color}">${m.icon} ${m.label}</span>` : ''; })()}
          </div>
          <h3 style="color:${fighter.accent}">${fighter.name}</h3>
          <div class="ctitle">${fighter.title}${arch.desc ? ` • <span class="arch-role-note">${escapeHtml(arch.desc)}</span>` : ''}</div>
          <div class="stat-bars">
            <div class="sbar"><span>HP</span><i><b style="width:${st.hp}%;background:#22c55e"></b></i></div>
            <div class="sbar"><span>ATK</span><i><b style="width:${st.atk}%;background:#ef4444"></b></i></div>
            <div class="sbar"><span>SPD</span><i><b style="width:${st.spd}%;background:#38bdf8"></b></i></div>
          </div>
          <div class="movelist">
            <div class="mv passive"><b>${fighter.passiveIcon || '⭐'} ${fighter.passiveName} • PASSIVE</b><small>${fighter.passiveDesc}</small></div>
            <div class="mv skill"><b>${skMeta.icon} ${skMeta.short} • ${isBossMode ? 'RAID 50% SKILL' : '50% SKILL'}</b><small>${skMeta.desc}</small></div>
            <div class="mv super"><b>${fighter.superIcon} ${fighter.superName} • 100% SUPER</b><small>${fighter.superDesc}</small></div>
            ${fighter.awaken ? `<div class="mv awaken"><b>${fighter.awaken.badge.split(' ')[0]} ${fighter.awaken.name} • AWAKEN</b><small>${fighter.awaken.desc}</small></div>` : ''}
          </div>
        </div>
      </div>
      ${slotsHtml}
      <div class="arch-legend" aria-label="Fighter Attributes">
        <span class="al-chip" data-arch="attack">⚔️ ATTACK</span>
        <span class="al-chip" data-arch="defense">🛡️ DEFENSE</span>
        <span class="al-chip" data-arch="balance">⚖️ BALANCE</span>
        <span class="al-chip" data-arch="trick">🎲 TRICK</span>
      </div>
      <div class="arch-cycle-hint">⚔️ ATTACK &gt; 🎲 TRICK &gt; 🛡️ DEFENSE &gt; ⚔️ ATTACK • ⚖️ BALANCE: +10% ⚡</div>
      <div class="thumbs"></div>
      <button class="btn big readybtn ${p.ready ? 'ready' : ''}">${p.ready ? '✓ READY!' : (isRelay ? `LOCK IN TEAM (${teamSize}v${teamSize})` : 'LOCK IN FIGHTER')}</button>
    `;

    const input = el.querySelector('input');
    input.addEventListener('input', () => {
      p.name = input.value.toUpperCase() || `PLAYER ${sideIdx + 1}`;
    });

    onTap(el.querySelector('.kb-open-btn'), () => openKeyboard(sideIdx));

    if (isRelay) {
      el.querySelectorAll('.team-slot').forEach(slotBtn => {
        onTap(slotBtn, () => {
          QF.Audio.unlock();
          QF.Audio.blip();
          p.activeSlot = Number(slotBtn.dataset.slot) || 0;
          p.fighterId = p.team[p.activeSlot];
          renderSelectSide(sideIdx);
        });
      });
    }

    const activeIds = new Set();
    const skipOtherInBossSolo = isBossMode && QF.STATE.settings && QF.STATE.settings.playMode === 'solo';
    if (isRelay) {
      p.team.slice(0, teamSize).forEach((id, idx) => { if (idx !== activeSlot) activeIds.add(id); });
      if (!skipOtherInBossSolo) other.team.slice(0, teamSize).forEach(id => activeIds.add(id));
    } else if (!skipOtherInBossSolo) {
      activeIds.add(other.fighterId);
    }

    const thumbs = el.querySelector('.thumbs');
    QF.FIGHTERS.forEach(f => {
      const t = document.createElement('button');
      const isSelected = f.id === fighter.id;
      const isTaken = activeIds.has(f.id);
      const isLocked = !isFighterUnlocked(f);
      const archKey = f.archetype || 'balance';
      const fArch = (QF.ARCHETYPES && QF.ARCHETYPES[archKey]) || (QF.ARCHETYPES && QF.ARCHETYPES.balance) || { icon: '⚖️', label: 'BALANCE' };
      t.type = 'button';
      t.className = `thumb ${isSelected ? 'on' : ''} ${isTaken ? 'taken' : ''} ${isLocked ? 'locked' : ''}`;
      t.dataset.arch = archKey;
      t.innerHTML = `
        <span class="thumb-arch" title="${escapeAttr(fArch.label)}">${fArch.icon}</span>
        ${isLocked
          ? `<span class="thumb-lock" title="Unlock FREE in Shop → HEROES">🔒</span>`
          : (() => { const m = getMasteryInfoForFighter(f.id); return m.id !== 'none' ? `<span class="thumb-mastery" title="${escapeAttr(m.label + ' Mastery')}">${m.icon}</span>` : ''; })()}
        <span class="thumb-pic face-crop">${faceImgHtml(f)}</span>
        <span class="thumb-name">${escapeHtml(f.short)}</span>
      `;
      onTap(t, () => {
        QF.Audio.unlock();
        if (QF.Net && QF.Net.isOnline && QF.Net.isOnline() && sideIdx !== QF.getLocalSide()) return;
        if (isLocked) {
          QF.Audio.blip();
          showTipToast(`🔒 Unlock ${f.short} FREE in Shop → HEROES!`);
          openHeroUnlockShop(f.id);
          return;
        }
        if (p.ready) p.ready = false;
        if (isTaken && !isSelected) {
          QF.Audio.wrong();
          return;
        }
        if (isRelay) {
          p.team[activeSlot] = f.id;
          p.activeSlot = (activeSlot + 1) % teamSize;
          p.fighterId = p.team[p.activeSlot];
        } else {
          p.fighterId = f.id;
        }
        QF.Audio.select();
        if (QF.Stage3D) {
          const lbl = QF.Stage3D.setWorld(f.id);
          showStageToast(lbl);
        }
        renderSelectSide(0);
        renderSelectSide(1);
        if (QF.Net && QF.Net.isOnline && QF.Net.isOnline()) {
          if (QF.Net.isGuest && QF.Net.isGuest()) guestPickedInLobby = true;
          QF.Net.sendRelay({ ev: 'pick', side: sideIdx, player: QF.STATE.players[sideIdx] });
        }
      });
      thumbs.appendChild(t);
    });

    onTap(el.querySelector('.readybtn'), () => {
      QF.Audio.unlock();
      if (QF.Net && QF.Net.isOnline && QF.Net.isOnline() && sideIdx !== QF.getLocalSide()) return;
      p.name = (input.value || `TEAM ${sideIdx === 0 ? 'ALPHA' : 'BRAVO'}`).trim().toUpperCase();
      p.ready = !p.ready;
      QF.Audio.select();
      renderSelectSide(sideIdx);

      if (QF.STATE.settings.playMode === 'solo' && sideIdx === 0) {
        QF.STATE.players[1].ready = true;
        launchVSIntro();
        return;
      }
      if (QF.Net && QF.Net.isOnline && QF.Net.isOnline()) {
        if (QF.Net.isGuest && QF.Net.isGuest()) guestPickedInLobby = true;
        QF.Net.sendRelay({ ev: 'pick', side: sideIdx, player: QF.STATE.players[sideIdx] });
        if (QF.Net.isHost() && QF.STATE.players[0].ready && QF.STATE.players[1].ready) {
          QF.Net.sendRelay({ ev: 'vs_intro', p0: QF.STATE.players[0], p1: QF.STATE.players[1] });
          launchVSIntro();
        }
        return;
      }
      if (QF.STATE.players[0].ready && QF.STATE.players[1].ready) {
        launchVSIntro();
      }
    });
    updateSelectMatchup();
    renderRivalBar();
  }

  function renderRivalBar() {
    const bar = $('rivalBar');
    if (!bar) return;
    const isBoss = Boolean(QF.STATE.settings && QF.STATE.settings.bossMode && Array.isArray(QF.BOSSES));
    const pm = (QF.STATE.settings && QF.STATE.settings.playMode) || '2p';
    if (isBoss) {
      const b = QF.BOSSES[QF.STATE.settings.bossIndex] || QF.BOSSES[0];
      const hp = pm === 'solo' ? b.soloHp : b.coopHp;
      const rightInfo = pm === 'online'
        ? `<span class="rb-room">CO-OP ROOM ${escapeHtml(QF.Net.getRoomCode() || '----')}</span><span class="rb-status ${QF.STATE.players[1 - (QF.getLocalSide ? QF.getLocalSide() : 0)].ready ? 'ok' : ''}">${QF.STATE.players[1 - (QF.getLocalSide ? QF.getLocalSide() : 0)].ready ? '✓ PARTNER READY' : 'PARTNER PICKING...'}</span>`
        : `<span class="rb-mu weak">👹 BOSS ${hp} HP</span>`;
      bar.innerHTML = `
        <span class="rb-pic boss-rb-pic"><img src="${QF.Characters.getThumbUrl(b.sprite)}" onerror="this.onerror=null;this.src='${b.sprite}'" decoding="async" alt="${escapeAttr(b.name)}" style="width:100%;height:100%;object-fit:contain"></span>
        <span class="rb-info"><b>RAID BOSS: ${escapeHtml(b.name)}</b><small>${escapeHtml(b.subject)} • CO-OP READY</small></span>
        <span class="rb-right">${rightInfo}</span>
      `;
      return;
    }
    const localSide = QF.getLocalSide ? QF.getLocalSide() : 0;
    const rivalSide = 1 - localSide;
    const rPlayer = QF.STATE.players[rivalSide];
    const lPlayer = QF.STATE.players[localSide];
    const ts = QF.getTeamSize ? QF.getTeamSize(QF.STATE.settings) : 1;
    const rfId = ts > 1 ? (rPlayer.team[0] || rPlayer.fighterId) : rPlayer.fighterId;
    const lfId = ts > 1 ? (lPlayer.team[lPlayer.activeSlot || 0] || lPlayer.fighterId) : lPlayer.fighterId;
    const rf = QF.FIGHTERS.find(x => x.id === rfId) || QF.FIGHTERS[1];
    const lf = QF.FIGHTERS.find(x => x.id === lfId) || QF.FIGHTERS[0];
    const arch = QF.ARCHETYPES[rf.archetype] || QF.ARCHETYPES.balance;
    const mu = QF.getAttributeMatchup ? QF.getAttributeMatchup(lf.archetype, rf.archetype) : { relation: 'neutral' };
    const muTag = mu.relation === 'adv'
      ? '<span class="rb-mu adv">▲ YOU +20% DMG</span>'
      : mu.relation === 'weak'
        ? '<span class="rb-mu weak">▼ RIVAL +20% DMG</span>'
        : mu.relation === 'steady'
          ? '<span class="rb-mu steady">⚖️ YOU +10% ⚡</span>'
          : '<span class="rb-mu">⚖️ EVEN</span>';
    const rightCtrl = pm === 'online'
      ? `<span class="rb-room">ROOM ${escapeHtml(QF.Net.getRoomCode() || '----')}</span><span class="rb-status ${rPlayer.ready ? 'ok' : ''}">${rPlayer.ready ? '✓ READY' : 'PICKING...'}</span>`
      : pm === 'solo'
        ? `<button type="button" id="rerollRivalBtn" class="btn small alt">🎲 RIVAL</button>`
        : `<span class="rb-status">${escapeHtml(rPlayer.name)}</span>`;
    bar.innerHTML = `
      <span class="rb-pic face-crop">${faceImgHtml(rf)}</span>
      <span class="rb-info"><b>RIVAL: ${escapeHtml(rPlayer.name)}</b><small>${escapeHtml(rf.short)} • ${arch.icon} ${arch.label}</small></span>
      ${muTag}
      <span class="rb-right">${rightCtrl}</span>
    `;
    const rBtn = $('rerollRivalBtn');
    if (rBtn) {
      onTap(rBtn, () => {
        QF.Audio.unlock();
        QF.Audio.blip();
        randomizeSideRoster(1);
        renderSelectScreen();
      });
    }
  }

  function updateSelectMatchup() {
    const el = $('selMatchup');
    if (!el || !QF.getAttributeMatchup) return;
    if (QF.STATE.settings && QF.STATE.settings.bossMode && Array.isArray(QF.BOSSES)) {
      const b = QF.BOSSES[QF.STATE.settings.bossIndex] || QF.BOSSES[0];
      el.dataset.arch = 'neutral';
      el.textContent = `🤝 CO-OP vs ${b.icon} ${b.short}`;
      return;
    }
    const ts = QF.getTeamSize ? QF.getTeamSize(QF.STATE.settings) : 1;
    const p0 = QF.STATE.players[0];
    const p1 = QF.STATE.players[1];
    const id0 = ts > 1 ? (p0.team[p0.activeSlot || 0] || p0.fighterId) : p0.fighterId;
    const id1 = ts > 1 ? (p1.team[p1.activeSlot || 0] || p1.fighterId) : p1.fighterId;
    const f0 = QF.FIGHTERS.find(f => f.id === id0) || QF.FIGHTERS[0];
    const f1 = QF.FIGHTERS.find(f => f.id === id1) || QF.FIGHTERS[1];
    const m0 = QF.getAttributeMatchup(f0.archetype, f1.archetype);
    const a0 = QF.ARCHETYPES[f0.archetype] || QF.ARCHETYPES.balance;
    const a1 = QF.ARCHETYPES[f1.archetype] || QF.ARCHETYPES.balance;
    if (m0.relation === 'adv') {
      el.dataset.arch = f0.archetype;
      el.textContent = `← ${a0.icon} P1 +20% DMG`;
    } else if (m0.relation === 'weak') {
      el.dataset.arch = f1.archetype;
      el.textContent = `P2 +20% DMG ${a1.icon} →`;
    } else if (f0.archetype === 'balance' && f1.archetype !== 'balance') {
      el.dataset.arch = 'balance';
      el.textContent = `← ⚖️ P1 +10% ⚡`;
    } else if (f1.archetype === 'balance' && f0.archetype !== 'balance') {
      el.dataset.arch = 'balance';
      el.textContent = `P2 +10% ⚡ ⚖️ →`;
    } else {
      el.dataset.arch = 'neutral';
      el.textContent = `⚖️ EVEN MATCHUP`;
    }
  }

  function renderSelectScreen() {
    renderSelectSide(0);
    renderSelectSide(1);
  }

  function enterBattleNow() {
    clearTimeout(vsTimeout);
    if (QF.STATE.screen !== 'vsScreen') return;
    if (QF.Net && QF.Net.isGuest && QF.Net.isGuest()) return;
    showScreen('battle');
    if (pendingStoryLaunch) {
      pendingStoryLaunch = false;
      startNewStoryExpedition(activeStoryChapter, { quickBoss: Boolean(storyQuickRematch) });
      return;
    }
    QF.Battle.startMatch();
  }

  let vnTypingTimer = null;
  let cutinHideTimer = null;

  function stopVnTyping() {
    if (vnTypingTimer) {
      clearInterval(vnTypingTimer);
      vnTypingTimer = null;
    }
  }

  function hideStoryBattleCutin() {
    if (cutinHideTimer) {
      clearTimeout(cutinHideTimer);
      cutinHideTimer = null;
    }
    const el = $('storyBattleCutin');
    if (el) {
      el.classList.remove('show');
      el.innerHTML = '';
    }
  }

  function showStoryBattleCutin(bossDef, chapterNum) {
    const el = $('storyBattleCutin');
    if (!el || !bossDef || bossDef.isMinion) return;
    const chapters = Array.isArray(QF.STORY_CHAPTERS) ? QF.STORY_CHAPTERS : [];
    const ch = chapters.find(c => (chapterNum ? c.chapter === chapterNum : c.bossId === bossDef.id)) || chapters[0];
    const p2 = ch && ch.phase2Cutin;
    if (!p2) return;
    const heroF = getActiveHeroFighter();
    const speaker = formatStorySpeaker(p2.speaker || bossDef.short, heroF);
    const allySpeaker = formatStorySpeaker(p2.allySpeaker || 'MR. RENE', heroF);
    const bossSrc = bossDef.sprites?.attack || bossDef.sprite;
    const allySrc = resolveStoryActorSprite(p2.allyActor || 'mrrene', 'skill', ch, bossDef);

    if (cutinHideTimer) clearTimeout(cutinHideTimer);
    el.style.setProperty('--cc', bossDef.color || '#ef4444');
    el.innerHTML = `
      <div class="sbc-card">
        <div class="sbc-portrait boss">
          <img src="${escapeAttr(bossSrc)}" onerror="this.onerror=null;this.src='${escapeAttr(bossDef.sprite)}'" alt="${escapeAttr(speaker)}">
        </div>
        <div class="sbc-mid">
          <div class="sbc-tag">${escapeHtml(p2.title || 'PHASE 2 PLOT TWIST')}</div>
          <div class="sbc-line"><b>${escapeHtml(speaker)}:</b> "${escapeHtml(formatStoryLine(p2.line, ch))}"</div>
          <div class="sbc-ally"><b>${escapeHtml(allySpeaker)}:</b> ${escapeHtml(formatStoryLine(p2.allyLine, ch))}</div>
        </div>
        <div class="sbc-portrait ally">
          <img src="${escapeAttr(allySrc)}" onerror="this.style.display='none'" alt="${escapeAttr(allySpeaker)}">
        </div>
      </div>
    `;
    el.classList.add('show');
    cutinHideTimer = setTimeout(() => {
      el.classList.remove('show');
    }, 3900);
  }

  function getActiveHeroFighter() {
    const fid = (QF.STATE && QF.STATE.players && QF.STATE.players[0] && QF.STATE.players[0].fighterId) || 'brucelee';
    return (Array.isArray(QF.FIGHTERS) && QF.FIGHTERS.find(f => f.id === fid)) || (Array.isArray(QF.FIGHTERS) && QF.FIGHTERS[0]) || { id: 'brucelee', name: 'BRUCE LEE', short: 'BRUCE' };
  }

  function formatStorySpeaker(rawSpeaker, heroF) {
    const hero = heroF || getActiveHeroFighter();
    return String(rawSpeaker || 'FIGHTER').replace(/\{HERO\}/g, (hero.name || hero.short || 'HERO').toUpperCase());
  }

  function formatStoryLine(rawLine, ch) {
    const hero = getActiveHeroFighter();
    const lines = (QF.STORY_HERO_LINES && (QF.STORY_HERO_LINES[hero.id] || QF.STORY_HERO_LINES.default)) || { rally: 'Stand strong!', preBoss: 'Ready!', victory: 'We did it!' };
    return String(rawLine || '')
      .replace(/\{HERO_RALLY\}/g, lines.rally || '')
      .replace(/\{HERO_PREBOSS\}/g, lines.preBoss || '')
      .replace(/\{HERO_VICTORY\}/g, lines.victory || '')
      .replace(/\{HERO\}/g, hero.short || hero.name || 'Fighter')
      .replace(/\{CHAPTER\}/g, ch ? String(ch.chapter) : '1');
  }

  function resolveStoryActorSprite(actorKey, pose, ch, bossDef) {
    const p = pose || 'idle';
    if (actorKey === 'hero') {
      const hero = getActiveHeroFighter();
      return `assets/characters/${hero.id}_${p}.webp`;
    }
    if (actorKey === 'mrrene' || actorKey === 'mrbryan') {
      return `assets/characters/${actorKey}_${p}.webp`;
    }
    if (actorKey === 'minion' && ch && ch.minion) {
      return (ch.minion.sprites && ch.minion.sprites[p]) || ch.minion.sprite;
    }
    if (actorKey === 'boss' && bossDef) {
      return (bossDef.sprites && bossDef.sprites[p]) || bossDef.sprite;
    }
    const cameoBoss = Array.isArray(QF.BOSSES) ? QF.BOSSES.find(b => b && b.id === actorKey) : null;
    if (cameoBoss) {
      return (cameoBoss.sprites && cameoBoss.sprites[p]) || cameoBoss.sprite;
    }
    return bossDef ? bossDef.sprite : 'assets/characters/mrrene_idle.webp';
  }

  function resolveStoryActorFallback(actorKey, bossDef, ch) {
    if (actorKey === 'hero') return `assets/characters/${getActiveHeroFighter().id}_idle.webp`;
    if (actorKey === 'mrrene' || actorKey === 'mrbryan') return `assets/characters/${actorKey}_idle.webp`;
    if (actorKey === 'minion' && ch && ch.minion) return ch.minion.sprite;
    const cameoBoss = Array.isArray(QF.BOSSES) ? QF.BOSSES.find(b => b && b.id === actorKey) : null;
    if (cameoBoss) return cameoBoss.sprite;
    return bossDef ? bossDef.sprite : 'assets/characters/mrrene_idle.webp';
  }

  function setStoryModalMode(vnTheater) {
    const card = document.querySelector('#storyRunModal .story-run-card');
    if (card) card.classList.toggle('vn-theater-mode', Boolean(vnTheater));
    const metaEl = $('storyRunMeta');
    if (metaEl) metaEl.style.display = activeStoryRun ? 'flex' : 'none';
  }

  function playStoryVN(opts) {
    const ov = $('storyRunModal');
    const head = $('storyRunHead');
    const body = $('storyRunBody');
    const ch = opts.chapter || getStoryChapterDef(activeStoryRun ? activeStoryRun.chapterNum : 1);
    const bossDef = (QF.BOSSES && QF.BOSSES[ch.bossIndex]) || QF.BOSSES[0];
    const beats = Array.isArray(opts.beats) && opts.beats.length ? opts.beats : [];
    if (!ov || !body || !beats.length) {
      if (opts.onDone) opts.onDone();
      return;
    }
    if (head) head.textContent = opts.headerTitle || `📖 ${ch.actLabel}: ${ch.title}`;
    setStoryModalMode(true);
    renderStoryRunMetaBar();

    const heroF = getActiveHeroFighter();
    const bgUrl = `assets/worlds/world_${ch.worldId}.webp`;
    let idx = 0;
    let isTyping = false;
    let leftActorState = { actor: 'mrrene', pose: 'idle', color: '#38bdf8' };
    let rightActorState = { actor: 'boss', pose: 'idle', color: bossDef.color || '#ef4444' };

    body.innerHTML = `
      <div class="vn-stage" id="storyVnStage" style="background-image:url('${escapeAttr(bgUrl)}')">
        <div class="vn-scrim" aria-hidden="true"></div>
        <div class="vn-topbar">
          <span class="vn-loc">📍 ${escapeHtml(ch.locationTag || ch.subtitle)}</span>
          <button type="button" id="storyVnSkipBtn" class="btn small alt vn-skip-btn">SKIP ⏭</button>
        </div>
        <div class="vn-actors">
          <div class="vn-actor left" id="storyVnLeft">
            <img id="storyVnLeftImg" alt="">
          </div>
          <div class="vn-actor right" id="storyVnRight">
            <img id="storyVnRightImg" alt="">
          </div>
        </div>
        <div class="vn-textbox" id="storyVnBox">
          <div class="vn-box-top">
            <span class="vn-nameplate" id="storyVnName">SPEAKER</span>
            <span class="vn-counter" id="storyVnCount">1 / ${beats.length}</span>
          </div>
          <p class="vn-line" id="storyVnLine"></p>
          <div class="vn-box-foot">
            <span class="vn-hint" id="storyVnHint">Tap dialogue to continue</span>
            <button type="button" class="btn small vn-next-btn" id="storyVnNextBtn">NEXT ▸</button>
          </div>
        </div>
      </div>
    `;

    const stageEl = $('storyVnStage');
    const leftEl = $('storyVnLeft');
    const rightEl = $('storyVnRight');
    const leftImg = $('storyVnLeftImg');
    const rightImg = $('storyVnRightImg');
    const nameEl = $('storyVnName');
    const countEl = $('storyVnCount');
    const lineEl = $('storyVnLine');
    const hintEl = $('storyVnHint');
    const nextBtn = $('storyVnNextBtn');
    const skipBtn = $('storyVnSkipBtn');
    let fullText = '';

    const updateActorSlot = (slotEl, imgEl, st, activeSide, beatSide) => {
      if (!slotEl || !imgEl) return;
      const src = resolveStoryActorSprite(st.actor, st.pose, ch, bossDef);
      const fb = resolveStoryActorFallback(st.actor, bossDef, ch);
      if (imgEl.dataset.src !== src) {
        imgEl.dataset.src = src;
        imgEl.onerror = () => { imgEl.onerror = null; imgEl.src = fb; };
        imgEl.src = src;
      }
      slotEl.style.setProperty('--vc', st.color || '#38bdf8');
      slotEl.classList.toggle('speaking', activeSide === beatSide);
      slotEl.classList.toggle('dimmed', activeSide !== beatSide);
    };

    const finishBeatTyping = () => {
      stopVnTyping();
      isTyping = false;
      if (lineEl) lineEl.textContent = fullText;
      if (hintEl) hintEl.textContent = idx >= beats.length - 1 ? 'Ready for action' : 'Tap to continue ▾';
    };

    const renderBeat = (i) => {
      stopVnTyping();
      const b = beats[i] || beats[0];
      const beatSide = b.side === 'right' ? 'right' : 'left';
      if (beatSide === 'left') {
        leftActorState = { actor: b.actor || 'mrrene', pose: b.pose || 'idle', color: b.color || '#38bdf8' };
      } else {
        rightActorState = { actor: b.actor || 'boss', pose: b.pose || 'idle', color: b.color || bossDef.color };
      }
      updateActorSlot(leftEl, leftImg, leftActorState, beatSide, 'left');
      updateActorSlot(rightEl, rightImg, rightActorState, beatSide, 'right');

      if (stageEl) {
        stageEl.classList.remove('vn-shake', 'vn-flash');
        void stageEl.offsetWidth;
        if (b.fx === 'shake') stageEl.classList.add('vn-shake');
        if (b.fx === 'flash') stageEl.classList.add('vn-flash');
      }

      if (nameEl) {
        nameEl.textContent = formatStorySpeaker(b.speaker, heroF);
        nameEl.style.setProperty('--nc', b.color || '#38bdf8');
      }
      if (countEl) countEl.textContent = `${i + 1} / ${beats.length}`;
      const isLast = i >= beats.length - 1;
      if (nextBtn) {
        nextBtn.textContent = isLast ? (opts.ctaLabel || 'CONTINUE →') : 'NEXT ▸';
        nextBtn.classList.toggle('cta-final', isLast);
      }
      fullText = formatStoryLine(b.line, ch);
      if (lineEl) lineEl.textContent = '';
      if (hintEl) hintEl.textContent = 'Reading...';
      isTyping = true;
      let pos = 0;
      vnTypingTimer = setInterval(() => {
        pos += 2;
        if (pos >= fullText.length) {
          finishBeatTyping();
        } else if (lineEl) {
          lineEl.textContent = fullText.slice(0, pos);
        }
      }, 18);
    };

    const advanceOrFinish = () => {
      if (isTyping) {
        QF.Audio.blip();
        finishBeatTyping();
        return;
      }
      if (idx < beats.length - 1) {
        QF.Audio.blip();
        idx += 1;
        renderBeat(idx);
      } else {
        stopVnTyping();
        QF.Audio.select();
        if (opts.onDone) opts.onDone();
      }
    };

    if (nextBtn) {
      onTap(nextBtn, (e) => {
        e.stopPropagation();
        advanceOrFinish();
      });
    }
    if ($('storyVnBox')) {
      onTap($('storyVnBox'), () => advanceOrFinish());
    }
    if (skipBtn) {
      onTap(skipBtn, (e) => {
        e.stopPropagation();
        stopVnTyping();
        QF.Audio.select();
        if (opts.onDone) opts.onDone();
      });
    }

    renderBeat(0);
    ov.classList.add('show');
  }

  function getStoryChapterDef(chNum) {
    const list = Array.isArray(QF.STORY_CHAPTERS) ? QF.STORY_CHAPTERS : [];
    return list.find(c => c.chapter === chNum) || list[0] || null;
  }

  function draftStoryRelics(count = 3, onlyRarePlus = false) {
    const pool = (QF.STORY_RELICS || []).filter(r => {
      const owned = activeStoryRun && Array.isArray(activeStoryRun.relics) && activeStoryRun.relics.includes(r.id);
      if (owned) return false;
      if (onlyRarePlus) return r.rarity === 'RARE' || r.rarity === 'MYTHIC';
      return true;
    });
    const arr = pool.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.slice(0, count);
  }

  function buildStoryBattleOpts(nodeType) {
    const run = activeStoryRun;
    const ch = getStoryChapterDef(run ? run.chapterNum : 1);
    const bossDef = (QF.BOSSES && QF.BOSSES[ch.bossIndex]) || (QF.BOSSES && QF.BOSSES[0]);
    const isMinion = nodeType === 'minion' || nodeType === 'elite';
    const isElite = nodeType === 'elite';
    const enemyDef = isMinion
      ? { ...ch.minion, worldId: ch.worldId }
      : { ...bossDef, worldId: ch.worldId };
    return {
      chapterNum: ch.chapter,
      worldId: ch.worldId,
      nodeIndex: nodeType === 'minion' ? 1 : (nodeType === 'elite' ? 2 : 3),
      isMinion,
      isElite,
      isSolo: run ? Boolean(run.isSolo) : (QF.STATE.settings.playMode === 'solo'),
      enemyDef,
      startHp: (run && run.hp > 0) ? run.hp : 0,
      maxHpBonus: run ? (run.maxHpBonus || 0) : 0,
      startMeter: run ? (run.startMeter || 0) : 0,
      churchillRelicUsed: run ? Boolean(run.churchillRelicUsed) : false,
      relics: run && Array.isArray(run.relics) ? run.relics.slice() : [],
      turningPointChoice: run ? (run.turningPointChoice || '') : '',
      turningPointMods: (run && run.turningPointMods && typeof run.turningPointMods === 'object') ? { ...run.turningPointMods } : {}
    };
  }

  function renderStoryRunMetaBar() {
    const metaEl = $('storyRunMeta');
    if (!metaEl || !activeStoryRun) return;
    const ch = getStoryChapterDef(activeStoryRun.chapterNum);
    const hp = Math.round(activeStoryRun.hp || QF.STATE.settings.hp || 100);
    const maxHp = Math.round(activeStoryRun.maxHp || QF.STATE.settings.hp || 100);
    const relics = (activeStoryRun.relics || []).map(rid => (QF.STORY_RELICS || []).find(r => r.id === rid)).filter(Boolean);
    metaEl.innerHTML = `
      <span><b>${escapeHtml(ch ? ch.actLabel : 'STORY')}</b> • ${escapeHtml(ch ? ch.title : '')}</span>
      <span class="srm-hp">❤️ ${hp} / ${maxHp} HP</span>
      <div class="srm-relics">
        ${relics.length ? relics.map(r => `<span class="srm-rpill" style="--rc:${r.color}" title="${escapeAttr(r.desc)}">${r.icon} ${escapeHtml(r.name)}</span>`).join('') : '<span style="color:#94a3b8">No relics yet</span>'}
      </div>
    `;
  }

  function startNewStoryExpedition(chNum, opts = {}) {
    const ch = getStoryChapterDef(chNum);
    if (!ch) { QF.Battle.startMatch(); return; }
    const baseHp = Math.round((QF.STATE.settings.hp || 100) * ((QF.FIGHTERS.find(f => f.id === QF.STATE.players[0].fighterId) || { hpMult: 1 }).hpMult || 1));
    activeStoryRun = {
      active: true,
      chapterNum: ch.chapter,
      nodeIndex: opts.quickBoss ? 3 : 1,
      isSolo: QF.STATE.settings.playMode === 'solo',
      hp: baseHp,
      maxHp: baseHp,
      maxHpBonus: 0,
      startMeter: 0,
      churchillRelicUsed: false,
      relics: [],
      turningPointDone: false,
      turningPointChoice: '',
      turningPointMods: {}
    };
    if (QF.Stage3D) QF.Stage3D.setWorld(ch.worldId);
    if (opts.quickBoss) {
      const quickRelic = draftStoryRelics(1, false)[0];
      if (quickRelic) activeStoryRun.relics.push(quickRelic.id);
      renderStoryPreBossStage();
      return;
    }
    openStoryIntroModal(ch);
  }

  function openStoryIntroModal(ch) {
    const ov = $('storyRunModal');
    if (!ov || !ch) {
      QF.Battle.startMatch({ storyRun: buildStoryBattleOpts('minion') });
      return;
    }
    playStoryVN({
      chapter: ch,
      headerTitle: `📖 ${ch.actLabel}: ${ch.title}`,
      beats: ch.introDialog,
      ctaLabel: `⚔️ BATTLE NODE 1: ${ch.minion.short} →`,
      onDone: () => {
        ov.classList.remove('show');
        showScreen('battle');
        QF.Battle.startMatch({ storyRun: buildStoryBattleOpts('minion') });
      }
    });
  }

  function renderStoryTurningPointStage(ch, bossDef) {
    const ov = $('storyRunModal');
    const body = $('storyRunBody');
    const tp = ch && ch.turningPoint;
    if (!ov || !body || !tp || !activeStoryRun) {
      renderStoryPreBossStage();
      return;
    }
    if ($('storyRunHead')) $('storyRunHead').textContent = `${tp.badge || '⚡ TURNING POINT'} — ${ch.actLabel}`;
    setStoryModalMode(false);
    renderStoryRunMetaBar();
    const bgUrl = `assets/worlds/world_${ch.worldId}.webp`;
    const choices = Array.isArray(tp.choices) ? tp.choices : [];
    body.innerHTML = `
      <div class="tp-stage" style="background-image:url('${escapeAttr(bgUrl)}')">
        <div class="ses-scrim" aria-hidden="true"></div>
        <div class="tp-head-card" style="--sc:${escapeAttr(ch.color || '#facc15')}">
          <span class="tp-badge">${escapeHtml(tp.badge || '⚡ STORY TURNING POINT')}</span>
          <h3>${escapeHtml(tp.title || 'DECISIVE CROSSROADS')}</h3>
          <p>${escapeHtml(formatStoryLine(tp.prompt || '', ch))}</p>
        </div>
        <div class="tp-choices" id="storyTpChoices">
          ${choices.map((c, idx) => `
            <button type="button" class="tp-card" data-tpc="${idx}">
              <span class="tp-card-ico">${escapeHtml(c.icon || '⚡')}</span>
              <b>${escapeHtml(c.label)}</b>
              <small>${escapeHtml(c.sub)}</small>
            </button>
          `).join('')}
        </div>
      </div>
    `;
    ov.classList.add('show');
    body.querySelectorAll('.tp-card[data-tpc]').forEach(btn => {
      onTap(btn, () => {
        const idx = Number(btn.dataset.tpc) || 0;
        const choice = choices[idx] || choices[0];
        if (!choice || !activeStoryRun) return;
        QF.Audio.select();
        activeStoryRun.turningPointDone = true;
        activeStoryRun.turningPointChoice = choice.id || '';
        const mods = (choice.mods && typeof choice.mods === 'object') ? choice.mods : {};
        activeStoryRun.turningPointMods = { ...mods };
        if (Number(mods.bonusMaxHp) > 0) {
          activeStoryRun.maxHpBonus = (activeStoryRun.maxHpBonus || 0) + Number(mods.bonusMaxHp);
          activeStoryRun.maxHp = (activeStoryRun.maxHp || 100) + Number(mods.bonusMaxHp);
          activeStoryRun.hp = Math.min(activeStoryRun.maxHp, (activeStoryRun.hp || 100) + Number(mods.bonusMaxHp));
        }
        if (Number(mods.healPct) > 0) {
          const healAmt = Math.max(10, Math.round((activeStoryRun.maxHp || 100) * Number(mods.healPct)));
          activeStoryRun.hp = Math.min(activeStoryRun.maxHp || 100, (activeStoryRun.hp || 50) + healAmt);
        }
        if (Number(mods.hpDelta) !== 0 && Number.isFinite(mods.hpDelta)) {
          activeStoryRun.hp = Math.max(12, Math.min(activeStoryRun.maxHp || 100, (activeStoryRun.hp || 50) + Number(mods.hpDelta)));
        }
        if (Number(mods.startMeter) > 0) {
          activeStoryRun.startMeter = Math.min(100, Math.max(activeStoryRun.startMeter || 0, Number(mods.startMeter)));
        }
        if (mods.bonusRelicRare) {
          const rarePick = draftStoryRelics(1, true)[0];
          if (rarePick && !activeStoryRun.relics.includes(rarePick.id)) {
            activeStoryRun.relics.push(rarePick.id);
          }
        }
        renderStoryRunMetaBar();
        if (Array.isArray(choice.reactionDialog) && choice.reactionDialog.length) {
          playStoryVN({
            chapter: ch,
            headerTitle: `⚡ TURNING POINT — ${tp.title || ch.title}`,
            beats: choice.reactionDialog,
            ctaLabel: `👹 FACE ${bossDef.short} →`,
            onDone: () => renderStoryPreBossStage()
          });
        } else {
          renderStoryPreBossStage();
        }
      });
    });
  }

  function renderStoryPreBossStage() {
    const ov = $('storyRunModal');
    if (!ov || !activeStoryRun) return;
    const ch = getStoryChapterDef(activeStoryRun.chapterNum);
    const bossDef = (QF.BOSSES && QF.BOSSES[ch.bossIndex]) || QF.BOSSES[0];
    if (ch && ch.turningPoint && !activeStoryRun.turningPointDone) {
      renderStoryTurningPointStage(ch, bossDef);
      return;
    }
    const beats = Array.isArray(ch.preBossDialog) && ch.preBossDialog.length
      ? ch.preBossDialog
      : [{ speaker: bossDef.name, side: 'right', actor: 'boss', pose: 'attack', color: bossDef.color, fx: 'shake', line: (bossDef.quotes && bossDef.quotes[0]) || 'Face me!' }];
    playStoryVN({
      chapter: ch,
      headerTitle: `👹 ${ch.actLabel} FINALE — CONFRONTATION`,
      beats,
      ctaLabel: `👹 CHALLENGE ${bossDef.short} →`,
      onDone: () => {
        ov.classList.remove('show');
        showScreen('battle');
        QF.Battle.startMatch({ storyRun: buildStoryBattleOpts('boss') });
      }
    });
  }

  function openCampfireMysteryStage() {
    const ov = $('storyRunModal');
    const body = $('storyRunBody');
    if (!ov || !body || !activeStoryRun) return;
    const ch = getStoryChapterDef(activeStoryRun.chapterNum);
    const bossDef = (QF.BOSSES && QF.BOSSES[ch.bossIndex]) || QF.BOSSES[0];
    const evList = Array.isArray(ch.events) && ch.events.length ? ch.events : null;
    const ev = evList
      ? (activeStoryRun.eventDef || (activeStoryRun.eventDef = evList[Math.floor(Math.random() * evList.length)]))
      : {
          title: (ch.event && ch.event.title) || 'MYSTERY CAMPFIRE',
          badge: 'STORY ENCOUNTER',
          speaker: 'MR. BRYAN',
          actor: 'mrbryan',
          pose: 'idle',
          color: '#f472b6',
          sceneText: (ch.event && ch.event.desc) || 'Rest before the Chapter Boss.',
          gambleChoice: { label: (ch.event && ch.event.bargainTitle) || 'Mystery Bargain', sub: (ch.event && ch.event.bargainDesc) || 'Trade -12 HP for a RARE Relic!', hpDelta: (ch.event && ch.event.bargainHpDelta) || -12, startMeter: (ch.event && ch.event.bargainStartMeter) || 45, outcomeSpeaker: 'MR. RENE', outcomeActor: 'mrrene', outcomeLine: 'A risky bargain paid off—head into battle charged up!' },
          restChoice: { label: 'Rest by the Fire', sub: 'Recover +45% HP & +10 Max HP', healPct: 0.45, bonusMaxHp: 10, outcomeSpeaker: 'MR. BRYAN', outcomeActor: 'mrbryan', outcomeLine: 'Nice quick breather. Ready for the Boss!' }
        };
    if ($('storyRunHead')) $('storyRunHead').textContent = `⛺ NODE 2 — ${ev.title}`;
    setStoryModalMode(false);
    renderStoryRunMetaBar();

    const healAmt = Math.max(18, Math.round((activeStoryRun.maxHp || 100) * ((ev.restChoice && ev.restChoice.healPct) || 0.45)));
    const bgUrl = `assets/worlds/world_${ch.worldId}.webp`;
    const speakerSrc = resolveStoryActorSprite(ev.actor || 'mrbryan', ev.pose || 'idle', ch, bossDef);
    const speakerFb = resolveStoryActorFallback(ev.actor || 'mrbryan', bossDef, ch);
    const heroF = getActiveHeroFighter();

    const showOutcome = (speakerRaw, actorKey, outcomeLine, badgeTxt, colorHex) => {
      renderStoryRunMetaBar();
      const outSrc = resolveStoryActorSprite(actorKey || ev.actor, 'skill', ch, bossDef);
      const outFb = resolveStoryActorFallback(actorKey || ev.actor, bossDef, ch);
      body.innerHTML = `
        <div class="story-event-stage" style="background-image:url('${escapeAttr(bgUrl)}')">
          <div class="ses-scrim" aria-hidden="true"></div>
          <div class="ses-top">
            <img class="ses-portrait" src="${escapeAttr(outSrc)}" onerror="this.onerror=null;this.src='${escapeAttr(outFb)}'" alt="">
            <div class="ses-scene-card">
              <span class="ses-badge" style="color:${colorHex || '#4ade80'}">${escapeHtml(badgeTxt)}</span>
              <h3>${escapeHtml(formatStorySpeaker(speakerRaw, heroF))}</h3>
              <p>${escapeHtml(formatStoryLine(outcomeLine, ch))}</p>
            </div>
          </div>
          <div class="sd-foot" style="position:relative;z-index:2">
            <button type="button" id="storyEventContinueBtn" class="btn big">👹 PROCEED TO CHAPTER BOSS →</button>
          </div>
        </div>
      `;
      onTap($('storyEventContinueBtn'), () => {
        QF.Audio.select();
        activeStoryRun.nodeIndex = 3;
        renderStoryPreBossStage();
      });
    };

    const gChoice = ev.gambleChoice || {};
    const rChoice = ev.riddleChoice || null;
    const restC = ev.restChoice || {};

    body.innerHTML = `
      <div class="story-event-stage" style="background-image:url('${escapeAttr(bgUrl)}')">
        <div class="ses-scrim" aria-hidden="true"></div>
        <div class="ses-top">
          <img class="ses-portrait" src="${escapeAttr(speakerSrc)}" onerror="this.onerror=null;this.src='${escapeAttr(speakerFb)}'" alt="${escapeAttr(ev.speaker || '')}">
          <div class="ses-scene-card">
            <span class="ses-badge">${escapeHtml(ev.badge || 'MYSTERY ENCOUNTER')}</span>
            <h3>${escapeHtml(ev.title)}</h3>
            <p>${escapeHtml(formatStoryLine(ev.sceneText || '', ch))}</p>
          </div>
        </div>
        <div class="camp-choices-grid" id="storyEventChoices" style="position:relative;z-index:2">
          <button type="button" class="branch-card elite" id="campBargainBtn">
            <b>✨ ${escapeHtml(gChoice.label || 'Take the Risk')}</b>
            <small>${escapeHtml(gChoice.sub || 'Trade HP for a RARE Relic + ⚡ Chakra!')}</small>
          </button>
          ${rChoice ? `
            <button type="button" class="branch-card riddle" id="campRiddleBtn">
              <b>🧩 ${escapeHtml(rChoice.label)}</b>
              <small>${escapeHtml(rChoice.sub)}</small>
            </button>
          ` : ''}
          <button type="button" class="branch-card camp" id="campRestBtn">
            <b>⛺ ${escapeHtml(restC.label || 'Rest & Recover')}</b>
            <small>${escapeHtml(restC.sub || `Recover +${healAmt} HP before the Boss!`)}</small>
          </button>
        </div>
      </div>
    `;

    onTap($('campBargainBtn'), () => {
      QF.Audio.select();
      activeStoryRun.hp = Math.max(12, (activeStoryRun.hp || 50) + (gChoice.hpDelta || -12));
      activeStoryRun.startMeter = Math.max(activeStoryRun.startMeter || 0, gChoice.startMeter || 45);
      const rarePick = draftStoryRelics(1, true);
      if (rarePick[0]) activeStoryRun.relics.push(rarePick[0].id);
      const rTxt = rarePick[0] ? ` (+ Relic: ${rarePick[0].icon} ${rarePick[0].name})` : '';
      showOutcome(gChoice.outcomeSpeaker || 'MR. RENE', gChoice.outcomeActor || 'mrrene', `${gChoice.outcomeLine || 'Power surges through you!'}${rTxt}`, '⚡ HIGH-STAKES BARGAIN', '#fbbf24');
    });

    onTap($('campRestBtn'), () => {
      QF.Audio.select();
      const bonusMax = restC.bonusMaxHp || 10;
      activeStoryRun.maxHpBonus = (activeStoryRun.maxHpBonus || 0) + bonusMax;
      activeStoryRun.maxHp = (activeStoryRun.maxHp || 100) + bonusMax;
      activeStoryRun.hp = Math.min(activeStoryRun.maxHp, (activeStoryRun.hp || 50) + healAmt);
      showOutcome(restC.outcomeSpeaker || 'MR. BRYAN', restC.outcomeActor || 'mrbryan', restC.outcomeLine || `Recovered +${healAmt} HP and +${bonusMax} Max HP!`, '💚 RESTORED & READY', '#4ade80');
    });

    if (rChoice && $('campRiddleBtn')) {
      onTap($('campRiddleBtn'), () => {
        QF.Audio.blip();
        body.innerHTML = `
          <div class="story-event-stage" style="background-image:url('${escapeAttr(bgUrl)}')">
            <div class="ses-scrim" aria-hidden="true"></div>
            <div class="story-riddle-box">
              <span class="ses-badge">🧩 INTERACTIVE STORY PUZZLE</span>
              <h3>${escapeHtml(rChoice.prompt)}</h3>
              <div class="sr-options" id="storyRiddleOpts">
                ${(rChoice.options || []).map((opt, oi) => `<button type="button" class="sr-opt-btn" data-oi="${oi}"><b>${String.fromCharCode(65 + oi)}.</b> ${escapeHtml(opt)}</button>`).join('')}
              </div>
              <div id="storyRiddleFeedback" class="sr-feedback" style="display:none"></div>
            </div>
          </div>
        `;
        const optsEl = $('storyRiddleOpts');
        const fbEl = $('storyRiddleFeedback');
        optsEl?.querySelectorAll('.sr-opt-btn').forEach(btn => {
          onTap(btn, () => {
            if (optsEl.dataset.answered) return;
            optsEl.dataset.answered = '1';
            const pick = Number(btn.dataset.oi);
            const ok = pick === Number(rChoice.answerIndex);
            optsEl.querySelectorAll('.sr-opt-btn').forEach(b => {
              const bi = Number(b.dataset.oi);
              if (bi === Number(rChoice.answerIndex)) b.classList.add('right');
              else if (bi === pick && !ok) b.classList.add('wrong');
              b.disabled = true;
            });
            let rewardMsg = '';
            if (ok) {
              QF.Audio.win();
              activeStoryRun.hp = Math.min(activeStoryRun.maxHp || 100, (activeStoryRun.hp || 50) + 20);
              const bonusR = draftStoryRelics(1, true)[0] || draftStoryRelics(1, false)[0];
              if (bonusR) activeStoryRun.relics.push(bonusR.id);
              rewardMsg = `✅ CORRECT! +20 HP${bonusR ? ` & FREE RELIC: ${bonusR.icon} ${bonusR.name}` : ''}!`;
            } else {
              QF.Audio.wrong();
              activeStoryRun.hp = Math.min(activeStoryRun.maxHp || 100, (activeStoryRun.hp || 50) + 10);
              rewardMsg = '💡 GOOD TRY! +10 HP Study Bonus.';
            }
            renderStoryRunMetaBar();
            if (fbEl) {
              fbEl.style.display = 'flex';
              fbEl.innerHTML = `
                <div class="sr-fb-head ${ok ? 'ok' : 'miss'}">${escapeHtml(rewardMsg)}</div>
                <p class="sr-fb-exp">${escapeHtml(rChoice.explanation || '')}</p>
                <p class="sr-fb-react">💬 ${escapeHtml(formatStoryLine(ok ? rChoice.rightLine : rChoice.wrongLine, ch))}</p>
                <div class="sd-foot">
                  <button type="button" id="storyRiddleNextBtn" class="btn big">👹 PROCEED TO CHAPTER BOSS →</button>
                </div>
              `;
              onTap($('storyRiddleNextBtn'), () => {
                QF.Audio.select();
                activeStoryRun.nodeIndex = 3;
                renderStoryPreBossStage();
              });
            }
          });
        });
      });
    }
  }

  function showStoryDefeatWrap(ch, bossDef) {
    const ov = $('storyRunModal');
    const body = $('storyRunBody');
    if (!ov || !body) return;
    if ($('storyRunHead')) $('storyRunHead').textContent = `💀 EXPEDITION FALLEN — ${ch.actLabel}`;
    setStoryModalMode(false);
    renderStoryRunMetaBar();
    body.innerHTML = `
      <div class="sd-dialog-box">
        <div class="sd-beat" style="--bc:#ef4444">
          <span class="sd-icon">🎸</span>
          <div class="sd-txt">
            <b>CHRONO-RIFT REWIND • ${escapeHtml(ch.actLabel)}</b>
            <p>${escapeHtml(bossDef.short)} pushed your squad back—but every defeat reveals their pattern. Keep your courage and strike back!</p>
          </div>
        </div>
        <div class="sd-foot">
          <button id="storyRetryChBtn" class="btn big" type="button">🔄 RETRY CHAPTER ${ch.chapter}</button>
          <button id="storyExitLoseBtn" class="btn small alt" type="button">← STORY MAP</button>
        </div>
      </div>
    `;
    onTap($('storyRetryChBtn'), () => { QF.Audio.select(); ov.classList.remove('show'); startNewStoryExpedition(ch.chapter); });
    onTap($('storyExitLoseBtn'), () => { QF.Audio.blip(); activeStoryRun = null; ov.classList.remove('show'); renderBossPicker(); showScreen('modeBoss'); });
    ov.classList.add('show');
  }

  function onStoryNodeComplete(matchObj, victory) {
    const ov = $('storyRunModal');
    const body = $('storyRunBody');
    if (!activeStoryRun || !ov || !body) return;
    const s0 = matchObj && matchObj.sides ? matchObj.sides[0] : null;
    if (s0) {
      activeStoryRun.hp = Math.max(1, Math.round(s0.hp));
      activeStoryRun.maxHp = Math.max(activeStoryRun.maxHp || 100, Math.round(s0.maxHp));
      activeStoryRun.churchillRelicUsed = Boolean(s0.churchillRelicUsed);
    }
    const ch = getStoryChapterDef(activeStoryRun.chapterNum);
    const bossDef = (QF.BOSSES && QF.BOSSES[ch.bossIndex]) || QF.BOSSES[0];
    if (!victory) {
      if (Array.isArray(ch.defeatDialog) && ch.defeatDialog.length) {
        playStoryVN({
          chapter: ch,
          headerTitle: `⚡ CHRONO-RIFT REWIND — ${ch.actLabel}`,
          beats: ch.defeatDialog,
          ctaLabel: '🔄 REGROUP & RETRY →',
          onDone: () => showStoryDefeatWrap(ch, bossDef)
        });
      } else {
        showStoryDefeatWrap(ch, bossDef);
      }
      return;
    }

    const wasElite = Boolean(matchObj && matchObj.storyRun && matchObj.storyRun.isElite);
    const relicOptions = draftStoryRelics(3, wasElite);
    let pickedRelicId = '';
    setStoryModalMode(false);
    if ($('storyRunHead')) $('storyRunHead').textContent = wasElite ? `👑 ELITE CONQUERED! PICK A RARE RELIC` : `✨ NODE 1 CLEARED! DRAFT A RELIC & ROUTE`;
    renderStoryRunMetaBar();
    body.innerHTML = `
      <div class="sd-dialog-box">
        <b style="font-family:var(--font);font-size:12px;color:#fde047">1. CHOOSE 1 ROGUELIKE RELIC TO EQUIP FOR THIS RUN:</b>
        <div class="relic-draft-grid" id="storyRelicGrid">
          ${relicOptions.map(r => `
            <button type="button" class="relic-card" data-rid="${escapeAttr(r.id)}" style="--rc:${r.color}">
              <span class="rc-rar">${escapeHtml(r.rarity)}</span>
              <span class="rc-ico">${r.icon}</span>
              <b class="rc-name">${escapeHtml(r.name)}</b>
              <small class="rc-desc">${escapeHtml(r.desc)}</small>
            </button>
          `).join('')}
        </div>
        ${wasElite ? `
          <div class="sd-foot">
            <button id="storyAfterEliteBtn" class="btn big disabled" type="button">👹 CONTINUE TO CHAPTER BOSS →</button>
          </div>
        ` : `
          <b style="font-family:var(--font);font-size:12px;color:#a7fff6;margin-top:4px">2. PICK YOUR NODE 2 PATH (AFTER CHOOSING A RELIC):</b>
          <div class="branch-grid">
            <button type="button" class="branch-card elite disabled" id="storyBranchEliteBtn">
              <b>⚔️ ELITE AMBUSH</b>
              <small>Fight a stronger ${escapeHtml(ch.minion.short)} (${ch.minion.eliteHp} HP) to earn a 2nd RARE Relic before the Boss!</small>
            </button>
            <button type="button" class="branch-card camp disabled" id="storyBranchCampBtn">
              <b>⛺ NARRATIVE EVENT</b>
              <small>Face a story encounter to solve a puzzle, gamble for a Relic, or recover +45% HP!</small>
            </button>
          </div>
        `}
      </div>
    `;
    const grid = $('storyRelicGrid');
    if (grid) {
      grid.querySelectorAll('.relic-card[data-rid]').forEach(card => {
        onTap(card, () => {
          QF.Audio.select();
          if (pickedRelicId) {
            activeStoryRun.relics = activeStoryRun.relics.filter(x => x !== pickedRelicId);
          }
          pickedRelicId = card.dataset.rid;
          if (!activeStoryRun.relics.includes(pickedRelicId)) activeStoryRun.relics.push(pickedRelicId);
          grid.querySelectorAll('.relic-card').forEach(x => x.classList.toggle('picked', x === card));
          renderStoryRunMetaBar();
          ['storyAfterEliteBtn', 'storyBranchEliteBtn', 'storyBranchCampBtn'].forEach(id => {
            if ($(id)) $(id).classList.remove('disabled');
          });
        });
      });
    }
    if (wasElite && $('storyAfterEliteBtn')) {
      onTap($('storyAfterEliteBtn'), () => {
        if (!pickedRelicId) { showTipToast('✨ Pick 1 Relic first!'); return; }
        QF.Audio.select();
        activeStoryRun.nodeIndex = 3;
        renderStoryPreBossStage();
      });
    } else {
      if ($('storyBranchEliteBtn')) {
        onTap($('storyBranchEliteBtn'), () => {
          if (!pickedRelicId) { showTipToast('✨ Pick 1 Relic first!'); return; }
          QF.Audio.select();
          activeStoryRun.nodeIndex = 2;
          ov.classList.remove('show');
          showScreen('battle');
          QF.Battle.startMatch({ storyRun: buildStoryBattleOpts('elite') });
        });
      }
      if ($('storyBranchCampBtn')) {
        onTap($('storyBranchCampBtn'), () => {
          if (!pickedRelicId) { showTipToast('✨ Pick 1 Relic first!'); return; }
          QF.Audio.select();
          activeStoryRun.nodeIndex = 2;
          openCampfireMysteryStage();
        });
      }
    }
    ov.classList.add('show');
  }

  function onStoryBossFinish(matchObj, victory) {
    const ov = $('storyRunModal');
    const body = $('storyRunBody');
    const ch = getStoryChapterDef(activeStoryRun ? activeStoryRun.chapterNum : 1);
    const bossDef = (QF.BOSSES && QF.BOSSES[ch.bossIndex]) || QF.BOSSES[0];
    if (!ov || !body) {
      showResultScreen(matchObj, victory ? 0 : -1);
      return;
    }
    if (matchObj && matchObj.sides && matchObj.sides[0] && activeStoryRun) {
      activeStoryRun.hp = Math.max(0, Math.round(matchObj.sides[0].hp));
      activeStoryRun.maxHp = Math.max(activeStoryRun.maxHp || 100, Math.round(matchObj.sides[0].maxHp || 100));
    }
    if (!victory) {
      if (Array.isArray(ch.defeatDialog) && ch.defeatDialog.length) {
        playStoryVN({
          chapter: ch,
          headerTitle: `💀 DEFEATED BY ${bossDef.short}`,
          beats: ch.defeatDialog,
          ctaLabel: '🔄 REGROUP & RETRY →',
          onDone: () => showStoryDefeatWrap(ch, bossDef)
        });
      } else {
        showStoryDefeatWrap(ch, bossDef);
      }
      return;
    }

    const renderChapterClearedSummary = () => {
      const chaptersList = Array.isArray(QF.STORY_CHAPTERS) ? QF.STORY_CHAPTERS : [];
      const nextCh = ch.chapter < chaptersList.length ? getStoryChapterDef(ch.chapter + 1) : null;
      setStoryModalMode(false);
      if ($('storyRunHead')) {
        $('storyRunHead').textContent = ch.chapter === 4
          ? `🌑 ACT I CLIFFHANGER — ${ch.shardIcon} ${ch.shardName.toUpperCase()} SHATTERED!`
          : `🏆 ${ch.actLabel} COMPLETE — ${ch.shardIcon} ${ch.shardName.toUpperCase()} RESTORED!`;
      }
      renderStoryRunMetaBar();
      body.innerHTML = `
        <div class="sd-dialog-box">
          ${ch.clueTitle ? `
            <div class="sd-beat" style="--bc:#facc15">
              <span class="sd-icon">🔎</span>
              <div class="sd-txt">
                <b>${escapeHtml(ch.clueTitle)}</b>
                <p>${escapeHtml(ch.clueBody || '')}</p>
              </div>
            </div>
          ` : ''}
          ${bossDef.factTitle ? `
            <div class="sd-beat" style="--bc:#0ac8b9">
              <span class="sd-icon">📚</span>
              <div class="sd-txt">
                <b>${escapeHtml(bossDef.factTitle)}</b>
                <p>${escapeHtml(bossDef.factBody)}</p>
              </div>
            </div>
          ` : ''}
          ${ch.chapter === 1 ? `<div style="padding:7px 11px;border-radius:9px;background:rgba(236,72,153,.18);border:1px solid #f472b6;color:#fbcfe8;font-size:12px;font-weight:700">🪄 MR. BRYAN BOSS RAID UNLOCK COMPLETE! Check Shop → HEROES to claim Mr. Bryan FREE!</div>` : ''}
          ${ch.chapter === 4 ? `<div style="padding:8px 11px;border-radius:9px;background:rgba(244,63,94,.20);border:1px solid #f43f5e;color:#fecdd3;font-size:12px;font-weight:800">🌑 ACT II UNLOCKED: THE ECLIPSE REBELLION (CHAPTERS 5–8)! Dive into Sunken Atlantis to rescue Mr. Bryan!</div>` : ''}
          ${ch.chapter === 8 ? `<div style="padding:8px 11px;border-radius:9px;background:rgba(250,204,21,.18);border:1px solid #facc15;color:#fef08a;font-size:12px;font-weight:800">👑 CHRONO-TOME SAGA COMPLETE! +150 🪙 &amp; ECLIPSE BREAKER BADGE AWARDED!</div>` : ''}
          <div class="sd-foot">
            ${nextCh ? `<button id="storyNextChBtn" class="btn big" type="button">${ch.chapter === 4 ? '🌑 ENTER ACT II: CHAPTER 5 →' : `▶ ADVANCE TO CHAPTER ${nextCh.chapter}`}</button>` : ''}
            <button id="storyFinishCampaignBtn" class="btn ${nextCh ? 'alt' : 'big'}" type="button">🏠 RETURN TO STORY MAP</button>
          </div>
        </div>
      `;
      if ($('storyNextChBtn')) {
        onTap($('storyNextChBtn'), () => {
          QF.Audio.select();
          activeStoryRun = null;
          ov.classList.remove('show');
          activeStoryChapter = nextCh.chapter;
          storyQuickRematch = false;
          QF.STATE.settings.bossIndex = nextCh.bossIndex;
          renderBossPicker();
          showScreen('modeBoss');
        });
      }
      onTap($('storyFinishCampaignBtn'), () => {
        QF.Audio.select();
        activeStoryRun = null;
        ov.classList.remove('show');
        renderBossPicker();
        showScreen('modeBoss');
      });
    };

    if (Array.isArray(ch.epilogueDialog) && ch.epilogueDialog.length) {
      playStoryVN({
        chapter: ch,
        headerTitle: `🏆 ${ch.actLabel} VICTORY — ${ch.shardName.toUpperCase()}`,
        beats: ch.epilogueDialog,
        ctaLabel: '🔎 VIEW SHARD & MYSTERY CLUE →',
        onDone: renderChapterClearedSummary
      });
    } else {
      renderChapterClearedSummary();
    }
  }

  function openStoryChronicleModal() {
    const ov = $('storyRunModal');
    const head = $('storyRunHead');
    const body = $('storyRunBody');
    if (!ov || !body) return;
    stopVnTyping();
    const prevRun = activeStoryRun;
    activeStoryRun = null;
    setStoryModalMode(false);
    const metaEl = $('storyRunMeta');
    if (metaEl) metaEl.style.display = 'none';
    if (head) head.textContent = '📚 THE CHRONO-TOME — STORY CHRONICLE';

    const prog = getStoryProgress();
    const chapters = Array.isArray(QF.STORY_CHAPTERS) ? QF.STORY_CHAPTERS : [];
    const clearedCnt = chapters.filter(c => prog.clearedChapters.includes(c.chapter)).length;

    const renderChronCard = ch => {
      const bossDef = (QF.BOSSES && QF.BOSSES[ch.bossIndex]) || QF.BOSSES[0];
      const isUnlocked = prog.isAllOpen || ch.chapter <= prog.maxUnlockedChapter;
      const isCleared = prog.clearedChapters.includes(ch.chapter);
      const thumbUrl = QF.Characters.getThumbUrl(bossDef.sprite);
      if (!isUnlocked) {
        return `
          <div class="chronicle-card locked">
            <div class="cc-top">
              <span class="cc-badge">🔒 ${escapeHtml(ch.actLabel)}</span>
              <span class="cc-shard">❓ CLASSIFIED</span>
            </div>
            <p class="cc-locked-txt">Clear Chapter ${ch.chapter - 1} in Story Raid to decrypt this chapter’s plot dossier and real-world subject knowledge.</p>
          </div>
        `;
      }
      return `
        <div class="chronicle-card ${isCleared ? 'cleared' : ''}" style="--cc:${ch.color}">
          <div class="cc-top">
            <span class="cc-badge">${ch.shardIcon} ${escapeHtml(ch.actLabel)}: ${escapeHtml(ch.title)}</span>
            <span class="cc-shard">${isCleared ? '✅ CLEARED' : '▶ IN PROGRESS'}</span>
          </div>
          <div class="cc-head">
            <img src="${escapeAttr(thumbUrl)}" onerror="this.onerror=null;this.src='${escapeAttr(bossDef.sprite)}'" alt="${escapeAttr(bossDef.short)}">
            <div>
              <b>${escapeHtml(bossDef.name)}</b>
              <small>${escapeHtml(ch.locationTag || ch.subtitle)}</small>
              <p>${escapeHtml(ch.recap || ch.motive)}</p>
            </div>
          </div>
          ${isCleared || prog.isAllOpen ? `
            <div class="cc-clue">
              <b>🔎 ${escapeHtml(ch.clueTitle || 'Decrypted Clue')}</b>
              <p>${escapeHtml(ch.clueBody || '')}</p>
            </div>
            ${bossDef.factTitle ? `
              <div class="cc-fact">
                <b>📖 ${escapeHtml(bossDef.factTitle)}</b>
                <p>${escapeHtml(bossDef.factBody || '')}</p>
              </div>
            ` : ''}
          ` : `
            <div class="cc-clue pending">
              <b>🔎 CLUE ENCRYPTED</b>
              <p>Defeat ${escapeHtml(bossDef.short)} to unlock this chapter’s mystery clue and Subject Fact File.</p>
            </div>
          `}
        </div>
      `;
    };

    const act1Ch = chapters.filter(c => (c.act || (c.chapter >= 5 ? 2 : 1)) === 1);
    const act2Ch = chapters.filter(c => (c.act || (c.chapter >= 5 ? 2 : 1)) === 2);

    body.innerHTML = `
      <div class="chronicle-intro">
        <b>🕰️ THE CHRONO-TOME &amp; ECLIPSE SAGA (${clearedCnt} / ${chapters.length} SHARDS RESTORED)</b>
        <p>At 8:15 AM sharp, the J1 school bell froze—and breaking the four Era Seals awakened Lord Null’s Eclipse Rebellion! Clear all 8 chapters across both Acts to rescue Mr. Bryan and reclaim the Chrono-Tome.</p>
      </div>
      <div class="chronicle-act-hdr">📖 ACT I — THE BROKEN TOME (CHAPTERS 1–4)</div>
      <div class="chronicle-grid">${act1Ch.map(renderChronCard).join('')}</div>
      ${act2Ch.length ? `
        <div class="chronicle-act-hdr act2">🌑 ACT II — THE ECLIPSE REBELLION (CHAPTERS 5–8)</div>
        <div class="chronicle-grid">${act2Ch.map(renderChronCard).join('')}</div>
      ` : ''}
      <div class="sd-foot">
        <button type="button" id="closeChronicleBtn" class="btn big">← BACK TO STORY MAP</button>
      </div>
    `;
    onTap($('closeChronicleBtn'), () => {
      QF.Audio.blip();
      activeStoryRun = prevRun;
      ov.classList.remove('show');
    });
    ov.classList.add('show');
  }

  function launchVSIntro(isGuestMirror = false) {
    const p0 = QF.STATE.players[0];
    const p1 = QF.STATE.players[1];
    const isBoss = Boolean(QF.STATE.settings && QF.STATE.settings.bossMode && Array.isArray(QF.BOSSES));
    const isBossSolo = isBoss && QF.STATE.settings.playMode === 'solo';
    const bossDef = isBoss ? (QF.BOSSES[QF.STATE.settings.bossIndex] || QF.BOSSES[0]) : null;
    const teamSize = isBoss ? 1 : (QF.getTeamSize ? QF.getTeamSize(QF.STATE.settings) : 1);
    const isRelay = teamSize > 1;
    if (isRelay) sanitizeTeamSelection();

    const getSquadNames = (p, fallback) => {
      if (!isRelay) return '';
      const names = p.team.slice(0, teamSize).map(id => (QF.FIGHTERS.find(f => f.id === id) || QF.FIGHTERS[0]).short);
      return `<div class="vs-squad">SQUAD: ${escapeHtml(names.join(' → '))}</div>`;
    };

    const f0 = QF.FIGHTERS.find(f => f.id === (isRelay ? p0.team[0] : p0.fighterId)) || QF.FIGHTERS[0];
    const f1 = QF.FIGHTERS.find(f => f.id === (isRelay ? p1.team[0] : p1.fighterId)) || QF.FIGHTERS[1];
    const sel = QF.getSelectedDeck(QF.STATE.settings);
    const accForVs = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    const vsMasteryEntry = accForVs && accForVs.mastery ? accForVs.mastery[f0.id] : null;
    let vsMasteryBadge = '';
    if (vsMasteryEntry && (vsMasteryEntry.wins > 0 || vsMasteryEntry.matches > 0)) {
      const mInfo = (QF.PROGRESSION && QF.PROGRESSION.getMasteryInfo)
        ? QF.PROGRESSION.getMasteryInfo(vsMasteryEntry.xp || 0)
        : { icon: '🥉', label: 'BRONZE', color: '#f97316' };
      vsMasteryBadge = `<div class="vs-mastery-pill" style="border-color:${mInfo.color};color:${mInfo.color}">${mInfo.icon} ${mInfo.label} MASTERY • ${vsMasteryEntry.wins || 0}W / ${vsMasteryEntry.matches || 0}M</div>`;
    }

    $('vsLeft').innerHTML = `
      <img src="${QF.Characters.getSpriteUrl(f0.id, 'attack')}" alt="${f0.name}">
      <div class="vs-meta">
        <h3>${escapeHtml(p0.name)}</h3>
        <p>${f0.name} • ${f0.element}</p>
        ${vsMasteryBadge}
        ${getSquadNames(p0)}
        <div class="vsq">“${escapeHtml(f0.quote)}”</div>
      </div>
    `;
    if (isBossSolo && bossDef) {
      const bq = (bossDef.quotes && bossDef.quotes[0]) || 'Knowledge is ultimate power!';
      $('vsRight').innerHTML = `
        <img src="${bossDef.sprite}" alt="${escapeAttr(bossDef.name)}">
        <div class="vs-meta">
          <h3>${bossDef.icon} ${escapeHtml(bossDef.name)}</h3>
          <p>${escapeHtml(bossDef.subject)} • ${bossDef.soloHp} HP</p>
          <div class="vsq">“${escapeHtml(bq)}”</div>
        </div>
      `;
    } else {
      $('vsRight').innerHTML = `
        <img src="${QF.Characters.getSpriteUrl(f1.id, 'attack')}" alt="${f1.name}">
        <div class="vs-meta">
          <h3>${escapeHtml(p1.name)}</h3>
          <p>${f1.name} • ${f1.element}</p>
          ${getSquadNames(p1)}
          <div class="vsq">“${escapeHtml(f1.quote)}”</div>
        </div>
      `;
    }
    const modeTag = isBoss
      ? `👹 BOSS RAID: ${bossDef.short} (${isBossSolo ? 'SOLO' : '2P CO-OP'}) • `
      : (isRelay ? `${teamSize}v${teamSize} RELAY • ` : '');
    $('vsTopic').textContent = `${modeTag}TOPIC: ${sel.name.toUpperCase()} (${sel.questions.length} Qs)`;

    showScreen('vsScreen');
    QF.Audio.vs();

    clearTimeout(vsTimeout);
    if (!isGuestMirror) {
      vsTimeout = setTimeout(enterBattleNow, 2100);
    }
  }

  function initKeyboard() {
    const rows = [
      ['1','2','3','4','5','6','7','8','9','0'],
      ['Q','W','E','R','T','Y','U','I','O','P'],
      ['A','S','D','F','G','H','J','K','L','-'],
      ['Z','X','C','V','B','N','M','⌫','SPACE','DONE']
    ];
    const keysEl = $('kbKeys');
    rows.forEach(r => {
      const rowEl = document.createElement('div');
      rowEl.className = 'kb-row';
      r.forEach(k => {
        const b = document.createElement('button');
        b.className = 'kb-key';
        b.textContent = k === 'SPACE' ? '␣' : k;
        if (k === 'SPACE' || k === 'DONE' || k === '⌫') b.classList.add('wide');
        if (k === 'DONE') b.classList.add('ok');
        onTap(b, () => {
          QF.Audio.blip();
          if (k === 'DONE') {
            commitKeyboard();
          } else if (k === '⌫') {
            kbBuffer = kbBuffer.slice(0, -1);
            $('kbDisplay').textContent = kbBuffer || ' ';
          } else if (k === 'SPACE') {
            if (kbBuffer.length < 16) kbBuffer += ' ';
            $('kbDisplay').textContent = kbBuffer;
          } else {
            if (kbBuffer.length < 16) kbBuffer += k;
            $('kbDisplay').textContent = kbBuffer;
          }
        });
        rowEl.appendChild(b);
      });
      keysEl.appendChild(rowEl);
    });

    const presets = ['TEAM ALPHA', 'TEAM BRAVO', 'GROUP 1', 'GROUP 2', 'POETS', 'SWIFTIES', 'AI LAB', 'LEGENDS'];
    const pEl = $('kbPresets');
    presets.forEach(name => {
      const b = document.createElement('button');
      b.textContent = name;
      onTap(b, () => {
        QF.Audio.select();
        kbBuffer = name;
        commitKeyboard();
      });
      pEl.appendChild(b);
    });

    onTap($('kbCloseBtn'), () => $('kbModal').classList.remove('show'));
  }

  function openKeyboard(sideIdx) {
    kbTargetSide = sideIdx;
    kbBuffer = QF.STATE.players[sideIdx].name || '';
    $('kbTitle').textContent = `ENTER PLAYER ${sideIdx + 1} / TEAM NAME`;
    $('kbDisplay').textContent = kbBuffer || ' ';
    $('kbModal').classList.add('show');
  }

  function commitKeyboard() {
    const clean = kbBuffer.trim().toUpperCase();
    if (clean) QF.STATE.players[kbTargetSide].name = clean;
    $('kbModal').classList.remove('show');
    renderSelectSide(kbTargetSide);
  }

  function syncSideIdentity(match, sideIdx) {
    const s = match.sides[sideIdx];
    const hpEl = $(sideIdx === 0 ? 'hp1' : 'hp2');
    const panel = $(sideIdx === 0 ? 'panel1' : 'panel2');
    const archKey = s.fighter.archetype || 'balance';
    const arch = (QF.ARCHETYPES && QF.ARCHETYPES[archKey]) || { icon: '⚖️', label: s.fighter.element };
    hpEl.dataset.arch = archKey;
    if (panel) panel.dataset.arch = archKey;
    const barEl = hpEl.querySelector('.bar');
    if (barEl) {
      const segs = Math.max(3, Math.round((s.maxHp || 100) / 25));
      barEl.style.setProperty('--hp-segs', String(segs));
    }
    hpEl.querySelector('.hp-titles b').textContent = s.name;
    $(sideIdx === 0 ? 'hudSub1' : 'hudSub2').textContent = `${s.fighter.short} • ${arch.icon} ${arch.label}`;
    $(sideIdx === 0 ? 'hudSeal1' : 'hudSeal2').textContent = s.fighter.seal;
    const picEl = $(sideIdx === 0 ? 'hudPic1' : 'hudPic2');
    picEl.style.setProperty('--fcolor', s.fighter.color);
    picEl.style.setProperty('--fglow', s.fighter.glow);
    const faceEl = picEl.querySelector('.hud-face');
    const seedActive = (s.awakenTimer || 0) > 0;
    hpEl.classList.toggle('gon-hair-pierced', Boolean(s.fighter && s.fighter.id === 'mrbryan' && seedActive));
    const targetSrc = QF.Characters.getSpriteUrl(s.fighter.id, 'idle', seedActive);
    faceEl.classList.add('face-crop');
    faceEl.style.backgroundImage = 'none';
    faceEl.dataset.seedSrc = targetSrc;
    faceEl.innerHTML = faceImgHtml(s.fighter, seedActive);
  }

  function renderRelayBench(match, s, i) {
    const hpEl = $(i === 0 ? 'hp1' : 'hp2');
    const winsEl = hpEl.querySelector('.wins');
    if (!winsEl) return;
    if (!match.isRelay) {
      delete winsEl.dataset.benchSig;
      if (winsEl.classList.contains('bench-row') || winsEl.children.length !== match.winsRequired) {
        winsEl.classList.remove('bench-row');
        winsEl.innerHTML = '';
        for (let w = 0; w < match.winsRequired; w++) {
          winsEl.appendChild(document.createElement('i'));
        }
      }
      winsEl.querySelectorAll('i').forEach((orb, idx) => orb.classList.toggle('w', idx < s.wins));
      return;
    }

    winsEl.classList.add('bench-row');
    const sig = s.roster.map(slot => slot.fighter.id).join(',');
    if (winsEl.dataset.benchSig !== sig) {
      winsEl.dataset.benchSig = sig;
      winsEl.innerHTML = s.roster.map((slot, rIdx) => `
        <button type="button" class="bench-chip" data-slot="${rIdx}" data-arch="${slot.fighter.archetype || 'balance'}" title="${escapeAttr(slot.fighter.short)}">
          <span class="b-face face-crop">${faceImgHtml(slot.fighter)}</span>
          <span class="b-hp"><b style="width:100%"></b></span>
          <em class="b-ko" style="display:none">KO</em>
        </button>
      `).join('');

      winsEl.querySelectorAll('.bench-chip').forEach(btn => {
        onTap(btn, () => {
          const slotIdx = Number(btn.dataset.slot);
          const curMatch = QF.Battle.getMatch();
          const curSide = curMatch && curMatch.sides && curMatch.sides[i];
          const slot = curSide && curSide.roster && curSide.roster[slotIdx];
          if (!slot || slotIdx === curSide.activeIdx || slot.ko || slot.hp <= 0) return;
          QF.Audio.unlock();
          QF.Battle.tagSwitch(i, slotIdx);
        });
      });
    }

    const chips = winsEl.querySelectorAll('.bench-chip');
    s.roster.forEach((slot, rIdx) => {
      const chip = chips[rIdx];
      if (!chip) return;
      const isAct = rIdx === s.activeIdx;
      const pct = Math.max(0, Math.min(100, (slot.hp / slot.maxHp) * 100));
      const canTap = !isAct && !slot.ko && slot.hp > 0;
      chip.classList.toggle('active', isAct);
      chip.classList.toggle('ko', Boolean(slot.ko));
      chip.classList.toggle('ready-tag', canTap);
      chip.title = `${slot.fighter.short} (${Math.ceil(slot.hp)}/${slot.maxHp})`;
      const hpBar = chip.querySelector('.b-hp b');
      if (hpBar) hpBar.style.width = `${pct}%`;
      const koEl = chip.querySelector('.b-ko');
      if (koEl) koEl.style.display = slot.ko ? 'flex' : 'none';
    });
  }

  function initBattleHUD(match) {
    document.body.classList.toggle('boss-raid', Boolean(match && match.isBossRaid));
    document.body.classList.toggle('boss-solo', Boolean(match && match.isBossSolo));
    const bossEl = $('bossHud');
    if (bossEl) {
      bossEl.style.display = (match && match.isBossRaid && match.boss) ? 'flex' : 'none';
    }
    const kbEl = $('kothBattleBadge');
    if (kbEl) {
      if (kothState && kothState.active && !match.isBossRaid && !match.isDrill) {
        kbEl.style.display = 'inline-block';
        kbEl.textContent = `👑 ${kothState.championName} · STREAK ${kothState.streak || 0}`;
      } else {
        kbEl.style.display = 'none';
      }
    }
    match.sides.forEach((s, i) => {
      syncSideIdentity(match, i);
      renderRelayBench(match, s, i);
    });
    updateClock(match.roundTimeLeft, match.roundTimeMax);
    updateBattleHUD(match);
    syncArenaLayout(true);
  }

  function renderBuffs(s) {
    const pills = [];
    if (s.awakenTimer > 0 && s.fighter.awaken) {
      pills.push({ text: `🔥 ${s.fighter.awaken.short} ${Math.ceil(s.awakenTimer)}s`, cls: '' });
    }
    if (s.shield > 0) pills.push({ text: `🛡️ ${Math.round(s.shield * 100)}% GUARD`, cls: '' });
    if (s.powerBuff > 0) pills.push({ text: `⚡ +${s.powerBuff} DMG`, cls: '' });
    if (s.crescendoBonus > 0) pills.push({ text: `🎼 +${s.crescendoBonus} CRESCENDO`, cls: '' });
    if (s.speedBuffTimer > 0) pills.push({ text: `🚗 TURBO ${Math.ceil(s.speedBuffTimer)}s`, cls: '' });
    if (s.freezeTimer > 0) pills.push({ text: `⏳ FREEZE ${Math.ceil(s.freezeTimer)}s`, cls: '' });
    if (s.counterActive) pills.push({ text: `⚡ AMBUSH COUNTER`, cls: '' });
    if (s.hintReady) pills.push({ text: `🎭 50/50 NEXT`, cls: '' });
    if (s.fogTimer > 0) pills.push({ text: `🌫️ FOG ${Math.ceil(s.fogTimer)}s`, cls: 'debuff' });
    if (s.overclockTimer > 0) pills.push({ text: `🔥 OVERCLOCK ${Math.ceil(s.overclockTimer)}s`, cls: 'debuff' });
    if (s.curseType) pills.push({ text: s.curseType === 'failure' ? `🩴 FAILURE CURSE!` : `🎭 TRAGIC CURSE!`, cls: 'debuff' });
    $(s.side === 0 ? 'buffs1' : 'buffs2').innerHTML = pills.map(p => `<span class="buff-pill ${p.cls}">${p.text}</span>`).join('');
  }

  function syncPanelSabotage(sideIdx, s) {
    const panel = $(sideIdx === 0 ? 'panel1' : 'panel2');
    if (!panel || !s) return;
    panel.classList.toggle('sabotage-fog', (s.fogTimer || 0) > 0);
    panel.classList.toggle('sabotage-overclock', (s.overclockTimer || 0) > 0);
    panel.classList.toggle('sabotage-curse', Boolean(s.curseType));
  }

  function shuffleChoices(sideIdx) {
    const panel = $(sideIdx === 0 ? 'panel1' : 'panel2');
    if (!panel) return;
    const wrap = panel.querySelector('.answers');
    if (!wrap) return;
    const btns = Array.from(wrap.querySelectorAll('button'));
    if (btns.length < 2) return;
    for (let i = btns.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [btns[i], btns[j]] = [btns[j], btns[i]];
    }
    const letters = ['A', 'B', 'C', 'D'];
    wrap.innerHTML = '';
    btns.forEach((btn, idx) => {
      const b = btn.querySelector('b');
      if (b) b.textContent = letters[idx] || '?';
      btn.classList.remove('shuffle-pop');
      void btn.offsetWidth;
      btn.classList.add('shuffle-pop');
      wrap.appendChild(btn);
    });
  }

  function syncActionButtons(panel, s) {
    const match = QF.Battle.getMatch();
    const isBoss = Boolean(match && match.isBossRaid);
    const healBtn = panel.querySelector('.heal-btn');
    const skBtn = panel.querySelector('.skill-btn');
    const suBtn = panel.querySelector('.super-btn');
    const awBtn = panel.querySelector('.awaken-btn');
    const meter = Math.max(0, Math.min(100, s.meter));
    if (healBtn) {
      const ready = meter >= 35 && s.lockout <= 0 && s.hp > 0;
      const fillPct = Math.min(100, (meter / 35) * 100);
      const fillEl = healBtn.querySelector('.act-fill');
      const badgeEl = healBtn.querySelector('.tap-badge');
      if (fillEl) fillEl.style.width = `${fillPct}%`;
      if (badgeEl) badgeEl.textContent = ready ? '💚 +22HP' : `${Math.round(meter)}/35%`;
      healBtn.classList.toggle('ready', ready);
    }
    if (skBtn) {
      const skMeta = (isBoss && QF.Battle && QF.Battle.getBossSkillMeta)
        ? QF.Battle.getBossSkillMeta(s.fighter)
        : { icon: s.fighter.skillIcon, short: s.fighter.skillShort, desc: s.fighter.skillDesc };
      const ready = meter >= 50 && s.lockout <= 0;
      const fillPct = Math.min(100, (meter / 50) * 100);
      const fillEl = skBtn.querySelector('.act-fill');
      const badgeEl = skBtn.querySelector('.tap-badge');
      const lblEl = skBtn.querySelector('.act-label');
      if (fillEl) fillEl.style.width = `${fillPct}%`;
      if (lblEl) {
        const kSkill = s.side === 0 ? 'T' : '[';
        lblEl.innerHTML = `<kbd class="kb-cap">${kSkill}</kbd> ${skMeta.icon} ${escapeHtml(skMeta.short)}`;
      }
      if (badgeEl) badgeEl.textContent = ready ? '⚡ TAP!' : `${Math.round(meter)}/50%`;
      if (skMeta.desc) skBtn.title = skMeta.desc;
      skBtn.classList.toggle('ready', ready);
    }
    if (suBtn) {
      const ready = meter >= 100 && s.lockout <= 0;
      const fillEl = suBtn.querySelector('.act-fill');
      const badgeEl = suBtn.querySelector('.tap-badge');
      if (fillEl) fillEl.style.width = `${meter}%`;
      if (badgeEl) badgeEl.textContent = ready ? '🔥 TAP!' : `${Math.round(meter)}%`;
      suBtn.classList.toggle('ready', ready);
    }
    if (awBtn && s.fighter.awaken) {
      const awTh = (Array.isArray(s.storyRelics) && s.storyRelics.includes('relic_golden_pen')) ? 85 : 100;
      const awMeter = Math.max(0, Math.min(100, s.awakenMeter || 0));
      const isActive = (s.awakenTimer || 0) > 0;
      const ready = !isActive && awMeter >= awTh && s.lockout <= 0;
      const fillEl = awBtn.querySelector('.act-fill');
      const badgeEl = awBtn.querySelector('.tap-badge');
      const fillPct = isActive ? Math.max(0, Math.min(100, (s.awakenTimer / (s.awakenMax || 14)) * 100)) : awMeter;
      if (fillEl) fillEl.style.width = `${fillPct}%`;
      if (badgeEl) {
        badgeEl.textContent = isActive ? `ACTIVE ${Math.ceil(s.awakenTimer)}s` : ready ? '🔥 AWAKEN!' : `${Math.round(awMeter)}%`;
      }
      awBtn.classList.toggle('ready', ready);
      awBtn.classList.toggle('active', isActive);
    }
    const tagBtn = panel.querySelector('.tag-btn');
    if (tagBtn) {
      const match = QF.Battle.getMatch();
      const opp = match && match.sides && match.sides[1 - s.side];
      const curMatchup = (QF.getAttributeMatchup && opp)
        ? QF.getAttributeMatchup(s.fighter.archetype, opp.fighter.archetype)
        : { relation: 'neutral' };
      const hasAdvBench = (curMatchup.relation === 'weak' && QF.getAttributeMatchup && opp && Array.isArray(s.roster))
        ? s.roster.some((slot, idx) => idx !== s.activeIdx && !slot.ko && slot.hp > 0 && QF.getAttributeMatchup(slot.fighter.archetype, opp.fighter.archetype).relation === 'adv')
        : false;
      const hasBench = Array.isArray(s.roster) && s.roster.some((slot, idx) => idx !== s.activeIdx && !slot.ko && slot.hp > 0);
      const cd = Math.ceil(s.tagCooldown || 0);
      const ready = hasBench && cd <= 0 && s.lockout <= 0 && s.hp > 0;
      tagBtn.classList.toggle('ready', ready);
      tagBtn.classList.toggle('disabled', !ready);
      tagBtn.classList.toggle('counter-hint', Boolean(ready && hasAdvBench));
      const tk = s.side === 0 ? 'F' : '/';
      const tLbl = !hasBench ? '🔄 LAST' : cd > 0 ? `🔄 ${cd}s` : (ready && hasAdvBench) ? '🔄 COUNTER!' : '🔄 TAG';
      tagBtn.innerHTML = `<kbd class="kb-cap">${tk}</kbd>${tLbl}`;
    }
    const stanceBtn = panel.querySelector('.stance-btn');
    const st = s.stance || 'normal';
    if (stanceBtn) {
      const disabled = s.lockout > 0 || s.hp <= 0;
      stanceBtn.dataset.stance = st;
      stanceBtn.classList.toggle('disabled', disabled);
      const skK = s.side === 0 ? 'V' : '.';
      const stLbl = st === 'fury' ? '⚔️ FURY' : st === 'guard' ? '🛡️ GRD' : '⚖️ STD';
      stanceBtn.innerHTML = `<kbd class="kb-cap">${skK}</kbd>${stLbl}`;
      stanceBtn.title = st === 'fury'
        ? 'Fury Stance: +25% DMG dealt, +20% taken (Tap to switch)'
        : st === 'guard'
          ? 'Guard Stance: -30% DMG taken, +25% Chakra (Tap to switch)'
          : 'Standard Stance (Tap to switch Fury / Guard)';
    }
    panel.classList.toggle('stance-fury', st === 'fury');
    panel.classList.toggle('stance-guard', st === 'guard');
    const betBtn = panel.querySelector('.bet-btn');
    if (betBtn) {
      const ready = Boolean(s.betActive) || ((s.streak || 0) >= 2 && (s.betCooldown || 0) <= 0 && (s.betsUsedThisRound || 0) < 2);
      const canBet = s.lockout <= 0 && s.feedbackTimer <= 0 && Boolean(s.question) && s.hp > 0 && ready;
      betBtn.classList.toggle('on', Boolean(s.betActive));
      betBtn.classList.toggle('disabled', !canBet);
      const kLbl = betBtn.querySelector('kbd');
      const kHtml = kLbl ? kLbl.outerHTML : '';
      const txt = s.betActive
        ? '🔥 2× ON'
        : (s.betsUsedThisRound || 0) >= 2
          ? '🔥 2× MAX'
          : (s.betCooldown || 0) > 0
            ? `⏱️ 2× (${s.betCooldown})`
            : (s.streak || 0) < 2
              ? '🔒 2× (2🔥)'
              : '🔥 2× BET';
      betBtn.innerHTML = `${kHtml}${txt}`;
    }
    panel.classList.toggle('bet-on', Boolean(s.betActive));
  }

  function getSabotageBannerText(s) {
    const msgs = [];
    if (s.betActive) msgs.push('🔥 2× ALL-IN ACTIVE — RIGHT: 2× DMG & ⚡ | WRONG: BUST!');
    if (s.fogTimer > 0) msgs.push(`🌫️ FOG OF WAR (${Math.ceil(s.fogTimer)}s) — ANSWERS BLURRED!`);
    if (s.overclockTimer > 0) msgs.push(`⏳ TIME WARPED (${Math.ceil(s.overclockTimer)}s) — CLOCK 1.65× FASTER!`);
    if (s.curseType === 'failure') msgs.push('🩴 FAILURE CURSE — MISSING COSTS -12 HP!');
    else if (s.curseType === 'tragic') msgs.push('🎭 TRAGIC CURSE — MISSING COSTS -10 HP + LOCKOUT!');
    return msgs.join('  •  ');
  }

  function getMatchupBadgeInfo(s) {
    const match = QF.Battle.getMatch();
    const opp = match && match.sides && match.sides[1 - s.side];
    if (!opp || !QF.getAttributeMatchup) return { cls: '', text: '' };
    const mu = QF.getAttributeMatchup(s.fighter.archetype, opp.fighter.archetype);
    if (mu.relation === 'adv') return { cls: 'adv', text: '▲ +20%' };
    if (mu.relation === 'weak') return { cls: 'weak', text: '▼ -15%' };
    if (mu.relation === 'steady') return { cls: 'steady', text: '+10% ⚡' };
    return { cls: '', text: '' };
  }

  function buildIdentityBarHtml(s) {
    const archKey = s.fighter.archetype || 'balance';
    const arch = (QF.ARCHETYPES && QF.ARCHETYPES[archKey]) || { icon: '⚖️', label: s.fighter.element, color: '#10b981' };
    const mu = getMatchupBadgeInfo(s);
    const pass = QF.Battle.getPassiveStatus ? QF.Battle.getPassiveStatus(s) : { text: s.fighter.passiveName, active: false };
    const cards = (s.powerCards || []).map(cid => (QF.POWER_CARDS || []).find(c => c.id === cid)).filter(Boolean);
    const cardsHtml = cards.map(c => `<span class="pid-card" style="--cc:${c.color}" title="${escapeAttr(c.name + ': ' + c.desc)}">${c.icon} ${escapeHtml(c.short)}</span>`).join('');
    const relics = (s.storyRelics || []).map(rid => (QF.STORY_RELICS || []).find(r => r.id === rid)).filter(Boolean);
    const relicsHtml = relics.map(r => `<span class="pid-relic" style="--cc:${r.color}" title="${escapeAttr(r.name + ': ' + r.desc)}">${r.icon}</span>`).join('');
    return `
      <div class="panel-identity-bar">
        <span class="pid-arch" style="--ac:${arch.color}">${arch.icon} ${escapeHtml(arch.label)}</span>
        ${mu.text ? `<span class="pid-matchup ${mu.cls}">${mu.text}</span>` : ''}
        <span class="pid-passive ${pass.active ? 'lit' : ''}">${escapeHtml(pass.text)}</span>
        ${cardsHtml || relicsHtml ? `<span class="pid-cards">${cardsHtml}${relicsHtml}</span>` : ''}
      </div>
    `;
  }

  function syncPanelMeta(sideIdx, s) {
    const panel = $(sideIdx === 0 ? 'panel1' : 'panel2');
    if (!panel || !s) return;
    panel.dataset.arch = s.fighter.archetype || 'balance';
    panel.classList.toggle('bet-on', Boolean(s.betActive));
    syncActionButtons(panel, s);

    const idBar = panel.querySelector('.panel-identity-bar');
    if (idBar) {
      const archKey = s.fighter.archetype || 'balance';
      const arch = (QF.ARCHETYPES && QF.ARCHETYPES[archKey]) || { icon: '⚖️', label: s.fighter.element, color: '#10b981' };
      const archEl = idBar.querySelector('.pid-arch');
      if (archEl) {
        archEl.style.setProperty('--ac', arch.color);
        archEl.textContent = `${arch.icon} ${arch.label}`;
      }
      const mu = getMatchupBadgeInfo(s);
      let muEl = idBar.querySelector('.pid-matchup');
      if (mu.text) {
        if (!muEl) {
          muEl = document.createElement('span');
          if (archEl && archEl.nextSibling) idBar.insertBefore(muEl, archEl.nextSibling);
          else idBar.appendChild(muEl);
        }
        muEl.className = `pid-matchup ${mu.cls}`;
        muEl.textContent = mu.text;
      } else if (muEl) {
        muEl.remove();
      }
      const pass = QF.Battle.getPassiveStatus ? QF.Battle.getPassiveStatus(s) : { text: s.fighter.passiveName, active: false };
      const passEl = idBar.querySelector('.pid-passive');
      if (passEl) {
        passEl.textContent = pass.text;
        passEl.classList.toggle('lit', Boolean(pass.active));
      }
      const cards = (s.powerCards || []).map(cid => (QF.POWER_CARDS || []).find(c => c.id === cid)).filter(Boolean);
      const cardsHtml = cards.map(c => `<span class="pid-card" style="--cc:${c.color}" title="${escapeAttr(c.name + ': ' + c.desc)}">${c.icon} ${escapeHtml(c.short)}</span>`).join('');
      const relics = (s.storyRelics || []).map(rid => (QF.STORY_RELICS || []).find(r => r.id === rid)).filter(Boolean);
      const relicsHtml = relics.map(r => `<span class="pid-relic" style="--cc:${r.color}" title="${escapeAttr(r.name + ': ' + r.desc)}">${r.icon}</span>`).join('');
      const combinedBadges = cardsHtml + relicsHtml;
      let cardsWrap = idBar.querySelector('.pid-cards');
      if (combinedBadges) {
        if (!cardsWrap) {
          cardsWrap = document.createElement('span');
          cardsWrap.className = 'pid-cards';
          idBar.appendChild(cardsWrap);
        }
        cardsWrap.innerHTML = combinedBadges;
      } else if (cardsWrap) {
        cardsWrap.remove();
      }
    }

    const bannerEl = panel.querySelector('.sabotage-banner');
    if (bannerEl) {
      const txt = getSabotageBannerText(s);
      bannerEl.textContent = txt;
      bannerEl.classList.toggle('show', Boolean(txt));
      bannerEl.classList.toggle('bet', Boolean(s.betActive) && !(s.fogTimer > 0 || s.overclockTimer > 0 || s.curseType));
    }
  }

  function showPanelToast(sideIdx, text, color = '#ffd23f') {
    const panel = $(sideIdx === 0 ? 'panel1' : 'panel2');
    if (!panel) return;
    let el = panel.querySelector('.panel-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'panel-toast';
      panel.appendChild(el);
    }
    el.textContent = text;
    el.style.setProperty('--pt-col', color);
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(toastTimers[sideIdx]);
    toastTimers[sideIdx] = setTimeout(() => {
      if (el) el.classList.remove('show');
    }, 1350);
  }

  function buildBetButtonHtml(s) {
    const k = s.side === 0 ? 'B' : ';';
    return `<button type="button" class="bet-btn ${s.betActive ? 'on' : ''}"><kbd class="kb-cap">${k}</kbd>🔥 2× BET</button>`;
  }

  function buildStanceButtonHtml(s) {
    const st = s.stance || 'normal';
    const lbl = st === 'fury' ? '⚔️ FURY' : st === 'guard' ? '🛡️ GRD' : '⚖️ STD';
    const k = s.side === 0 ? 'V' : '.';
    return `<button type="button" class="stance-btn" data-stance="${st}"><kbd class="kb-cap">${k}</kbd>${lbl}</button>`;
  }

  function updateBattleHUD(match) {
    $('roundLbl').textContent = match.isExamSprint
      ? 'EXAM SPRINT'
      : match.isTowerMode
        ? `${(match.towerFloor || 1) % 5 === 0 ? '👑 ' : '🗼 '}FLOOR ${match.towerFloor || 1}`
        : match.isMistakeRetry
          ? 'MISTAKE DRILL'
          : match.isBossRaid
            ? 'BOSS RAID'
            : (match.isRelay ? `${match.teamMode.toUpperCase()} RELAY` : `ROUND ${match.round}`);
    const bossHud = $('bossHud');
    if (bossHud) {
      if (match.isBossRaid && match.boss) {
        const b = match.boss;
        const bDef = b.def || (QF.BOSSES && QF.BOSSES[0]) || {};
        bossHud.style.display = 'flex';
        bossHud.classList.toggle('phase2', b.phase === 2);
        bossHud.classList.toggle('stunned', (b.stunTimer || 0) > 0);
        const isInterrupt = (b.stunTimer || 0) <= 0 && (b.attackTimer || 0) > 0 && (b.attackTimer || 0) <= 3.5;
        bossHud.classList.toggle('parry-alert', (b.stunTimer || 0) <= 0 && (b.attackTimer || 0) <= 4.8);
        bossHud.classList.toggle('interrupt-alert', isInterrupt);
        if ($('bossHudIcon')) $('bossHudIcon').textContent = bDef.icon || '👹';
        if ($('bossHudName')) $('bossHudName').textContent = bDef.name || 'RAID BOSS';
        if ($('bossHudSubject')) $('bossHudSubject').textContent = bDef.subject || 'BOSS RAID';
        if ($('bossHudPhase')) {
          const shields = b.shieldHits > 0 ? (' ' + '🛡️'.repeat(b.shieldHits)) : '';
          $('bossHudPhase').textContent = (b.phase === 2 ? '⚠️ PHASE 2' : 'PHASE 1') + shields;
        }
        const bPct = Math.max(0, Math.min(100, (b.hp / Math.max(1, b.maxHp)) * 100));
        if ($('bossHpFill')) $('bossHpFill').style.width = `${bPct}%`;
        if ($('bossHpNum')) $('bossHpNum').textContent = `${Math.ceil(b.hp)} / ${b.maxHp}`;
        const brkPct = b.stunTimer > 0
          ? Math.max(0, Math.min(100, (b.stunTimer / 7.0) * 100))
          : Math.max(0, Math.min(100, b.breakMeter || 0));
        if ($('bossBreakFill')) $('bossBreakFill').style.width = `${brkPct}%`;
        if ($('bossBreakLbl')) {
          $('bossBreakLbl').textContent = b.stunTimer > 0
            ? `💥 STUNNED ${Math.ceil(b.stunTimer)}s`
            : `💥 BREAK ${Math.round(b.breakMeter || 0)}%`;
        }
        if ($('bossStrikeNum')) {
          $('bossStrikeNum').textContent = b.stunTimer > 0
            ? '⏸ STUNNED'
            : isInterrupt
              ? `⚠️ INTERRUPT! ${Math.max(1, Math.ceil(b.attackTimer || 0))}s`
              : `⚡ STRIKE: ${Math.max(0, Math.ceil(b.attackTimer || 0))}s`;
        }
      } else {
        bossHud.style.display = 'none';
      }
    }
    match.sides.forEach((s, i) => {
      const hpEl = $(i === 0 ? 'hp1' : 'hp2');
      const sideMaxHp = s.maxHp || match.maxHp || 100;
      const pct = Math.max(0, Math.min(100, (s.hp / sideMaxHp) * 100));
      const bar = hpEl.querySelector('.bar');
      const fill = bar.querySelector('.fill');
      const ghost = bar.querySelector('.ghost');
      const prevPct = parseFloat(fill.style.width || '100');
      if (pct > prevPct) {
        fill.style.transition = 'none';
        ghost.style.transition = 'none';
        fill.style.width = `${pct}%`;
        ghost.style.width = `${pct}%`;
        void bar.offsetWidth;
        fill.style.transition = '';
        ghost.style.transition = '';
      } else {
        fill.style.width = `${pct}%`;
        ghost.style.width = `${pct}%`;
      }
      bar.querySelector('.num').textContent = `${Math.ceil(s.hp)} / ${sideMaxHp}`;
      bar.classList.toggle('low', pct <= 30 && s.hp > 0);

      renderRelayBench(match, s, i);
      renderBuffs(s);

      const ckBar = $(i === 0 ? 'ck1' : 'ck2');
      const ckPct = $(i === 0 ? 'ckPct1' : 'ckPct2');
      const picEl = $(i === 0 ? 'hudPic1' : 'hudPic2');
      const meterPct = Math.max(0, Math.min(100, s.meter));
      const skillReady = meterPct >= 50;
      const awakened = meterPct >= 100;
      const seedActive = (s.awakenTimer || 0) > 0;
      if (ckBar) {
        ckBar.querySelector('.ck-fill').style.width = `${meterPct}%`;
        ckBar.classList.toggle('ready-skill', skillReady && !awakened);
        ckBar.classList.toggle('awakened', awakened);
      }
      if (ckPct) ckPct.textContent = awakened ? 'MAX' : `${Math.round(meterPct)}%`;
      if (picEl) {
        picEl.classList.toggle('awakened', awakened);
        picEl.classList.toggle('seed-active', seedActive);
      }
      hpEl.classList.toggle('gon-hair-pierced', Boolean(s.fighter && s.fighter.id === 'mrbryan' && seedActive));
      if (picEl) {
        if (i === 0) {
          const accFrm = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
          applyProfileFrame(picEl, accFrm ? (accFrm.equippedFrame || 'frame_none') : 'frame_none');
        }
        const faceEl = picEl.querySelector('.hud-face');
        if (faceEl) {
          const targetSrc = QF.Characters.getSpriteUrl(s.fighter.id, 'idle', seedActive, s.cosmeticSkin || '');
          const faceImg = faceEl.querySelector('.face-img');
          if (faceImg) {
            if (faceEl.dataset.seedSrc !== targetSrc) {
              faceEl.dataset.seedSrc = targetSrc;
              faceImg.src = targetSrc;
            }
            const nextFx = (seedActive && s.fighter.awakenFaceX) ? s.fighter.awakenFaceX : (s.fighter.faceX || '50%');
            const nextFy = (seedActive && s.fighter.awakenFaceY) ? s.fighter.awakenFaceY : (s.fighter.faceY || '11%');
            const nextFz = (seedActive && s.fighter.awakenFaceZoom) ? s.fighter.awakenFaceZoom : (s.fighter.faceZoom || '410%');
            faceImg.style.setProperty('--fx', nextFx);
            faceImg.style.setProperty('--fy', nextFy);
            faceImg.style.setProperty('--fzoom', nextFz);
          }
        }
      }

      const panel = $(i === 0 ? 'panel1' : 'panel2');
      panel.classList.toggle('seed-panel', seedActive);
      if (seedActive && s.fighter.awaken) {
        panel.style.setProperty('--seed-color', s.fighter.awaken.color || s.fighter.glow);
      } else {
        panel.style.removeProperty('--seed-color');
      }
      const pstat = panel.querySelector('.pstat');
      if (pstat) {
        pstat.innerHTML = `<span class="ok">✓ ${s.correctCount}</span> / <span class="no">✗ ${s.wrongCount}</span>`;
      }
      syncActionButtons(panel, s);
      syncPanelMeta(i, s);
    });
  }

  function updateClock(timeLeft, timeMax) {
    const numEl = $('clockNum');
    const box = $('clockBox');
    const m = QF.Battle && QF.Battle.getMatch ? QF.Battle.getMatch() : null;
    if (m && m.isDrill) {
      const cur = Math.min(Math.max(1, m.drillIndex || 1), Math.max(1, m.drillTarget || 15));
      numEl.textContent = `${cur}/${m.drillTarget || 15}`;
      box.classList.remove('hurry');
      return;
    }
    if (timeMax <= 0) {
      numEl.textContent = '∞';
      box.classList.remove('hurry');
      return;
    }
    const sec = Math.ceil(timeLeft);
    numEl.textContent = String(sec);
    box.classList.toggle('hurry', sec <= 10 && sec > 0);
  }

  function buildActionBarHtml(s) {
    const match = QF.Battle.getMatch();
    const isBoss = Boolean(match && match.isBossRaid);
    const meter = Math.max(0, Math.min(100, s.meter));
    const hReady = meter >= 35 && s.lockout <= 0 && s.hp > 0;
    const hFill = Math.min(100, (meter / 35) * 100);
    const skReady = meter >= 50 && s.lockout <= 0;
    const suReady = meter >= 100 && s.lockout <= 0;
    const skFill = Math.min(100, (meter / 50) * 100);
    const skMeta = (isBoss && QF.Battle && QF.Battle.getBossSkillMeta)
      ? QF.Battle.getBossSkillMeta(s.fighter)
      : { icon: s.fighter.skillIcon, short: s.fighter.skillShort, desc: s.fighter.skillDesc };
    const aw = s.fighter.awaken || { short: 'AWAKEN', badge: '🔥' };
    const awTh = (Array.isArray(s.storyRelics) && s.storyRelics.includes('relic_golden_pen')) ? 85 : 100;
    const awMeter = Math.max(0, Math.min(100, s.awakenMeter || 0));
    const awActive = (s.awakenTimer || 0) > 0;
    const awReady = !awActive && awMeter >= awTh && s.lockout <= 0;
    const awFill = awActive ? Math.max(0, Math.min(100, (s.awakenTimer / (s.awakenMax || 14)) * 100)) : awMeter;
    const awBadge = awActive ? `ACTIVE ${Math.ceil(s.awakenTimer)}s` : awReady ? '🔥 AWAKEN!' : `${Math.round(awMeter)}%`;
    const kSkill = s.side === 0 ? 'T' : '[';
    const kSuper = s.side === 0 ? 'Y' : ']';
    const kAwk = s.side === 0 ? 'G' : '\\';
    const kHeal = s.side === 0 ? 'H' : "'";
    const healBtnHtml = isBoss ? `
        <button class="act-btn heal-btn ${hReady ? 'ready' : ''}" title="Field Medkit (35% ⚡): +22 HP (+10 Co-op), Cleanse &amp; 35% Guard">
          <i class="act-fill" style="width:${hFill}%"></i>
          <span class="act-label"><kbd class="kb-cap">${kHeal}</kbd> 💚 HEAL</span>
          <em class="tap-badge">${hReady ? '💚 +22HP' : `${Math.round(meter)}/35%`}</em>
        </button>` : '';
    return `
      <div class="skill-bar ${isBoss ? 'has-heal' : ''}">
        ${healBtnHtml}
        <button class="act-btn skill-btn ${skReady ? 'ready' : ''}" title="${escapeAttr(skMeta.desc || '')}">
          <i class="act-fill" style="width:${skFill}%"></i>
          <span class="act-label"><kbd class="kb-cap">${kSkill}</kbd> ${skMeta.icon} ${skMeta.short}</span>
          <em class="tap-badge">${skReady ? '⚡ TAP!' : `${Math.round(meter)}/50%`}</em>
        </button>
        <button class="act-btn super-btn ${suReady ? 'ready' : ''}">
          <i class="act-fill" style="width:${meter}%"></i>
          <span class="act-label"><kbd class="kb-cap">${kSuper}</kbd> ${s.fighter.superIcon} ${s.fighter.superShort}</span>
          <em class="tap-badge">${suReady ? '🔥 TAP!' : `${Math.round(meter)}%`}</em>
        </button>
        <button class="act-btn awaken-btn ${awReady ? 'ready' : ''} ${awActive ? 'active' : ''}">
          <i class="act-fill" style="width:${awFill}%"></i>
          <span class="act-label"><kbd class="kb-cap">${kAwk}</kbd> 🔥 ${aw.short}</span>
          <em class="tap-badge">${awBadge}</em>
        </button>
      </div>
    `;
  }

  function buildTagButtonHtml(s) {
    const match = QF.Battle.getMatch();
    if (!match || !match.isRelay) return '';
    const hasBench = Array.isArray(s.roster) && s.roster.some((slot, idx) => idx !== s.activeIdx && !slot.ko && slot.hp > 0);
    const cd = Math.ceil(s.tagCooldown || 0);
    const ready = hasBench && cd <= 0 && s.lockout <= 0 && s.hp > 0;
    const lbl = !hasBench ? '🔄 LAST' : cd > 0 ? `🔄 ${cd}s` : '🔄 TAG';
    const k = s.side === 0 ? 'F' : '/';
    return `<button type="button" class="tag-btn ${ready ? 'ready' : 'disabled'}"><kbd class="kb-cap">${k}</kbd>${lbl}</button>`;
  }

  function bindActionBar(panel, sideIdx) {
    const hb = panel.querySelector('.heal-btn');
    const sk = panel.querySelector('.skill-btn');
    const su = panel.querySelector('.super-btn');
    const aw = panel.querySelector('.awaken-btn');
    const tb = panel.querySelector('.tag-btn');
    const bb = panel.querySelector('.bet-btn');
    const sb = panel.querySelector('.stance-btn');
    if (hb) {
      onTap(hb, () => {
        QF.Audio.unlock();
        if (QF.Battle.activateBossHeal) QF.Battle.activateBossHeal(sideIdx);
      });
    }
    if (sk) {
      onTap(sk, () => {
        QF.Audio.unlock();
        QF.Battle.activateSkill(sideIdx);
      });
    }
    if (su) {
      onTap(su, () => {
        QF.Audio.unlock();
        QF.Battle.activateSuper(sideIdx);
      });
    }
    if (aw) {
      onTap(aw, () => {
        QF.Audio.unlock();
        QF.Battle.activateAwaken(sideIdx);
      });
    }
    if (tb) {
      onTap(tb, () => {
        QF.Audio.unlock();
        QF.Battle.tagSwitch(sideIdx);
      });
    }
    if (bb) {
      onTap(bb, () => {
        QF.Audio.unlock();
        QF.Battle.toggleBet(sideIdx);
      });
    }
    if (sb) {
      onTap(sb, () => {
        QF.Audio.unlock();
        QF.Battle.cycleStance(sideIdx);
      });
    }
  }

  function clearActionPops() {
    ['actionPop1', 'actionPop2'].forEach((id, i) => {
      const el = $(id);
      if (!el) return;
      el.className = `action-pop ${i === 0 ? 'p1' : 'p2'}`;
      el.innerHTML = '';
    });
  }

  function showActionPop(sideIdx, fighter, type, title, subtitle = '') {
    const el = $(sideIdx === 0 ? 'actionPop1' : 'actionPop2');
    if (!el || !fighter) return;
    const mObj = QF.Battle.getMatch();
    const mSide = mObj && mObj.sides && mObj.sides[sideIdx];
    const isAwk = type === 'awaken' || Boolean(mSide && mSide.awakenTimer > 0);
    const pose = type === 'wrong' ? 'hit' : type === 'skill' ? 'skill' : 'attack';
    const localIdx = QF.getLocalSide ? QF.getLocalSide() : 0;
    const popSkin = mSide ? (mSide.cosmeticSkin || '') : (sideIdx === localIdx ? null : '');
    const imgUrl = QF.Characters.getSpriteUrl(fighter.id, pose, isAwk, popSkin);
    el.style.setProperty('--ap-color', (isAwk && fighter.awaken?.color) || fighter.color || '#00e5ff');
    el.style.setProperty('--ap-glow', (isAwk && fighter.awaken?.glow) || fighter.glow || '#ffd23f');
    el.style.setProperty('--ap-accent', fighter.accent || '#fde047');
    el.className = `action-pop ${sideIdx === 0 ? 'p1' : 'p2'}`;
    el.innerHTML = `
      <div class="ap-stage">
        <div class="ap-slash"><span class="ap-kanji">${escapeHtml(fighter.seal || 'VS')}</span></div>
        <div class="ap-halo"></div>
        <div class="ap-flip"><img class="ap-sprite" src="${imgUrl}" alt="${escapeAttr(fighter.name)}"></div>
        <div class="ap-tag">
          <b>${escapeHtml(title)}</b>
          ${subtitle ? `<small>${escapeHtml(subtitle)}</small>` : ''}
        </div>
      </div>
    `;
    void el.offsetWidth;
    el.onanimationend = () => {
      el.classList.remove('show', 'act-attack', 'act-skill', 'act-wrong', 'act-super', 'act-awaken');
    };
    el.classList.add('show', `act-${type}`);
  }

  function clearPanels() {
    clearActionPops();
    [0, 1].forEach(i => {
      const panel = $(i === 0 ? 'panel1' : 'panel2');
      const s = QF.Battle.getMatch()?.sides?.[i];
      if (!s) {
        panel.innerHTML = '';
        return;
      }
      panel.classList.remove('locked');
    panel.dataset.qseq = String(s.qSeq || 0);
    panel.dataset.speakText = '';
      panel.innerHTML = `
        <div class="p-kanji">${s.fighter.seal}</div>
        <div class="panel-top">
          <div class="qtimer"><i></i></div>
          <div class="pstat"><span class="ok">✓ ${s.correctCount}</span> / <span class="no">✗ ${s.wrongCount}</span></div>
        </div>
        <div class="qbox">
          <div class="qtext"><span>GET READY…</span></div>
        </div>
        ${buildActionBarHtml(s)}
        <div class="lock"></div>
      `;
    });
    requestAnimationFrame(() => syncArenaLayout(false));
  }

  function formatWorksheetSentence(raw) {
    return escapeHtml(raw)
      .replace(/\[\[CHECK\]\]([\s\S]*?)\[\[\/CHECK\]\]/g, '<span class="bt-check">$1</span>')
      .replace(/\[\[BUG\]\]([\s\S]*?)\[\[\/BUG\]\]/g, '<span class="bt-bug">$1</span>')
      .replace(/\[\[BLANK\]\]/g, '<span class="ex-blank"></span>')
      .replace(/_{3,}/g, '<span class="ex-blank short"></span>')
      .replace(/@@([^@]+)@@/g, '<span class="ex-err">$1</span>')
      .replace(/==([^=]+)==/g, '<span class="ex-ul">$1</span>');
  }

  function renderQuestionPanel(s) {
    const panel = $(s.side === 0 ? 'panel1' : 'panel2');
    const q = s.question;
    const letters = ['A', 'B', 'C', 'D'];
    const isWorksheet = Boolean(q.esent);
    const bodyText = isWorksheet ? q.esent : q.question;
    const qLen = bodyText.length;
    const qSizeCls = qLen > 88 ? 'long' : qLen > 54 ? 'med' : '';

    let cardHtml = '';
    if (isWorksheet) {
      const hasWb = Array.isArray(q.wordbank) && q.wordbank.length > 0;
      const wbHtml = hasWb ? `<div class="ex-wb">${escapeHtml(q.wordbank.join(' · '))}</div>` : '';
      const picHtml = q.pic ? `<img class="ex-pic" src="${escapeAttr(q.pic)}" alt="">` : '';
      const partLabel = q.part && /^[A-G]$/.test(q.part)
        ? `Part ${q.part}${q.partName ? `: ${q.partName}` : ''}`
        : (q.partName || (q.part ? `Part ${q.part}` : ''));
      const subMeta = [q.unit, partLabel].filter(Boolean).join(' · ');
      const creditText = q.pageTag || q.book || '';
      const creditHtml = creditText ? `<span class="ex-credit">${escapeHtml(creditText)}</span>` : '';
      const promptText = q.wprompt || q.hintTag || '';
      const promptHtml = promptText ? `<div class="ex-wprompt">${escapeHtml(promptText)}</div>` : '';
      const noHtml = q.exno ? `<div class="ex-no">${escapeHtml(q.exno)}</div>` : '';
      cardHtml = `
        <div class="ex-card ${q.pic ? 'has-pic' : ''}">
          <div class="ex-meta">
            <span class="ex-slet">${escapeHtml(q.part || '?')}</span>
            <span class="ex-part">${escapeHtml(subMeta)}</span>
            ${creditHtml}
            <button type="button" class="q-speak-btn" title="Listen to English sentence">🔊</button>
            ${wbHtml}
          </div>
          <div class="ex-body">
            ${picHtml}
            ${noHtml}
            <div class="ex-main">
              ${promptHtml}
              <div class="ex-esent ${qSizeCls}">${formatWorksheetSentence(q.esent)}</div>
            </div>
          </div>
        </div>
      `;
    } else {
      cardHtml = `<div class="qtext ${qSizeCls}"><button type="button" class="q-speak-btn q-speak-inline" title="Listen to English sentence">🔊</button><span>${formatQuestionHtml(q.question)}</span></div>`;
    }

    const task = s.bossTask || null;
    const isForge = Boolean(task && task.type === 'forge' && Array.isArray(task.tiles));
    const taskPillHtml = task
      ? `<div class="boss-task-pill bt-${escapeAttr(task.type || 'classic')}"><b>${escapeHtml(task.label)}</b><small>${escapeHtml(task.desc || '')}</small></div>`
      : '';
    const answerAreaHtml = isForge
      ? `
        <div class="forge-wrap">
          <div class="forge-tray"><span class="forge-ph">Tap phrase tiles in exact grammar order!</span></div>
          <div class="forge-actions">
            <button type="button" class="forge-util forge-undo">↺ UNDO</button>
            <button type="button" class="forge-util forge-clear">✕ CLEAR</button>
          </div>
          <div class="forge-tiles">
            ${task.tiles.map(tl => `<button type="button" class="forge-tile" data-tid="${tl.id}">${escapeHtml(tl.text)}</button>`).join('')}
          </div>
        </div>
      `
      : `
        <div class="answers count-${q.choices.length} ${task && task.type === 'parry' ? 'parry-mode' : ''}">
          ${q.choices.map((ch, idx) => {
            const kbKeys = s.side === 0 ? ['Q', 'W', 'E', 'R'] : ['U', 'I', 'O', 'P'];
            return `
            <button data-choice="${idx}" class="${ch.length > 40 ? 'long xlong' : ch.length > 22 ? 'long' : ''} ${s.eliminatedChoices.includes(idx) ? 'eliminated' : ''}">
              <kbd class="kb-cap">${kbKeys[idx] || ''}</kbd><b>${letters[idx] || ''}</b><span>${escapeHtml(ch)}</span>
            </button>
          `;
          }).join('')}
        </div>
      `;

    panel.classList.remove('locked');
    panel.dataset.qseq = String(s.qSeq || 0);
    panel.dataset.speakText = String(bodyText || '');
    const warnTxt = getSabotageBannerText(s);
    panel.innerHTML = `
      <div class="p-kanji">${s.fighter.seal}</div>
      <div class="panel-top">
        <div class="qtimer ${s.freezeTimer > 0 ? 'frozen' : ''}"><i></i></div>
        ${buildStanceButtonHtml(s)}
        ${buildBetButtonHtml(s)}
        ${buildTagButtonHtml(s)}
        <div class="pstat"><span class="ok">✓ ${s.correctCount}</span> / <span class="no">✗ ${s.wrongCount}</span></div>
      </div>
      ${buildIdentityBarHtml(s)}
      <div class="qbox">
        <div class="sabotage-banner ${warnTxt ? 'show' : ''}">${escapeHtml(warnTxt)}</div>
        ${taskPillHtml}
        ${isForge ? '' : cardHtml}
      </div>
      ${answerAreaHtml}
      ${buildActionBarHtml(s)}
      <div class="lock"></div>
    `;

    syncActionButtons(panel, s);
    syncPanelSabotage(s.side, s);
    syncPanelMeta(s.side, s);
    bindActionBar(panel, s.side);
    const speakBtn = panel.querySelector('.q-speak-btn');
    if (speakBtn) {
      onTap(speakBtn, e => {
        if (e && e.stopPropagation) e.stopPropagation();
        QF.Audio.unlock();
        if (QF.Audio.speakSentence) QF.Audio.speakSentence(bodyText);
      });
    }
    if (isForge) {
      const tray = panel.querySelector('.forge-tray');
      const undoBtn = panel.querySelector('.forge-undo');
      const clearBtn = panel.querySelector('.forge-clear');
      const tileBtns = Array.from(panel.querySelectorAll('.forge-tile'));
      const picked = [];
      let submitted = false;
      const syncTray = () => {
        if (!tray) return;
        if (!picked.length) {
          tray.innerHTML = '<span class="forge-ph">Tap phrase tiles in exact grammar order!</span>';
          return;
        }
        tray.innerHTML = picked.map((item, idx) => `<span class="forge-slot"><i>${idx + 1}</i>${escapeHtml(item.text)}</span>`).join('');
      };
      tileBtns.forEach(btn => {
        onTap(btn, () => {
          if (submitted || btn.classList.contains('used')) return;
          QF.Audio.unlock();
          QF.Audio.blip();
          btn.classList.add('used');
          picked.push({ id: Number(btn.dataset.tid), text: btn.textContent.trim(), btn });
          syncTray();
          if (picked.length === task.tiles.length) {
            submitted = true;
            const assembled = picked.map(x => x.text).join(' ').replace(/\s+/g, ' ').trim();
            const isOk = assembled === String(task.expectedText || '').replace(/\s+/g, ' ').trim();
            tray.classList.add(isOk ? 'forge-win' : 'forge-lose');
            QF.Battle.submitBossForge(s.side, isOk);
          }
        });
      });
      if (undoBtn) onTap(undoBtn, () => {
        if (submitted || !picked.length) return;
        QF.Audio.blip();
        const last = picked.pop();
        if (last && last.btn) last.btn.classList.remove('used');
        syncTray();
      });
      if (clearBtn) onTap(clearBtn, () => {
        if (submitted || !picked.length) return;
        QF.Audio.blip();
        picked.splice(0, picked.length);
        tileBtns.forEach(b => b.classList.remove('used'));
        syncTray();
      });
    } else {
      panel.querySelectorAll('.answers button').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.unlock();
          const choiceIdx = Number(btn.dataset.choice);
          QF.Battle.submitAnswer(s.side, choiceIdx);
        });
      });
    }
    requestAnimationFrame(() => syncArenaLayout(false));
  }

  function applyEliminatedChoices(sideIdx, eliminated) {
    const panel = $(sideIdx === 0 ? 'panel1' : 'panel2');
    panel.querySelectorAll('.answers button').forEach((btn, idx) => {
      if (eliminated.includes(idx)) btn.classList.add('eliminated');
    });
  }

  function updateQuestionTimer(sideIdx, ratio, frozen = false) {
    const panel = $(sideIdx === 0 ? 'panel1' : 'panel2');
    const qtimer = panel.querySelector('.qtimer');
    if (qtimer) qtimer.classList.toggle('frozen', frozen);
    const bar = panel.querySelector('.qtimer i');
    if (bar) bar.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`;
  }

  function markGuestPendingChoice(sideIdx, choiceIdx) {
    const panel = $(sideIdx === 0 ? 'panel1' : 'panel2');
    if (!panel) return;
    panel.querySelectorAll('.answers button').forEach((btn, idx) => {
      btn.classList.toggle('pending-pick', idx === choiceIdx);
    });
  }

  function markAnswerFeedback(sideIdx, chosenIdx, correctIdx, isCorrect) {
    const panel = $(sideIdx === 0 ? 'panel1' : 'panel2');
    const btns = panel.querySelectorAll('.answers button');
    let correctText = '';
    btns.forEach((btn, idx) => {
      btn.classList.remove('pending-pick');
      if (idx === correctIdx) {
        const sp = btn.querySelector('span');
        if (sp) correctText = sp.textContent || '';
      }
      if (idx === chosenIdx) {
        btn.classList.add(isCorrect ? 'right' : 'wrong');
      } else if (!isCorrect && idx === correctIdx) {
        btn.classList.add('right');
      } else {
        btn.classList.add('dim');
      }
    });
    const blank = panel.querySelector('.ex-blank');
    if (blank && correctText) {
      blank.innerHTML = `<span class="ex-ans">${escapeHtml(correctText)}</span>`;
      blank.classList.add('filled');
    }
    if (isCorrect && QF.STATE.settings && QF.STATE.settings.voiceReadAloud && QF.Audio && QF.Audio.speakSentence) {
      const isSingle = Boolean(QF.isSingleView && QF.isSingleView());
      const localSide = QF.getLocalSide ? QF.getLocalSide() : 0;
      if (!isSingle || sideIdx === localSide) {
        const rawSpeak = panel.dataset.speakText || '';
        const completed = correctText
          ? rawSpeak.replace(/\[\[BLANK\]\]|_{2,}/g, ' ' + correctText + ' ')
          : rawSpeak;
        QF.Audio.speakSentence(completed);
      }
    }
  }

  function pulsePanel(sideIdx, isCorrect, isBig = false) {
    const panel = $(sideIdx === 0 ? 'panel1' : 'panel2');
    if (!panel) return;
    const cls = isCorrect ? 'hit-flash' : 'miss-shake';
    panel.classList.remove('hit-flash', 'miss-shake');
    void panel.offsetWidth;
    panel.classList.add(cls);
    if (isBig && isCorrect) panel.style.borderColor = '#ffd23f';
    panel.onanimationend = () => {
      panel.classList.remove('hit-flash', 'miss-shake');
      if (isBig && isCorrect) panel.style.removeProperty('border-color');
    };
  }

  function setPanelLock(sideIdx, locked, label = '') {
    const panel = $(sideIdx === 0 ? 'panel1' : 'panel2');
    panel.classList.toggle('locked', locked);
    const lockEl = panel.querySelector('.lock');
    if (lockEl && label) lockEl.textContent = label;
  }

  let emoteTimers = [null, null];
  function showEmoteBubble(sideIdx, emoji, text) {
    const el = $(sideIdx === 1 ? 'emotePop1' : 'emotePop0');
    if (!el) return;
    if (QF.Audio && QF.Audio.emoteChime) QF.Audio.emoteChime();
    el.innerHTML = `<span class="ep-ico">${escapeHtml(emoji)}</span><b>${escapeHtml(text)}</b>`;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(emoteTimers[sideIdx]);
    emoteTimers[sideIdx] = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function showCombo(sideIdx, streak, isSuper) {
    if (streak < 2 && !isSuper) return;
    const el = $(sideIdx === 0 ? 'combo1' : 'combo2');
    el.innerHTML = isSuper ? 'SECRET TECHNIQUE!!' : `<span>${streak}</span> HIT!`;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }

  function showBanner(text, durationMs = 1200, isKO = false) {
    const b = $('banner');
    b.textContent = text;
    b.style.setProperty('--d', `${durationMs}ms`);
    b.classList.toggle('ko', isKO);
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
  }

  function renderTagInPanel(s) {
    const panel = $(s.side === 0 ? 'panel1' : 'panel2');
    if (!panel) return;
    panel.classList.remove('locked');
    panel.dataset.qseq = String(s.qSeq || 0);
    panel.dataset.speakText = '';
    panel.innerHTML = `
      <div class="p-kanji">${s.fighter.seal}</div>
      <div class="panel-top">
        <div class="qtimer"><i></i></div>
        ${buildBetButtonHtml(s)}
        ${buildTagButtonHtml(s)}
        <div class="pstat"><span class="ok">✓ ${s.correctCount}</span> / <span class="no">✗ ${s.wrongCount}</span></div>
      </div>
      ${buildIdentityBarHtml(s)}
      <div class="qbox">
        <div class="qtext"><span>🔥 ${escapeHtml(s.fighter.short)} TAGGING IN!</span></div>
      </div>
      ${buildActionBarHtml(s)}
      <div class="lock"></div>
    `;
    syncPanelSabotage(s.side, s);
    syncPanelMeta(s.side, s);
    requestAnimationFrame(() => syncArenaLayout(false));
  }

  function renderMistakeNotebook(match) {
    const box = $('resMistakes');
    const retryBtn = $('retryMistakesBtn');
    const localIdx = (QF.Net && QF.Net.isGuest && QF.Net.isGuest()) ? 1 : 0;
    const is2P = QF.STATE.settings && QF.STATE.settings.playMode === '2p' && !match.isBossSolo && !match.isDrill;
    const rawList = is2P
      ? [
          ...(match.sides[0].missedQuestions || []).map(m => ({ ...m, who: match.sides[0].name })),
          ...(match.sides[1].missedQuestions || []).map(m => ({ ...m, who: match.sides[1].name }))
        ]
      : ((match.sides[localIdx] && match.sides[localIdx].missedQuestions) || []);

    const seen = new Set();
    const list = [];
    rawList.forEach(item => {
      const key = item.id || item.prompt;
      if (!seen.has(key)) {
        seen.add(key);
        list.push(item);
      }
    });
    lastMissedRawQuestions = list.map(m => m.rawQuestion).filter(Boolean);

    if (retryBtn) {
      retryBtn.style.display = lastMissedRawQuestions.length ? '' : 'none';
      retryBtn.textContent = `🔁 RETRY MY MISTAKES (${lastMissedRawQuestions.length})`;
    }
    if (!box) return;
    if (!list.length) {
      box.style.display = 'block';
      box.innerHTML = `<div class="rm-perfect">🌟 <b>ZERO MISTAKES!</b> Clean sweep — no items in your Mistake Notebook this round.</div>`;
      return;
    }
    box.style.display = 'block';
    box.innerHTML = `
      <div class="rm-head">
        <b>📓 MISTAKE NOTEBOOK (${list.length} TO REVIEW)</b>
        <small>Check each grammar rule, then tap Retry My Mistakes!</small>
      </div>
      <div class="rm-list">
        ${list.map((m, idx) => {
          const speakFilled = String(m.prompt || '').replace(/_{2,}/g, m.correctText ? (' ' + m.correctText + ' ') : ' blank ');
          return `
          <div class="rm-item">
            <div class="rm-meta">
              <span class="rm-num">#${idx + 1}</span>
              ${m.part ? `<span class="rm-part">${escapeHtml(m.part)}</span>` : ''}
              ${m.pageTag ? `<span class="rm-page">${escapeHtml(m.pageTag)}</span>` : ''}
              ${m.who ? `<span class="rm-who">${escapeHtml(m.who)}</span>` : ''}
              <button type="button" class="rm-speak-btn" data-speak="${escapeAttr(speakFilled)}">🔊 LISTEN</button>
            </div>
            <div class="rm-q">${escapeHtml(m.prompt)}</div>
            <div class="rm-ans">
              <span class="rm-wrong">✗ Yours: ${escapeHtml(m.chosenText || 'Missed')}</span>
              <span class="rm-right">✓ Answer: ${escapeHtml(m.correctText || '')}</span>
            </div>
            <div class="rm-tip">💡 ${escapeHtml(m.ruleHint || '')}</div>
          </div>
        `;
        }).join('')}
      </div>
    `;
    box.querySelectorAll('.rm-speak-btn[data-speak]').forEach(btn => {
      onTap(btn, () => {
        QF.Audio.unlock();
        if (QF.Audio && QF.Audio.speakSentence) QF.Audio.speakSentence(btn.dataset.speak);
      });
    });
  }

  function setResultPet(petId, show) {
    const el = $('resPetImg');
    if (!el) return;
    const url = show && petId && petId !== 'pet_none' && QF.Characters && QF.Characters.getPetSpriteUrl
      ? QF.Characters.getPetSpriteUrl(petId, 'cheer')
      : '';
    if (url) {
      el.src = url;
      el.style.display = 'block';
    } else {
      el.style.display = 'none';
    }
  }

  function showResultScreen(match, winnerIdx) {
    lastResultIsExamSprint = Boolean(match && match.isExamSprint);
    lastResultIsTowerMode = Boolean(match && match.isTowerMode);
    if ($('kothResultBox')) $('kothResultBox').style.display = 'none';
    if ($('kothNextBtn')) $('kothNextBtn').style.display = 'none';
    const loreEl = $('bossLoreCard');
    if (match.isDrill) {
      if (loreEl) loreEl.style.display = 'none';
      const s0 = match.sides[0];
      const acc = s0.totalAnswered ? Math.round((s0.correctCount / s0.totalAnswered) * 100) : 0;
      const avg = s0.totalAnswered ? (s0.totalTimeUsed / s0.totalAnswered).toFixed(1) : '0.0';
      let rank = 'C';
      let rankCls = 'rank-b';
      if (acc >= 95) { rank = 'S+'; rankCls = 'rank-splus'; }
      else if (acc >= 85) { rank = 'S'; rankCls = 'rank-s'; }
      else if (acc >= 70) { rank = 'A'; rankCls = 'rank-a'; }
      else if (acc >= 55) { rank = 'B'; rankCls = 'rank-b'; }

      const rankEl = $('resRank');
      rankEl.className = `res-rank ${rankCls}`;
      rankEl.querySelector('b').textContent = rank;

      $('resFighterImg').src = QF.Characters.getSpriteUrl(s0.fighter.id, acc >= 70 ? 'victory' : 'idle');
      setResultPet(s0.cosmeticPet, acc >= 55);
      $('resWin').innerHTML = match.isExamSprint
        ? `⏱️ EXAM SPRINT DONE!<small>${escapeHtml(s0.name)} • ${s0.correctCount}/${s0.totalAnswered} Correct (${acc}%)</small>`
        : `🔁 MISTAKE DRILL DONE!<small>${escapeHtml(s0.name)} • ${s0.correctCount}/${s0.totalAnswered} Fixed (${acc}%)</small>`;
      $('resQuote').textContent = acc >= 80
        ? `“${s0.fighter.winQuote}”`
        : '“Review your Mistake Notebook below and drill again before Dec 28!”';

      $('resStats').innerHTML = `
        <div class="rs a">
          <h4>${escapeHtml(s0.name)} (${escapeHtml(s0.fighter.short)})</h4>
          <div>Score: <b>${s0.correctCount} / ${s0.totalAnswered}</b> (${acc}%)</div>
          <div>Avg Response: <b>${avg}s</b> • Best Combo: <b>${s0.maxCombo}</b></div>
        </div>
      `;
      renderMistakeNotebook(match);
      renderResultRewardsStrip();
      showScreen('result');
      return;
    }

    if (match.isBossRaid && match.boss) {
      const bDef = match.boss.def || (QF.BOSSES && QF.BOSSES[0]);
      const victory = winnerIdx >= 0;
      const heroSide = match.sides[0];
      const shownSides = match.isBossSolo ? [match.sides[0]] : match.sides;
      const totalCorrect = shownSides.reduce((sum, sd) => sum + (sd.correctCount || 0), 0);
      const totalAns = shownSides.reduce((sum, sd) => sum + (sd.totalAnswered || 0), 0);
      const acc = totalAns ? (totalCorrect / totalAns) * 100 : 0;

      let rank = victory ? 'A' : 'B';
      let rankCls = victory ? 'rank-a' : 'rank-b';
      if (victory && acc >= 90) { rank = 'S+'; rankCls = 'rank-splus'; }
      else if (victory && acc >= 75) { rank = 'S'; rankCls = 'rank-s'; }
      else if (!victory) { rank = acc >= 70 ? 'B' : 'C'; rankCls = 'rank-b'; }

      const rankEl = $('resRank');
      rankEl.className = `res-rank ${rankCls}`;
      rankEl.querySelector('b').textContent = rank;

      $('resFighterImg').src = victory
        ? QF.Characters.getSpriteUrl(heroSide.fighter.id, 'victory')
        : bDef.sprite;
      setResultPet(heroSide.cosmeticPet, victory);
      $('resWin').innerHTML = victory
        ? `🏆 BOSS DEFEATED!<small>${bDef.icon} ${escapeHtml(bDef.name)} • ${escapeHtml(bDef.subject)}</small>`
        : `💀 BOSS SURVIVED!<small>${bDef.icon} ${escapeHtml(bDef.name)} (${Math.ceil(match.boss.hp)}/${match.boss.maxHp} HP LEFT)</small>`;
      $('resQuote').textContent = victory
        ? `“${heroSide.fighter.winQuote}”`
        : `“${(bDef.quotes && bDef.quotes[0]) || 'Study the clue and try again!'}”`;

      $('resStats').innerHTML = shownSides.map((s, i) => {
        const sAcc = s.totalAnswered ? Math.round((s.correctCount / s.totalAnswered) * 100) : 0;
        const avg = s.totalAnswered ? (s.totalTimeUsed / s.totalAnswered).toFixed(1) : '0.0';
        return `
          <div class="rs ${i === 0 ? 'a' : 'b'}">
            <h4>${escapeHtml(s.name)} (${escapeHtml(s.fighter.short)})</h4>
            <div>Remaining HP: <b>${Math.ceil(s.hp)} / ${s.maxHp}</b></div>
            <div>Correct / Total: <b>${s.correctCount} / ${s.totalAnswered}</b> (${sAcc}%)</div>
            <div>Avg Response: <b>${avg}s</b></div>
            <div>Max Combo: <b>${s.maxCombo}</b> • Boss DMG: <b>${s.damageDealt}</b> • Awakenings: <b>${s.awakenActivations || 0}</b></div>
          </div>
        `;
      }).join('');

      if (loreEl) {
        loreEl.style.display = 'block';
        loreEl.innerHTML = `
          <div class="blc-head">🎓 KNOWLEDGE UNLOCKED • ${escapeHtml(bDef.subject)}</div>
          <div class="blc-title">${escapeHtml(bDef.factTitle)}</div>
          <div class="blc-body">${escapeHtml(bDef.factBody)}</div>
        `;
      }
      renderMistakeNotebook(match);
      renderResultRewardsStrip();
      showScreen('result');
      return;
    }

    if (loreEl) loreEl.style.display = 'none';
    const winner = match.sides[winnerIdx] || match.sides[0];
    const loser = match.sides[1 - (winnerIdx === 1 ? 1 : 0)] || match.sides[1];
    const kothBox = $('kothResultBox');
    const kothNextBtn = $('kothNextBtn');
    if (kothState && kothState.active && !match.isDrill && !match.isBossRaid) {
      const champRetained = String(winner.name || '').toUpperCase() === String(kothState.championName || '').toUpperCase();
      kothState.streak = champRetained ? (kothState.streak + 1) : 1;
      kothState.championName = winner.name;
      if (kothState.streak >= (kothState.bestStreak || 0)) {
        kothState.bestStreak = kothState.streak;
        kothState.bestHolder = winner.name;
      }
      if (kothState.challengers.length && kothState.challengers[0].toUpperCase() === match.sides[1].name.toUpperCase()) {
        kothState.challengers.shift();
      }
      if (loser && loser.name) kothState.challengers.push(loser.name);
      const nextChallenger = kothState.challengers[0] || 'Next Student';
      if (kothBox) {
        kothBox.style.display = 'block';
        kothBox.innerHTML = `
          <div class="krb-head">
            <span>👑 <b>KING OF THE HILL:</b> ${escapeHtml(kothState.championName)} STAYS ON THRONE! (${kothState.streak} WIN STREAK)</span>
            <small>Best Reign Today: <b>${escapeHtml(kothState.bestHolder)} (${kothState.bestStreak})</b></small>
          </div>
          <div class="krb-queue">Next Up: <b>${escapeHtml(nextChallenger)}</b> • Queue: ${kothState.challengers.map(n => escapeHtml(n)).join(' → ')}</div>
        `;
      }
      if (kothNextBtn) {
        kothNextBtn.style.display = '';
        kothNextBtn.textContent = `👑 NEXT CHALLENGER: ${nextChallenger.toUpperCase()} →`;
      }
    } else {
      if (kothBox) kothBox.style.display = 'none';
      if (kothNextBtn) kothNextBtn.style.display = 'none';
    }
    const accWin = winner.totalAnswered ? (winner.correctCount / winner.totalAnswered) * 100 : 0;
    const sumHp = sd => sd.roster.reduce((sum, slot) => sum + (slot.ko ? 0 : slot.hp), 0);
    const sumMax = sd => sd.roster.reduce((sum, slot) => sum + slot.maxHp, 0);
    const hpRatio = match.isRelay
      ? (sumMax(winner) > 0 ? sumHp(winner) / sumMax(winner) : 0)
      : ((winner.maxHp || match.maxHp) > 0 ? winner.hp / (winner.maxHp || match.maxHp) : 0);
    let rank = 'B';
    let rankCls = 'rank-b';
    if (accWin >= 90 && hpRatio >= 0.70) {
      rank = 'S+';
      rankCls = 'rank-splus';
    } else if (accWin >= 80) {
      rank = 'S';
      rankCls = 'rank-s';
    } else if (accWin >= 60) {
      rank = 'A';
      rankCls = 'rank-a';
    }
    const rankEl = $('resRank');
    rankEl.className = `res-rank ${rankCls}`;
    rankEl.querySelector('b').textContent = rank;

    const resLocalIdx = QF.getLocalSide ? QF.getLocalSide() : 0;
    const winSkinId = winnerIdx === resLocalIdx ? null : (winner.cosmeticSkin || '');
    $('resFighterImg').src = QF.Characters.getSpriteUrl(winner.fighter.id, 'victory', false, winSkinId);
    setResultPet(winner.cosmeticPet, true);
    const squadTxt = match.isRelay
      ? winner.roster.map(r => r.fighter.short).join(' • ')
      : winner.fighter.name;
    if (match.isTowerMode) {
      const flCleared = Number(match.towerCleared) || 0;
      $('resWin').innerHTML = `🗼 GRAMMAR TOWER — FLOOR ${flCleared} CLEARED!<small>${escapeHtml(match.sides[0].name)} • Relics: ${(match.sides[0].powerCards || []).length}</small>`;
    } else {
      $('resWin').innerHTML = `${escapeHtml(winner.name)} WINS!<small>${escapeHtml(squadTxt)} • ${match.topicName}</small>`;
    }
    $('resQuote').textContent = `“${winner.fighter.winQuote}”`;

    const cards = match.sides.map((s, i) => {
      const acc = s.totalAnswered ? Math.round((s.correctCount / s.totalAnswered) * 100) : 0;
      const avg = s.totalAnswered ? (s.totalTimeUsed / s.totalAnswered).toFixed(1) : '0.0';
      const who = match.isRelay ? s.roster.map(r => r.fighter.short).join(' / ') : s.fighter.short;
      const extraRelay = match.isRelay ? ` • Tags: <b>${s.tagsUsed || 0}</b>` : '';
      return `
        <div class="rs ${i === 0 ? 'a' : 'b'}">
          <h4>${escapeHtml(s.name)} (${escapeHtml(who)})</h4>
          <div>${match.isRelay ? 'Remaining HP' : 'Rounds Won'}: <b>${match.isRelay ? `${Math.ceil(sumHp(s))} / ${sumMax(s)}` : s.wins}</b></div>
          <div>Correct / Total: <b>${s.correctCount} / ${s.totalAnswered}</b> (${acc}%)</div>
          <div>Avg Response: <b>${avg}s</b></div>
          <div>Max Combo: <b>${s.maxCombo}</b> • Damage: <b>${s.damageDealt}</b> • Awakenings: <b>${s.awakenActivations || 0}</b>${extraRelay}</div>
        </div>
      `;
    }).join('');
    $('resStats').innerHTML = cards;
    renderMistakeNotebook(match);
    renderResultRewardsStrip();
    showScreen('result');
  }

  function initBattleControls() {
    onTap($('vsScreen'), enterBattleNow);

    onTap($('pauseBtn'), () => {
      QF.Battle.setPaused(true);
      if (QF.Audio.setPaused) QF.Audio.setPaused(true);
      $('pauseMenu').classList.add('show');
    });

    onTap($('resumeBtn'), () => {
      $('pauseMenu').classList.remove('show');
      QF.Battle.setPaused(false);
      if (QF.Audio.setPaused) QF.Audio.setPaused(false);
    });

    onTap($('restartRoundBtn'), () => {
      $('pauseMenu').classList.remove('show');
      if (QF.Audio.setPaused) QF.Audio.setPaused(false);
      QF.Battle.stopMatch();
      QF.Battle.startMatch();
    });

    if ($('kothNextBtn')) {
      onTap($('kothNextBtn'), () => {
        if (!kothState || !kothState.active || !kothState.challengers.length) return;
        QF.Audio.unlock(); QF.Audio.select();
        QF.Battle.stopMatch();
        QF.STATE.settings.smartboardMode = true;
        QF.STATE.settings.phoneView = 'desktop';
        QF.STATE.settings.playMode = '2p';
        QF.STATE.settings.bossMode = false;
        QF.STATE.settings.teamMode = '1v1';
        QF.STATE.settings.winsRequired = 1;
        QF.STATE.settings.roundTime = 60;
        const m = QF.Battle.getMatch();
        const prevWinner = m && (m.sides[m.finalWinnerIdx] || m.sides[0]);
        if (prevWinner && prevWinner.fighter) QF.STATE.players[0].fighterId = prevWinner.fighter.id;
        QF.STATE.players[0].name = String(kothState.championName || 'CHAMPION').toUpperCase().slice(0, 16);
        QF.STATE.players[1].name = String(kothState.challengers[0] || 'CHALLENGER').toUpperCase().slice(0, 16);
        const pool = (QF.FIGHTERS || []).filter(f => f.id !== QF.STATE.players[0].fighterId);
        if (pool.length) QF.STATE.players[1].fighterId = pool[Math.floor(Math.random() * pool.length)].id;
        QF.STATE.players[0].ready = false;
        QF.STATE.players[1].ready = false;
        syncClassroomControls();
        syncViewportMode();
        renderSelectScreen();
        showScreen('select');
      });
    }

    onTap($('quitBtn'), () => {
      $('pauseMenu').classList.remove('show');
      if (QF.Audio.setPaused) QF.Audio.setPaused(false);
      QF.Battle.stopMatch();
      kothState = null;
      if (QF.Net && QF.Net.isOnline && QF.Net.isOnline()) {
        QF.Net.leaveRoom();
        QF.STATE.settings.playMode = '2p';
        syncViewportMode();
      }
      showScreen('title');
    });

    onTap($('muteBtn'), () => {
      QF.STATE.settings.muted = !QF.STATE.settings.muted;
      if (!QF.STATE.settings.muted) QF.Audio.unlock();
      if (QF.Audio.applySettings) QF.Audio.applySettings();
      syncAudioButtons();
    });

    onTap($('rematchBtn'), () => {
      QF.Audio.select();
      if (lastResultIsExamSprint) {
        QF.STATE.settings.playMode = 'solo';
        QF.STATE.settings.bossMode = false;
        syncViewportMode();
        showScreen('battle');
        QF.Battle.startExamSprint();
        return;
      }
      if (lastResultIsTowerMode) {
        QF.STATE.settings.playMode = 'solo';
        QF.STATE.settings.bossMode = false;
        syncViewportMode();
        showScreen('battle');
        if (QF.Battle.startGrammarTower) QF.Battle.startGrammarTower();
        return;
      }
      if (QF.Net && QF.Net.isGuest && QF.Net.isGuest()) {
        QF.Net.sendRelay({ ev: 'rematch' });
        return;
      }
      if (QF.Net && QF.Net.isHost && QF.Net.isHost()) {
        QF.Net.sendRelay({ ev: 'vs_intro', p0: QF.STATE.players[0], p1: QF.STATE.players[1] });
      }
      launchVSIntro();
    });

    if ($('retryMistakesBtn')) {
      onTap($('retryMistakesBtn'), () => {
        if (!lastMissedRawQuestions.length) return;
        QF.Audio.unlock();
        QF.Audio.select();
        QF.STATE.settings.playMode = 'solo';
        QF.STATE.settings.bossMode = false;
        syncViewportMode();
        showScreen('battle');
        QF.Battle.startMistakeRetry(lastMissedRawQuestions);
      });
    }

    onTap($('reselectBtn'), () => {
      QF.Audio.blip();
      QF.Battle.stopMatch();
      QF.STATE.players[0].ready = false;
      QF.STATE.players[1].ready = false;
      if (QF.Net && QF.Net.isOnline && QF.Net.isOnline()) {
        QF.Net.sendRelay({ ev: 'reselect' });
      }
      renderSelectScreen();
      showScreen('select');
    });

    onTap($('menuBtn'), () => {
      QF.Audio.blip();
      QF.Battle.stopMatch();
      kothState = null;
      if (QF.Net && QF.Net.isOnline && QF.Net.isOnline()) {
        QF.Net.leaveRoom();
        QF.STATE.settings.playMode = '2p';
        syncViewportMode();
      }
      showScreen('title');
    });
  }

  function showDraftOverlay(draftState, match) {
    const ov = $('draftOverlay');
    if (!ov || !draftState) return;
    $('draftTitle').textContent = draftState.title || 'POWER DRAFT — PICK 1 UPGRADE!';
    [0, 1].forEach(sideIdx => {
      const col = $(sideIdx === 0 ? 'draftCol0' : 'draftCol1');
      const s = match && match.sides && match.sides[sideIdx];
      const f = s && s.fighter;
      const opts = draftState.options[sideIdx] || [];
      col.innerHTML = `
        <div class="draft-player-head">
          <b>${escapeHtml((s && s.name) || `PLAYER ${sideIdx + 1}`)}</b>
          <span>${f ? escapeHtml(f.short) : ''}</span>
        </div>
        <div class="draft-cards">
          ${opts.map(card => `
            <button type="button" class="draft-card" data-card="${card.id}" style="--dc:${card.color}">
              <span class="dc-icon">${card.icon}</span>
              <span class="dc-body">
                <b>${escapeHtml(card.name)}</b>
                <small>${escapeHtml(card.desc)}</small>
              </span>
            </button>
          `).join('')}
        </div>
        <div class="draft-status">TAP 1 CARD TO EQUIP</div>
      `;
      col.querySelectorAll('.draft-card').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.unlock();
          QF.Battle.pickPowerCard(sideIdx, btn.dataset.card);
        });
      });
    });
    updateDraftOverlay(draftState);
    ov.classList.add('show');
  }

  function updateDraftOverlay(draftState) {
    if (!draftState) return;
    const sec = Math.max(0, Math.ceil(draftState.timer || 0));
    const ratio = Math.max(0, Math.min(1, (draftState.timer || 0) / (draftState.maxTimer || 8)));
    if ($('draftTimerNum')) $('draftTimerNum').textContent = `${sec}s`;
    if ($('draftTimerFill')) $('draftTimerFill').style.transform = `scaleX(${ratio})`;
    [0, 1].forEach(sideIdx => {
      const col = $(sideIdx === 0 ? 'draftCol0' : 'draftCol1');
      if (!col) return;
      const picked = draftState.picks[sideIdx];
      col.classList.toggle('picked', Boolean(picked));
      col.querySelectorAll('.draft-card').forEach(btn => {
        const isOn = btn.dataset.card === picked;
        btn.classList.toggle('selected', isOn);
        btn.classList.toggle('dim', Boolean(picked) && !isOn);
      });
      const st = col.querySelector('.draft-status');
      if (st) st.textContent = picked ? '✓ EQUIPPED — WAITING FOR RIVAL' : 'TAP 1 CARD TO EQUIP';
    });
  }

  function hideDraftOverlay() {
    const ov = $('draftOverlay');
    if (ov) ov.classList.remove('show');
  }

  function showClashOverlay(clashState, match) {
    const ov = $('clashOverlay');
    if (!ov || !clashState || !clashState.question) return;
    const q = clashState.question;
    const qBox = $('clashQuestionBox');
    const subMeta = [q.unit, q.partName, q.pageTag || q.book].filter(Boolean).join(' · ');
    const promptText = q.wprompt || q.hintTag || '';
    qBox.innerHTML = `
      <div class="ex-card">
        <div class="ex-meta">
          <span class="ex-slet">${escapeHtml(q.part || '?')}</span>
          <span class="ex-part">${escapeHtml(subMeta)}</span>
        </div>
        <div class="ex-body">
          ${q.exno ? `<div class="ex-no">${escapeHtml(q.exno)}</div>` : ''}
          <div class="ex-main">
            ${promptText ? `<div class="ex-wprompt">${escapeHtml(promptText)}</div>` : ''}
            <div class="ex-esent">${q.esent ? formatWorksheetSentence(q.esent) : formatQuestionHtml(q.question)}</div>
          </div>
        </div>
      </div>
    `;
    const letters = ['A', 'B', 'C', 'D'];
    [0, 1].forEach(sideIdx => {
      const box = $(sideIdx === 0 ? 'clashAns0' : 'clashAns1');
      const s = match && match.sides && match.sides[sideIdx];
      box.classList.remove('busted', 'won');
      box.innerHTML = `
        <div class="clash-player-lbl">${escapeHtml((s && s.name) || `P${sideIdx + 1}`)}</div>
        <div class="clash-btns">
          ${q.choices.map((ch, idx) => `
            <button type="button" data-choice="${idx}">
              <b>${letters[idx]}</b><span>${escapeHtml(ch)}</span>
            </button>
          `).join('')}
        </div>
      `;
      box.querySelectorAll('button').forEach(btn => {
        onTap(btn, () => {
          QF.Audio.unlock();
          QF.Battle.submitClashAnswer(sideIdx, Number(btn.dataset.choice));
        });
      });
    });
    updateClashTimer(1);
    ov.classList.add('show');
  }

  function updateClashTimer(ratio) {
    const fill = $('clashTimerFill');
    if (fill) fill.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`;
  }

  function markClashBusted(sideIdx) {
    const box = $(sideIdx === 0 ? 'clashAns0' : 'clashAns1');
    if (box) box.classList.add('busted');
  }

  function resolveClashOverlay(winnerIdx, choiceIdx, correctIdx) {
    [0, 1].forEach(sideIdx => {
      const box = $(sideIdx === 0 ? 'clashAns0' : 'clashAns1');
      if (!box) return;
      box.classList.toggle('won', sideIdx === winnerIdx);
      box.querySelectorAll('button').forEach((btn, idx) => {
        if (idx === correctIdx) btn.classList.add('right');
        else if (sideIdx === winnerIdx && idx === choiceIdx) btn.classList.add('right');
        else btn.classList.add('dim');
      });
    });
  }

  function hideClashOverlay() {
    const ov = $('clashOverlay');
    if (ov) ov.classList.remove('show');
  }

  function syncArenaEvent(ev) {
    const bar = $('arenaEventBar');
    if (!bar) return;
    if (!ev) {
      bar.classList.remove('show');
      bar.innerHTML = '';
      return;
    }
    const sec = Math.max(0, Math.ceil(ev.timer || 0));
    const pct = Math.max(0, Math.min(100, ((ev.timer || 0) / (ev.maxTimer || 10)) * 100));
    bar.style.setProperty('--ev-col', ev.color || '#00e5ff');
    if (!bar.classList.contains('show') || bar.dataset.evId !== ev.id) {
      bar.dataset.evId = ev.id;
      bar.innerHTML = `
        <span class="ev-tag">${ev.icon} ${escapeHtml(ev.name)}</span>
        <span class="ev-rule">${escapeHtml(ev.rule)}</span>
        <span class="ev-time">${sec}s</span>
        <span class="ev-prog"><i style="width:${pct}%"></i></span>
      `;
      bar.classList.add('show');
    } else {
      const tm = bar.querySelector('.ev-time');
      const fill = bar.querySelector('.ev-prog i');
      if (tm) tm.textContent = `${sec}s`;
      if (fill) fill.style.width = `${pct}%`;
    }
  }

  function formatQuestionHtml(raw) {
    return escapeHtml(raw)
      .replace(/\[\[CHECK\]\]([\s\S]*?)\[\[\/CHECK\]\]/g, '<span class="bt-check">$1</span>')
      .replace(/\[\[BUG\]\]([\s\S]*?)\[\[\/BUG\]\]/g, '<span class="bt-bug">$1</span>')
      .replace(/_{3,}/g, '<span class="q-blank">$&</span>')
      .replace(/@@([^@]+)@@/g, '<span class="q-err">$1</span>');
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeAttr(str) {
    return escapeHtml(str);
  }

  return {
    init() {
      initTitleScreen();
      initKeyboard();
      initBattleControls();
      initArenaObserver();
      const queryRoom = QF.Net && QF.Net.parseRoomFromQuery ? QF.Net.parseRoomFromQuery() : '';
      const queryDemo = QF.Net && QF.Net.parseDemoFromQuery ? QF.Net.parseDemoFromQuery() : '';
      const queryPad = QF.Net && QF.Net.parsePadFromQuery ? QF.Net.parsePadFromQuery() : '';
      if (queryRoom) {
        QF.STATE.settings.playMode = 'online';
      } else if (window.innerWidth <= 820 && QF.STATE.settings.playMode === '2p') {
        QF.STATE.settings.playMode = 'solo';
      }
      syncViewportMode();
      syncClassroomControls();
      const queryWorld = (typeof window !== 'undefined' && window.location && window.location.search)
        ? String(new URLSearchParams(window.location.search).get('world') || '').toLowerCase()
        : '';
      if (queryWorld === 'studio' && !queryPad) {
        window.location.replace('studio.html');
        return;
      }
      showScreen('title');
      if (queryPad) {
        if (QF.Net && QF.Net.isServerAvailable && QF.Net.isServerAvailable()) QF.Net.connect();
        if (window.__qfOpenPhonePad) window.__qfOpenPhonePad(queryPad);
        setTimeout(() => {
          if (QF.Net && QF.Net.joinPadSession) QF.Net.joinPadSession(queryPad, -1, '');
        }, 450);
        return;
      }
      if (QF.Net && QF.Net.requestLeaderboard) {
        renderClassWarStrip(QF.Net.requestLeaderboard());
      }
      if (QF.Net && QF.Net.requestWorldBoss) {
        renderWorldBossCard(QF.Net.requestWorldBoss());
      }
      try { if (window.localStorage) window.localStorage.removeItem('qf_onboard_skipped'); } catch (_) {}
      let hasTok = false;
      try { hasTok = Boolean(window.localStorage && window.localStorage.getItem('qf_auth_token')); } catch (_) {}
      const alreadyIn = isAccountUnlocked();
      const srvAvail = Boolean(QF.Net && QF.Net.isServerAvailable && QF.Net.isServerAvailable());
      if (srvAvail) QF.Net.connect();
      if (queryDemo && !alreadyIn && QF.Net && QF.Net.loginGuestDemo) {
        if (queryRoom) pendingRoomInvite = queryRoom;
        QF.Net.loginGuestDemo('', queryDemo);
        authResumeGuardTimer = setTimeout(() => {
          if (!isAccountUnlocked()) openAccountGate('🎭 <b>Visitor Demo</b> — Enter passcode to try!', 'guest');
        }, 4000);
      } else if (queryRoom) {
        if (alreadyIn) {
          openOnlineModal(queryRoom, true);
        } else {
          pendingRoomInvite = queryRoom;
          const roomMsg = `🔒 <b>Account Required!</b> Sign up or log in to join Room <b>${escapeHtml(queryRoom)}</b>.`;
          if (hasTok && srvAvail) {
            authResumeGuardTimer = setTimeout(() => {
              if (!isAccountUnlocked()) openAccountGate(roomMsg);
            }, 3500);
          } else {
            openAccountGate(roomMsg);
          }
        }
      } else if (!alreadyIn) {
        if (hasTok && srvAvail) {
          authResumeGuardTimer = setTimeout(() => {
            if (!isAccountUnlocked()) openAccountGate();
          }, 3500);
        } else {
          openAccountGate();
        }
      }
    },
    showScreen,
    syncViewportMode,
    syncArenaLayout,
    initBattleHUD,
    syncSideIdentity,
    updateBattleHUD,
    updateClock,
    clearPanels,
    renderTagInPanel,
    syncPanelSabotage,
    syncPanelMeta,
    showPanelToast,
    shuffleChoices,
    showDraftOverlay,
    updateDraftOverlay,
    hideDraftOverlay,
    showClashOverlay,
    updateClashTimer,
    markClashBusted,
    resolveClashOverlay,
    hideClashOverlay,
    syncArenaEvent,
    showActionPop,
    clearActionPops,
    renderQuestionPanel,
    applyEliminatedChoices,
    updateQuestionTimer,
    markGuestPendingChoice,
    markAnswerFeedback,
    updateNetSyncBadge,
    pulsePanel,
    setPanelLock,
    showCombo,
    showBanner,
    showStageToast,
    showResultScreen,
    onStoryNodeComplete,
    onStoryBossFinish,
    showStoryBattleCutin,
    hideStoryBattleCutin
  };
})();
