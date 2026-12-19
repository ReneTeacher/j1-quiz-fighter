// Entry point: preload SVG fighter rigs & stages, wire hotkeys, run 60fps requestAnimationFrame loop
window.QF = window.QF || {};

(() => {
  if (QF.Stage3D && QF.Stage3D.init) QF.Stage3D.init(document.getElementById('stage3d'));
  QF.Renderer.preloadAll();
  QF.UI.init();

  // Classroom & Presenter Keyboard Mode (IME-safe via physical e.code with e.key fallback):
  // Fight P1/Local: Q/W/E/R (1-4) -> A/B/C/D (or Forge Tiles 1-6, Backspace -> Undo), T/5 -> Skill, Y/6 -> Super, G -> Awaken, H -> Raid Heal, B -> Bet, V -> Stance, F -> Tag
  // Fight P2: U/I/O/P (7-0) -> A/B/C/D, [ -> Skill, ] -> Super, \ -> Awaken, ' -> Raid Heal, ; -> Bet, . -> Stance, / -> Tag
  // Draft: P1 Q/W/E (1/2/3), P2 U/I/O (7/8/9) | Clash: P1 Q/W/E/R (1-4), P2 U/I/O/P (7-0)
  window.addEventListener('keydown', e => {
    if (QF.STATE.screen === 'brawl' && QF.Brawl && QF.Brawl.handleKeyDown) {
      QF.Audio.unlock();
      QF.Brawl.handleKeyDown(e);
      return;
    }
    if (QF.STATE.screen !== 'battle') return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    const m = QF.Battle && QF.Battle.getMatch ? QF.Battle.getMatch() : null;
    if (!m || m.paused) return;
    const code = e.code || '';
    const k = (e.key || '').toUpperCase();
    const isSingle = Boolean(QF.isSingleView && QF.isSingleView());
    const p1Side = isSingle && QF.getLocalSide ? QF.getLocalSide() : 0;

    const p1CodeMap = { KeyQ: 0, KeyW: 1, KeyE: 2, KeyR: 3, Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };
    const p2CodeMap = { KeyU: 0, KeyI: 1, KeyO: 2, KeyP: 3, Digit7: 0, Digit8: 1, Digit9: 2, Digit0: 3 };
    const p1KeyMap = { Q: 0, W: 1, E: 2, R: 3, '1': 0, '2': 1, '3': 2, '4': 3 };
    const p2KeyMap = { U: 0, I: 1, O: 2, P: 3, '7': 0, '8': 1, '9': 2, '0': 3 };
    const p1Ans = (code in p1CodeMap) ? p1CodeMap[code] : (k in p1KeyMap ? p1KeyMap[k] : -1);
    const p2Ans = (code in p2CodeMap) ? p2CodeMap[code] : (k in p2KeyMap ? p2KeyMap[k] : -1);

    if (m.phase === 'draft' && m.draftState && m.draftState.active) {
      const ds = m.draftState;
      const p1D = (p1Ans >= 0 && p1Ans <= 2) ? p1Ans : -1;
      const p2D = (p2Ans >= 0 && p2Ans <= 2) ? p2Ans : -1;
      if (p1D >= 0 && ds.options && ds.options[p1Side] && ds.options[p1Side][p1D]) {
        QF.Audio.unlock();
        QF.Battle.pickPowerCard(p1Side, ds.options[p1Side][p1D].id);
      } else if (!isSingle && p2D >= 0 && ds.options && ds.options[1] && ds.options[1][p2D]) {
        QF.Audio.unlock();
        QF.Battle.pickPowerCard(1, ds.options[1][p2D].id);
      }
      return;
    }

    if (m.phase === 'clash' && m.clashState && m.clashState.active) {
      if (p1Ans >= 0) {
        QF.Audio.unlock();
        QF.Battle.submitClashAnswer(p1Side, p1Ans);
      } else if (!isSingle && p2Ans >= 0) {
        QF.Audio.unlock();
        QF.Battle.submitClashAnswer(1, p2Ans);
      }
      return;
    }

    if (m.phase !== 'fight') return;

    // Boss Raid Spell Forge keyboard tile selection (1-6 / Backspace Undo)
    const forgeSide = m.sides && m.sides[p1Side];
    if (forgeSide && forgeSide.bossTask && forgeSide.bossTask.type === 'forge' && forgeSide.hp > 0 && forgeSide.lockout <= 0) {
      const digitMatch = code.match(/^Digit([1-6])$/) || k.match(/^([1-6])$/);
      if (digitMatch) {
        const panel = document.getElementById(p1Side === 0 ? 'panel1' : 'panel2');
        const tiles = panel ? Array.from(panel.querySelectorAll('.forge-tile:not(.used)')) : [];
        const pick = tiles[Number(digitMatch[1]) - 1];
        if (pick) {
          QF.Audio.unlock();
          pick.click();
          return;
        }
      } else if (code === 'Backspace' || e.key === 'Backspace') {
        const panel = document.getElementById(p1Side === 0 ? 'panel1' : 'panel2');
        const undo = panel ? panel.querySelector('.forge-undo') : null;
        if (undo) {
          e.preventDefault();
          undo.click();
          return;
        }
      }
    }

    if (p1Ans >= 0) {
      QF.Audio.unlock();
      QF.Battle.submitAnswer(p1Side, p1Ans);
    } else if (code === 'KeyT' || code === 'Digit5' || k === 'T' || k === '5') {
      QF.Audio.unlock();
      QF.Battle.activateSkill(p1Side);
    } else if (code === 'KeyY' || code === 'Digit6' || k === 'Y' || k === '6') {
      QF.Audio.unlock();
      QF.Battle.activateSuper(p1Side);
    } else if (code === 'KeyG' || k === 'G') {
      QF.Audio.unlock();
      QF.Battle.activateAwaken(p1Side);
    } else if (code === 'KeyH' || k === 'H') {
      QF.Audio.unlock();
      if (QF.Battle.activateBossHeal) QF.Battle.activateBossHeal(p1Side);
    } else if (code === 'KeyB' || k === 'B') {
      QF.Audio.unlock();
      QF.Battle.toggleBet(p1Side);
    } else if (code === 'KeyV' || k === 'V') {
      QF.Audio.unlock();
      QF.Battle.cycleStance(p1Side);
    } else if (code === 'KeyF' || k === 'F') {
      QF.Audio.unlock();
      QF.Battle.tagSwitch(p1Side);
    } else if (!isSingle && p2Ans >= 0) {
      QF.Audio.unlock();
      QF.Battle.submitAnswer(1, p2Ans);
    } else if (!isSingle && (code === 'BracketLeft' || k === '[')) {
      QF.Audio.unlock();
      QF.Battle.activateSkill(1);
    } else if (!isSingle && (code === 'BracketRight' || k === ']')) {
      QF.Audio.unlock();
      QF.Battle.activateSuper(1);
    } else if (!isSingle && (code === 'Backslash' || e.key === '\\')) {
      QF.Audio.unlock();
      QF.Battle.activateAwaken(1);
    } else if (!isSingle && (code === 'Quote' || e.key === "'")) {
      QF.Audio.unlock();
      if (QF.Battle.activateBossHeal) QF.Battle.activateBossHeal(1);
    } else if (!isSingle && (code === 'Semicolon' || e.key === ';')) {
      QF.Audio.unlock();
      QF.Battle.toggleBet(1);
    } else if (!isSingle && (code === 'Period' || e.key === '.')) {
      QF.Audio.unlock();
      QF.Battle.cycleStance(1);
    } else if (!isSingle && (code === 'Slash' || e.key === '/')) {
      e.preventDefault();
      QF.Audio.unlock();
      QF.Battle.tagSwitch(1);
    }
  });

  window.addEventListener('keyup', e => {
    if (QF.STATE.screen === 'brawl' && QF.Brawl && QF.Brawl.handleKeyUp) {
      QF.Brawl.handleKeyUp(e);
    }
  });

  document.addEventListener('contextmenu', e => {
    if (QF.STATE.screen === 'battle' || QF.STATE.screen === 'brawl') e.preventDefault();
  });

  let bootSplashDone = false;
  function dismissBootSplash() {
    if (bootSplashDone) return;
    bootSplashDone = true;
    const sp = document.getElementById('bootSplash');
    if (!sp) return;
    sp.classList.add('hide');
    setTimeout(() => { try { sp.style.display = 'none'; } catch {} }, 420);
  }
  setTimeout(dismissBootSplash, 850);

  let lastTime = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    dismissBootSplash();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    try {
      if (QF.STATE.screen === 'brawl' && QF.Brawl) {
        QF.Brawl.update(rawDt);
        QF.Brawl.render(now / 1000);
        return;
      }
      const match = QF.Battle.getMatch();
      if (QF.STATE.screen === 'battle' && match) {
        QF.Battle.update(rawDt);
      } else if (QF.STATE.screen === 'result') {
        const { w, h } = QF.Renderer.getSize();
        const stage = QF.STAGES[QF.STATE.settings.stageIndex] || QF.STAGES[0];
        QF.Effects.update(rawDt, w, h, stage.id);
      }

      if (QF.Stage3D && QF.Stage3D.render) {
        QF.Stage3D.render(now / 1000, rawDt, QF.STATE.screen === 'battle' ? match : null);
      }
      QF.Renderer.render(QF.STATE.screen === 'battle' ? match : null, now / 1000);
    } catch (err) {
      if (window.console && console.error) console.error('[QF frame]', err);
    }
  }

  requestAnimationFrame(frame);
})();
