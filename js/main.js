// Entry point: preload SVG fighter rigs & stages, wire hotkeys, run 60fps requestAnimationFrame loop
window.QF = window.QF || {};

(() => {
  if (QF.Stage3D && QF.Stage3D.init) QF.Stage3D.init(document.getElementById('stage3d'));
  QF.Renderer.preloadAll();
  QF.UI.init();

  // Optional keyboard shortcuts for classroom testing / wireless presenters
  // P1: Q/W/E/R or 1/2/3/4 -> A/B/C/D, T/5 -> Skill, Y/6 -> Super, G -> Awaken
  // P2: U/I/O/P or 7/8/9/0 -> A/B/C/D, [ -> Skill, ] -> Super, \ -> Awaken
  window.addEventListener('keydown', e => {
    if (QF.STATE.screen !== 'battle') return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const k = e.key.toUpperCase();
    const p1Map = { Q: 0, W: 1, E: 2, R: 3, '1': 0, '2': 1, '3': 2, '4': 3 };
    const p2Map = { U: 0, I: 1, O: 2, P: 3, '7': 0, '8': 1, '9': 2, '0': 3 };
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
