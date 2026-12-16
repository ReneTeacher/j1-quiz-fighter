// Entry point: preload SVG fighter rigs & stages, wire hotkeys, run 60fps requestAnimationFrame loop
window.QF = window.QF || {};

(() => {
  if (QF.Stage3D && QF.Stage3D.init) QF.Stage3D.init(document.getElementById('stage3d'));
  QF.Renderer.preloadAll();
  QF.UI.init();

  // Classroom & Presenter Keyboard Mode:
  // Fight P1: Q/W/E/R (1-4) -> A/B/C/D, T/5 -> Skill, Y/6 -> Super, G -> Awaken, H -> Raid Heal, B -> Bet, V -> Stance, F -> Tag
  // Fight P2: U/I/O/P (7-0) -> A/B/C/D, [ -> Skill, ] -> Super, \ -> Awaken, ' -> Raid Heal, ; -> Bet, . -> Stance, / -> Tag
  // Draft: P1 Q/W/E (1/2/3), P2 U/I/O (7/8/9) | Clash: P1 Q/W/E/R (1-4), P2 U/I/O/P (7-0)
  window.addEventListener('keydown', e => {
    if (QF.STATE.screen !== 'battle') return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    const m = QF.Battle && QF.Battle.getMatch ? QF.Battle.getMatch() : null;
    if (!m || m.paused) return;
    const k = e.key.toUpperCase();
    const p1Map = { Q: 0, W: 1, E: 2, R: 3, '1': 0, '2': 1, '3': 2, '4': 3 };
    const p2Map = { U: 0, I: 1, O: 2, P: 3, '7': 0, '8': 1, '9': 2, '0': 3 };

    if (m.phase === 'draft' && m.draftState && m.draftState.active) {
      const ds = m.draftState;
      const p1D = { Q: 0, W: 1, E: 2, '1': 0, '2': 1, '3': 2 };
      const p2D = { U: 0, I: 1, O: 2, '7': 0, '8': 1, '9': 2 };
      if (k in p1D && ds.offers && ds.offers[0] && ds.offers[0][p1D[k]]) {
        QF.Audio.unlock();
        QF.Battle.pickPowerCard(0, ds.offers[0][p1D[k]].id);
      } else if (k in p2D && ds.offers && ds.offers[1] && ds.offers[1][p2D[k]]) {
        QF.Audio.unlock();
        QF.Battle.pickPowerCard(1, ds.offers[1][p2D[k]].id);
      }
      return;
    }

    if (m.phase === 'clash' && m.clashState && m.clashState.active) {
      if (k in p1Map) {
        QF.Audio.unlock();
        QF.Battle.submitClashAnswer(0, p1Map[k]);
      } else if (k in p2Map) {
        QF.Audio.unlock();
        QF.Battle.submitClashAnswer(1, p2Map[k]);
      }
      return;
    }

    if (m.phase !== 'fight') return;
    if (k in p1Map) {
      QF.Audio.unlock();
      QF.Battle.submitAnswer(0, p1Map[k]);
    } else if (k === 'T' || k === '5') {
      QF.Audio.unlock();
      QF.Battle.activateSkill(0);
    } else if (k === 'Y' || k === '6') {
      QF.Audio.unlock();
      QF.Battle.activateSuper(0);
    } else if (k === 'G') {
      QF.Audio.unlock();
      QF.Battle.activateAwaken(0);
    } else if (k === 'H') {
      QF.Audio.unlock();
      if (QF.Battle.activateBossHeal) QF.Battle.activateBossHeal(0);
    } else if (k === 'B') {
      QF.Audio.unlock();
      QF.Battle.toggleBet(0);
    } else if (k === 'V') {
      QF.Audio.unlock();
      QF.Battle.cycleStance(0);
    } else if (k === 'F') {
      QF.Audio.unlock();
      QF.Battle.tagSwitch(0);
    } else if (k in p2Map) {
      QF.Audio.unlock();
      QF.Battle.submitAnswer(1, p2Map[k]);
    } else if (k === '[') {
      QF.Audio.unlock();
      QF.Battle.activateSkill(1);
    } else if (k === ']') {
      QF.Audio.unlock();
      QF.Battle.activateSuper(1);
    } else if (e.key === '\\') {
      QF.Audio.unlock();
      QF.Battle.activateAwaken(1);
    } else if (e.key === "'") {
      QF.Audio.unlock();
      if (QF.Battle.activateBossHeal) QF.Battle.activateBossHeal(1);
    } else if (e.key === ';') {
      QF.Audio.unlock();
      QF.Battle.toggleBet(1);
    } else if (e.key === '.') {
      QF.Audio.unlock();
      QF.Battle.cycleStance(1);
    } else if (e.key === '/') {
      e.preventDefault();
      QF.Audio.unlock();
      QF.Battle.tagSwitch(1);
    }
  });

  document.addEventListener('contextmenu', e => {
    if (QF.STATE.screen === 'battle') e.preventDefault();
  });

  let lastTime = performance.now();
  function frame(now) {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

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
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
