// Smart AI Opponent for Phone Solo Mode (EASY / NORMAL / BOSS)
window.QF = window.QF || {};

QF.AI = (() => {
  const PROFILES = {
    easy:   { acc: 0.62, minT: 5.2, maxT: 9.0, skillRate: 0.35, stanceSmart: false, betRate: 0.04, clashMin: 5.0, clashMax: 8.5, clashAcc: 0.55 },
    normal: { acc: 0.78, minT: 3.6, maxT: 6.4, skillRate: 0.68, stanceSmart: true,  betRate: 0.14, clashMin: 3.6, clashMax: 6.4, clashAcc: 0.75 },
    boss:   { acc: 0.90, minT: 2.3, maxT: 4.4, skillRate: 0.92, stanceSmart: true,  betRate: 0.28, clashMin: 2.5, clashMax: 4.8, clashAcc: 0.88 }
  };

  let thinkTimer = 0;
  let lastQRef = null;
  let plannedChoice = 0;
  let draftTimer = 0;
  let lastDraftRef = null;
  let clashTimer = 0;
  let lastClashRef = null;
  let tacticTick = 0;

  function getProfile() {
    const key = (QF.STATE && QF.STATE.settings && QF.STATE.settings.aiDiff) || 'normal';
    return PROFILES[key] || PROFILES.normal;
  }

  function pickChoice(q, eliminated, acc) {
    if (!q || !Array.isArray(q.choices) || !q.choices.length) return 0;
    const elimSet = new Set(eliminated || []);
    if (Math.random() < acc && !elimSet.has(q.answer)) {
      return q.answer;
    }
    const wrong = [];
    for (let i = 0; i < q.choices.length; i++) {
      if (i !== q.answer && !elimSet.has(i)) wrong.push(i);
    }
    if (wrong.length) return wrong[Math.floor(Math.random() * wrong.length)];
    return q.answer;
  }

  function reset() {
    thinkTimer = 0;
    lastQRef = null;
    plannedChoice = 0;
    draftTimer = 0;
    lastDraftRef = null;
    clashTimer = 0;
    lastClashRef = null;
    tacticTick = 0;
  }

  function update(match, dt) {
    if (!match || match.paused || match.isDrill) return;
    if (!QF.STATE || QF.STATE.settings.playMode !== 'solo') return;
    const prof = getProfile();

    // 1. Power Card Draft auto-pick for CPU (side 1)
    if (match.phase === 'draft' && match.draftState && match.draftState.active) {
      if (lastDraftRef !== match.draftState) {
        lastDraftRef = match.draftState;
        draftTimer = 1.0 + Math.random() * 1.1;
      }
      if (!match.draftState.picks[1]) {
        draftTimer -= dt;
        if (draftTimer <= 0) {
          const opts = match.draftState.options[1] || [];
          if (opts.length) {
            const pick = opts[Math.floor(Math.random() * opts.length)];
            QF.Battle.pickPowerCard(1, pick.id);
          }
        }
      }
      return;
    }

    // 2. Golden Clash auto-answer for CPU (side 1)
    if (match.phase === 'clash' && match.clashState && match.clashState.active) {
      if (lastClashRef !== match.clashState) {
        lastClashRef = match.clashState;
        clashTimer = prof.clashMin + Math.random() * (prof.clashMax - prof.clashMin);
      }
      if (!match.clashState.resolved && !match.clashState.busted[1]) {
        clashTimer -= dt;
        if (clashTimer <= 0) {
          const ch = pickChoice(match.clashState.question, [], prof.clashAcc);
          QF.Battle.submitClashAnswer(1, ch);
        }
      }
      return;
    }

    if (match.phase !== 'fight') return;
    const ai = match.sides[1];
    const opp = match.sides[0];
    if (!ai || !opp || ai.hp <= 0 || ai.lockout > 0 || ai.feedbackTimer > 0) return;

    // 3. Tactical checks every 0.8s (Awaken, Super, Skill, Stance, Counter-Tag)
    tacticTick += dt;
    if (tacticTick >= 0.8) {
      tacticTick = 0;

      if (ai.awakenTimer <= 0 && ai.awakenMeter >= 100 && Math.random() < prof.skillRate) {
        QF.Battle.activateAwaken(1);
        return;
      }
      if (ai.meter >= 100 && Math.random() < prof.skillRate) {
        QF.Battle.activateSuper(1);
        return;
      }
      if (ai.meter >= 50 && ai.meter < 85 && Math.random() < prof.skillRate * 0.6) {
        QF.Battle.activateSkill(1);
        return;
      }

      // Smart Stance cycling for Normal / Boss
      if (prof.stanceSmart) {
        let want = 'normal';
        if (opp.meter >= 90 || ai.hp / ai.maxHp <= 0.30) want = 'guard';
        else if (opp.lockout > 0.6 || (match.arenaEvent && match.arenaEvent.id === 'blood_moon')) want = 'fury';
        if ((ai.stance || 'normal') !== want) {
          QF.Battle.cycleStance(1);
          return;
        }
      }

      // Counter-Tag in 2v2/3v3 Relay when disadvantaged or low HP
      if (match.isRelay && ai.tagCooldown <= 0 && QF.getAttributeMatchup) {
        const curMu = QF.getAttributeMatchup(ai.fighter.archetype, opp.fighter.archetype);
        const lowHp = ai.hp / ai.maxHp <= 0.34;
        if (curMu.relation === 'weak' || lowHp) {
          const betterIdx = ai.roster.findIndex((slot, idx) =>
            idx !== ai.activeIdx && !slot.ko && slot.hp > slot.maxHp * 0.35 &&
            (QF.getAttributeMatchup(slot.fighter.archetype, opp.fighter.archetype).relation === 'adv' || lowHp)
          );
          if (betterIdx !== -1 && Math.random() < 0.45) {
            QF.Battle.tagSwitch(1, betterIdx);
            return;
          }
        }
      }
    }

    // 4. Question answering with natural pacing
    if (!ai.question) return;
    if (lastQRef !== ai.question) {
      lastQRef = ai.question;
      thinkTimer = prof.minT + Math.random() * (prof.maxT - prof.minT);
      if (ai.fogTimer > 0) thinkTimer += 1.2;
      plannedChoice = pickChoice(ai.question, ai.eliminatedChoices, prof.acc);
      if (!ai.betActive && ai.hp < opp.hp - 18 && Math.random() < prof.betRate) {
        QF.Battle.toggleBet(1);
      }
    }

    thinkTimer -= dt;
    if (thinkTimer <= 0) {
      lastQRef = null;
      QF.Battle.submitAnswer(1, plannedChoice);
    }
  }

  return {
    reset,
    update
  };
})();
