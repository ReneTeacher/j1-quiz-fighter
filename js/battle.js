// Battle state machine: 13 asymmetric fighter passives, direct sabotage skills, Awakened Domains, and Tag-Team 2v2/3v3 Relay
window.QF = window.QF || {};

QF.Battle = (() => {
  let match = null;
  let roundTimerHandle = null;
  let clashResolveHandle = null;
  let qSeqCounter = 0;
  let matchNetCounter = 0;
  let snapSeqCounter = 0;
  let netSyncAcc = 0;
  let guestRenderedQSeq = -1;
  let guestRenderedFighter = '';
  let guestMatchNetId = 0;
  let guestLastSnapSeq = -1;
  let guestLastSnapAt = 0;
  let guestStaleReqAcc = 0;
  let guestPendingAnsQSeq = -1;
  let guestPendingAnsAt = 0;
  let guestPendingDraftCard = '';
  let guestResultShown = false;

  function isHostMode() {
    return Boolean(QF.Net && QF.Net.isHost && QF.Net.isHost());
  }

  function isGuestMode() {
    return Boolean(QF.Net && QF.Net.isGuest && QF.Net.isGuest());
  }

  function emitFX(fx) {
    if (isHostMode()) {
      QF.Net.sendRelay({ ev: 'fx', fx });
    }
  }

  function cancelSkirmish(actor) {
    if (!actor || actor.state !== 'skirmish') return;
    actor.state = 'idle';
    actor.pose = 'idle';
    actor.animPhase = null;
    actor.animOpts = null;
    actor.yOffset = 0;
    actor.rot = 0;
    actor.scaleXOffset = 0;
    actor.scaleYOffset = 0;
  }

  function cancelAllSkirmishes() {
    if (!match || !Array.isArray(match.actors)) return;
    match.actors.forEach(cancelSkirmish);
  }

  function runSkirmishMove(kind, nextWorldId = '') {
    if (!match || match.phase !== 'fight' || match.paused) return;
    const w = (QF.Renderer && QF.Renderer.getArenaMetrics && QF.Renderer.getArenaMetrics().stageW) || QF.Renderer.getSize().w;
    const a0 = match.actors[0];
    const a1 = match.actors[1];
    const boss = match.boss;
    const bossTarget = Boolean(match.isBossRaid && boss && boss.hp > 0);
    if (!a0 || a0.state !== 'idle' || match.sides[0].hp <= 0) return;
    if (!bossTarget && (!a1 || a1.state !== 'idle' || match.sides[1].hp <= 0)) return;

    const dir0 = 1;
    const dir1 = -1;
    const centerX = w * 0.50;
    if (QF.Stage3D && QF.Stage3D.setChoreographyCamera) {
      QF.Stage3D.setChoreographyCamera((Math.random() - 0.5) * 3.4, kind === 'warp' ? 0.45 : 0.16);
    }

    if (kind === 'warp') {
      const m = QF.Renderer.getArenaMetrics();
      const targetWorld = nextWorldId || ((QF.Stage3D && QF.Stage3D.getNextSceneWorldId) ? QF.Stage3D.getNextSceneWorldId(a0.fighter.id) : 'elon');
      const jump = a => {
        if (!a) return;
        a.state = 'skirmish';
        a.pose = 'skill';
        a.animPhase = 'skirmishWarp';
        a.animTimer = 0;
        a.animOpts = { shifted: false, targetWorld };
      };
      jump(a0);
      if (!bossTarget && a1 && match.sides[1].hp > 0) jump(a1);
      QF.Effects.spawnPopup(w * 0.5, m.popupY - 26, '🎬 ARENA SCENE JUMP!', '#38bdf8', 0.95);
      return;
    }

    if (kind === 'leap') {
      const hopper = (!bossTarget && a1 && match.sides[1].hp > 0 && Math.random() < 0.5) ? a1 : a0;
      const d = hopper.side === 0 ? 1 : -1;
      hopper.state = 'skirmish';
      hopper.pose = 'attack';
      hopper.animPhase = 'skirmishLeap';
      hopper.animTimer = 0;
      hopper.animOpts = { dir: d, targetX: hopper.homeX + d * (w * 0.16), landed: false };
      return;
    }

    if (kind === 'deflect') {
      const atkSide = (!bossTarget && a1 && match.sides[1].hp > 0 && Math.random() < 0.5) ? 1 : 0;
      const atk = match.actors[atkSide];
      const def = bossTarget ? null : match.actors[1 - atkSide];
      const hm = QF.Renderer.getArenaMetrics();
      atk.state = 'skirmish';
      atk.pose = 'attack';
      atk.animPhase = 'skirmishLeap';
      atk.animTimer = 0;
      atk.animOpts = { dir: atkSide === 0 ? 1 : -1, targetX: atk.homeX + (atkSide === 0 ? 1 : -1) * w * 0.10, landed: false };
      QF.Effects.spawnSlash(centerX, hm.hitY, (Math.random() - 0.5) * 0.6, 85, atk.fighter.color, '#ffffff');
      if (def) {
        def.state = 'skirmish';
        def.pose = 'guard';
        def.animPhase = 'skirmishDeflect';
        def.animTimer = 0;
        def.animOpts = { sparked: false, col: def.fighter.glow || '#38bdf8' };
      }
      return;
    }

    a0.state = 'skirmish';
    a0.pose = 'attack';
    a0.animPhase = 'skirmishClash';
    a0.animTimer = 0;
    a0.animOpts = {
      dir: dir0,
      targetX: bossTarget ? Math.max(a0.homeX + 60, boss.x - w * 0.15) : centerX - w * 0.06,
      clashed: false,
      colA: a0.fighter.color || '#00e5ff',
      colB: bossTarget ? (boss.def.glow || '#ffd23f') : (a1.fighter.glow || '#ffd23f')
    };
    if (!bossTarget && a1 && match.sides[1].hp > 0) {
      a1.state = 'skirmish';
      a1.pose = 'attack';
      a1.animPhase = 'skirmishClash';
      a1.animTimer = 0;
      a1.animOpts = { dir: dir1, targetX: centerX + w * 0.06, clashed: true };
    }
  }

  const GRAMMAR_RULE_BY_ID = {
    T2_P3_1: 'Use the simple present with "always" for habits and routines; do not start a declarative statement with "Does".',
    T2_P3_2: 'Question tags repeat the subject pronoun (not the noun): "The children ..., aren\'t they?"',
    T2_P3_3: 'Adverbs of frequency (always, often, never) go AFTER the verb "to be" (am / is / are / was / were).',
    T2_P3_4: '"Sometimes" can go at the beginning, middle (before main verb), OR end of a sentence.',
    T2_P3_5: 'Always use the base form of the verb after "did" or "didn\'t" (Did she GO / didn\'t SEE).',
    T2_P3_6: 'State verbs (know, believe, like, want, need, understand) are normally NOT used in continuous (-ing) tenses.',
    T2_P3_7: 'Present continuous works with "always" to express an annoying repeated habit (She is always shouting!).',
    T2_P3_8: 'Yes/No question with "to be" (Were they...?) is grammatical; answer with matching subject + was/were.',
    T2_P3_9: 'Use past continuous (was/were + -ing) for the longer background action and simple past for the shorter interrupting action.',
    T2_P3_10: 'Negative statements with "were" take "not" (weren\'t) and "when" + simple past for a sudden interruption.'
  };

  function getGrammarRuleHint(q) {
    if (!q) return 'Check time markers (yesterday, now, every day), pronouns, and subject-verb agreement!';
    if (q.id && GRAMMAR_RULE_BY_ID[q.id]) return GRAMMAR_RULE_BY_ID[q.id];
    if (q.hintTag && String(q.hintTag).trim()) return String(q.hintTag).trim();
    const qid = String(q.id || '');
    const part = String(q.part || '').trim().toUpperCase();
    const unit = String(q.unit || '').trim().toUpperCase();
    const isTest2 = qid.startsWith('T2_');
    const isTest1 = qid.startsWith('T1_');
    const isT1Rev = qid.startsWith('T1R_');
    if (isTest1) {
      if (part === 'A') return 'Test 1 Part A (U14): Subject pronouns (I/he/she/we/they) go before verbs; object pronouns (me/him/her/us/them) follow verbs or prepositions.';
      if (part === 'B') return 'Test 1 Part B (U15): Possessive adjectives (my/her/his/our/their) precede nouns; singular noun + \'s, plural -s + \'.';
      if (part === 'C') return 'Test 1 Part C (U16): Use reflexive pronouns (-self/-selves) when subject and object are the same person, or after "by" (= alone).';
      if (part === 'D') return 'Test 1 Part D (Word Bank): Match the role — subject, object, possessive adjective, possessive pronoun, noun \'s, or reflexive.';
      if (part === 'E') return 'Test 1 Part E (Error Check): Spot whether the highlighted word should be subject, object, possessive, or reflexive (and remember its vs it\'s).';
      if (part === 'F') return 'Test 1 Part F (Sentence Roles): Verify that the target pronoun sits in the exact grammatical slot (subject / object / possessive / reflexive).';
      if (part === 'B1') return 'Bonus Irregular Verbs: Recall V1 (base) -> V2 (simple past) -> V3 (past participle), e.g., drink -> drank -> drunk.';
      if (part === 'B2') return 'Bonus Verb Forms: Match past time markers ("yesterday", "last summer") to V2 and "already / twice" to present perfect (has/have + V3).';
    }
    if (isT1Rev) {
      if (part === 'A1') return 'Unit 14 Review: Watch compound subjects (Tom and I), cleft subjects (It was she), and prepositions (between you and me).';
      if (part === 'A2') return 'Unit 15 Review: Check independent possessives (mine/yours/hers), double genitives (of mine), and irregular plurals (children\'s, women\'s).';
      if (part === 'A3') return 'Unit 16 Review: Reflexives match the subject; use "each other" for reciprocal actions between two people.';
      if (part === 'A4' || part === 'E') return 'Irregular Verbs Review: Distinguish simple past (V2: broke, chose, drew) from past participle (V3: broken, chosen, drawn).';
      if (part === 'B') return 'Error Correction: Check subject/object case, its vs it\'s, their vs there, your vs yours, and reflexive vs each other.';
      if (part === 'C') return 'Discourse Cloze: Track who/what each pronoun refers back to across the passage before picking its form.';
      if (part === 'D') return 'Transformation: Apply exact pronoun rules — reflexive, emphatic, double genitive (of mine), or possessive \'s.';
    }
    if (isTest2) {
      if (part === 'P1') return 'Irregular Verbs: Check the simple past (V2) vs. base form carefully (e.g. blow -> blew, catch -> caught).';
      if (part === 'P2A') return 'Simple Present: Singular subjects (he/she/it) add -s/-es; after do/does/don\'t use the base verb.';
      if (part === 'P2B') return 'Simple Past: Completed past actions take V2 (-ed / irregular); after did/didn\'t use the base verb.';
      if (part === 'P2C') return 'Mixed 5 Tenses: Match time clues — every day (Simple Present), now (Present Cont.), yesterday (Simple Past), at 8 pm (Past Cont.), tomorrow (will).';
      if (part === 'P3') return 'Grammar Notes Check: Verify adverb placement, state verbs (not in -ing), base verb after did/didn\'t, or when/while.';
      if (part === 'P4') return 'Tense Matching: Match the time expression ("now", "every day", "last week", "at that moment") to the exact tense.';
      if (part === 'P5') return 'Forming Sentences: Watch positive vs. negative vs. question order (do/does/did/is/was + subject + verb).';
      if (part === 'P6A') return 'Present vs. Continuous: Habits/state verbs -> Simple Present; happening right now -> am/is/are + -ing.';
      if (part === 'P6B') return 'Past vs. Continuous: Completed event / "when" -> Simple Past; longer action in progress / "while" -> was/were + -ing.';
      if (part === 'P7') return 'Word Order: Adverbs of frequency go AFTER "to be" (am/is/are) and BEFORE main verbs; end time phrases go last.';
    }
    if (unit === 'U14' || part === 'U14') return 'Unit 14: Subject pronouns (I/you/he/she/it/we/they) act; object pronouns (me/you/him/her/it/us/them) follow verbs & prepositions.';
    if (unit === 'U15' || part === 'U15') return 'Unit 15: Possessive adjectives (my/her/their) come before a noun; possessive pronouns (mine/hers/theirs) stand alone.';
    if (unit === 'U16' || part === 'U16') return 'Unit 16: Reflexive pronouns (-self/-selves) reflect back to the subject; "by + reflexive" means alone.';
    if (unit === 'IV' || part === 'IV') return 'Irregular Verbs: Check V1 (base) -> V2 (simple past) -> V3 (past participle) carefully!';
    if (part === 'U1') return 'Unit 1: Singular subjects (he/she/it) take +s / is / does; use base form after do/does/don\'t.';
    if (part === 'U2') return 'Unit 2: Use am/is/are + -ing for actions happening right now; avoid -ing with state verbs (know, like).';
    if (part === 'U3') return 'Unit 3: Simple Past (-ed or irregular V2) for finished actions; always use base form after did / didn\'t.';
    if (part === 'U4') return 'Unit 4: Use was/were + -ing for longer background actions and when/while to connect clauses.';
    if (part === 'U5') return 'Unit 5: Use "will" for instant decisions/promises; use "am/is/are + going to" for prior plans or visible clues!';
    return 'Read the sentence clues carefully to pick the exact grammar form!';
  }

  function cleanMistakePrompt(q) {
    const raw = String((q && (q.esent || q.question)) || '').trim();
    return raw
      .replace(/\[\[CHECK\]\]|\[\[\/CHECK\]\]|\[\[BUG\]\]|\[\[\/BUG\]\]/g, '')
      .replace(/\[\[BLANK\]\]/g, '_____')
      .replace(/@@([^@]+)@@/g, '$1')
      .replace(/==([^=]+)==/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function recordPartAttempt(s, q, isCorrect) {
    if (!s) return;
    if (!s.partStats) s.partStats = {};
    const code = String((q && (q.part || q.unit)) || 'GEN').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12) || 'GEN';
    const cur = s.partStats[code] || { correct: 0, total: 0 };
    cur.total += 1;
    if (isCorrect) cur.correct += 1;
    s.partStats[code] = cur;

    if (!q || !Array.isArray(q.choices) || !q.choices.length) return;
    const prompt = cleanMistakePrompt(q);
    const qKey = String(q.id || prompt || '').slice(0, 80);
    if (!qKey || !prompt) return;
    if (!s.questionLog) s.questionLog = {};
    const qEntry = s.questionLog[qKey] || {
      id: q.id || '',
      part: code,
      pageTag: q.pageTag || '',
      prompt: prompt.slice(0, 280),
      correctText: String(q.choices[q.answer] || '').trim().slice(0, 140),
      correct: 0,
      wrong: 0,
      total: 0,
      rawQuestion: {
        id: q.id || '',
        unit: q.unit || '',
        part: q.part || code,
        partName: q.partName || '',
        pageTag: q.pageTag || '',
        book: q.book || '',
        exno: q.exno || '',
        wprompt: q.wprompt || '',
        hintTag: q.hintTag || '',
        wordbank: Array.isArray(q.wordbank) ? q.wordbank.slice() : undefined,
        esent: q.esent,
        question: q.question,
        choices: q.choices.slice(),
        answer: q.answer
      }
    };
    qEntry.total += 1;
    if (isCorrect) qEntry.correct += 1;
    else qEntry.wrong += 1;
    s.questionLog[qKey] = qEntry;
    if (isCorrect) {
      if (!Array.isArray(s.masteredIds)) s.masteredIds = [];
      const mk = String(q.id || prompt);
      if (mk && !s.masteredIds.includes(mk)) s.masteredIds.push(mk);
    }
  }

  function recordMistake(s, chosenIdx, isTimeout) {
    if (!s) return;
    const baseQ = s.rawQuestion || s.question;
    if (!baseQ || !Array.isArray(baseQ.choices)) return;
    if (!Array.isArray(s.missedQuestions)) s.missedQuestions = [];
    const prompt = cleanMistakePrompt(baseQ);
    const dedupeKey = baseQ.id || prompt;
    if (s.missedQuestions.some(m => (m.id && m.id === dedupeKey) || m.prompt === prompt)) return;
    const correctText = String(baseQ.choices[baseQ.answer] || '').trim() || 'Answer';
    let chosenText = 'Wrong';
    if (isTimeout) chosenText = 'Time Out';
    else if (s.bossTask && s.bossTask.type === 'forge') chosenText = 'Wrong Word Order';
    else if (s.question && Array.isArray(s.question.choices) && chosenIdx >= 0 && s.question.choices[chosenIdx] !== undefined) {
      chosenText = String(s.question.choices[chosenIdx]).trim();
    }
    s.missedQuestions.push({
      id: baseQ.id || '',
      part: baseQ.part || baseQ.unit || '',
      partName: baseQ.partName || '',
      pageTag: baseQ.pageTag || '',
      prompt,
      correctText,
      chosenText,
      ruleHint: getGrammarRuleHint(baseQ),
      rawQuestion: {
        id: baseQ.id,
        unit: baseQ.unit,
        part: baseQ.part,
        partName: baseQ.partName,
        pageTag: baseQ.pageTag,
        book: baseQ.book,
        exno: baseQ.exno,
        wprompt: baseQ.wprompt,
        hintTag: baseQ.hintTag,
        wordbank: Array.isArray(baseQ.wordbank) ? baseQ.wordbank.slice() : undefined,
        esent: baseQ.esent,
        question: baseQ.question,
        choices: baseQ.choices.slice(),
        answer: baseQ.answer
      }
    });
    if (s.missedQuestions.length > 25) s.missedQuestions.length = 25;
  }

  function buildExamSprintQuestions() {
    const topics = Array.isArray(QF.topics) ? QF.topics : [];
    const sel = QF.getSelectedDeck(QF.STATE.settings);
    const fallback = topics.find(t => t.short === 'EXAM') || topics.find(t => t.short === 'TEST2');
    const useSel = sel && Array.isArray(sel.questions) && sel.questions.length > 0;
    const pool = useSel ? sel.questions.slice() : ((fallback && fallback.questions) ? fallback.questions.slice() : []);
    const bucketField = useSel ? (sel.partField || 'part') : ((fallback && fallback.partField) || 'part');
    if (pool.length <= 15) {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      return pool;
    }
    const buckets = {};
    pool.forEach(q => {
      const k = String(q[bucketField] || q.part || q.unit || 'GEN').toUpperCase();
      if (!buckets[k]) buckets[k] = [];
      buckets[k].push(q);
    });
    const bucketKeys = Object.keys(buckets);
    bucketKeys.forEach(k => {
      const arr = buckets[k];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
    });
    const picked = [];
    const usedIds = new Set();
    let round = 0;
    while (picked.length < 15 && round < 15) {
      let added = false;
      for (const k of bucketKeys) {
        if (picked.length >= 15) break;
        const arr = buckets[k];
        if (round < arr.length) {
          const next = arr[round];
          if (!usedIds.has(next)) {
            usedIds.add(next);
            picked.push(next);
            added = true;
          }
        }
      }
      if (!added) break;
      round++;
    }
    for (let i = picked.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [picked[i], picked[j]] = [picked[j], picked[i]];
    }
    return picked;
  }

  function fillPlainQuestion(q, replacement, tag = '') {
    const raw = String((q && (q.esent || q.question)) || '');
    if (!/\[\[BLANK\]\]|_+/.test(raw)) return null;
    const parts = String(replacement || '').split(/\s*(?:\.\.\.|…)\s*/).filter(Boolean);
    const pieces = parts.length ? parts : [String(replacement || '')];
    let bIdx = 0;
    return raw
      .replace(/(\[\[BLANK\]\]|_+)\s*(?:\([^)]{1,30}\))?/g, () => {
        const val = pieces[Math.min(bIdx++, pieces.length - 1)];
        return tag ? `[[${tag}]]${val}[[/${tag}]]` : val;
      })
      .replace(/\s+/g, ' ')
      .trim();
  }

  function buildBossTask(rawQ, boss, sideIdx, seq) {
    if (!rawQ || !Array.isArray(rawQ.choices) || rawQ.choices.length < 2) {
      return { q: rawQ, task: { type: 'classic', label: '🎯 RAPID STRIKE', desc: 'Hit fast to charge Break!' } };
    }
    const bossId = boss && boss.def ? boss.def.id : 'tense_rex';
    const forceParry = Boolean(boss && boss.stunTimer <= 0 && boss.attackTimer <= 4.8);
    const rotations = {
      tense_rex: ['fix', 'classic', 'forge', 'fix'],
      cleopatra: ['parry', 'forge', 'fix', 'classic'],
      tesla: ['parry', 'classic', 'fix', 'parry'],
      equation_hydra: ['parry', 'fix', 'forge']
    };
    const rot = rotations[bossId] || rotations.tense_rex;
    let type = forceParry ? 'parry' : rot[(Math.max(0, seq - 1)) % rot.length];

    const correctWord = String(rawQ.choices[rawQ.answer] || '').trim();
    const wrongs = rawQ.choices.filter((_, idx) => idx !== rawQ.answer).map(x => String(x).trim()).filter(Boolean);
    const rawText = String(rawQ.esent || rawQ.question || '');
    const hasBlank = /\[\[BLANK\]\]|_+/.test(rawText) && !/→|Which tense matches/i.test(rawText);

    if (!hasBlank || !wrongs.length) {
      return { q: rawQ, task: { type: 'classic', label: '🎯 RAPID STRIKE', desc: 'Hit fast to charge Break!' } };
    }

    if (type === 'forge') {
      const fullSentence = fillPlainQuestion(rawQ, correctWord);
      const words = fullSentence ? fullSentence.split(/\s+/).filter(Boolean) : [];
      if (words.length < 4) {
        type = 'fix';
      } else {
        const numChunks = words.length >= 9 ? 5 : 4;
        const chunks = [];
        let cur = 0;
        for (let c = 0; c < numChunks; c++) {
          const remainingWords = words.length - cur;
          const remainingChunks = numChunks - c;
          const take = Math.max(1, Math.ceil(remainingWords / remainingChunks));
          chunks.push(words.slice(cur, cur + take).join(' '));
          cur += take;
        }
        const tiles = chunks.map((text, idx) => ({ id: idx, text }));
        for (let i = tiles.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
        }
        if (tiles.every((tl, idx) => tl.id === idx) && tiles.length > 1) {
          [tiles[0], tiles[1]] = [tiles[1], tiles[0]];
        }
        return {
          q: { ...rawQ, choices: [correctWord], answer: 0 },
          task: {
            type: 'forge',
            label: '🧩 SPELL FORGE',
            desc: 'Tap phrase tiles in exact order (+30 DMG & Heal)!',
            expectedText: chunks.join(' '),
            tiles
          }
        };
      }
    }

    if (type === 'parry') {
      const isTrue = forceParry ? (Math.random() < 0.45) : (Math.random() < 0.55);
      const shown = isTrue ? correctWord : wrongs[Math.floor(Math.random() * wrongs.length)];
      const markedSent = fillPlainQuestion(rawQ, shown, 'CHECK');
      return {
        q: {
          ...rawQ,
          esent: markedSent,
          question: markedSent,
          wprompt: forceParry ? 'INCOMING BOSS STRIKE — Is this sentence RIGHT or a BUG?' : 'Verify this sentence: STRIKE if right, PARRY if wrong!',
          choices: ['✓ CORRECT — STRIKE!', '✗ BUG — PARRY!'],
          answer: isTrue ? 0 : 1
        },
        task: {
          type: 'parry',
          label: forceParry ? '🛡️ BOSS PARRY WINDOW!' : '⚖️ VERDICT CHALLENGE',
          desc: forceParry ? 'Correct verdict blocks the Boss Strike (+16 Counter DMG)!' : 'Judge if the highlighted phrase is grammatically true!',
          isStrikeParry: forceParry
        }
      };
    }

    if (type === 'fix') {
      const bugWord = wrongs[Math.floor(Math.random() * wrongs.length)];
      const bugSent = fillPlainQuestion(rawQ, bugWord, 'BUG');
      const otherWrongs = wrongs.filter(w => w !== bugWord);
      const pool = [correctWord, ...otherWrongs.slice(0, 2)];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const newAns = pool.indexOf(correctWord);
      return {
        q: {
          ...rawQ,
          esent: bugSent,
          question: bugSent,
          wprompt: 'Tap the exact fix to repair the red grammar bug!',
          choices: pool,
          answer: newAns >= 0 ? newAns : 0
        },
        task: {
          type: 'fix',
          label: '🔍 WEAK-POINT FIX',
          desc: 'Repair the red error to PIERCE shields (1.3× DMG)!',
          bugWord
        }
      };
    }

    return { q: rawQ, task: { type: 'classic', label: '🎯 RAPID STRIKE', desc: 'Hit fast to charge Break!' } };
  }

  function shiftStageWorld(worldId, showToast = true) {
    if (!QF.Stage3D || !QF.Stage3D.setWorld) return;
    if (QF.Stage3D.getCurrentWorld && QF.Stage3D.getCurrentWorld() === worldId) return;
    const label = QF.Stage3D.setWorld(worldId);
    emitFX({ k: 'world', worldId, label });
    if (showToast && label && QF.UI.showStageToast) {
      QF.UI.showStageToast(label);
    }
  }

  function buildSnapshot(opts = {}) {
    if (!match) return null;
    const includeMissed = Boolean(opts.includeMissed || match.phase === 'matchOver');
    return {
      matchId: match.matchNetId || 1,
      snapSeq: ++snapSeqCounter,
      sentAt: Date.now(),
      topicName: match.topicName,
      round: match.round,
      teamMode: match.teamMode,
      isRelay: match.isRelay,
      isBossRaid: Boolean(match.isBossRaid),
      isBossSolo: Boolean(match.isBossSolo),
      isDrill: Boolean(match.isDrill),
      isExamSprint: Boolean(match.isExamSprint),
      isMistakeRetry: Boolean(match.isMistakeRetry),
      drillIndex: match.drillIndex || 0,
      drillTarget: match.drillTarget || 0,
      winsRequired: match.winsRequired,
      maxHp: match.maxHp,
      qTimeMax: match.qTimeMax,
      roundTimeMax: match.roundTimeMax,
      roundTimeLeft: match.roundTimeLeft,
      phase: match.phase,
      paused: Boolean(match.paused),
      boss: match.boss ? {
        id: match.boss.def.id,
        hp: Math.round(match.boss.hp * 10) / 10,
        maxHp: match.boss.maxHp,
        phase: match.boss.phase,
        breakMeter: Math.round(match.boss.breakMeter * 10) / 10,
        stunTimer: match.boss.stunTimer,
        attackTimer: match.boss.attackTimer,
        attackInterval: match.boss.attackInterval,
        shieldHits: match.boss.shieldHits
      } : null,
      arenaEvent: match.arenaEvent ? {
        id: match.arenaEvent.id,
        icon: match.arenaEvent.icon,
        name: match.arenaEvent.name,
        rule: match.arenaEvent.rule,
        color: match.arenaEvent.color,
        timer: match.arenaEvent.timer,
        maxTimer: match.arenaEvent.maxTimer
      } : null,
      domainClash: match.domainClash,
      draft: match.draftState ? {
        title: match.draftState.title,
        options: match.draftState.options,
        timer: match.draftState.timer,
        maxTimer: match.draftState.maxTimer,
        picks: match.draftState.picks
      } : null,
      clash: match.clashState ? {
        question: match.clashState.question,
        timer: match.clashState.timer,
        maxTimer: match.clashState.maxTimer,
        busted: match.clashState.busted
      } : null,
      result: match.phase === 'matchOver' ? {
        winnerIdx: typeof match.finalWinnerIdx === 'number' ? match.finalWinnerIdx : -1,
        bossVictory: Boolean(match.finalBossVictory)
      } : null,
      sides: match.sides.map((s, i) => ({
        side: i,
        name: s.name,
        fighterId: s.fighter.id,
        activeIdx: s.activeIdx,
        hp: Math.round(s.hp * 10) / 10,
        maxHp: s.maxHp,
        wins: s.wins,
        streak: s.streak,
        fastStreak: s.fastStreak,
        hitsLanded: s.hitsLanded,
        tagsUsed: s.tagsUsed,
        meter: Math.round(s.meter * 10) / 10,
        shield: s.shield,
        powerBuff: s.powerBuff,
        crescendoBonus: s.crescendoBonus,
        speedBuffTimer: s.speedBuffTimer,
        freezeTimer: s.freezeTimer,
        fogTimer: s.fogTimer,
        overclockTimer: s.overclockTimer,
        curseType: s.curseType,
        tagCooldown: s.tagCooldown,
        betActive: s.betActive,
        wrongStreak: s.wrongStreak || 0,
        betCooldown: s.betCooldown || 0,
        betsUsedThisRound: s.betsUsedThisRound || 0,
        awakenCountersLeft: s.awakenCountersLeft || 0,
        stance: s.stance || 'normal',
        powerCards: s.powerCards.slice(),
        counterActive: s.counterActive,
        hintReady: s.hintReady,
        awakenMeter: Math.round(s.awakenMeter * 10) / 10,
        awakenTimer: s.awakenTimer,
        awakenMax: s.awakenMax,
        awakenActivations: s.awakenActivations,
        lockout: s.lockout,
        feedbackTimer: s.feedbackTimer,
        qTimer: s.qTimer,
        qMax: getQMax(s),
        qSeq: s.qSeq || 0,
        eliminatedChoices: s.eliminatedChoices.slice(),
        bossTask: s.bossTask || null,
        correctCount: s.correctCount,
        wrongCount: s.wrongCount,
        totalAnswered: s.totalAnswered,
        totalTimeUsed: s.totalTimeUsed,
        damageDealt: s.damageDealt,
        maxCombo: s.maxCombo,
        cosmeticAura: s.cosmeticAura || 'aura_none',
        cosmeticSkin: s.cosmeticSkin || 'skin_classic',
        cosmeticPet: s.cosmeticPet || 'pet_none',
        petCharge: s.petCharge || 0,
        petRewindReady: Boolean(s.petRewindReady),
        cosmeticFinisher: s.cosmeticFinisher || 'fin_classic',
        missedQuestions: (includeMissed && i === 1) ? (s.missedQuestions || []).slice(0, 20) : [],
        question: i === 1 ? s.question : null,
        roster: s.roster.map(r => ({
          id: r.fighter.id,
          hp: Math.round(r.hp * 10) / 10,
          maxHp: r.maxHp,
          ko: Boolean(r.ko)
        }))
      }))
    };
  }

  function broadcastSnapshot(force = false, opts = {}) {
    if (!isHostMode() || !match) return;
    if (force) netSyncAcc = 0;
    const snap = buildSnapshot(opts);
    if (snap) QF.Net.sendRelay({ ev: 'snap', snap });
  }

  function hasCard(s, cardId) {
    return Boolean(s && Array.isArray(s.powerCards) && s.powerCards.includes(cardId));
  }

  function hasRelic(s, relicId) {
    return Boolean(s && Array.isArray(s.storyRelics) && s.storyRelics.includes(relicId));
  }

  function getPassiveStatus(s) {
    if (!s || !s.fighter) return { text: '', active: false };
    const fid = s.fighter.id;
    if (fid === 'brucelee') {
      const dmg = Math.min(12, (s.fastStreak || 0) * 3);
      return { text: s.fastStreak > 0 ? `🐉 FLOW ×${s.fastStreak} (+${dmg} DMG)` : '🐉 FLOW <4.5s (+3/HIT)', active: s.fastStreak > 0 };
    }
    if (fid === 'elon') {
      return { text: '🚀 FAST RECOVER +15% ⚡', active: s.speedBuffTimer > 0 };
    }
    if (fid === 'libai') {
      return { text: '🍶 +12% DMG (RISK -25% ⚡)', active: s.streak >= 2 };
    }
    if (fid === 'churchill') {
      const low = s.maxHp > 0 && s.hp / s.maxHp <= 0.35;
      return { text: low ? '✌️ RESOLVE ACTIVE! -15% IN / +3 OUT' : '✌️ <35% HP = RESOLVE ARMOR', active: low };
    }
    if (fid === 'luther') {
      return { text: s.streak >= 2 ? '🔨 IMMUNE TO SABOTAGE!' : `🔨 PLAN IMMUNE (${s.streak}/2 STR)`, active: s.streak >= 2 };
    }
    if (fid === 'beethoven') {
      return { text: `🎼 CRESCENDO +${s.crescendoBonus || 0} DMG`, active: (s.crescendoBonus || 0) > 0 };
    }
    if (fid === 'zhugeliang') {
      const mod = (s.correctCount || 0) % 3;
      return { text: s.hintReady ? '🪭 MASTER PLAN 50/50 READY!' : `🪭 PLAN ${mod}/3 → 50/50`, active: s.hintReady || mod === 2 };
    }
    if (fid === 'einstein') {
      return { text: s.streak >= 3 ? '🌌 GRAVITY +5 DMG ACTIVE!' : '🌌 0.75× CLOCK • 3-STR +5', active: s.streak >= 3 };
    }
    if (fid === 'stevejobs') {
      const slot = s.roster && s.roster[s.activeIdx];
      const used = Boolean(slot && slot.oneMoreThingUsed);
      return { text: used ? '📱 ONE MORE THING: USED' : '📱 <30% HP = +14 HP & 50/50', active: !used && s.maxHp > 0 && s.hp / s.maxHp <= 0.45 };
    }
    if (fid === 'stevenhe') {
      return { text: '🩴 RIVAL MISS = -9 HP ZAP!', active: true };
    }
    if (fid === 'taylor') {
      const ready = (s.streak || 0) % 2 === 1;
      return { text: ready ? '🎤 NEXT HIT = +4 HP & +15% ⚡!' : '🎤 EVERY 2-HIT = +4 HP & ⚡', active: ready };
    }
    if (fid === 'jensen') {
      return { text: '🟩 <4s ANSWER = 1.25× CRIT!', active: s.powerBuff > 0 };
    }
    if (fid === 'shakespeare') {
      const mod = (s.hitsLanded || 0) % 4;
      const nextPierce = mod === 3;
      return { text: nextPierce ? '🎭 NEXT HIT PIERCES SHIELD!' : `🎭 PIERCE ${mod}/4 HITS`, active: nextPierce };
    }
    if (fid === 'mrbeast') {
      const mod = (s.hitsLanded || 0) % 3;
      return { text: mod === 2 ? '💵 NEXT HIT: +6 HP & 🛡️40%!' : `💵 PRIZE DROP ${mod}/3`, active: mod === 2 };
    }
    if (fid === 'ishowspeed') {
      return { text: s.fastStreak > 0 ? '⚡ HYPER SPEED ACTIVE!' : '⚡ <4s FAST HIT = +15% ⚡', active: s.fastStreak > 0 };
    }
    if (fid === 'mrrene') {
      const bonus = Math.min(10, (s.fastStreak || 0) * 2);
      return { text: s.fastStreak > 0 ? `📚 DISCIPLINE ×${s.fastStreak} (+${bonus} / -6%⚡)` : '📚 <4.5s = +2 DMG & -6% RIVAL ⚡', active: s.fastStreak > 0 };
    }
    if (fid === 'mrbryan') {
      const mod = (s.hitsLanded || 0) % 3;
      return { text: mod === 2 ? '💤 NEXT HIT: DROWSY HEX!' : `💤 DROWSY ${mod}/3`, active: mod === 2 };
    }
    if (fid === 'mulan') {
      const bonus = Math.min(16, (s.fastStreak || 0) * 4);
      return { text: s.fastStreak > 0 ? `🌸 RUSH ×${s.fastStreak} (+${bonus}${s.fastStreak >= 2 ? ' PIERCE' : ''})` : '🌸 <4.5s = +4 DMG & PIERCE', active: s.fastStreak > 0 };
    }
    if (fid === 'joan') {
      const ready = (s.hitsLanded || 0) % 2 === 1;
      return { text: ready ? '🛡️ NEXT HIT: +6 HP & 🛡️35%!' : '🛡️ EVERY 2ND HIT: +6 HP & GUARD', active: ready };
    }
    if (fid === 'curie') {
      const ready = (s.hitsLanded || 0) % 2 === 1;
      return { text: ready ? '☢️ NEXT HIT: +5 PIERCE & +15% ⚡!' : '☢️ EVERY 2ND HIT: +5 PIERCE & ⚡', active: ready };
    }
    if (fid === 'lisa') {
      const ready = (s.streak || 0) % 2 === 1;
      return { text: ready ? '⚡ NEXT HIT: 1.25× TEMPO & +16% ⚡!' : '⚡ EVERY 2-HIT: 1.25× & ⚡', active: ready };
    }
    return { text: s.fighter.passiveName || '', active: false };
  }

  function createActor(side, fighter, w) {
    const homeX = side === 0 ? w * 0.28 : w * 0.72;
    return {
      side,
      fighter,
      homeX,
      x: homeX,
      yOffset: 0,
      rot: 0,
      skewX: 0,
      scaleXOffset: 0,
      scaleYOffset: 0,
      state: 'idle',
      pose: 'idle',
      flash: 0,
      blockTimer: 0,
      superReady: false,
      awakened: false,
      transformTimer: 0,
      ghosts: [],
      animTimer: 0,
      animPhase: null,
      animOpts: null
    };
  }

  function getStageW() {
    const m = QF.Renderer && QF.Renderer.getArenaMetrics ? QF.Renderer.getArenaMetrics() : null;
    return (m && m.stageW) || (QF.Renderer ? QF.Renderer.getSize().w : 1280);
  }

  function resetPositions() {
    if (!match) return;
    const w = getStageW();
    if (match.isBossRaid && match.boss) {
      match.boss.x = match.isBossSolo ? w * 0.72 : w * 0.75;
      match.actors.forEach((a, i) => {
        a.homeX = match.isBossSolo
          ? (i === 0 ? w * 0.24 : -w * 0.4)
          : (i === 0 ? w * 0.17 : w * 0.34);
        if (a.state === 'idle') a.x = a.homeX;
      });
      return;
    }
    match.actors.forEach((a, i) => {
      a.homeX = i === 0 ? w * 0.28 : w * 0.72;
      if (a.state === 'idle') a.x = a.homeX;
    });
  }
  window.addEventListener('resize', resetPositions);

  function calcFighterMaxHp(baseHp, fighter) {
    return Math.max(40, Math.round(baseHp * (fighter.hpMult || 1)));
  }

  function buildTeamRosters(p0, p1, teamSize, baseHp) {
    const used = new Set();
    const pickFighter = preferredId => {
      let f = QF.FIGHTERS.find(item => item.id === preferredId);
      if (!f || used.has(f.id)) {
        f = QF.FIGHTERS.find(item => !used.has(item.id)) || QF.FIGHTERS[0];
      }
      used.add(f.id);
      return f;
    };

    const makeSlot = f => {
      const maxHp = calcFighterMaxHp(baseHp, f);
      return {
        fighter: f,
        hp: maxHp,
        maxHp,
        ko: false,
        benchHealBank: 0,
        oneMoreThingUsed: false
      };
    };

    const list0 = teamSize === 1 ? [p0.fighterId] : (Array.isArray(p0.team) ? p0.team.slice(0, teamSize) : [p0.fighterId]);
    const list1 = teamSize === 1 ? [p1.fighterId] : (Array.isArray(p1.team) ? p1.team.slice(0, teamSize) : [p1.fighterId]);

    while (list0.length < teamSize) list0.push('');
    while (list1.length < teamSize) list1.push('');

    const r0 = list0.map(id => makeSlot(pickFighter(id)));
    const r1 = list1.map(id => makeSlot(pickFighter(id)));
    return [r0, r1];
  }

  function syncActiveToRoster(s) {
    if (!s || !Array.isArray(s.roster) || !s.roster[s.activeIdx]) return;
    const slot = s.roster[s.activeIdx];
    slot.hp = Math.max(0, Math.min(slot.maxHp, s.hp));
    slot.ko = slot.hp <= 0;
  }

  function clearSabotage(s) {
    if (!s) return false;
    const had = s.fogTimer > 0 || s.overclockTimer > 0 || Boolean(s.curseType);
    s.fogTimer = 0;
    s.overclockTimer = 0;
    s.curseType = null;
    if (QF.UI.syncPanelSabotage) QF.UI.syncPanelSabotage(s.side, s);
    return had;
  }

  function applySabotage(targetSideIdx, kind, val) {
    if (!match) return false;
    const target = match.sides[targetSideIdx];
    const targetActor = match.actors[targetSideIdx];
    const m = QF.Renderer.getArenaMetrics();

    // Martin Luther passive: Unshakeable Stand blocks sabotage at 2+ streak
    if (target.fighter.id === 'luther' && target.streak >= 2) {
      QF.Audio.shieldBlock();
      QF.Effects.spawnPopup(targetActor.x, m.popupY - 22, '🔨 UNSHAKEABLE!', target.fighter.glow, 0.95);
      return false;
    }

    if ((kind === 'fog' || kind === 'overclock' || kind === 'timerCut') && hasRelic(target, 'relic_atlantis_compass')) {
      QF.Effects.spawnPopup(targetActor.x, m.popupY - 22, '🧭 COMPASS IMMUNE!', '#38bdf8', 0.95);
      return false;
    }
    if (kind === 'fog') {
      target.fogTimer = Math.max(target.fogTimer, val || 5.5);
      QF.Effects.spawnPopup(targetActor.x, m.popupY - 22, '🌫️ FOG OF WAR!', '#5eead4', 0.9);
      if (QF.UI.showPanelToast) QF.UI.showPanelToast(targetSideIdx, '🌫️ SABOTAGED: FOG OF WAR (5.5s)!', '#5eead4');
    } else if (kind === 'overclock') {
      target.overclockTimer = Math.max(target.overclockTimer, val || 5.0);
      QF.Effects.spawnPopup(targetActor.x, m.popupY - 22, '⏳ TIME WARPED!', '#f87171', 0.9);
      if (QF.UI.showPanelToast) QF.UI.showPanelToast(targetSideIdx, '⏳ TIME WARPED: 1.65× CLOCK!', '#f97316');
    } else if (kind === 'timerCut') {
      if (target.question && target.feedbackTimer <= 0) {
        target.qTimer = Math.max(2.5, target.qTimer * (val || 0.65));
      }
      target.overclockTimer = Math.max(target.overclockTimer, 4.5);
      QF.Effects.spawnPopup(targetActor.x, m.popupY - 22, '🟩 CLOCK OVERCLOCKED!', '#a3e635', 0.9);
      if (QF.UI.showPanelToast) QF.UI.showPanelToast(targetSideIdx, '🟩 OVERCLOCKED: -35% TIMER!', '#a3e635');
    } else if (kind === 'curse') {
      target.curseType = val || 'tragic';
      const txt = target.curseType === 'failure' ? '🩴 FAILURE CURSED!' : '🎭 TRAGIC CURSE!';
      QF.Effects.spawnPopup(targetActor.x, m.popupY - 22, txt, '#fda4af', 0.9);
      if (QF.UI.showPanelToast) QF.UI.showPanelToast(targetSideIdx, `${txt} MISS = RECOIL!`, '#fb7185');
    } else if (kind === 'shuffle') {
      if (target.question && target.feedbackTimer <= 0 && target.lockout <= 0 && QF.UI.shuffleChoices) {
        QF.UI.shuffleChoices(targetSideIdx);
      }
      QF.Effects.spawnPopup(targetActor.x, m.popupY - 22, '💃 BEAT SCRAMBLED!', '#f472b6', 0.9);
      if (QF.UI.showPanelToast) QF.UI.showPanelToast(targetSideIdx, '💃 BUTTONS SCRAMBLED!', '#f472b6');
    }

    if (QF.UI.syncPanelSabotage) QF.UI.syncPanelSabotage(targetSideIdx, target);
    if (QF.UI.syncPanelMeta) QF.UI.syncPanelMeta(targetSideIdx, target);
    return true;
  }

  function startMatch(customOpts = null) {
    const cfg = QF.STATE.settings;
    const isDrill = Boolean(customOpts && (customOpts.isExamSprint || customOpts.isMistakeRetry) && Array.isArray(customOpts.customQuestions) && customOpts.customQuestions.length);
    const isTower = !isDrill && Boolean(customOpts && customOpts.isTowerMode);
    const sel = isDrill
      ? { name: customOpts.topicLabel || (customOpts.isExamSprint ? 'Test 2 Exam Sprint (U1–U5)' : 'Mistake Notebook Drill'), questions: customOpts.customQuestions.slice() }
      : QF.getSelectedDeck(cfg);
    if (!sel.questions.length) return;
    const deck = QF.createDeck(sel.questions);
    const { w } = QF.Renderer.getSize();

    const p0 = QF.STATE.players[0];
    const p1 = QF.STATE.players[1];
    const storyRun = (customOpts && customOpts.storyRun) ? customOpts.storyRun : null;
    const isBossRaid = !isDrill && !isTower && Boolean((storyRun || cfg.bossMode) && Array.isArray(QF.BOSSES) && QF.BOSSES.length);
    const isBossSolo = isBossRaid && (storyRun ? Boolean(storyRun.isSolo) : cfg.playMode === 'solo');
    const bossDef = isBossRaid ? ((storyRun && storyRun.enemyDef) || QF.BOSSES[cfg.bossIndex] || QF.BOSSES[0]) : null;
    const teamSize = (isBossRaid || isDrill || isTower) ? 1 : (QF.getTeamSize ? QF.getTeamSize(cfg) : 1);
    const isRelay = !isBossRaid && !isDrill && !isTower && teamSize > 1;
    const rosters = buildTeamRosters(p0, p1, teamSize, cfg.hp);

    const makeSide = (side, p, roster) => {
      const lead = roster[0];
      const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
      const localIdx = QF.getLocalSide ? QF.getLocalSide() : 0;
      const eqSkins = (side === localIdx && acc && acc.equippedSkins && typeof acc.equippedSkins === 'object') ? { ...acc.equippedSkins } : {};
      return {
        side,
        name: p.name || (side === 0 ? 'TEAM ALPHA' : 'TEAM BRAVO'),
        cosmeticAura: (side === localIdx && acc && acc.equippedAura) ? acc.equippedAura : 'aura_none',
        cosmeticSkins: eqSkins,
        cosmeticSkin: eqSkins[lead.fighter.id] || '',
        cosmeticPet: (side === localIdx && acc && acc.equippedPet) ? acc.equippedPet : 'pet_none',
        cosmeticFinisher: (side === localIdx && acc && acc.equippedFinisher) ? acc.equippedFinisher : 'fin_classic',
        petCheerTimer: 0,
        petSwoopTimer: 0,
        petActionTimer: 0,
        petActionKind: '',
        petGimmickText: '',
        petCharge: 0,
        petRewindReady: true,
        roster,
        activeIdx: 0,
        fighter: lead.fighter,
        hp: lead.hp,
        maxHp: lead.maxHp,
        wins: 0,
        streak: 0,
        fastStreak: 0,
        hitsLanded: 0,
        tagsUsed: 0,
        meter: 0,
        shield: 0,
        powerBuff: 0,
        crescendoBonus: 0,
        roundElapsed: 0,
        speedBuffTimer: 0,
        freezeTimer: 0,
        fogTimer: 0,
        overclockTimer: 0,
        curseType: null,
        tagCooldown: 0,
        betActive: false,
        wrongStreak: 0,
        betCooldown: 0,
        betsUsedThisRound: 0,
        awakenCountersLeft: 0,
        stance: 'normal',
        powerCards: [],
        storyRelics: (storyRun && Array.isArray(storyRun.relics)) ? storyRun.relics.slice() : [],
        secondWindUsed: false,
        churchillRelicUsed: Boolean(storyRun && storyRun.churchillRelicUsed),
        counterActive: false,
        hintReady: false,
        awakenMeter: 0,
        awakenTimer: 0,
        awakenMax: lead.fighter.awaken ? lead.fighter.awaken.duration : 14,
        awakenFreeMissUsed: false,
        awakenActivations: 0,
        eliminatedChoices: [],
        missedQuestions: [],
        masteredIds: [],
        questionLog: {},
        partStats: {},
        rawQuestion: null,
        correctCount: 0,
        wrongCount: 0,
        totalTimeUsed: 0,
        totalAnswered: 0,
        damageDealt: 0,
        maxCombo: 0,
        question: null,
        qSeq: 0,
        qTimer: isDrill ? Math.max(25, cfg.qTime || 15) : cfg.qTime,
        lockout: 0,
        feedbackTimer: 0
      };
    };

    const s0 = makeSide(0, p0, rosters[0]);
    const s1 = makeSide(1, isDrill ? { name: 'TRAINING TARGET', fighterId: p1.fighterId } : p1, rosters[1]);
    if (storyRun) {
      const cushionBonus = hasRelic(s0, 'relic_nap_cushion') ? 15 : 0;
      const runMaxBonus = Math.max(0, Number(storyRun.maxHpBonus) || 0) + cushionBonus;
      if (runMaxBonus > 0) {
        s0.maxHp += runMaxBonus;
        s0.hp += runMaxBonus;
      }
      if (Number.isFinite(storyRun.startHp) && storyRun.startHp > 0) {
        const nodeHeal = hasRelic(s0, 'relic_nap_cushion') ? 8 : 0;
        s0.hp = Math.max(1, Math.min(s0.maxHp, Math.round(storyRun.startHp + nodeHeal)));
      }
      if (s0.roster && s0.roster[0]) {
        s0.roster[0].maxHp = s0.maxHp;
        s0.roster[0].hp = s0.hp;
      }
      if (Number(storyRun.startMeter) > 0) {
        s0.meter = Math.min(100, Number(storyRun.startMeter));
      }
      if (hasRelic(s0, 'relic_golden_scarab') || hasRelic(s0, 'relic_codex_wing')) {
        s0.shield = Math.max(s0.shield, 0.55);
      }
      const tpStartShield = Number(storyRun.turningPointMods && storyRun.turningPointMods.startShield) || 0;
      if (tpStartShield > 0) {
        s0.shield = Math.max(s0.shield, tpStartShield >= 1 ? 0.65 : tpStartShield);
      }
    }

    const tpMods = (storyRun && storyRun.turningPointMods && typeof storyRun.turningPointMods === 'object') ? storyRun.turningPointMods : {};
    const bossDiff = cfg.bossDiff === 'heroic' ? 'heroic' : 'normal';
    const baseBossHp = bossDef ? (isBossSolo ? (storyRun && storyRun.isElite && bossDef.eliteHp ? bossDef.eliteHp : bossDef.soloHp) : (storyRun && storyRun.isElite && bossDef.eliteHp ? Math.round(bossDef.eliteHp * 1.45) : bossDef.coopHp)) : 0;
    const bossHp = bossDef ? Math.round(baseBossHp * (bossDiff === 'heroic' ? 1.30 : 1.0) * (Number(tpMods.bossHpMult) || 1.0)) : 0;
    const sleepyDelay = (hasRelic(s0, 'relic_sleepy_tea') || (isBossRaid && !isBossSolo && hasRelic(s1, 'relic_sleepy_tea'))) ? 2.5 : 0;
    const baseBossInt = bossDef ? Math.round((((bossDef.attackInterval || 12) + sleepyDelay) * (bossDiff === 'heroic' ? 0.88 : 1.0)) * 10) / 10 : 12;
    const baseBossDmg = bossDef ? Math.round((bossDef.atkDmg || 12) * (bossDiff === 'heroic' ? 1.25 : 1.0) * (Number(tpMods.bossDmgMult) || 1.0)) : 12;
    const bossRoundMax = isBossRaid ? (cfg.roundTime > 0 ? Math.max(95, cfg.roundTime) : 0) : ((isDrill || isTower) ? 0 : cfg.roundTime);
    match = {
      matchNetId: ++matchNetCounter,
      storyRun: storyRun ? { ...storyRun } : null,
      topicName: isBossRaid ? (storyRun ? `CH.${storyRun.chapterNum}: ${bossDef.short}` : `RAID: ${bossDef.short}`) : (isTower ? '🗼 Grammar Tower' : sel.name),
      deck,
      round: 1,
      teamMode: (isBossRaid || isDrill || isTower) ? '1v1' : (cfg.teamMode || '1v1'),
      teamSize,
      isRelay,
      isBossRaid,
      isBossSolo,
      isDrill,
      isTowerMode: isTower,
      towerFloor: 1,
      towerCleared: 0,
      isExamSprint: Boolean(isDrill && customOpts.isExamSprint),
      isMistakeRetry: Boolean(isDrill && customOpts.isMistakeRetry),
      drillQueue: isDrill ? sel.questions.slice() : null,
      drillTarget: isDrill ? sel.questions.length : 0,
      drillIndex: 0,
      winsRequired: (isRelay || isBossRaid || isDrill || isTower) ? 1 : cfg.winsRequired,
      maxHp: cfg.hp,
      qTimeMax: isDrill ? Math.max(25, cfg.qTime || 15) : cfg.qTime,
      roundTimeMax: bossRoundMax,
      roundTimeLeft: bossRoundMax,
      boss: bossDef ? {
        def: bossDef,
        id: bossDef.id,
        diff: bossDiff,
        baseInterval: baseBossInt,
        atkDmg: baseBossDmg,
        x: isBossSolo ? w * 0.72 : w * 0.75,
        yOffset: 0,
        hp: bossHp,
        maxHp: bossHp,
        phase: 1,
        breakMeter: 0,
        stunTimer: 0,
        attackInterval: baseBossInt,
        attackTimer: baseBossInt,
        recoilTimer: 0,
        lungeTimer: 0,
        shieldHits: 0,
        flash: 0,
        hitFlashTimer: 0,
        lastHitBy: -1,
        lastHitElapsed: -99
      } : null,
      lastCountdownSec: null,
      pinchTriggered: false,
      streakEmberAcc: 0,
      choreoTimer: 3.0,
      sceneJumpTimer: 17.5,
      roundFightElapsed: 0,
      clashTriggeredThisRound: false,
      relayMidDraftDone: false,
      draftState: null,
      clashState: null,
      arenaEvent: null,
      nextEventAt: 12,
      eventsTriggered: 0,
      lastEventId: null,
      phase: 'intro',
      paused: false,
      domainClash: { active: false, balance: 0.5, targetBalance: 0.5 },
      pendingStrikes: [],
      sides: [s0, s1],
      actors: [createActor(0, s0.fighter, w), createActor(1, s1.fighter, w)]
    };

    QF.STATE.match = match;
    if (QF.AI && QF.AI.reset) QF.AI.reset();
    qSeqCounter = 0;
    snapSeqCounter = 0;
    netSyncAcc = 0;
    QF.Effects.clear();
    if (QF.Renderer && QF.Renderer.preloadFighters) {
      const ids = [];
      match.sides.forEach(sd => (sd.roster || []).forEach(slot => { if (slot.fighter) ids.push(slot.fighter.id); }));
      QF.Renderer.preloadFighters(ids, match.sides[0]?.cosmeticSkins);
    }
    if (match.boss && QF.Renderer && QF.Renderer.preloadUrls) {
      const bDef = match.boss.def || (Array.isArray(QF.BOSSES) ? QF.BOSSES.find(b => b && b.id === match.boss.id) : null);
      if (bDef) QF.Renderer.preloadUrls([bDef.sprite, ...Object.values(bDef.sprites || {})]);
    }
    QF.UI.initBattleHUD(match);
    if (isHostMode()) {
      QF.Net.sendRelay({ ev: 'match_init', snap: buildSnapshot() });
    }
    if (!isDrill && !isTower && !match.storyRun && cfg.powerDraft !== false) {
      startPowerDraft('OPENING POWER DRAFT — PICK 1 UPGRADE!', () => beginRound());
    } else if (isTower && cfg.powerDraft !== false) {
      startPowerDraft('🗼 TOWER FLOOR 1 — PICK STARTING RELIC!', () => beginRound());
    } else {
      beginRound();
    }
  }

  function startPowerDraft(title, onDone) {
    if (!match || !Array.isArray(QF.POWER_CARDS) || !QF.POWER_CARDS.length) {
      if (onDone) onDone();
      return;
    }
    const drawOptions = side => {
      const pool = QF.POWER_CARDS.filter(c => !side.powerCards.includes(c.id));
      const src = (pool.length >= 3 ? pool : QF.POWER_CARDS).slice();
      for (let i = src.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [src[i], src[j]] = [src[j], src[i]];
      }
      return src.slice(0, 3);
    };

    match.phase = 'draft';
    match.draftState = {
      active: true,
      title,
      timer: 8.0,
      maxTimer: 8.0,
      options: [drawOptions(match.sides[0]), drawOptions(match.sides[1])],
      picks: [null, null],
      onDone
    };
    QF.UI.clearPanels();
    QF.UI.updateBattleHUD(match);
    if (QF.UI.showDraftOverlay) QF.UI.showDraftOverlay(match.draftState, match);
    emitFX({ k: 'draft_show', title, options: match.draftState.options, maxTimer: match.draftState.maxTimer });
    broadcastSnapshot(true);
  }

  function finishPowerDraft() {
    if (!match || !match.draftState) return;
    const ds = match.draftState;
    for (let i = 0; i < 2; i++) {
      if (!ds.picks[i] && ds.options[i] && ds.options[i][0]) {
        ds.picks[i] = ds.options[i][0].id;
      }
      const pickedId = ds.picks[i];
      if (pickedId && !match.sides[i].powerCards.includes(pickedId)) {
        match.sides[i].powerCards.push(pickedId);
      }
      if (hasCard(match.sides[i], 'aegis')) {
        match.sides[i].shield = Math.max(match.sides[i].shield, 0.35);
      }
    }
    const doneCb = ds.onDone;
    match.draftState = null;
    if (QF.UI.hideDraftOverlay) QF.UI.hideDraftOverlay();
    emitFX({ k: 'draft_hide' });
    QF.UI.updateBattleHUD(match);
    broadcastSnapshot(true);
    if (doneCb) doneCb();
  }

  function pickPowerCard(sideIdx, cardId) {
    if (isGuestMode()) {
      if (sideIdx === 1) {
        guestPendingDraftCard = cardId;
        if (match && match.draftState && !match.draftState.picks[1]) {
          match.draftState.picks[1] = cardId;
          QF.Audio.select();
          if (QF.UI.updateDraftOverlay) QF.UI.updateDraftOverlay(match.draftState);
        }
        QF.Net.sendAction('draft', { cardId });
      }
      return;
    }
    if (!match || match.phase !== 'draft' || !match.draftState || !match.draftState.active) return;
    const ds = match.draftState;
    if (ds.picks[sideIdx]) return;
    const valid = ds.options[sideIdx] && ds.options[sideIdx].some(c => c.id === cardId);
    if (!valid) return;
    ds.picks[sideIdx] = cardId;
    QF.Audio.select();
    if (QF.UI.updateDraftOverlay) QF.UI.updateDraftOverlay(ds);
    emitFX({ k: 'draft_pick', picks: ds.picks.slice() });
    broadcastSnapshot(true);
    if (ds.picks[0] && ds.picks[1]) {
      ds.active = false;
      setTimeout(() => finishPowerDraft(), 320);
    }
  }

  function toggleBet(sideIdx) {
    if (isGuestMode()) {
      if (sideIdx === 1) QF.Net.sendAction('bet', {});
      return false;
    }
    if (!match || match.phase !== 'fight' || match.paused) return false;
    const s = match.sides[sideIdx];
    if (!s || s.lockout > 0 || s.feedbackTimer > 0 || !s.question || s.hp <= 0) return false;
    if (!s.betActive) {
      if ((s.betsUsedThisRound || 0) >= 2) {
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '🔥 2× BET max 2 per round!', '#f87171');
        QF.Audio.blip();
        return false;
      }
      if ((s.betCooldown || 0) > 0) {
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, `⏱️ 2× BET cooldown: ${s.betCooldown} Qs left`, '#fbbf24');
        QF.Audio.blip();
        return false;
      }
      if ((s.streak || 0) < 2) {
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '🔥 Get a 2-hit streak to unlock 2× BET!', '#fbbf24');
        QF.Audio.blip();
        return false;
      }
    }
    s.betActive = !s.betActive;
    if (s.betActive) QF.Audio.select();
    else QF.Audio.blip();
    if (QF.UI.syncPanelMeta) QF.UI.syncPanelMeta(sideIdx, s);
    QF.UI.updateBattleHUD(match);
    broadcastSnapshot(true);
    return s.betActive;
  }

  function cycleStance(sideIdx) {
    if (isGuestMode()) {
      if (sideIdx === 1) QF.Net.sendAction('stance', {});
      return null;
    }
    if (!match || match.phase !== 'fight' || match.paused) return null;
    const s = match.sides[sideIdx];
    if (!s || s.hp <= 0 || s.lockout > 0) return null;
    const order = ['normal', 'fury', 'guard'];
    const cur = order.indexOf(s.stance || 'normal');
    s.stance = order[(cur + 1) % order.length];
    const actor = match.actors[sideIdx];
    const hm = QF.Renderer.getArenaMetrics();
    if (s.stance === 'fury') {
      QF.Audio.blip();
      QF.Effects.spawnPopup(actor.x, hm.popupY - 18, '⚔️ FURY STANCE!', '#ef4444', 0.9);
      if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '⚔️ FURY STANCE: +25% DMG / +20% TAKEN!', '#f87171');
    } else if (s.stance === 'guard') {
      QF.Audio.shieldBlock();
      QF.Effects.spawnPopup(actor.x, hm.popupY - 18, '🛡️ GUARD STANCE!', '#60a5fa', 0.9);
      if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '🛡️ GUARD STANCE: -30% TAKEN / +25% ⚡!', '#60a5fa');
    } else {
      QF.Audio.blip();
      if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '⚖️ STANDARD STANCE (EVEN)', '#cbd5e1');
    }
    if (QF.UI.syncPanelMeta) QF.UI.syncPanelMeta(sideIdx, s);
    QF.UI.updateBattleHUD(match);
    emitFX({ k: 'stance', sideIdx, stance: s.stance });
    broadcastSnapshot(true);
    return s.stance;
  }

  function beginRound() {
    const { w } = QF.Renderer.getSize();
    match.phase = 'intro';
    match.roundTimeLeft = match.roundTimeMax;
    match.roundFightElapsed = 0;
    match.firstStrikeDone = false;
    match.clashTriggeredThisRound = false;
    match.clashState = null;
    match.arenaEvent = null;
    match.nextEventAt = 12;
    match.eventsTriggered = 0;
    if (QF.UI.syncArenaEvent) QF.UI.syncArenaEvent(null);
    match.lastCountdownSec = null;
    match.pinchTriggered = false;
    match.choreoTimer = 2.8;
    match.sceneJumpTimer = 17.5;
    match.domainClash = { active: false, balance: 0.5, targetBalance: 0.5 };
    match.pendingStrikes = [];
    if (QF.Audio.setMusicMode) QF.Audio.setMusicMode('battle');
    if (QF.Audio.setComboHype) QF.Audio.setComboHype(0);

    match.sides.forEach((s, i) => {
      s.roster.forEach(slot => {
        slot.hp = slot.maxHp;
        slot.ko = false;
        slot.benchHealBank = 0;
        slot.oneMoreThingUsed = false;
      });
      s.activeIdx = 0;
      s.fighter = s.roster[0].fighter;
      s.hp = s.roster[0].hp;
      s.maxHp = s.roster[0].maxHp;
      s.streak = 0;
      s.fastStreak = 0;
      s.hitsLanded = 0;
      s.meter = 0;
      s.shield = 0;
      if (s.fighter.id === 'mrbeast') s.shield = Math.max(s.shield, 0.35);
      if (s.fighter.id === 'joan') s.shield = Math.max(s.shield, 0.45);
      s.powerBuff = 0;
      s.crescendoBonus = 0;
      s.roundElapsed = 0;
      s.speedBuffTimer = 0;
      s.freezeTimer = 0;
      s.fogTimer = 0;
      s.overclockTimer = 0;
      s.curseType = null;
      s.tagCooldown = 0;
      s.betActive = false;
      s.wrongStreak = 0;
      s.betCooldown = 0;
      s.betsUsedThisRound = 0;
      s.awakenCountersLeft = 0;
      s.stance = 'normal';
      s.counterActive = false;
      if (hasCard(s, 'aegis')) s.shield = Math.max(s.shield, 0.35);
      s.hintReady = false;
      s.petCharge = 0;
      s.petRewindReady = true;
      s.petActionTimer = 0;
      s.petActionKind = '';
      s.petGimmickText = '';
      s.petCheerTimer = 0;
      s.petSwoopTimer = 0;
      s.awakenMeter = 0;
      s.awakenTimer = 0;
      s.awakenMax = s.fighter.awaken ? s.fighter.awaken.duration : 14;
      s.awakenFreeMissUsed = false;
      s.eliminatedChoices = [];
      s.lockout = 0;
      s.feedbackTimer = 0;
      s.question = null;
      s.qSeq = 0;

      const sw = getStageW();
      const a = match.actors[i];
      a.fighter = s.fighter;
      if (match.isBossRaid) {
        a.homeX = match.isBossSolo ? (i === 0 ? sw * 0.24 : -sw * 0.4) : (i === 0 ? sw * 0.17 : sw * 0.34);
      } else {
        a.homeX = i === 0 ? sw * 0.28 : sw * 0.72;
      }
      a.x = a.homeX;
      a.yOffset = 0;
      a.rot = 0;
      a.skewX = 0;
      a.scaleXOffset = 0;
      a.scaleYOffset = 0;
      a.state = 'idle';
      a.pose = 'idle';
      a.flash = 0;
      a.blockTimer = 0;
      a.superReady = false;
      a.awakened = false;
      a.transformTimer = 0;
      a.ghosts = [];
      a.animPhase = null;
    });

    if (match.isBossRaid && match.boss) {
      const sw = getStageW();
      match.boss.x = match.isBossSolo ? sw * 0.72 : sw * 0.75;
      match.boss.hp = match.boss.maxHp;
      match.boss.phase = 1;
      match.boss.breakMeter = 0;
      match.boss.stunTimer = 0;
      match.boss.attackInterval = match.boss.baseInterval || match.boss.def.attackInterval || 12;
      match.boss.attackTimer = match.boss.attackInterval;
      match.boss.recoilTimer = 0;
      match.boss.lungeTimer = 0;
      match.boss.shieldHits = 0;
      match.boss.flash = 0;
      match.boss.lastHitBy = -1;
      if (match.isBossSolo) {
        match.sides[1].hp = 0;
        if (match.sides[1].roster[0]) {
          match.sides[1].roster[0].hp = 0;
          match.sides[1].roster[0].ko = true;
        }
      }
    }

    if (match.isDrill) match.drillIndex = 0;
    if (QF.UI.initBattleHUD) QF.UI.initBattleHUD(match);
    QF.UI.clearPanels();
    QF.UI.updateBattleHUD(match);
    if (match.isBossRaid && match.boss) {
      shiftStageWorld(match.boss.def.worldId || (match.storyRun && match.storyRun.worldId) || match.boss.def.id, true);
    } else if (match.sides[0]) {
      shiftStageWorld(match.sides[0].fighter.id, true);
    }
    const introBanner = match.isExamSprint
      ? `⏱️ TEST 2 EXAM SPRINT — ${match.drillTarget} Qs!`
      : match.isMistakeRetry
        ? `🔁 MISTAKE DRILL — ${match.drillTarget} Qs!`
        : match.isTowerMode
          ? `🗼 FLOOR ${match.towerFloor}${match.towerFloor % 5 === 0 ? ' (BOSS!)' : ''} — ${match.sides[1].fighter.short}!`
          : match.isBossRaid
            ? (match.storyRun && match.storyRun.isMinion
              ? `${match.boss.def.icon} CH.${match.storyRun.chapterNum} ${match.storyRun.isElite ? 'ELITE' : 'GUARDIAN'}: ${match.boss.def.short}!`
              : `${match.boss.def.icon} BOSS RAID: ${match.boss.def.short}!`)
            : (match.isRelay ? `${match.teamMode.toUpperCase()} RELAY` : `ROUND ${match.round}`);
    QF.UI.showBanner(introBanner, 1100);
    QF.Audio.roundStart();
    emitFX({ k: 'round_intro', banner: introBanner });
    broadcastSnapshot(true);

    clearTimeout(roundTimerHandle);
    roundTimerHandle = setTimeout(() => {
      if (!match || match.phase !== 'intro') return;
      QF.UI.showBanner(match.isDrill ? 'SPRINT GO!' : 'FIGHT!', 850);
      if (QF.Audio.fightGo) QF.Audio.fightGo();
      match.phase = 'fight';
      dealQuestion(0);
      if (!match.isBossSolo && !match.isDrill) dealQuestion(1);
      emitFX({ k: 'fight_go' });
      broadcastSnapshot(true);
    }, 1150);
  }

  function applyHintIfReady(s) {
    s.eliminatedChoices = [];
    if (s.hintReady && s.question && Array.isArray(s.question.choices)) {
      s.hintReady = false;
      s.petCharge = 0;
      s.petRewindReady = true;
      s.petActionTimer = 0;
      s.petActionKind = '';
      s.petGimmickText = '';
      s.petCheerTimer = 0;
      s.petSwoopTimer = 0;
      const n = s.question.choices.length;
      const wrongIdxs = [];
      for (let i = 0; i < n; i++) {
        if (i !== s.question.answer) wrongIdxs.push(i);
      }
      for (let i = wrongIdxs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [wrongIdxs[i], wrongIdxs[j]] = [wrongIdxs[j], wrongIdxs[i]];
      }
      const removeCount = Math.max(1, wrongIdxs.length - 1);
      s.eliminatedChoices = wrongIdxs.slice(0, removeCount);
    }
  }

  function getQMax(s) {
    const tpTime = (match && match.storyRun && match.storyRun.turningPointMods && Number(match.storyRun.turningPointMods.extraTimeSec)) || 0;
    return match.qTimeMax
      + (s.speedBuffTimer > 0 ? 4 : 0)
      + (s.awakenTimer > 0 && s.fighter.id === 'elon' ? 5 : 0)
      + (s.cosmeticPet === 'pet_owl' ? 2.5 : 0)
      + (hasRelic(s, 'relic_hourglass') ? 3 : 0)
      + tpTime;
  }

  function triggerPetGimmickFx(sideIdx, kind, text, swoopDur = 0.72) {
    if (!match || !match.sides[sideIdx]) return;
    const s = match.sides[sideIdx];
    const actor = match.actors[sideIdx];
    const m = QF.Renderer.getArenaMetrics();
    const def = (QF.Characters && QF.Characters.getPetDef) ? QF.Characters.getPetDef(s.cosmeticPet) : null;
    const col = (def && def.color) || '#fde047';
    s.petActionKind = kind || '';
    s.petActionTimer = 1.6;
    s.petCheerTimer = Math.max(s.petCheerTimer || 0, 1.75);
    s.petGimmickText = text || (def && def.cheerQuote) || '';
    if (swoopDur > 0) s.petSwoopTimer = Math.max(s.petSwoopTimer || 0, swoopDur);
    if (actor) QF.Effects.spawnPopup(actor.x, m.popupY - 34, text, col, 0.96);
    if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, text, col);
    emitFX({ k: 'pet_gimmick', sideIdx, petId: s.cosmeticPet, kind, text, swoopDur });
  }

  function applyDomainHint(s) {
    if (!s.question || !Array.isArray(s.question.choices)) return;
    const availWrong = [];
    for (let i = 0; i < s.question.choices.length; i++) {
      if (i !== s.question.answer && !s.eliminatedChoices.includes(i)) availWrong.push(i);
    }
    if (availWrong.length > 1) {
      const pick = availWrong[Math.floor(Math.random() * availWrong.length)];
      s.eliminatedChoices.push(pick);
    }
  }

  function dealQuestion(sideIdx) {
    if (!match || match.phase !== 'fight') return;
    if ((match.isBossSolo || match.isDrill) && sideIdx === 1) return;
    const s = match.sides[sideIdx];
    if (s.hp <= 0) return;

    let q;
    if (match.isDrill) {
      if (s.totalAnswered >= match.drillTarget || match.drillIndex >= match.drillQueue.length) {
        finishDrill();
        return;
      }
      q = match.drillQueue[match.drillIndex++];
      QF.UI.updateClock(0, 0);
    } else {
      const other = match.sides[1 - sideIdx];
      q = match.deck.draw();
      if (!q) return;
      if (!match.isBossSolo && other && other.question && ((q.id && q.id === other.question.id) || q.question === other.question.question)) {
        q = match.deck.draw();
      }
    }
    s.rawQuestion = q;
    s.qSeq = ++qSeqCounter;
    if (match.isBossRaid && match.boss) {
      const built = buildBossTask(q, match.boss, sideIdx, s.qSeq);
      s.question = built.q;
      s.bossTask = built.task;
    } else {
      s.question = q;
      s.bossTask = null;
    }
    s.betActive = false;
    s.qTimer = getQMax(s);
    s.feedbackTimer = 0;
    applyHintIfReady(s);
    if (!s.bossTask || s.bossTask.type === 'classic') {
      if ((hasCard(s, 'proofreader') || hasRelic(s, 'relic_alexandria_quill')) && s.question.choices.length >= 4) {
        applyDomainHint(s);
      }
      if (s.awakenTimer > 0 && (s.fighter.id === 'shakespeare' || s.fighter.id === 'stevejobs' || s.fighter.id === 'zhugeliang')) {
        applyDomainHint(s);
      }
    }
    let droneScanned = false;
    if (s.cosmeticPet === 'pet_drone' && !match.isDrill && s.question && Array.isArray(s.question.choices)) {
      s.petCharge = ((s.petCharge || 0) + 1) % 3;
      if (s.petCharge === 0) {
        const availWrong = [];
        for (let i = 0; i < s.question.choices.length; i++) {
          if (i !== s.question.answer && !s.eliminatedChoices.includes(i)) availWrong.push(i);
        }
        if (availWrong.length > 1) {
          s.eliminatedChoices.push(availWrong[Math.floor(Math.random() * availWrong.length)]);
          droneScanned = true;
        }
      }
    }
    QF.UI.renderQuestionPanel(s);
    if (droneScanned) {
      QF.Audio.blip();
      triggerPetGimmickFx(sideIdx, 'scan', '🎯 DRONE SCAN: -1 WRONG!', 0.45);
    }
    if (QF.UI.syncPanelSabotage) QF.UI.syncPanelSabotage(sideIdx, s);
    if (QF.UI.syncPanelMeta) QF.UI.syncPanelMeta(sideIdx, s);
    if (sideIdx === 1) broadcastSnapshot(true);
  }

  function checkOneMoreThing(sideIdx) {
    if (!match) return;
    const s = match.sides[sideIdx];
    const slot = s.roster[s.activeIdx];
    if (!slot || s.fighter.id !== 'stevejobs' || slot.oneMoreThingUsed) return;
    if (s.hp <= 0 || s.hp / s.maxHp > 0.30) return;

    slot.oneMoreThingUsed = true;
    const healAmt = Math.min(14, s.maxHp - s.hp);
    s.hp = Math.min(s.maxHp, s.hp + healAmt);
    syncActiveToRoster(s);

    const prevMeter = s.meter;
    s.meter = Math.min(100, s.meter + 25);
    if (prevMeter < 100 && s.meter >= 100) QF.Audio.readyChime(true);
    else if (prevMeter < 50 && s.meter >= 50) QF.Audio.readyChime(false);
    match.actors[sideIdx].superReady = s.meter >= 100;

    s.hintReady = true;
    if (s.question && s.feedbackTimer <= 0) {
      applyHintIfReady(s);
      QF.UI.applyEliminatedChoices(sideIdx, s.eliminatedChoices);
    }

    const actor = match.actors[sideIdx];
    const m = QF.Renderer.getArenaMetrics();
    QF.Audio.skill();
    QF.Effects.spawnRing(actor.x, m.hitY, s.fighter.glow, 150, 7);
    QF.Effects.spawnPopup(actor.x, m.popupY - 26, '📱 ONE MORE THING! +14 HP', '#38bdf8', 1.05);
    QF.UI.showActionPop(sideIdx, s.fighter, 'skill', 'ONE MORE THING!', '+14 HP & +25% ⚡');
  }

  function activateSkill(sideIdx) {
    if (isGuestMode()) {
      if (sideIdx === 1) QF.Net.sendAction('skill', {});
      return;
    }
    if (!match || match.phase !== 'fight' || match.paused) return;
    cancelAllSkirmishes();
    const s = match.sides[sideIdx];
    if (s.meter < 50 || s.lockout > 0 || s.hp <= 0) return;

    s.meter = Math.max(0, s.meter - 50);
    const f = s.fighter;
    const actor = match.actors[sideIdx];
    const defActor = match.actors[1 - sideIdx];
    const m = QF.Renderer.getArenaMetrics();
    const oppIdx = 1 - sideIdx;

    QF.Audio.skill();
    actor.state = 'skill';
    actor.pose = 'skill';
    actor.animTimer = 0;
    actor.animPhase = 'skillHold';

    QF.Effects.spawnRing(actor.x, m.hitY, f.glow, Math.min(175, m.availableH * 0.6), 8);
    if (QF.Effects.spawnSkillAura) QF.Effects.spawnSkillAura(actor.x, m.floorY - m.spriteHeight * 0.14, f.color, f.glow);
    QF.Effects.spawnQuoteBubble(actor.x, m.quoteY, f.skillCallout, f.glow, sideIdx);
    QF.UI.showActionPop(sideIdx, f, 'skill', f.skillName, f.skillShort);

    if (f.skillType === 'surge_blitz') {
      // Bruce Lee: No shield — instant guard-piercing +10 dash (+16 & +10 HP lifesteal in Boss Raid)
      if (s.question) s.qTimer += 4;
      if (match.isBossRaid && match.boss) {
        const lh = Math.min(10, s.maxHp - s.hp);
        s.hp = Math.min(s.maxHp, s.hp + lh);
        syncActiveToRoster(s);
        s.powerBuff += 8;
        QF.Effects.spawnPopup(actor.x, m.popupY, lh > 0 ? `🥋 PIERCE BLITZ +${Math.round(lh)} HP!` : '🥋 ONE-INCH PIERCE!', '#4ade80', 0.95);
      } else {
        s.powerBuff += 6;
        QF.Effects.spawnPopup(actor.x, m.popupY, '🥋 ONE-INCH BLITZ!', f.glow, 0.9);
      }
      const blitzToX = (match.isBossRaid && match.boss) ? match.boss.x : defActor.x;
      QF.Effects.spawnInventionEffect({
        kind: getAttackEffectKind(f.id, false),
        fromX: actor.x,
        fromY: m.hitY,
        toX: blitzToX,
        toY: m.hitY,
        color: f.color,
        accent: f.accent,
        duration: 0.44,
        hitAt: 0.16,
        onHit: () => {
          if (match && match.isBossRaid && match.boss) {
            s.bossBreakBonus = 18;
            dealBossHit(sideIdx, 16, 'heavy', 5, { pierceShield: true, customLabel: 'PIERCE BLITZ' });
          } else {
            dealDirectHit(sideIdx, 10, 'heavy', 5, { pierceShield: true, customLabel: 'PIERCE BLITZ' });
          }
        }
      });
    } else if (f.skillType === 'shield_speed') {
      // Elon Musk: 60% Guard + +4s timer + 9s turbo Chakra (+10 HP repair & +18% Break in Boss Raid)
      s.shield = Math.max(s.shield, match.isBossRaid ? 0.60 : 0.50);
      s.speedBuffTimer = 9;
      if (s.question) s.qTimer += 4;
      if (match.isBossRaid && match.boss) {
        const eh = Math.min(10, s.maxHp - s.hp);
        s.hp = Math.min(s.maxHp, s.hp + eh);
        syncActiveToRoster(s);
        addBossBreak(18, sideIdx);
        QF.Effects.spawnPopup(actor.x, m.popupY, eh > 0 ? `🚗 +${Math.round(eh)} HP 🛡️60% +BREAK!` : '🚗 ORBITAL REPAIR 🛡️60%!', f.glow, 0.92);
      } else {
        QF.Effects.spawnPopup(actor.x, m.popupY, '🚗 SELF-DRIVE +4s!', f.glow, 0.85);
      }
    } else if (f.skillType === 'wine_gamble') {
      // Li Bai: All-out +30% Chakra & +6 next-hit DMG (+12 DMG & +10 HP lifesteal in Boss Raid)
      const prevMeter = s.meter;
      s.meter = Math.min(100, s.meter + 30);
      if (match.isBossRaid && match.boss) {
        const wh = Math.min(10, s.maxHp - s.hp);
        s.hp = Math.min(s.maxHp, s.hp + wh);
        syncActiveToRoster(s);
        s.powerBuff += 12;
        if (prevMeter < 100 && s.meter >= 100) QF.Audio.readyChime(true);
        else if (prevMeter < 50 && s.meter >= 50) QF.Audio.readyChime(false);
        QF.Effects.spawnPopup(actor.x, m.popupY, wh > 0 ? `🍶 +${Math.round(wh)} HP +30% ⚡ +12 DMG!` : '🍶 +30% ⚡ +12 DMG!', f.glow, 0.95);
      } else {
        s.powerBuff += 6;
        if (prevMeter < 100 && s.meter >= 100) QF.Audio.readyChime(true);
        else if (prevMeter < 50 && s.meter >= 50) QF.Audio.readyChime(false);
        QF.Effects.spawnPopup(actor.x, m.popupY, '🍶 WINE SURGE +30% ⚡ +6 DMG!', f.glow, 0.9);
      }
    } else if (f.skillType === 'shield_counter') {
      // Churchill: 65% Guard + Counter (+12 HP & team 40% guard & +22 DMG Boss Counter in Raid)
      s.shield = Math.max(s.shield, 0.65);
      s.counterActive = true;
      const cleansed = clearSabotage(s);
      if (match.isBossRaid && match.boss) {
        const ch = Math.min(12, s.maxHp - s.hp);
        s.hp = Math.min(s.maxHp, s.hp + ch);
        syncActiveToRoster(s);
        if (!match.isBossSolo && match.sides[oppIdx] && match.sides[oppIdx].hp > 0) {
          match.sides[oppIdx].shield = Math.max(match.sides[oppIdx].shield, 0.40);
        }
        QF.Effects.spawnPopup(actor.x, m.popupY, ch > 0 ? `🛡️ +${Math.round(ch)} HP & +22 COUNTER!` : '🛡️ TEAM GUARD +22 COUNTER!', '#4ade80', 0.95);
      } else {
        QF.Effects.spawnPopup(actor.x, m.popupY, cleansed ? '🛡️ CLEANSED + COUNTER!' : '🛡️ NEVER SURRENDER!', f.glow, 0.9);
      }
    } else if (f.skillType === 'shield_freeze') {
      // Luther: 6s Freeze + 65% Guard + Cleanse (+12 HP & +2.5s Boss Delay in Raid)
      s.shield = Math.max(s.shield, match.isBossRaid ? 0.65 : 0.60);
      s.freezeTimer = 6;
      const cleansed = clearSabotage(s);
      if (match.isBossRaid && match.boss) {
        const lh = Math.min(12, s.maxHp - s.hp);
        s.hp = Math.min(s.maxHp, s.hp + lh);
        syncActiveToRoster(s);
        match.boss.attackTimer += 2.5;
        QF.Effects.spawnPopup(actor.x, m.popupY, lh > 0 ? `🔨 +${Math.round(lh)} HP 🛡️65% +2.5s!` : '🔨 FREEZE +2.5s BOSS DELAY!', '#4ade80', 0.95);
      } else {
        QF.Effects.spawnPopup(actor.x, m.popupY, cleansed ? '🔨 CLEANSED + FREEZE 6s!' : '⏳ PRINTING PRESS 6s!', f.glow, 0.9);
      }
    } else if (f.skillType === 'pure_heal') {
      // Beethoven: +16 HP (or +24 HP self + +14 HP co-op ally + 35% Guard in Boss Raid)
      const healMax = match.isBossRaid ? 24 : 16;
      const healed = Math.min(healMax, s.maxHp - s.hp);
      s.hp = Math.min(s.maxHp, s.hp + healed);
      syncActiveToRoster(s);
      clearSabotage(s);
      if (match.isBossRaid && match.boss) {
        s.shield = Math.max(s.shield, 0.35);
        if (!match.isBossSolo && match.sides[oppIdx] && match.sides[oppIdx].hp > 0) {
          const ally = match.sides[oppIdx];
          ally.hp = Math.min(ally.maxHp, ally.hp + 14);
          syncActiveToRoster(ally);
        }
        QF.Effects.spawnPopup(actor.x, m.popupY, `🎵 SYMPHONY +${Math.round(healed)} HP 🛡️35%!`, '#4ade80', 0.98);
      } else {
        QF.Effects.spawnPopup(actor.x, m.popupY, healed > 0 ? `🎵 ODE TO JOY +${Math.round(healed)} HP!` : '🎵 CLEANSED!', '#4ade80', 0.95);
      }
    } else if (f.skillType === 'sabotage_fog') {
      // Zhuge Liang: Mists rival (or +24% Break, +4.5s Interrupt Delay, 40% Guard & 22 Counter in Boss Raid)
      s.counterActive = true;
      if (match.isBossRaid && match.boss) {
        s.shield = Math.max(s.shield, 0.40);
        addBossBreak(24, sideIdx);
        match.boss.attackTimer += 4.5;
        QF.Effects.spawnPopup(actor.x, m.popupY, '🪭 +24% BREAK & +4.5s DELAY!', f.glow, 0.95);
      } else {
        applySabotage(oppIdx, 'fog', 5.5);
        QF.Effects.spawnPopup(actor.x, m.popupY, '🪭 EMPTY FORT AMBUSH!', f.glow, 0.85);
      }
    } else if (f.skillType === 'time_warp') {
      // Einstein: Freezes own timer 6s + warps rival (+5s Boss Delay, +20% Break, +8 DMG in Boss Raid)
      s.freezeTimer = 6;
      if (match.isBossRaid && match.boss) {
        match.boss.attackTimer += 5.0;
        s.powerBuff += 8;
        addBossBreak(20, sideIdx);
        QF.Effects.spawnPopup(actor.x, m.popupY, '⏳ BOSS +5.0s DELAY & +20% BREAK!', f.glow, 0.95);
      } else {
        applySabotage(oppIdx, 'overclock', 6.0);
        QF.Effects.spawnPopup(actor.x, m.popupY, '⏳ RELATIVITY WARP!', f.glow, 0.9);
      }
    } else if (f.skillType === 'hint_focus') {
      // Steve Jobs: 50/50 Hint + +20% Chakra + 45% Guard (+25% ⚡, 55% Guard, +12 HP in Boss Raid)
      s.shield = Math.max(s.shield, match.isBossRaid ? 0.55 : 0.45);
      s.hintReady = true;
      if (s.question && s.feedbackTimer <= 0) {
        applyHintIfReady(s);
        QF.UI.applyEliminatedChoices(sideIdx, s.eliminatedChoices);
      }
      const prevMeter = s.meter;
      const cg = match.isBossRaid ? 25 : 20;
      s.meter = Math.min(100, s.meter + cg);
      if (prevMeter < 100 && s.meter >= 100) QF.Audio.readyChime(true);
      else if (prevMeter < 50 && s.meter >= 50) QF.Audio.readyChime(false);
      if (match.isBossRaid && match.boss) {
        const jh = Math.min(12, s.maxHp - s.hp);
        s.hp = Math.min(s.maxHp, s.hp + jh);
        syncActiveToRoster(s);
        QF.Effects.spawnPopup(actor.x, m.popupY, jh > 0 ? `💡 50/50 +${Math.round(jh)} HP +25% ⚡!` : '💡 50/50 +55% 🛡️ +25% ⚡!', '#4ade80', 0.95);
      } else {
        QF.Effects.spawnPopup(actor.x, m.popupY, '💡 THINK 50/50 +20% ⚡!', f.glow, 0.9);
      }
    } else if (f.skillType === 'sabotage_steal') {
      // Steven He: Steals 25% Chakra + curses rival (or +30% ⚡, +26% Break, +12 Zap DMG & +3.5s Delay in Boss Raid)
      if (match.isBossRaid && match.boss) {
        const prevMeter = s.meter;
        s.meter = Math.min(100, s.meter + 30);
        if (prevMeter < 100 && s.meter >= 100) QF.Audio.readyChime(true);
        else if (prevMeter < 50 && s.meter >= 50) QF.Audio.readyChime(false);
        match.boss.attackTimer += 3.5;
        s.bossBreakBonus = 26;
        dealBossHit(sideIdx, 12, 'heavy', 5, { customLabel: '🩴 FAILURE ZAP' });
        QF.Effects.spawnPopup(actor.x, m.popupY, '🩴 +30% ⚡ +26% BREAK +3.5s!', f.glow, 0.95);
      } else {
        const defSide = match.sides[oppIdx];
        const stolen = Math.min(25, defSide.meter);
        defSide.meter = Math.max(0, defSide.meter - stolen);
        match.actors[oppIdx].superReady = defSide.meter >= 100;
        const gainAmt = Math.max(10, stolen);
        const prevMeter = s.meter;
        s.meter = Math.min(100, s.meter + gainAmt);
        if (prevMeter < 100 && s.meter >= 100) QF.Audio.readyChime(true);
        else if (prevMeter < 50 && s.meter >= 50) QF.Audio.readyChime(false);
        applySabotage(oppIdx, 'curse', 'failure');
        QF.Effects.spawnPopup(actor.x, m.popupY, `🩴 STOLE +${Math.round(gainAmt)}% ⚡!`, f.glow, 0.9);
      }
    } else if (f.skillType === 'sabotage_shuffle') {
      // Taylor Swift: Scrambles rival A/B/C/D buttons + +25% Chakra (or +24% Break, +4s Delay & +10 HP Encore in Boss Raid)
      const prevMeter = s.meter;
      s.meter = Math.min(100, s.meter + 25);
      if (prevMeter < 100 && s.meter >= 100) QF.Audio.readyChime(true);
      else if (prevMeter < 50 && s.meter >= 50) QF.Audio.readyChime(false);
      if (match.isBossRaid && match.boss) {
        const th = Math.min(10, s.maxHp - s.hp);
        s.hp = Math.min(s.maxHp, s.hp + th);
        syncActiveToRoster(s);
        match.boss.attackTimer += 4.0;
        addBossBreak(24, sideIdx);
        QF.Effects.spawnPopup(actor.x, m.popupY, th > 0 ? `💃 +${Math.round(th)} HP +24% BREAK +4s!` : '💃 +24% BREAK +4.0s DELAY!', f.glow, 0.95);
      } else {
        applySabotage(oppIdx, 'shuffle');
        QF.Effects.spawnPopup(actor.x, m.popupY, '💃 SHAKE & SWAP +25% ⚡!', f.glow, 0.9);
      }
    } else if (f.skillType === 'sabotage_overclock') {
      // Jensen Huang: Cuts 35% of rival timer + +8 next-hit DMG (or +14 DMG, +24% Break & +4s Delay in Boss Raid)
      if (match.isBossRaid && match.boss) {
        s.powerBuff += 14;
        addBossBreak(24, sideIdx);
        match.boss.attackTimer += 4.0;
        QF.Effects.spawnPopup(actor.x, m.popupY, '🟩 +14 DMG +24% BREAK +4.0s!', f.glow, 0.95);
      } else {
        s.powerBuff += 8;
        applySabotage(oppIdx, 'timerCut', 0.65);
        QF.Effects.spawnPopup(actor.x, m.popupY, '🟩 OVERCLOCK +8 DMG!', f.glow, 0.9);
      }
    } else if (f.skillType === 'sabotage_curse') {
      // Shakespeare: Own 50/50 Hint + curses rival (or Shatter Boss Ward + +26% Break + +14 Tragic Strike in Boss Raid)
      s.hintReady = true;
      if (s.question && s.feedbackTimer <= 0) {
        applyHintIfReady(s);
        QF.UI.applyEliminatedChoices(sideIdx, s.eliminatedChoices);
      }
      if (match.isBossRaid && match.boss) {
        if (match.boss.shieldHits > 0) match.boss.shieldHits = 0;
        s.bossBreakBonus = 26;
        dealBossHit(sideIdx, 14, 'heavy', 5, { pierceShield: true, customLabel: '🎭 TRAGIC PIERCE' });
        QF.Effects.spawnPopup(actor.x, m.popupY, '🎭 50/50 + SHATTER +26% BREAK!', f.glow, 0.95);
      } else {
        applySabotage(oppIdx, 'curse', 'tragic');
        QF.Effects.spawnPopup(actor.x, m.popupY, '🎭 50/50 + TRAGIC CURSE!', f.glow, 0.9);
      }
    } else if (f.skillType === 'beast_vault') {
      // MrBeast: +14 HP Heal + 65% Guard (+22 HP & +12 HP ally & 70% Guard in Boss Raid)
      const healMax = match.isBossRaid ? 22 : 14;
      const healed = Math.min(healMax, s.maxHp - s.hp);
      s.hp = Math.min(s.maxHp, s.hp + healed);
      syncActiveToRoster(s);
      s.shield = Math.max(s.shield, match.isBossRaid ? 0.70 : 0.65);
      const cleansed = clearSabotage(s);
      if (match.isBossRaid && !match.isBossSolo && match.sides[oppIdx] && match.sides[oppIdx].hp > 0) {
        const ally = match.sides[oppIdx];
        ally.hp = Math.min(ally.maxHp, ally.hp + 12);
        syncActiveToRoster(ally);
      }
      QF.Effects.spawnPopup(actor.x, m.popupY, healed > 0 ? `💰 +${Math.round(healed)} HP & 🛡️${match.isBossRaid ? '70' : '65'}%!` : (cleansed ? '💰 CLEANSED & 🛡️!' : '💰 VAULT SHIELD!'), '#fde047', 0.95);
    } else if (f.skillType === 'speed_bark') {
      // IShowSpeed: Scrambles Rival A/B/C/D + -25% Timer + +15% ⚡ (or +20% ⚡, +28% Break, +10 DMG, +4s Delay in Boss Raid)
      const prevMeter = s.meter;
      const sg = match.isBossRaid ? 20 : 15;
      s.meter = Math.min(100, s.meter + sg);
      if (prevMeter < 100 && s.meter >= 100) QF.Audio.readyChime(true);
      else if (prevMeter < 50 && s.meter >= 50) QF.Audio.readyChime(false);
      if (match.isBossRaid && match.boss) {
        addBossBreak(28, sideIdx);
        s.powerBuff += 10;
        match.boss.attackTimer += 4.0;
        QF.Effects.spawnPopup(actor.x, m.popupY, '🐶 +28% BREAK +10 DMG +4s!', '#fbbf24', 0.95);
      } else {
        applySabotage(oppIdx, 'shuffle');
        const opp = match.sides[oppIdx];
        if (opp && opp.question && opp.feedbackTimer <= 0) {
          opp.qTimer = Math.max(2.5, opp.qTimer * 0.75);
        }
        QF.Effects.spawnPopup(actor.x, m.popupY, '🐶 RUFF! SWAP + -25% +15% ⚡!', '#fbbf24', 0.95);
      }
    } else if (f.skillType === 'rene_wakeup') {
      // Mr. Rene: Throat-Bass Wake-Up! +15% Chakra (or +20% Boss), +8 Sonic DMG, scrambles rival choices & cuts rival clock
      const prevMeter = s.meter;
      const rg = match.isBossRaid ? 20 : 15;
      s.meter = Math.min(100, s.meter + rg);
      if (prevMeter < 100 && s.meter >= 100) QF.Audio.readyChime(true);
      else if (prevMeter < 50 && s.meter >= 50) QF.Audio.readyChime(false);
      if (match.isBossRaid && match.boss) {
        addBossBreak(28, sideIdx);
        s.powerBuff += 12;
        match.boss.attackTimer += 4.0;
        QF.Effects.spawnPopup(actor.x, m.popupY, '🎤 THROAT-BASS! +28% BREAK +4s!', '#38bdf8', 0.98);
      } else {
        applySabotage(oppIdx, 'shuffle');
        const opp = match.sides[oppIdx];
        if (opp && opp.question && opp.feedbackTimer <= 0) {
          opp.qTimer = Math.max(2.5, opp.qTimer * 0.75);
        }
        dealDirectHit(sideIdx, 8, 'light', 0, { customLabel: '🎤 THROAT-BASS WAKE-UP!' });
        QF.Effects.spawnPopup(actor.x, m.popupY - 12, '🎤 WAKE UP!! +8 SONIC!', '#38bdf8', 0.98);
      }
      } else if (f.skillType === 'bryan_sleep_trick') {
      // Mr. Bryan: Good Ga! Sleepy Hex — +15% Chakra (or +20% Boss), +65% Guard, fog-blinds rival or +26% Boss Break & +4.5s Delay
      const prevMeter = s.meter;
      const rg = match.isBossRaid ? 20 : 15;
      s.meter = Math.min(100, s.meter + rg);
      if (prevMeter < 100 && s.meter >= 100) QF.Audio.readyChime(true);
      else if (prevMeter < 50 && s.meter >= 50) QF.Audio.readyChime(false);
      s.shield = Math.max(s.shield, 0.65);
      if (match.isBossRaid && match.boss) {
        addBossBreak(26, sideIdx);
        match.boss.attackTimer += 4.5;
        QF.Effects.spawnPopup(actor.x, m.popupY, '🪄 GOOD GA!! +26% BREAK +4.5s!', '#f472b6', 0.98);
      } else {
        applySabotage(oppIdx, 'fog');
        dealDirectHit(sideIdx, 6, 'light', 0, { customLabel: '🪄 GOOD GA!! SLEEPY HEX!' });
        QF.Effects.spawnPopup(actor.x, m.popupY - 12, '🪄 GOOD GA!! FOG + 🛡️65%!', '#f472b6', 0.98);
      }
    } else if (f.skillType === 'petal_pierce') {
      // Hua Mulan: 15 True Shield-Pierce + +8 HP Lifesteal (or +26% Break + +14 DMG in Boss Raid)
      const mh = Math.min(8, s.maxHp - s.hp);
      s.hp = Math.min(s.maxHp, s.hp + mh);
      syncActiveToRoster(s);
      if (match.isBossRaid && match.boss) {
        addBossBreak(26, sideIdx);
        s.powerBuff += 14;
        dealBossHit(sideIdx, 15, 'heavy', 4, { pierceShield: true, customLabel: '🌸 PETAL BLITZ' });
        QF.Effects.spawnPopup(actor.x, m.popupY, `🌸 +15 PIERCE +26% BREAK!`, '#fda4af', 0.98);
      } else {
        dealDirectHit(sideIdx, 15, 'heavy', 2, { pierceShield: true, customLabel: '🌸 PETAL BLITZ!' });
        QF.Effects.spawnPopup(actor.x, m.popupY - 12, `🌸 15 PIERCE +${Math.round(mh)} HP!`, '#fda4af', 0.98);
      }
    } else if (f.skillType === 'sacred_aegis') {
      // Joan of Arc: 75% Guard + +12 HP Heal + Cleanse (or +24 Counter + +12 Ally HP in Boss Raid)
      const jh = Math.min(12, s.maxHp - s.hp);
      s.hp = Math.min(s.maxHp, s.hp + jh);
      syncActiveToRoster(s);
      s.shield = Math.max(s.shield, 0.75);
      clearSabotage(s);
      if (match.isBossRaid && !match.isBossSolo && match.sides[oppIdx] && match.sides[oppIdx].hp > 0) {
        const ally = match.sides[oppIdx];
        ally.hp = Math.min(ally.maxHp, ally.hp + 12);
        syncActiveToRoster(ally);
      }
      if (match.isBossRaid && match.boss) addBossBreak(20, sideIdx);
      else s.counterActive = true;
      QF.Effects.spawnPopup(actor.x, m.popupY, `🛡️ SACRED AEGIS 75% +${Math.round(jh)} HP!`, '#fde047', 0.98);
    } else if (f.skillType === 'isotope_drain') {
      // Marie Curie: Steals +20% Chakra + 50/50 Hint (or +26% Break + +12 Pierce in Boss Raid)
      s.hintReady = true;
      if (s.question && s.feedbackTimer <= 0) {
        applyHintIfReady(s);
        QF.UI.applyEliminatedChoices(sideIdx, s.eliminatedChoices);
      }
      const prevMeter = s.meter;
      if (match.isBossRaid && match.boss) {
        s.meter = Math.min(100, s.meter + 25);
        addBossBreak(26, sideIdx);
        dealBossHit(sideIdx, 12, 'heavy', 4, { pierceShield: true, customLabel: '🧪 ISOTOPE PIERCE' });
        QF.Effects.spawnPopup(actor.x, m.popupY, '🧪 50/50 + 12 PIERCE +26% BREAK!', '#67e8f9', 0.98);
      } else {
        const defSide = match.sides[oppIdx];
        const stolen = Math.min(20, defSide.meter);
        defSide.meter = Math.max(0, defSide.meter - stolen);
        match.actors[oppIdx].superReady = defSide.meter >= 100;
        const gainAmt = Math.max(15, stolen);
        s.meter = Math.min(100, s.meter + gainAmt);
        QF.Effects.spawnPopup(actor.x, m.popupY, `🧪 50/50 + STOLE ${Math.round(gainAmt)}% ⚡!`, '#67e8f9', 0.98);
      }
      if (prevMeter < 100 && s.meter >= 100) QF.Audio.readyChime(true);
      else if (prevMeter < 50 && s.meter >= 50) QF.Audio.readyChime(false);
    } else if (f.skillType === 'neon_encore') {
      // Lisa: Scrambles Rival A/B/C/D + +25% Chakra (or +26% Break, +10 DMG, +4s Delay in Boss Raid)
      const prevMeter = s.meter;
      s.meter = Math.min(100, s.meter + 25);
      if (prevMeter < 100 && s.meter >= 100) QF.Audio.readyChime(true);
      else if (prevMeter < 50 && s.meter >= 50) QF.Audio.readyChime(false);
      if (match.isBossRaid && match.boss) {
        addBossBreak(26, sideIdx);
        s.powerBuff += 10;
        match.boss.attackTimer += 4.0;
        QF.Effects.spawnPopup(actor.x, m.popupY, '🎤 ENCORE +25%⚡ +26% BREAK +4s!', '#f472b6', 0.98);
      } else {
        applySabotage(oppIdx, 'shuffle');
        QF.Effects.spawnPopup(actor.x, m.popupY, '🎤 ENCORE DROP: SWAP +25% ⚡!', '#f472b6', 0.98);
      }
    }

    actor.superReady = s.meter >= 100;
    QF.UI.updateBattleHUD(match);
    emitFX({ k: 'skill', sideIdx });
    broadcastSnapshot(true);
  }

  function getBossSkillMeta(fighter) {
    if (!fighter) return { icon: '⚡', short: 'RAID SKILL', desc: 'Boss Raid Special' };
    const map = {
      surge_blitz:        { icon: '🥋', short: 'PIERCE +10HP', desc: '+16 Pierce Burst, +10 HP Lifesteal & +8 DMG' },
      shield_speed:       { icon: '🚗', short: 'REPAIR 🛡️60%', desc: '60% Guard, +10 HP Repair, +4s Timer & +18% Break' },
      wine_gamble:        { icon: '🍶', short: 'WINE +10HP',   desc: '+30% Chakra, +12 Next Hit & +10 HP Lifesteal' },
      shield_counter:     { icon: '🛡️', short: 'BASTION +12',  desc: '75% Guard, +22 Counter, +12 HP & Ally Shield' },
      shield_freeze:      { icon: '🔨', short: 'STALL +12HP',  desc: '65% Guard, +12 HP, 6s Freeze & +2.5s Boss Delay' },
      pure_heal:          { icon: '🎵', short: 'SYMPHONY +24', desc: '+24 Team Heal, Cleanse & 35% Guard' },
      sabotage_fog:       { icon: '🪭', short: 'AMBUSH 4.5s',  desc: '+24% Break, +4.5s Boss Delay, 40% Guard & 22 Counter' },
      time_warp:          { icon: '⏳', short: 'TIME LOCK 5s', desc: '+5.0s Boss Delay, 6s Freeze, +20% Break & +8 DMG' },
      hint_focus:         { icon: '💡', short: 'KEYNOTE +12',  desc: '50/50 Hint, +25% Chakra, 55% Guard & +12 HP' },
      sabotage_steal:     { icon: '🩴', short: 'ZAP +30%⚡',   desc: '+30% Chakra, +26% Break, +12 Zap & +3.5s Delay' },
      sabotage_shuffle:   { icon: '💃', short: 'ENCORE 4.0s',  desc: '+25% Chakra, +24% Break, +4.0s Delay & +10 HP' },
      sabotage_overclock: { icon: '🟩', short: 'OVERCLK 4s',   desc: '+14 Next Hit, +24% Break & +4.0s Boss Delay' },
      sabotage_curse:     { icon: '🎭', short: 'SHATTER 26%',  desc: '50/50 Hint, Shatter Ward, +14 Pierce & +26% Break' },
      beast_vault:        { icon: '💰', short: 'VAULT +22HP',  desc: '+22 HP Team Vault Heal & 70% Guard' },
      speed_bark:         { icon: '🐶', short: 'HYPER 28%⚡',  desc: '+28% Break, +10 DMG, +4.0s Delay & +20% Chakra' },
      rene_wakeup:        { icon: '🎤', short: 'BASS 28%⚡',   desc: '+28% Break, +12 Next Hit, +4.0s Delay & +20% Chakra' },
      bryan_sleep_trick:  { icon: '🪄', short: 'GOOD GA +26%', desc: '65% Guard, +26% Break, +4.5s Sleepy Delay & +20% Chakra' },
      petal_pierce:       { icon: '🌸', short: 'PETAL +26%',   desc: '+15 Pierce Burst, +8 HP Lifesteal, +14 DMG & +26% Break' },
      sacred_aegis:       { icon: '🛡️', short: 'AEGIS 75%',    desc: '75% Guard, +12 Team HP Heal, Cleanse & +20% Break' },
      isotope_drain:      { icon: '🧪', short: 'ISOTOPE +26%', desc: '50/50 Hint, +25% Chakra, +12 Pierce & +26% Break' },
      neon_encore:        { icon: '🎤', short: 'ENCORE +26%',  desc: '+25% Chakra, +10 DMG, +26% Break & +4.0s Boss Delay' }
    };
    return map[fighter.skillType] || { icon: fighter.skillIcon || '⚡', short: fighter.skillShort || 'SKILL', desc: fighter.skillDesc || '' };
  }

  function activateBossHeal(sideIdx) {
    if (isGuestMode()) {
      if (sideIdx === 1) QF.Net.sendAction('boss_heal', {});
      return false;
    }
    if (!match || !match.isBossRaid || !match.boss || match.phase !== 'fight' || match.paused) return false;
    cancelAllSkirmishes();
    const s = match.sides[sideIdx];
    if (!s || s.meter < 35 || s.lockout > 0 || s.hp <= 0) return false;

    s.meter = Math.max(0, s.meter - 35);
    const healed = Math.min(22, s.maxHp - s.hp);
    s.hp = Math.min(s.maxHp, s.hp + healed);
    syncActiveToRoster(s);
    clearSabotage(s);
    s.shield = Math.max(s.shield, 0.35);

    if (!match.isBossSolo) {
      const ally = match.sides[1 - sideIdx];
      if (ally && ally.hp > 0) {
        ally.hp = Math.min(ally.maxHp, ally.hp + 10);
        syncActiveToRoster(ally);
      }
    }

    const actor = match.actors[sideIdx];
    const m = QF.Renderer.getArenaMetrics();
    QF.Audio.skill();
    actor.state = 'skill';
    actor.pose = 'skill';
    actor.animTimer = 0;
    actor.animPhase = 'skillHold';
    actor.superReady = s.meter >= 100;
    QF.Effects.spawnRing(actor.x, m.hitY, '#4ade80', 155, 8);
    QF.Effects.spawnPopup(actor.x, m.popupY - 22, healed > 0 ? `💚 MEDKIT +${Math.round(healed)} HP 🛡️35%!` : '💚 CLEANSED & 🛡️35%!', '#4ade80', 1.0);
    QF.UI.showActionPop(sideIdx, s.fighter, 'skill', 'FIELD MEDKIT', healed > 0 ? `+${Math.round(healed)} HP & 🛡️35%!` : 'CLEANSED + GUARD!');
    emitFX({ k: 'boss_heal', sideIdx, healed: Math.round(healed) });
    QF.UI.updateBattleHUD(match);
    broadcastSnapshot(true);
    return true;
  }

  function activateSuper(sideIdx) {
    if (isGuestMode()) {
      if (sideIdx === 1) QF.Net.sendAction('super', {});
      return;
    }
    if (!match || match.phase !== 'fight' || match.paused) return;
    cancelAllSkirmishes();
    const s = match.sides[sideIdx];
    if (s.meter < 100 || s.lockout > 0 || s.hp <= 0) return;

    s.meter = 0;
    match.actors[sideIdx].superReady = false;
    const bonus = s.powerBuff + (s.crescendoBonus || 0);
    s.powerBuff = 0;
    const baseSuper = s.fighter.superDmg || 28;
    const dmg = Math.round(baseSuper * (s.fighter.atkMult || 1)) + bonus;
    const pierceShield = s.fighter.id === 'shakespeare';
    QF.UI.showCombo(sideIdx, Math.max(3, s.streak), true);
    executeAttack(sideIdx, dmg, 'super', 0, { pierceShield });
    QF.UI.updateBattleHUD(match);
  }

  function activateAwaken(sideIdx) {
    if (isGuestMode()) {
      if (sideIdx === 1) QF.Net.sendAction('awaken', {});
      return;
    }
    if (!match || match.phase !== 'fight' || match.paused) return;
    cancelAllSkirmishes();
    const s = match.sides[sideIdx];
    const f = s.fighter;
    const aw = f.awaken;
    const awThreshold = hasRelic(s, 'relic_golden_pen') ? 85 : 100;
    if (!aw || s.awakenMeter < awThreshold || s.awakenTimer > 0 || s.lockout > 0 || s.hp <= 0) return;

    const actor = match.actors[sideIdx];
    const m = QF.Renderer.getArenaMetrics();

    s.awakenMeter = 0;
    s.awakenMax = aw.duration || 14;
    s.awakenTimer = s.awakenMax;
    s.awakenFreeMissUsed = false;
    s.awakenCountersLeft = f.id === 'churchill' ? 2 : 0;
    s.awakenActivations++;
    actor.awakened = true;
    actor.transformTimer = 0.95;

    if (QF.Audio.awakenTransform) QF.Audio.awakenTransform(f.id);
    if (QF.Audio.setMusicMode) QF.Audio.setMusicMode('awakened');
    if (QF.Effects.spawnTransformBurst) {
      QF.Effects.spawnTransformBurst(actor.x, m.floorY - m.spriteHeight * 0.14, aw.color, aw.glow);
    }
    if (QF.Effects.spawnDomainWave) {
      QF.Effects.spawnDomainWave(actor.x, m.hitY, aw.color, aw.glow);
    }
    if (QF.Effects.triggerAwakenCutin) {
      const cutImg = QF.Renderer.getPoseImage(f, 'awakened', true);
      QF.Effects.triggerAwakenCutin(sideIdx, f, cutImg);
    }
    QF.Effects.spawnQuoteBubble(actor.x, m.quoteY, aw.callout, aw.glow, sideIdx);
    QF.UI.showActionPop(sideIdx, f, 'awaken', aw.name, '🔥 AWAKEN OVERDRIVE!');

    if ((f.id === 'shakespeare' || f.id === 'stevejobs' || f.id === 'zhugeliang') && s.question && s.feedbackTimer <= 0) {
      applyDomainHint(s);
      QF.UI.applyEliminatedChoices(sideIdx, s.eliminatedChoices);
    }
    if (f.id === 'elon' && s.question) {
      s.qTimer += 5;
    } else if (f.id === 'luther' || f.id === 'zhugeliang') {
      s.shield = Math.max(s.shield, 0.40);
    } else if (f.id === 'mrbeast' || f.id === 'joan') {
      s.shield = Math.max(s.shield, 0.45);
    }

    const other = match.sides[1 - sideIdx];
    if (!match.isBossRaid && other && other.awakenTimer > 0) {
      match.domainClash = { active: true, balance: 0.5, targetBalance: 0.5 };
      if (QF.Audio.domainClash) QF.Audio.domainClash();
      if (QF.Audio.setMusicMode) QF.Audio.setMusicMode('clash');
      QF.UI.showBanner('⚡ DOMAIN CLASH! ⚡', 1250);
      QF.Effects.cam.shake = 22;
    }

    QF.UI.updateBattleHUD(match);
    shiftStageWorld(f.id, true);
    if (QF.Stage3D && QF.Stage3D.triggerCameraPunch) QF.Stage3D.triggerCameraPunch('awaken');
    emitFX({ k: 'awaken', sideIdx });
    broadcastSnapshot(true);
  }

  function tagSwitch(sideIdx, targetSlotIdx = null, isForcedKO = false) {
    if (isGuestMode()) {
      if (sideIdx === 1) QF.Net.sendAction('tag', { slotIdx: targetSlotIdx });
      return false;
    }
    if (!match || !match.isRelay || match.paused) return false;
    if (!isForcedKO && match.phase !== 'fight') return false;
    const s = match.sides[sideIdx];
    if (!s || !Array.isArray(s.roster) || s.roster.length < 2) return false;
    if (!isForcedKO && (s.lockout > 0 || s.tagCooldown > 0 || s.hp <= 0)) return false;

    let nextIdx = -1;
    if (targetSlotIdx !== null && targetSlotIdx !== undefined && targetSlotIdx !== s.activeIdx) {
      const cand = s.roster[targetSlotIdx];
      if (cand && !cand.ko && cand.hp > 0) nextIdx = targetSlotIdx;
    }
    if (nextIdx === -1) {
      for (let step = 1; step < s.roster.length; step++) {
        const idx = (s.activeIdx + step) % s.roster.length;
        const cand = s.roster[idx];
        if (cand && !cand.ko && cand.hp > 0) {
          nextIdx = idx;
          break;
        }
      }
    }
    if (nextIdx === -1 || nextIdx === s.activeIdx) return false;

    const outgoing = s.roster[s.activeIdx];
    if (!isForcedKO && outgoing) {
      outgoing.hp = Math.max(0, s.hp);
      outgoing.benchHealBank = Math.min(20, Math.max(0, outgoing.maxHp - outgoing.hp));
    }

    const incoming = s.roster[nextIdx];
    s.activeIdx = nextIdx;
    s.fighter = incoming.fighter;
    s.cosmeticSkin = (s.cosmeticSkins && s.cosmeticSkins[incoming.fighter.id]) || '';
    s.hp = incoming.hp;
    s.maxHp = incoming.maxHp;

    // Reset per-character transient buffs/debuffs cleanly on tag-in
    s.awakenTimer = 0;
    s.awakenMax = incoming.fighter.awaken ? incoming.fighter.awaken.duration : 14;
    s.awakenFreeMissUsed = false;
    s.shield = isForcedKO ? 0.35 : (hasCard(s, 'aegis') ? 0.35 : 0);
    if (incoming.fighter.id === 'mrbeast') s.shield = Math.max(s.shield, 0.35);
    if (incoming.fighter.id === 'joan') s.shield = Math.max(s.shield, 0.45);
    s.powerBuff = 0;
    s.betActive = false;
    s.stance = 'normal';
    s.counterActive = false;
    s.speedBuffTimer = 0;
    s.freezeTimer = 0;
    s.fastStreak = 0;
    s.crescendoBonus = 0;
    s.roundElapsed = 0;
    clearSabotage(s);

    if (isForcedKO) {
      s.meter = Math.max(50, s.meter);
      s.awakenMeter = Math.min(100, s.awakenMeter + 40);
      s.tagCooldown = 6;
    } else {
      s.meter = Math.max(25, Math.round(s.meter * 0.60));
      s.tagCooldown = 10;
    }
    s.tagsUsed++;

    const { w } = QF.Renderer.getSize();
    const m = QF.Renderer.getArenaMetrics();
    const actor = match.actors[sideIdx];
    actor.fighter = incoming.fighter;
    actor.awakened = false;
    actor.transformTimer = 0;
    actor.superReady = s.meter >= 100;
    actor.state = 'idle';
    actor.pose = 'idle';
    actor.flash = 0;
    actor.rot = 0;
    actor.yOffset = 0;
    actor.x = sideIdx === 0 ? -40 : w + 40;

    if (!match.sides.some(sd => sd.awakenTimer > 0)) {
      if (match.domainClash) match.domainClash.active = false;
      if (QF.Audio.setMusicMode) QF.Audio.setMusicMode(match.pinchTriggered ? 'pinch' : 'battle');
      if (!match.isBossRaid) shiftStageWorld(incoming.fighter.id, true);
    }

    QF.Audio.skill();
    QF.Effects.spawnRing(actor.homeX, m.hitY, incoming.fighter.glow, 150, 7);
    QF.Effects.spawnQuoteBubble(actor.homeX, m.quoteY, `${incoming.fighter.short} TAGGED IN!`, incoming.fighter.glow, sideIdx);
    QF.UI.showActionPop(sideIdx, incoming.fighter, 'skill', `${incoming.fighter.short}`, isForcedKO ? 'KO RELAY SURGE!' : 'TACTICAL TAG-IN!');

    if (QF.UI.syncSideIdentity) QF.UI.syncSideIdentity(match, sideIdx);

    if (isForcedKO) {
      s.lockout = 0;
      s.question = null;
      s.feedbackTimer = 0.65;
      QF.UI.setPanelLock(sideIdx, false);
      if (QF.UI.renderTagInPanel) QF.UI.renderTagInPanel(s);
    } else {
      s.lockout = 0;
      QF.UI.setPanelLock(sideIdx, false);
      if (s.question) QF.UI.renderQuestionPanel(s);
      else dealQuestion(sideIdx);
    }

    QF.UI.updateBattleHUD(match);
    if (QF.UI.syncPanelMeta) {
      QF.UI.syncPanelMeta(0, match.sides[0]);
      QF.UI.syncPanelMeta(1, match.sides[1]);
    }
    emitFX({ k: 'tag', sideIdx, fighterId: incoming.fighter.id, isForcedKO: Boolean(isForcedKO) });
    broadcastSnapshot(true);
    return true;
  }

  function handleSideKO(winnerIdx, loserIdx) {
    if (!match || (match.phase !== 'fight' && match.phase !== 'clash')) return;
    const loserSide = match.sides[loserIdx];

    // Second Wind Power Card: survive fatal KO once per match!
    if (hasCard(loserSide, 'second_wind') && !loserSide.secondWindUsed) {
      loserSide.secondWindUsed = true;
      loserSide.hp = Math.min(loserSide.maxHp, 15);
      loserSide.meter = 100;
      match.actors[loserIdx].superReady = true;
      syncActiveToRoster(loserSide);
      const actor = match.actors[loserIdx];
      const m = QF.Renderer.getArenaMetrics();
      if (QF.Audio.awakenTransform) QF.Audio.awakenTransform(loserSide.fighter.id);
      QF.Effects.spawnRing(actor.x, m.hitY, '#ec4899', 165, 8);
      QF.Effects.spawnPopup(actor.x, m.popupY - 28, '💫 SECOND WIND! 15 HP + 100% ⚡', '#f472b6', 1.05);
      if (QF.UI.showPanelToast) QF.UI.showPanelToast(loserIdx, '💫 SECOND WIND REVIVE! 100% CHAKRA!', '#f472b6');
      QF.UI.updateBattleHUD(match);
      if (QF.UI.syncPanelMeta) QF.UI.syncPanelMeta(loserIdx, loserSide);
      return;
    }

    loserSide.hp = 0;
    syncActiveToRoster(loserSide);

    if (match.isRelay) {
      const nextIdx = loserSide.roster.findIndex((m, idx) => idx !== loserSide.activeIdx && !m.ko && m.hp > 0);
      if (nextIdx !== -1) {
        const nextMember = loserSide.roster[nextIdx];
        const m = QF.Renderer.getArenaMetrics();
        QF.Audio.ko();
        QF.Effects.triggerKO(match.actors[loserIdx].x, m.hitY, match.actors[winnerIdx].fighter.color, match.sides[winnerIdx].cosmeticFinisher);
        QF.UI.showBanner(`TAG IN: ${nextMember.fighter.short}!`, 1200, true);
        tagSwitch(loserIdx, nextIdx, true);

        if (!match.relayMidDraftDone && QF.STATE.settings.powerDraft !== false) {
          match.relayMidDraftDone = true;
          startPowerDraft('MID-RELAY SURGE — PICK 2ND UPGRADE!', () => {
            if (!match) return;
            match.phase = 'fight';
            for (let sideI = 0; sideI < 2; sideI++) {
              const sd = match.sides[sideI];
              sd.feedbackTimer = 0;
              sd.lockout = 0;
              QF.UI.setPanelLock(sideI, false);
              dealQuestion(sideI);
            }
          });
        }
        return;
      }
    }

    if (match.isTowerMode && loserIdx === 1) {
      match.towerCleared = (match.towerCleared || 0) + 1;
      match.towerFloor = (match.towerFloor || 1) + 1;
      const hm = QF.Renderer.getArenaMetrics();
      const { w, h } = QF.Renderer.getSize();
      QF.Audio.ko();
      QF.Effects.triggerKO(match.actors[1].x, hm.hitY, match.sides[0].fighter.color, match.sides[0].cosmeticFinisher);
      if (QF.Effects.spawnConfetti) QF.Effects.spawnConfetti(w, h, 48);
      QF.Audio.win();

      const s0 = match.sides[0];
      const s1 = match.sides[1];
      const isFullHeal = match.towerCleared % 5 === 0;
      const healAmt = isFullHeal ? (s0.maxHp - s0.hp) : Math.min(22, s0.maxHp - s0.hp);
      s0.hp = Math.min(s0.maxHp, s0.hp + healAmt);
      syncActiveToRoster(s0);

      const pool = (QF.FIGHTERS || []).filter(f => f.id !== s0.fighter.id);
      const nextF = pool[(match.towerFloor - 1) % pool.length] || QF.FIGHTERS[1];
      const isBossFloor = match.towerFloor % 5 === 0;
      const baseHp = Number(match.maxHp) || 100;
      const nextHp = Math.round(baseHp * (1 + (match.towerFloor - 1) * 0.12) * (isBossFloor ? 1.25 : 1.0));
      s1.fighter = nextF;
      s1.name = `${isBossFloor ? '👑 ' : ''}${nextF.short} (F${match.towerFloor})`;
      s1.maxHp = nextHp;
      s1.hp = nextHp;
      s1.meter = 0;
      s1.streak = 0;
      s1.fastStreak = 0;
      s1.shield = isBossFloor ? 0.35 : 0;
      s1.roster = [{ fighter: nextF, hp: nextHp, maxHp: nextHp, ko: false, benchHealBank: 0 }];
      if (match.actors[1]) {
        match.actors[1].fighter = nextF;
        match.actors[1].state = 'idle';
        match.actors[1].pose = 'idle';
        match.actors[1].x = match.actors[1].homeX;
        match.actors[1].rot = 0;
        match.actors[1].awakened = false;
        match.actors[1].superReady = false;
      }
      if (QF.Renderer && QF.Renderer.preloadFighters) QF.Renderer.preloadFighters([nextF.id]);
      shiftStageWorld(nextF.id, true);
      QF.UI.initBattleHUD(match);
      QF.UI.updateBattleHUD(match);

      const resumeFloor = () => {
        if (!match) return;
        match.phase = 'fight';
        match.round++;
        [0, 1].forEach(idx => {
          const sd = match.sides[idx];
          sd.feedbackTimer = 0;
          sd.lockout = 0;
          QF.UI.setPanelLock(idx, false);
          dealQuestion(idx);
        });
        QF.UI.showBanner(`🗼 FLOOR ${match.towerFloor}${isBossFloor ? ' BOSS' : ''} — +${Math.round(healAmt)} HP!`, 1250);
      };
      if (QF.STATE.settings.powerDraft !== false) {
        startPowerDraft(`🗼 FLOOR ${match.towerFloor} CLEARED — PICK A RELIC!`, resumeFloor);
      } else {
        resumeFloor();
      }
      return;
    }

    if (match.isDrill && loserIdx === 1) {
      loserSide.hp = loserSide.maxHp;
      syncActiveToRoster(loserSide);
      const a = match.actors[1];
      const hm = QF.Renderer.getArenaMetrics();
      if (a) {
        a.state = 'idle';
        a.pose = 'idle';
        a.x = a.homeX;
        a.rot = 0;
        QF.Effects.spawnRing(a.x, hm.hitY, '#38bdf8', 150, 7);
        QF.Effects.spawnPopup(a.x, hm.popupY - 22, '🎯 TARGET RECHARGED!', '#38bdf8', 1.0);
      }
      QF.UI.updateBattleHUD(match);
      return;
    }

    triggerRoundKO(winnerIdx, loserIdx);
  }

  function triggerGoldenClash() {
    if (!match || match.phase !== 'fight') return;
    const q = match.deck.draw();
    if (!q) return;
    match.phase = 'clash';
    match.clashState = {
      active: true,
      question: q,
      timer: 12,
      maxTimer: 12,
      busted: [false, false],
      resolved: false
    };
    if (QF.Audio.domainClash) QF.Audio.domainClash();
    if (QF.UI.showClashOverlay) QF.UI.showClashOverlay(match.clashState, match);
    emitFX({ k: 'clash_show', question: q, names: [match.sides[0].name, match.sides[1].name] });
    broadcastSnapshot(true);
  }

  function finishClashResolution(winnerIdx) {
    if (!match) return;
    const cs = match.clashState;
    match.clashState = null;
    if (QF.UI.hideClashOverlay) QF.UI.hideClashOverlay();
    emitFX({ k: 'clash_hide' });
    if (match.phase !== 'clash') return;
    match.phase = 'fight';

    if (winnerIdx === 0 || winnerIdx === 1) {
      const ws = match.sides[winnerIdx];
      const wa = match.actors[winnerIdx];
      const hm = QF.Renderer.getArenaMetrics();
      const heal = Math.min(12, ws.maxHp - ws.hp);
      ws.hp = Math.min(ws.maxHp, ws.hp + heal);
      syncActiveToRoster(ws);
      if (ws.awakenTimer <= 0) {
        ws.awakenMeter = Math.min(100, ws.awakenMeter + 50);
      }
      QF.Effects.spawnPopup(wa.x, hm.popupY - 28, '⚡ CLASH WIN +12 HP +50% 🔥', '#ffd23f', 1.05);
      if (QF.UI.showPanelToast) QF.UI.showPanelToast(winnerIdx, '⚡ CLASH WINNER! +12 HP +22 DMG!', '#ffd23f');
      dealDirectHit(winnerIdx, 22, 'super', 5, { customLabel: '⚡ CLASH STRIKE' });
    } else {
      QF.UI.showBanner('CLASH DRAW!', 900);
    }

    if (match && match.phase === 'fight') {
      QF.UI.updateBattleHUD(match);
      for (let i = 0; i < 2; i++) {
        const sd = match.sides[i];
        if (!sd.question && sd.lockout <= 0 && sd.feedbackTimer <= 0 && sd.hp > 0) {
          dealQuestion(i);
        }
      }
    }
    void cs;
  }

  function submitClashAnswer(sideIdx, choiceIdx) {
    if (isGuestMode()) {
      if (sideIdx === 1) QF.Net.sendAction('clash', { choiceIdx });
      return;
    }
    if (!match || match.phase !== 'clash' || match.paused || !match.clashState) return;
    const cs = match.clashState;
    if (!cs.active || cs.resolved || cs.busted[sideIdx]) return;
    const q = cs.question;
    if (!q || choiceIdx < 0 || choiceIdx >= q.choices.length) return;

    if (choiceIdx === q.answer) {
      cs.resolved = true;
      cs.active = false;
      if (QF.Audio.superMove) QF.Audio.superMove();
      if (QF.UI.resolveClashOverlay) QF.UI.resolveClashOverlay(sideIdx, choiceIdx, q.answer);
      emitFX({ k: 'clash_resolve', winnerIdx: sideIdx, choiceIdx, answer: q.answer });
      clearTimeout(clashResolveHandle);
      clashResolveHandle = setTimeout(() => finishClashResolution(sideIdx), 950);
    } else {
      cs.busted[sideIdx] = true;
      QF.Audio.wrong();
      if (QF.UI.markClashBusted) QF.UI.markClashBusted(sideIdx);
      emitFX({ k: 'clash_busted', sideIdx });
      if (cs.busted[0] && cs.busted[1]) {
        cs.resolved = true;
        cs.active = false;
        if (QF.UI.resolveClashOverlay) QF.UI.resolveClashOverlay(-1, -1, q.answer);
        emitFX({ k: 'clash_resolve', winnerIdx: -1, choiceIdx: -1, answer: q.answer });
        clearTimeout(clashResolveHandle);
        clashResolveHandle = setTimeout(() => finishClashResolution(-1), 850);
      }
    }
  }

  function submitAnswer(sideIdx, choiceIdx) {
    if (isGuestMode()) {
      if (sideIdx === 1) {
        if (!match || match.phase !== 'fight' || match.paused) return;
        const s = match.sides[1];
        if (!s || s.lockout > 0 || !s.question || s.hp <= 0) return;
        if (choiceIdx < 0 || choiceIdx >= (s.question.choices || []).length) return;
        if (Array.isArray(s.eliminatedChoices) && s.eliminatedChoices.includes(choiceIdx)) return;
        const curSeq = s.qSeq || 0;
        if (guestPendingAnsQSeq === curSeq && (performance.now() - guestPendingAnsAt) < 1200) return;
        guestPendingAnsQSeq = curSeq;
        guestPendingAnsAt = performance.now();
        QF.Audio.blip();
        if (QF.UI.markGuestPendingChoice) QF.UI.markGuestPendingChoice(1, choiceIdx);
        QF.Net.sendAction('answer', { choiceIdx, qSeq: curSeq });
      }
      return;
    }
    if (!match || match.phase !== 'fight' || match.paused) return;
    const s = match.sides[sideIdx];
    if (s.lockout > 0 || s.feedbackTimer > 0 || !s.question || s.hp <= 0) return;
    if (choiceIdx < 0 || choiceIdx >= s.question.choices.length) return;
    if (s.eliminatedChoices.includes(choiceIdx)) return;

    const qMax = getQMax(s);
    const elapsed = Math.max(0.2, qMax - s.qTimer);
    s.totalAnswered++;
    s.totalTimeUsed += elapsed;

    const correct = choiceIdx === s.question.answer;
    QF.UI.markAnswerFeedback(sideIdx, choiceIdx, s.question.answer, correct);
    if (sideIdx === 1 && isHostMode()) {
      emitFX({ k: 'answer_fb', sideIdx: 1, choiceIdx, correctIdx: s.question.answer, isCorrect: correct, qSeq: s.qSeq || 0 });
    }

    if (correct) {
      recordPartAttempt(s, s.rawQuestion || s.question, true);
      s.correctCount++;
      s.streak++;
      s.wrongStreak = 0;
      s.hitsLanded++;
      if (s.streak > s.maxCombo) s.maxCombo = s.streak;

      // Correct answer cleanses active curse
      if (s.curseType) {
        s.curseType = null;
        if (QF.UI.syncPanelSabotage) QF.UI.syncPanelSabotage(sideIdx, s);
      }

      // Luther 3-streak cleanse passive
      if (s.fighter.id === 'luther' && s.streak > 0 && s.streak % 3 === 0) {
        if (clearSabotage(s)) {
          QF.Effects.spawnPopup(match.actors[sideIdx].x, QF.Renderer.getArenaMetrics().popupY - 24, '🔨 CLEANSED!', '#fde68a', 0.9);
        }
      }

      const m = QF.Renderer.getArenaMetrics();
      const actor = match.actors[sideIdx];
      const defActor = match.actors[1 - sideIdx];
      const isAwk = s.awakenTimer > 0;
      const f = s.fighter;
      if (QF.Audio.correct) QF.Audio.correct(s.streak);

      const speedRatio = Math.max(0, Math.min(1, s.qTimer / match.qTimeMax));
      const isRushHit = !match.isDrill && elapsed < 1.2;
      const speedBonus = isRushHit ? 0 : Math.round(speedRatio * 5 * (f.spdBonusMult || 1));
      if (isRushHit && elapsed < 0.8 && QF.UI.showPanelToast) {
        QF.UI.showPanelToast(sideIdx, '👀 Read carefully for Speed Bonus!', '#fde047');
      }
      const awkGainMult = (isAwk && f.id === 'stevejobs') ? 1.25 : 1;
      let passiveChakraBonus = 0;

      // Taylor Swift passive: Every 2-streak heals +4 HP & +15% Chakra
      if (f.id === 'taylor' && s.streak % 2 === 0) {
        const heal = Math.min(4, s.maxHp - s.hp);
        s.hp = Math.min(s.maxHp, s.hp + heal);
        syncActiveToRoster(s);
        passiveChakraBonus = 15;
        QF.Effects.spawnPopup(actor.x, m.popupY - 24, '🎤 ENCORE +4 HP +15% ⚡', '#f472b6', 0.9);
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '🎤 ENCORE RHYTHM: +4 HP +15% ⚡!', '#f472b6');
      }

      // Vampire Grammar Power Card: Heal +6 HP on every 2-hit streak
      if (hasCard(s, 'vampire') && s.streak > 0 && s.streak % 2 === 0) {
        const vHeal = Math.min(6, s.maxHp - s.hp);
        s.hp = Math.min(s.maxHp, s.hp + vHeal);
        syncActiveToRoster(s);
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, `🩸 VAMPIRE: +${Math.round(vHeal)} HP!`, '#ef4444');
      }

      const wasBet = Boolean(s.betActive);
      s.betActive = false;
      if (wasBet) {
        s.betsUsedThisRound = (s.betsUsedThisRound || 0) + 1;
        s.betCooldown = 3;
      } else if ((s.betCooldown || 0) > 0) {
        s.betCooldown = Math.max(0, s.betCooldown - 1);
      }
      const oppSideObj = match.sides[1 - sideIdx];
      const matchup = (QF.getAttributeMatchup && oppSideObj)
        ? QF.getAttributeMatchup(f.archetype, oppSideObj.fighter.archetype)
        : { relation: 'neutral', mult: 1.0, chakraBonus: 1.0 };
      const activeEv = match.arenaEvent;
      const stanceChakraMult = s.stance === 'guard' ? 1.25 : 1.0;
      const evChakraMult = (activeEv && activeEv.id === 'overdrive') ? 2.0 : 1.0;
      const cardChakraMult = (hasCard(s, 'storm_battery') ? 1.35 : 1.0) * (hasRelic(s, 'relic_tesla_coil') ? 1.40 : 1.0);
      const betChakraMult = wasBet ? 2.0 : 1.0;
      const gain = Math.round((34 + Math.round(speedRatio * 12) + (s.speedBuffTimer > 0 ? 10 : 0)) * (f.chakraMult || 1) * awkGainMult * cardChakraMult * betChakraMult * (matchup.chakraBonus || 1) * stanceChakraMult * evChakraMult) + passiveChakraBonus;

      if (!isAwk) {
        const prevAwk = s.awakenMeter;
        const baseAwk = 25 + (speedRatio > 0.65 || s.streak >= 3 ? 10 : 0);
        const awkGain = Math.round((f.id === 'libai' ? baseAwk * 1.12 : baseAwk) * cardChakraMult * evChakraMult);
        s.awakenMeter = Math.min(100, s.awakenMeter + awkGain);
        const awkThreshold = hasRelic(s, 'relic_golden_pen') ? 85 : 100;
        if (prevAwk < awkThreshold && s.awakenMeter >= awkThreshold && QF.Audio.awakenReady) {
          QF.Audio.awakenReady();
          QF.Effects.spawnPopup(actor.x, m.popupY, '🔥 AWAKEN READY!', '#ffd23f', 0.95);
        }
      }

      const prevMeter = s.meter;
      const isSuper = s.meter >= 100;
      if (isSuper) {
        s.meter = 0;
      } else {
        s.meter = Math.min(100, s.meter + gain);
        if (prevMeter < 100 && s.meter >= 100) QF.Audio.readyChime(true);
        else if (prevMeter < 50 && s.meter >= 50) QF.Audio.readyChime(false);
      }

      if (QF.Audio.fighterAttack) QF.Audio.fighterAttack(f.id, isSuper);
      s.petCheerTimer = 1.25;
      if (QF.Effects.spawnChakraOrbs) {
        QF.Effects.spawnChakraOrbs(actor.x, m.arenaTop + 20, actor.x, m.floorY - m.spriteHeight * 0.14, f.color, f.glow, speedRatio > 0.65 ? 10 : 6);
      }
      if (s.streak === 3 || s.streak === 5 || s.streak === 8) {
        if (QF.Audio.comboMilestone) QF.Audio.comboMilestone(s.streak);
        if (QF.Effects.spawnCelebrationBurst) QF.Effects.spawnCelebrationBurst(actor.x, m.hitY, f.color, f.glow);
        QF.Effects.spawnPopup(actor.x, m.popupY, s.streak >= 5 ? `${s.streak} HIT ON FIRE!` : `${s.streak} HIT STREAK!`, '#ffd23f', 1.05);
      } else if (speedBonus >= 4 && QF.Effects.spawnCelebrationBurst && !isSuper) {
        QF.Effects.spawnBurst(actor.x, m.hitY - m.spriteHeight * 0.08, '#ffd23f', '#ffffff', 12, 340, 'star');
      }

      const powerExtra = s.powerBuff;
      s.powerBuff = 0;

      const isHeavy = !isSuper && !isRushHit && speedRatio > 0.58;
      const baseRaw = isSuper ? (f.superDmg || 28) : (isHeavy ? 15 : 11);
      let totalDmg = Math.round(baseRaw * (f.atkMult || 1)) + speedBonus + powerExtra + (s.crescendoBonus || 0);
      let pierceShield = false;
      let isCrit = false;

      // Fighter Passive Hooks
      if (f.id === 'brucelee') {
        if (elapsed < 4.5) {
          s.fastStreak++;
          const flow = Math.min(12, s.fastStreak * 3);
          totalDmg += flow;
          QF.Effects.spawnPopup(actor.x, m.popupY - 24, `🐉 FLOW +${flow}!`, '#fde047', 0.9);
          if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, `🐉 ONE-INCH FLOW ×${s.fastStreak} (+${flow} DMG)!`, '#fde047');
        } else {
          s.fastStreak = 0;
        }
      } else if (f.id === 'mrbryan' && s.hitsLanded % 3 === 0) {
        s.shield = Math.max(s.shield, 0.50);
        if (!match.isBossRaid) {
          const defS = match.sides[1 - sideIdx];
          if (defS && defS.question && defS.feedbackTimer <= 0) {
            defS.qTimer = Math.max(2.5, defS.qTimer - 2.0);
          }
        } else if (match.boss) {
          addBossBreak(12, sideIdx);
          match.boss.attackTimer += 1.5;
        }
        QF.Effects.spawnPopup(actor.x, m.popupY - 24, '💤 WANNA SLEEP! 🛡️50% & -2s!', '#f472b6', 0.95);
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '💤 WANNA SLEEP: DROWSY HEX (-2s & 🛡️50%)!', '#f472b6');
      } else if (f.id === 'mulan') {
        if (elapsed < 4.5) {
          s.fastStreak++;
          const mRush = Math.min(16, s.fastStreak * 4);
          totalDmg += mRush;
          if (s.fastStreak >= 2) pierceShield = true;
          QF.Effects.spawnPopup(actor.x, m.popupY - 24, `🌸 RUSH +${mRush}${s.fastStreak >= 2 ? ' PIERCE!' : '!'}`, '#fda4af', 0.95);
          if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, `🌸 MAGNOLIA RUSH ×${s.fastStreak} (+${mRush} DMG)!`, '#fda4af');
        } else {
          s.fastStreak = 0;
        }
      } else if (f.id === 'joan' && s.hitsLanded % 2 === 0) {
        const jHeal = Math.min(6, s.maxHp - s.hp);
        s.hp = Math.min(s.maxHp, s.hp + jHeal);
        syncActiveToRoster(s);
        s.shield = Math.max(s.shield, 0.35);
        QF.Effects.spawnPopup(actor.x, m.popupY - 24, `🛡️ +${Math.round(jHeal)} HP & GUARD 35%!`, '#fde047', 0.95);
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, `🛡️ DIVINE BANNER: +${Math.round(jHeal)} HP & 🛡️35%!`, '#fde047');
      } else if (f.id === 'curie' && s.hitsLanded % 2 === 0) {
        totalDmg += 5;
        pierceShield = true;
        const pM = s.meter;
        s.meter = Math.min(100, s.meter + 15 * (f.chakraMult || 1));
        if (pM < 100 && s.meter >= 100) QF.Audio.readyChime(true);
        else if (pM < 50 && s.meter >= 50) QF.Audio.readyChime(false);
        QF.Effects.spawnPopup(actor.x, m.popupY - 24, '☢️ RADIUM +5 PIERCE +15% ⚡!', '#67e8f9', 0.95);
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '☢️ RADIUM GLOW: +5 PIERCE & +15% ⚡!', '#67e8f9');
      } else if (f.id === 'lisa' && s.streak > 0 && s.streak % 2 === 0) {
        totalDmg = Math.round(totalDmg * 1.25);
        isCrit = true;
        const pM = s.meter;
        s.meter = Math.min(100, s.meter + 16 * (f.chakraMult || 1));
        if (pM < 100 && s.meter >= 100) QF.Audio.readyChime(true);
        else if (pM < 50 && s.meter >= 50) QF.Audio.readyChime(false);
        QF.Effects.spawnPopup(actor.x, m.popupY - 24, '⚡ PINK VENOM 1.25× +16% ⚡!', '#f472b6', 0.95);
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '⚡ PINK VENOM TEMPO: 1.25× & +16% ⚡!', '#f472b6');
      } else if (f.id === 'churchill' && s.hp / s.maxHp <= 0.35) {
        totalDmg += 3;
      } else if (f.id === 'zhugeliang' && s.correctCount % 3 === 0) {
        s.hintReady = true;
        QF.Effects.spawnPopup(actor.x, m.popupY - 24, '🪭 MASTER PLAN 50/50!', '#2dd4bf', 0.9);
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '🪭 MASTER PLAN: NEXT 50/50 FREE!', '#2dd4bf');
      } else if (f.id === 'einstein' && s.streak >= 3) {
        totalDmg += 5;
      } else if (f.id === 'jensen' && elapsed < 4.0) {
        totalDmg = Math.round(totalDmg * 1.25);
        isCrit = true;
        QF.Effects.spawnPopup(actor.x, m.popupY - 24, '🟩 CUDA CRIT 1.25×!', '#a3e635', 0.95);
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '🟩 CUDA OVERCLOCK 1.25× CRIT!', '#a3e635');
      } else if (f.id === 'shakespeare' && (isSuper || s.hitsLanded % 4 === 0)) {
        pierceShield = true;
        if (!match.isBossRaid && match.sides[1 - sideIdx].shield > 0) totalDmg += 4;
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '🎭 TRAGIC IRONY: SHIELD PIERCE!', '#c084fc');
      } else if (f.id === 'mrbeast' && s.hitsLanded % 3 === 0) {
        const bHeal = Math.min(6, s.maxHp - s.hp);
        s.hp = Math.min(s.maxHp, s.hp + bHeal);
        syncActiveToRoster(s);
        s.shield = Math.max(s.shield, 0.40);
        QF.Effects.spawnPopup(actor.x, m.popupY - 24, `💵 +${Math.round(bHeal)} HP & 🛡️40%!`, '#38bdf8', 0.95);
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, `💵 LAST TO LEAVE: +${Math.round(bHeal)} HP & 🛡️40%!`, '#38bdf8');
      } else if (f.id === 'ishowspeed' && elapsed < 4.0) {
        s.fastStreak++;
        const spGain = 15 * (f.chakraMult || 1);
        const pM = s.meter;
        s.meter = Math.min(100, s.meter + spGain);
        if (pM < 100 && s.meter >= 100) QF.Audio.readyChime(true);
        else if (pM < 50 && s.meter >= 50) QF.Audio.readyChime(false);
        QF.Effects.spawnPopup(actor.x, m.popupY - 24, '⚡ HYPER +15% ⚡!', '#fbbf24', 0.95);
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '⚡ HYPER STREAM: <4s +15% CHAKRA!', '#fbbf24');
      } else if (f.id === 'mrrene') {
        if (elapsed < 4.5) {
          s.fastStreak++;
          const rDmg = Math.min(10, s.fastStreak * 2);
          totalDmg += rDmg;
          if (!match.isBossRaid) {
            const defS = match.sides[1 - sideIdx];
            const drain = Math.min(6, defS.meter);
            defS.meter = Math.max(0, defS.meter - drain);
            match.actors[1 - sideIdx].superReady = defS.meter >= 100;
          } else {
            s.bossBreakBonus = Math.max(s.bossBreakBonus || 0, 6);
          }
          QF.Effects.spawnPopup(actor.x, m.popupY - 24, `📚 DISCIPLINE +${rDmg}!`, '#38bdf8', 0.92);
          if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, `📚 DISCIPLINE FIRST ×${s.fastStreak} (+${rDmg} / -6%⚡)!`, '#38bdf8');
        } else {
          s.fastStreak = 0;
        }
      } else if (f.id === 'mrbryan' && s.hitsLanded % 3 === 0) {
        s.shield = Math.max(s.shield, 0.50);
        if (!match.isBossRaid) {
          const defS = match.sides[1 - sideIdx];
          if (defS && defS.question && defS.feedbackTimer <= 0) {
            defS.qTimer = Math.max(2.5, defS.qTimer - 2.0);
          }
        } else if (match.boss) {
          addBossBreak(12, sideIdx);
          match.boss.attackTimer += 1.5;
        }
        QF.Effects.spawnPopup(actor.x, m.popupY - 24, '💤 WANNA SLEEP! 🛡️50% & -2s!', '#f472b6', 0.95);
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '💤 WANNA SLEEP: DROWSY HEX (-2s & 🛡️50%)!', '#f472b6');
      } else if (f.id === 'mulan') {
        if (elapsed < 4.5) {
          s.fastStreak++;
          const mRush = Math.min(16, s.fastStreak * 4);
          totalDmg += mRush;
          if (s.fastStreak >= 2) pierceShield = true;
          QF.Effects.spawnPopup(actor.x, m.popupY - 24, `🌸 RUSH +${mRush}${s.fastStreak >= 2 ? ' PIERCE!' : '!'}`, '#fda4af', 0.95);
          if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, `🌸 MAGNOLIA RUSH ×${s.fastStreak} (+${mRush} DMG)!`, '#fda4af');
        } else {
          s.fastStreak = 0;
        }
      } else if (f.id === 'joan' && s.hitsLanded % 2 === 0) {
        const jHeal = Math.min(6, s.maxHp - s.hp);
        s.hp = Math.min(s.maxHp, s.hp + jHeal);
        syncActiveToRoster(s);
        s.shield = Math.max(s.shield, 0.35);
        QF.Effects.spawnPopup(actor.x, m.popupY - 24, `🛡️ +${Math.round(jHeal)} HP & GUARD 35%!`, '#fde047', 0.95);
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, `🛡️ DIVINE BANNER: +${Math.round(jHeal)} HP & 🛡️35%!`, '#fde047');
      } else if (f.id === 'curie' && s.hitsLanded % 2 === 0) {
        totalDmg += 5;
        pierceShield = true;
        const pM = s.meter;
        s.meter = Math.min(100, s.meter + 15 * (f.chakraMult || 1));
        if (pM < 100 && s.meter >= 100) QF.Audio.readyChime(true);
        else if (pM < 50 && s.meter >= 50) QF.Audio.readyChime(false);
        QF.Effects.spawnPopup(actor.x, m.popupY - 24, '☢️ RADIUM +5 PIERCE +15% ⚡!', '#67e8f9', 0.95);
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '☢️ RADIUM GLOW: +5 PIERCE & +15% ⚡!', '#67e8f9');
      } else if (f.id === 'lisa' && s.streak > 0 && s.streak % 2 === 0) {
        totalDmg = Math.round(totalDmg * 1.25);
        isCrit = true;
        const pM = s.meter;
        s.meter = Math.min(100, s.meter + 16 * (f.chakraMult || 1));
        if (pM < 100 && s.meter >= 100) QF.Audio.readyChime(true);
        else if (pM < 50 && s.meter >= 50) QF.Audio.readyChime(false);
        QF.Effects.spawnPopup(actor.x, m.popupY - 24, '⚡ PINK VENOM 1.25× +16% ⚡!', '#f472b6', 0.95);
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '⚡ PINK VENOM TEMPO: 1.25× & +16% ⚡!', '#f472b6');
      }

      if (f.id === 'ishowspeed' && elapsed >= 4.0) {
        s.fastStreak = 0;
      }

      // Companion Pet Signature Gimmick Hooks
      if (s.cosmeticPet === 'pet_cat' && s.streak > 0 && s.streak % 3 === 0) {
        const roll = Math.floor(Math.random() * 3);
        let jTxt = '🪙 KOBAN +15% ⚡!';
        if (roll === 0) {
          const jHeal = Math.min(5, s.maxHp - s.hp);
          s.hp = Math.min(s.maxHp, s.hp + jHeal);
          syncActiveToRoster(s);
          jTxt = `🪙 KOBAN +${Math.max(1, Math.round(jHeal))} HP!`;
        } else if (roll === 1) {
          const pm = s.meter;
          s.meter = Math.min(100, s.meter + 15);
          if (pm < 100 && s.meter >= 100) QF.Audio.readyChime(true);
          else QF.Audio.readyChime(false);
          jTxt = '🪙 KOBAN +15% ⚡!';
        } else {
          totalDmg += 8;
          isCrit = true;
          jTxt = '🪙 JACKPOT +8 DMG!';
        }
        if (roll !== 1) QF.Audio.readyChime(false);
        triggerPetGimmickFx(sideIdx, 'jackpot', jTxt, 0.72);
      } else if (s.cosmeticPet === 'pet_note' && elapsed < 5.0) {
        s.petCharge = (s.petCharge || 0) + 1;
        if (s.petCharge >= 3) {
          s.petCharge = 0;
          const nHeal = Math.min(6, s.maxHp - s.hp);
          s.hp = Math.min(s.maxHp, s.hp + nHeal);
          syncActiveToRoster(s);
          const pm = s.meter;
          s.meter = Math.min(100, s.meter + 12);
          if (pm < 100 && s.meter >= 100) QF.Audio.readyChime(true);
          QF.Audio.skill();
          triggerPetGimmickFx(sideIdx, 'chord', `♫ HARMONIC +${Math.max(1, Math.round(nHeal))} HP!`, 0.65);
        }
      } else if (s.cosmeticPet === 'pet_fox' && elapsed < 4.0) {
        totalDmg += 5;
        const pm = s.meter;
        s.meter = Math.min(100, s.meter + 5);
        if (pm < 100 && s.meter >= 100) QF.Audio.readyChime(true);
        if (!match.isBossRaid && match.sides[1 - sideIdx]) {
          match.sides[1 - sideIdx].meter = Math.max(0, (match.sides[1 - sideIdx].meter || 0) - 5);
        }
        triggerPetGimmickFx(sideIdx, 'blink', '⚡ BLINK +5 DMG!', 0.92);
      } else if (s.cosmeticPet === 'pet_dragon') {
        s.petCharge = (s.petCharge || 0) + 1;
        if (s.petCharge >= 3) {
          s.petCharge = 0;
          totalDmg += 10;
          pierceShield = true;
          isCrit = true;
          QF.Effects.spawnBurst(actor.x + (sideIdx === 0 ? 35 : -35), m.hitY, '#f97316', '#fef08a', 14, 380, 'spark');
          triggerPetGimmickFx(sideIdx, 'breath', '🔥 EMBER BREATH +10!', 0.95);
        }
      }

      // Boss Raid Momentum Recovery (+10 HP every 3-streak) & Co-op Revive
      if (match.isBossRaid && s.streak > 0 && s.streak % 3 === 0) {
        const mh = Math.min(10, s.maxHp - s.hp);
        if (mh > 0) {
          s.hp = Math.min(s.maxHp, s.hp + mh);
          syncActiveToRoster(s);
          QF.Effects.spawnPopup(actor.x, m.popupY - 36, `💚 3-STREAK +${Math.round(mh)} HP!`, '#4ade80', 0.98);
          if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, `💚 3-STREAK MOMENTUM: +${Math.round(mh)} HP!`, '#4ade80');
        }
      }

      // Boss Raid Co-op Revive on 3-streak!
      if (match.isBossRaid && !match.isBossSolo && s.streak > 0 && s.streak % 3 === 0) {
        const allyIdx = 1 - sideIdx;
        const ally = match.sides[allyIdx];
        if (ally && ally.hp <= 0) {
          reviveCoopPartner(allyIdx, sideIdx);
        }
      }

      // Power Card Offensive Hooks
      if (hasCard(s, 'glass_blade')) totalDmg += 7;
      if (hasRelic(s, 'relic_vampire_ink') && s.hp > 0) {
        const inkHeal = Math.min(4, s.maxHp - s.hp);
        if (inkHeal > 0) {
          s.hp = Math.min(s.maxHp, s.hp + inkHeal);
          syncActiveToRoster(s);
        }
      }
      if (hasRelic(s, 'relic_hourglass') && elapsed < 5) {
        totalDmg += 5;
      }
      if (hasRelic(s, 'relic_iron_chalk') && s.hitsLanded > 0 && s.hitsLanded % 3 === 0) {
        totalDmg += 14;
        pierceShield = true;
        isCrit = true;
        QF.Effects.spawnPopup(actor.x, m.popupY - 30, '📏 IRON CHALK +14!', '#38bdf8', 0.98);
      }
      if (hasRelic(s, 'relic_clockwork_fang') && (isHeavy || isCrit)) {
        totalDmg = Math.round(totalDmg * 1.35);
      }
      if (hasRelic(s, 'relic_atlantis_compass') && s.hitsLanded <= 2) {
        totalDmg += 6;
      }
      if (hasRelic(s, 'relic_codex_wing') && speedBonus > 0) {
        totalDmg += Math.max(2, Math.round(totalDmg * 0.15));
      }
      if (hasRelic(s, 'relic_golden_pen') && match.isBossRaid) {
        totalDmg = Math.round(totalDmg * 1.10);
      }
      const tpAtkMods = (match.storyRun && match.storyRun.turningPointMods) || null;
      if (tpAtkMods && Number(tpAtkMods.dmgBonusPct) > 0) {
        totalDmg = Math.round(totalDmg * (1 + Number(tpAtkMods.dmgBonusPct) / 100));
      }
      if (tpAtkMods && Number(tpAtkMods.vampireHeal) > 0 && s.hp > 0) {
        const tpHeal = Math.min(Number(tpAtkMods.vampireHeal), s.maxHp - s.hp);
        if (tpHeal > 0) {
          s.hp = Math.min(s.maxHp, s.hp + tpHeal);
          syncActiveToRoster(s);
        }
      }
      if (hasCard(s, 'sniper') && elapsed >= 5 && !isSuper) {
        totalDmg += 6;
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '🎯 SNIPER FOCUS +6 DMG!', '#818cf8');
      }
      if (hasCard(s, 'aegis') && s.hitsLanded % 2 === 0) {
        s.shield = Math.max(s.shield, 0.35);
      }
      if (hasCard(s, 'time_thief') && elapsed < 5) {
        if (match.isBossRaid && match.boss) {
          match.boss.attackTimer += 1.8;
          if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '⏱️ TIME THIEF: BOSS +1.8s DELAY!', '#22d3ee');
        } else {
          const opp = match.sides[1 - sideIdx];
          if (opp && opp.question && opp.feedbackTimer <= 0) {
            opp.qTimer = Math.max(2.5, opp.qTimer - 2.0);
            if (QF.UI.showPanelToast) QF.UI.showPanelToast(1 - sideIdx, '⏱️ TIME THIEF: -2s STOLEN!', '#22d3ee');
          }
        }
      }
      if (wasBet) {
        const mult = (hasCard(s, 'high_roller') || hasRelic(s, 'relic_fractal_prism')) ? 2.5 : 2.0;
        totalDmg = Math.round(totalDmg * mult);
        isCrit = true;
        QF.Effects.spawnBurst(actor.x, m.hitY, '#ffd23f', '#ff4a1c', 18, 420, 'star');
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, `🔥 ALL-IN JACKPOT! ${mult}× DMG!`, '#ffd23f');
      }

      // Stance & Arena Event Damage Modifiers
      if (s.stance === 'fury') totalDmg = Math.round(totalDmg * 1.25);
      else if (s.stance === 'guard') totalDmg = Math.max(2, Math.round(totalDmg * 0.80));
      if (activeEv && activeEv.id === 'combo_fever') {
        totalDmg += Math.min(20, s.streak * 4);
      } else if (activeEv && activeEv.id === 'blood_moon') {
        totalDmg = Math.round(totalDmg * 1.50);
        isCrit = true;
      }

      // Character Awakened Combat Powers (all 13 legends)
      if (isAwk) {
        const fid = f.id;
        if (fid === 'elon') {
          totalDmg += 6;
        } else if (fid === 'shakespeare') {
          totalDmg += 5;
          pierceShield = true;
        } else if (fid === 'taylor') {
          s.hp = Math.min(s.maxHp, s.hp + 5);
          syncActiveToRoster(s);
          QF.Effects.spawnPopup(actor.x, m.popupY - 26, '+5 HP ♪', '#4ade80', 0.9);
          totalDmg += Math.min(10, s.streak * 3);
        } else if (fid === 'jensen') {
          if (elapsed < 5) {
            totalDmg = Math.round(totalDmg * 1.4);
            isCrit = true;
            QF.Effects.spawnPopup(actor.x, m.popupY - 26, 'CRIT 1.4×!', '#a3e635', 1.0);
          }
          const ghostDmg = Math.max(4, Math.round(totalDmg * 0.45));
          match.pendingStrikes.push({
            delay: 0.38,
            attackerIdx: sideIdx,
            dmg: ghostDmg,
            fromX: actor.x,
            toX: (match.isBossRaid && match.boss) ? match.boss.x : defActor.x,
            color: '#76b900',
            accent: '#bef264'
          });
        } else if (fid === 'libai') {
          totalDmg += 7;
          s.awakenTimer = Math.min(s.awakenMax, s.awakenTimer + 1.5);
          QF.Effects.spawnPopup(actor.x, m.popupY - 26, '+1.5s REALM!', '#bae6fd', 0.9);
        } else if (fid === 'luther') {
          s.shield = Math.max(s.shield, 0.40);
          totalDmg += 5;
        } else if (fid === 'churchill' && s.hp / s.maxHp <= 0.35) {
          // Total low-HP bonus capped at +5 (+3 passive + +2 awaken)
          totalDmg += 2;
        } else if (fid === 'einstein') {
          if (elapsed < 5) {
            totalDmg = Math.round(totalDmg * 1.45);
            isCrit = true;
            QF.Effects.spawnPopup(actor.x, m.popupY - 26, 'RELATIVITY 1.45×!', '#c4b5fd', 1.0);
          }
        } else if (fid === 'brucelee') {
          pierceShield = true;
          const dragonBonus = Math.min(12, s.streak * 3);
          totalDmg += dragonBonus;
          QF.Effects.spawnPopup(actor.x, m.popupY - 26, `DRAGON +${dragonBonus} PIERCE!`, '#fde047', 0.95);
        } else if (fid === 'beethoven') {
          s.hp = Math.min(s.maxHp, s.hp + 5);
          syncActiveToRoster(s);
          totalDmg += 6;
          QF.Effects.spawnPopup(actor.x, m.popupY - 26, '+5 HP 🎹 +6 DMG!', '#fde047', 0.95);
        } else if (fid === 'stevejobs') {
          QF.Effects.spawnPopup(actor.x, m.popupY - 26, 'KEYNOTE +25% ⚡', '#67e8f9', 0.85);
        } else if (fid === 'zhugeliang') {
          s.shield = Math.max(s.shield, 0.40);
          totalDmg += 5;
        } else if (fid === 'mrbeast') {
          const mbHeal = Math.min(6, s.maxHp - s.hp);
          s.hp = Math.min(s.maxHp, s.hp + mbHeal);
          syncActiveToRoster(s);
          s.shield = Math.max(s.shield, 0.45);
          totalDmg += 6;
          QF.Effects.spawnPopup(actor.x, m.popupY - 26, `💵 +${Math.round(mbHeal)} HP & +6 DMG!`, '#fde047', 0.95);
        } else if (fid === 'ishowspeed') {
          totalDmg += 7;
          if (elapsed < 4.5) {
            totalDmg = Math.round(totalDmg * 1.35);
            isCrit = true;
            QF.Effects.spawnPopup(actor.x, m.popupY - 26, '⚽ OVERDRIVE 1.35×!', '#fde047', 1.0);
          }
          if (!isSuper) {
            if (!match.isBossRaid) {
              const defSide = match.sides[1 - sideIdx];
              const drain = Math.min(10, defSide.meter);
              defSide.meter = Math.max(0, defSide.meter - drain);
              match.actors[1 - sideIdx].superReady = defSide.meter >= 100;
            }
            s.meter = Math.min(100, s.meter + 10);
          }
        } else if (fid === 'mrrene') {
          pierceShield = true;
          totalDmg += 6;
          if (!match.isBossRaid) {
            const defSide = match.sides[1 - sideIdx];
            if (defSide && defSide.question && defSide.feedbackTimer <= 0) {
              defSide.qTimer = Math.max(2.0, defSide.qTimer - 1.5);
            }
          }
          QF.Effects.spawnPopup(actor.x, m.popupY - 26, '🃏 IRON-FIST PIERCE +6!', '#60a5fa', 0.96);
        } else if (fid === 'mrbryan') {
          pierceShield = true;
          totalDmg = Math.round(totalDmg * 1.35);
          isCrit = true;
          QF.Effects.spawnPopup(actor.x, m.popupY - 26, '⚡ NEN HAIR PIERCE 1.35×!', '#f472b6', 1.0);
        } else if (fid === 'mulan') {
          totalDmg = Math.round(totalDmg * 1.30);
          isCrit = true;
          pierceShield = true;
          QF.Effects.spawnPopup(actor.x, m.popupY - 26, '🌸 BLOSSOM CRIT 1.30× PIERCE!', '#fda4af', 1.0);
        } else if (fid === 'joan') {
          const jAwkHeal = Math.min(6, s.maxHp - s.hp);
          s.hp = Math.min(s.maxHp, s.hp + jAwkHeal);
          syncActiveToRoster(s);
          s.shield = Math.max(s.shield, 0.50);
          totalDmg += 6;
          QF.Effects.spawnPopup(actor.x, m.popupY - 26, `⛪ +${Math.round(jAwkHeal)} HP & +6 HOLY!`, '#fde047', 0.96);
        } else if (fid === 'curie') {
          pierceShield = true;
          totalDmg += 7;
          if (!isSuper) s.meter = Math.min(100, s.meter + 20);
          QF.Effects.spawnPopup(actor.x, m.popupY - 26, '☢️ LUMINOUS +7 PIERCE +20% ⚡!', '#67e8f9', 0.96);
        } else if (fid === 'lisa') {
          const lAwkHeal = Math.min(4, s.maxHp - s.hp);
          s.hp = Math.min(s.maxHp, s.hp + lAwkHeal);
          syncActiveToRoster(s);
          if (elapsed < 4.5) {
            totalDmg = Math.round(totalDmg * 1.35);
            isCrit = true;
            QF.Effects.spawnPopup(actor.x, m.popupY - 26, '🎤 WORLD TOUR 1.35×!', '#f472b6', 1.0);
          } else {
            QF.Effects.spawnPopup(actor.x, m.popupY - 26, `🎤 +${Math.round(lAwkHeal)} HP ENCORE!`, '#f472b6', 0.92);
          }
        } else if (fid === 'stevenhe') {
          let drain = 0;
          if (!match.isBossRaid) {
            const defSide = match.sides[1 - sideIdx];
            drain = Math.min(10, defSide.meter);
            defSide.meter = Math.max(0, defSide.meter - drain);
            match.actors[1 - sideIdx].superReady = defSide.meter >= 100;
            if (!isSuper && drain > 0) {
              s.meter = Math.min(100, s.meter + drain);
            }
          } else if (!isSuper) {
            s.meter = Math.min(100, s.meter + 10);
          }
          totalDmg += 8;
          isCrit = true;
          QF.Effects.spawnPopup(actor.x, m.popupY - 26, drain > 0 ? `EMOTIONAL CRIT +${Math.round(drain)}% ⚡!` : 'EMOTIONAL CRIT +8!', '#f87171', 1.0);
        }
      }

      // Boss Raid Task Rewards (Parry & Weak-Point Fix) + Telegraph Interrupt
      let bossBreakExtra = 0;
      if (match.isBossRaid && match.boss && match.boss.stunTimer <= 0 && match.boss.attackTimer > 0 && match.boss.attackTimer <= 3.5) {
        match.boss.attackTimer = Math.min(match.boss.attackInterval + 2.0, match.boss.attackTimer + 4.5);
        totalDmg = Math.round(totalDmg * 1.25);
        isCrit = true;
        bossBreakExtra += 22;
        if (hasRelic(s, 'relic_parry_aegis')) {
          totalDmg += 16;
          s.hp = Math.min(s.maxHp, s.hp + 6);
          syncActiveToRoster(s);
        }
        QF.Effects.spawnRing(actor.x, m.hitY, '#38bdf8', 170, 8);
        QF.Effects.spawnPopup(actor.x, m.popupY - 46, '⚡ INTERRUPT! +4.5s & 1.25×!', '#38bdf8', 1.05);
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '⚡ BOSS STRIKE INTERRUPTED (+4.5s & +22% BREAK)!', '#38bdf8');
      }
      if (match.isBossRaid && match.boss && s.bossTask) {
        if (s.bossTask.type === 'parry') {
          if (s.bossTask.isStrikeParry && match.boss.attackTimer <= 5.5) {
            match.boss.attackTimer = match.boss.attackInterval + 2.0;
            totalDmg += 16 + (hasRelic(s, 'relic_parry_aegis') ? 16 : 0);
            bossBreakExtra += 24;
            const pHeal = Math.min(5 + (hasRelic(s, 'relic_parry_aegis') ? 6 : 0), s.maxHp - s.hp);
            s.hp = Math.min(s.maxHp, s.hp + pHeal);
            syncActiveToRoster(s);
            QF.Effects.spawnRing(actor.x, m.hitY, '#4ade80', 165, 8);
            QF.Effects.spawnPopup(actor.x, m.popupY - 28, '🛡️ PERFECT PARRY! STRIKE BLOCKED!', '#4ade80', 1.05);
            if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '🛡️ PERFECT PARRY: BOSS DELAYED +16 DMG!', '#4ade80');
          } else {
            totalDmg += 6;
            bossBreakExtra += 10;
          }
        } else if (s.bossTask.type === 'fix') {
          totalDmg = Math.round(totalDmg * 1.30) + (hasRelic(s, 'relic_eclipse_lens') ? 12 : 0);
          pierceShield = true;
          isCrit = true;
          bossBreakExtra += 12;
          QF.Effects.spawnPopup(actor.x, m.popupY - 26, '🔍 WEAK-POINT PIERCE 1.3×!', '#fde047', 1.0);
          if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '🔍 WEAK POINT SHATTERED: 1.3× PIERCE!', '#fde047');
        }
      }
      if (match.storyRun && match.storyRun.turningPointMods && Number(match.storyRun.turningPointMods.breakBonus) > 0) {
        bossBreakExtra += Number(match.storyRun.turningPointMods.breakBonus);
      }
      if (bossBreakExtra > 0 && match.isBossRaid && match.boss) {
        s.bossBreakBonus = bossBreakExtra;
      }

      if (!match.isBossRaid && s.streak > 0 && s.streak % 3 === 0 && !match.sides.some(sd => sd.awakenTimer > 0)) {
        shiftStageWorld(f.id, true);
      }

      if (match.domainClash && match.domainClash.active) {
        if (sideIdx === 0) {
          match.domainClash.targetBalance = Math.min(0.82, match.domainClash.targetBalance + 0.11);
          if (match.domainClash.targetBalance >= 0.62) totalDmg += 4;
        } else {
          match.domainClash.targetBalance = Math.max(0.18, match.domainClash.targetBalance - 0.11);
          if (match.domainClash.targetBalance <= 0.38) totalDmg += 4;
        }
      }

      if (QF.Audio.setComboHype) {
        QF.Audio.setComboHype(Math.max(match.sides[0].streak, match.sides[1].streak));
      }
      if (QF.UI.pulsePanel) QF.UI.pulsePanel(sideIdx, true, isSuper || isCrit || isAwk);

      match.actors[sideIdx].superReady = s.meter >= 100;
      if (!match.firstStrikeDone) {
        match.firstStrikeDone = true;
        totalDmg += 3;
        QF.UI.showBanner('⚡ FIRST STRIKE! +3 BONUS DMG!', 1050);
      } else if (!isSuper) {
        if (s.streak === 3) QF.UI.showBanner('🔥 3× ON FIRE!', 950);
        else if (s.streak === 5) QF.UI.showBanner('⚡ 5× UNSTOPPABLE!!', 1100);
        else if (s.streak >= 8 && s.streak % 4 === 0) QF.UI.showBanner(`👑 ${s.streak}× GODLIKE!!`, 1250);
      }
      QF.UI.showCombo(sideIdx, s.streak, isSuper);
      if (!isSuper) {
        const subLbl = isAwk ? (f.awaken?.short || 'AWAKENED!') : (isHeavy ? 'FAST STRIKE!' : 'DIRECT HIT!');
        QF.UI.showActionPop(sideIdx, f, 'attack', f.attackName, subLbl);
      }
      executeAttack(sideIdx, totalDmg, isSuper ? 'super' : (isHeavy ? 'heavy' : 'light'), speedBonus, { pierceShield, isCrit });
      s.feedbackTimer = isSuper ? 0.95 : 0.55;
    } else {
      recordPartAttempt(s, s.rawQuestion || s.question, false);
      recordMistake(s, choiceIdx, false);
      handleWrongOrTimeout(sideIdx, false, elapsed);
    }

    if (match) {
      if (QF.UI.syncPanelMeta) QF.UI.syncPanelMeta(sideIdx, s);
      QF.UI.updateBattleHUD(match);
      if (isHostMode()) broadcastSnapshot(true);
    }
  }

  function submitBossForge(sideIdx, isCorrect) {
    if (isGuestMode()) {
      if (sideIdx === 1) QF.Net.sendAction('boss_forge', { isCorrect: Boolean(isCorrect) });
      return;
    }
    if (!match || match.phase !== 'fight' || match.paused || !match.isBossRaid || !match.boss) return;
    const s = match.sides[sideIdx];
    if (!s || s.lockout > 0 || s.feedbackTimer > 0 || !s.question || s.hp <= 0) return;

    const qMax = getQMax(s);
    const elapsed = Math.max(0.3, qMax - s.qTimer);
    s.totalAnswered++;
    s.totalTimeUsed += elapsed;

    if (!isCorrect) {
      recordPartAttempt(s, s.rawQuestion || s.question, false);
      recordMistake(s, -1, false);
      QF.UI.markAnswerFeedback(sideIdx, -1, 0, false);
      handleWrongOrTimeout(sideIdx, false);
      return;
    }

    recordPartAttempt(s, s.rawQuestion || s.question, true);
    s.correctCount++;
    s.streak++;
    s.hitsLanded++;
    if (s.streak > s.maxCombo) s.maxCombo = s.streak;
    if (s.curseType) {
      s.curseType = null;
      if (QF.UI.syncPanelSabotage) QF.UI.syncPanelSabotage(sideIdx, s);
    }
    const f = s.fighter;
    const actor = match.actors[sideIdx];
    const m = QF.Renderer.getArenaMetrics();
    if (QF.Audio.correct) QF.Audio.correct(s.streak);
    if (QF.Audio.fighterAttack) QF.Audio.fighterAttack(f.id, true);

    const prevM = s.meter;
    s.meter = Math.min(100, s.meter + 30);
    if (prevM < 100 && s.meter >= 100) QF.Audio.readyChime(true);
    else if (prevM < 50 && s.meter >= 50) QF.Audio.readyChime(false);
    actor.superReady = s.meter >= 100;

    if (s.awakenTimer <= 0) {
      s.awakenMeter = Math.min(100, s.awakenMeter + 28);
    }

    // Heal active team +8 HP on Spell Forge completion
    for (let i = 0; i < 2; i++) {
      if (match.isBossSolo && i === 1) continue;
      const ts = match.sides[i];
      if (ts.hp > 0) {
        ts.hp = Math.min(ts.maxHp, ts.hp + 8);
        syncActiveToRoster(ts);
      }
    }
    if (!match.isBossSolo && s.streak > 0 && s.streak % 3 === 0) {
      const ally = match.sides[1 - sideIdx];
      if (ally && ally.hp <= 0) reviveCoopPartner(1 - sideIdx, sideIdx);
    }

    s.bossBreakBonus = 20;
    const forgeDmg = Math.round(30 * (f.atkMult || 1)) + s.powerBuff + (s.crescendoBonus || 0);
    s.powerBuff = 0;
    QF.Effects.spawnPopup(actor.x, m.popupY - 26, '🧩 SPELL FORGE +8 TEAM HP!', '#fde047', 1.05);
    QF.UI.showActionPop(sideIdx, f, 'super', 'SPELL FORGE CANNON', '+30 DMG & TEAM HEAL!');
    if (QF.Stage3D && QF.Stage3D.triggerCameraPunch) QF.Stage3D.triggerCameraPunch('super');
    executeAttack(sideIdx, forgeDmg, 'super', 5, { pierceShield: true, isCrit: true, customLabel: '🧩 FORGE CANNON' });
    s.feedbackTimer = 0.85;
    if (QF.UI.syncPanelMeta) QF.UI.syncPanelMeta(sideIdx, s);
    QF.UI.updateBattleHUD(match);
    if (isHostMode()) broadcastSnapshot(true);
  }

  function handleWrongOrTimeout(sideIdx, isTimeout, elapsed = 99) {
    if (!match || match.phase !== 'fight') return;
    cancelAllSkirmishes();
    const s = match.sides[sideIdx];
    if (s.hp <= 0) return;
    const oppSide = match.sides[1 - sideIdx];
    const actor = match.actors[sideIdx];
    const oppActor = match.actors[1 - sideIdx];
    const m = QF.Renderer.getArenaMetrics();

    if (isTimeout) {
      recordPartAttempt(s, s.rawQuestion || s.question, false);
      recordMistake(s, -1, true);
    }

    if (s.awakenTimer > 0 && s.fighter.id === 'elon' && !s.awakenFreeMissUsed) {
      s.awakenFreeMissUsed = true;
      s.betActive = false;
      s.wrongCount++;
      QF.Audio.shieldBlock();
      QF.Effects.spawnPopup(actor.x, m.popupY, 'MECHA AUTO-RECOVER!', '#38d6ff', 0.95);
      QF.UI.showActionPop(sideIdx, s.fighter, 'skill', 'MECHA GUARD', 'ZERO LOCKOUT!');
      s.feedbackTimer = 0.45;
      if (QF.UI.syncPanelMeta) QF.UI.syncPanelMeta(sideIdx, s);
      QF.UI.updateBattleHUD(match);
      return;
    }

    if (s.cosmeticPet === 'pet_owl' && s.petRewindReady && !isTimeout) {
      s.petRewindReady = false;
      s.betActive = false;
      s.wrongCount++;
      QF.Audio.shieldBlock();
      triggerPetGimmickFx(sideIdx, 'rewind', '🦉 TIME REWIND! STREAK SAVED!', 0.6);
      s.feedbackTimer = 0.45;
      if (QF.UI.syncPanelMeta) QF.UI.syncPanelMeta(sideIdx, s);
      QF.UI.updateBattleHUD(match);
      return;
    }

    const wasBet = Boolean(s.betActive);
    s.betActive = false;
    if (wasBet) {
      s.betsUsedThisRound = (s.betsUsedThisRound || 0) + 1;
      s.betCooldown = 3;
    } else if ((s.betCooldown || 0) > 0) {
      s.betCooldown = Math.max(0, s.betCooldown - 1);
    }
    s.wrongCount++;
    s.wrongStreak = (s.wrongStreak || 0) + 1;
    s.streak = 0;
    s.fastStreak = 0;
    let meterLoss = s.fighter.id === 'libai' ? 25 : 15;
    if (!match.isDrill) {
      if (s.wrongStreak === 2) meterLoss = Math.max(meterLoss, 20);
      else if (s.wrongStreak >= 3) meterLoss = Math.max(meterLoss, 30);
    }
    s.meter = Math.max(0, s.meter - meterLoss);
    match.actors[sideIdx].superReady = s.meter >= 100;
    QF.Audio.wrong();
    if (QF.Audio.setComboHype) {
      QF.Audio.setComboHype(Math.max(match.sides[0].streak, match.sides[1].streak));
    }
    if (QF.UI.pulsePanel) QF.UI.pulsePanel(sideIdx, false, false);

    actor.blockTimer = 0.7;
    if (QF.Effects.spawnMissPuff) QF.Effects.spawnMissPuff(actor.x, m.floorY - 12);
    QF.Effects.spawnPopup(actor.x, m.popupY, isTimeout ? 'TIME OUT!' : 'MISS!', '#ff7070', 0.85);
    QF.UI.showActionPop(sideIdx, s.fighter, 'wrong', isTimeout ? 'TIME OUT!' : 'BLOCKED!', 'RECOVERING...');

    let extraPenalty = 0;
    let extraLock = 0;
    if (QF.STATE.settings.wrongPenalty === 'selfdmg') {
      extraPenalty += 6;
    }
    if (wasBet) {
      const betPen = hasRelic(s, 'relic_fractal_prism') ? 0 : (hasCard(s, 'high_roller') ? 8 : 16);
      extraPenalty += betPen;
      extraLock += 1.20;
      QF.Effects.spawnPopup(actor.x, m.popupY - 22, betPen > 0 ? `GAMBLE BUST -${betPen}!` : '💎 PRISM GUARD 0 DMG!', betPen > 0 ? '#f87171' : '#c084fc', 1.0);
      if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, betPen > 0 ? `💀 ALL-IN BUST! -${betPen} HP!` : '💎 FRACTAL PRISM: ZERO RECOIL!', betPen > 0 ? '#f87171' : '#c084fc');
    }
    if (!isTimeout && elapsed < 0.9) {
      const rushPen = match.isDrill ? 0 : 6;
      extraPenalty += rushPen;
      extraLock += 1.20;
      QF.Effects.spawnPopup(actor.x, m.popupY - 30, rushPen > 0 ? '⚡ RUSH GUESS! -6 HP' : '⚡ TOO FAST! READ FIRST', '#fb923c', 1.0);
      if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '⚡ TOO FAST! Read the sentence — Rush Guess penalty!', '#fb923c');
    }
    if (!match.isDrill && s.wrongStreak === 2) {
      extraPenalty += 6;
      QF.Effects.spawnPopup(actor.x, m.popupY - 14, '⚠️ 2× MISS! -6 HP', '#f87171', 0.95);
    } else if (!match.isDrill && s.wrongStreak >= 3) {
      extraPenalty += 12;
      QF.Effects.spawnPopup(actor.x, m.popupY - 14, '😵 MASH DIZZY! -12 HP (5s)', '#ef4444', 1.05);
      if (!match.isBossRaid && oppSide && oppSide.hp > 0) {
        const rHeal = Math.min(6, oppSide.maxHp - oppSide.hp);
        if (rHeal > 0) {
          oppSide.hp = Math.min(oppSide.maxHp, oppSide.hp + rHeal);
          syncActiveToRoster(oppSide);
          QF.Effects.spawnPopup(oppActor.x, m.popupY - 24, `💚 RIVAL PUNISH +${Math.round(rHeal)} HP!`, '#4ade80', 0.95);
        }
      }
    }
    if (hasCard(s, 'glass_blade')) {
      extraPenalty += 6;
      if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '🗡️ GLASS BLADE RECOIL -6 HP!', '#fb923c');
    }
    if (s.curseType) {
      const cDmg = s.curseType === 'failure' ? 12 : 10;
      extraPenalty += cDmg;
      if (s.curseType === 'tragic') extraLock += 0.60;
      QF.Effects.spawnPopup(actor.x, m.popupY - 22, `CURSE RECOIL -${cDmg}!`, '#fda4af', 0.95);
      s.curseType = null;
      if (QF.UI.syncPanelSabotage) QF.UI.syncPanelSabotage(sideIdx, s);
    }

    // Frozen Clock Arena Event: missing heals rival +8 HP!
    if (!match.isBossRaid && match.arenaEvent && match.arenaEvent.id === 'frozen_clock' && oppSide.hp > 0) {
      const fHeal = Math.min(8, oppSide.maxHp - oppSide.hp);
      if (fHeal > 0) {
        oppSide.hp = Math.min(oppSide.maxHp, oppSide.hp + fHeal);
        syncActiveToRoster(oppSide);
        QF.Effects.spawnPopup(oppActor.x, m.popupY - 22, `🧊 FROST HEAL +${Math.round(fHeal)} HP!`, '#38bdf8', 0.95);
        if (QF.UI.showPanelToast) QF.UI.showPanelToast(1 - sideIdx, `🧊 FROZEN CLOCK HEAL +${Math.round(fHeal)} HP!`, '#38bdf8');
      }
    }

    // Steven He passive: zaps rival for -9 HP on miss or timeout!
    if (!match.isBossRaid && oppSide.fighter.id === 'stevenhe' && oppSide.hp > 0) {
      const emoDmg = 9;
      extraPenalty += emoDmg;
      oppSide.damageDealt += emoDmg;
      QF.Effects.spawnInventionEffect({
        kind: 'slipper_toss',
        fromX: oppActor.x,
        fromY: m.hitY,
        toX: actor.x,
        toY: m.hitY,
        color: oppActor.fighter.color,
        accent: oppActor.fighter.accent,
        duration: 0.42,
        hitAt: 0.14
      });
      QF.Effects.spawnPopup(actor.x, m.popupY - 38, '🩴 EMOTIONAL DAMAGE -9!', '#f87171', 1.0);
      if (QF.UI.showPanelToast) QF.UI.showPanelToast(sideIdx, '🩴 STEVEN HE ZAP: -9 EMOTIONAL HP!', '#f87171');
    }

    if (extraPenalty > 0) {
      s.hp = match.isDrill ? Math.max(10, s.hp - extraPenalty) : Math.max(0, s.hp - extraPenalty);
      syncActiveToRoster(s);
      actor.flash = 0.75;
      actor.pose = 'hit';
      actor.state = 'hit';
      actor.animPhase = 'recoil';
      actor.animTimer = 0;
      actor.animOpts = { dir: sideIdx === 0 ? -1 : 1, heavy: false, isKO: s.hp <= 0 };
      checkOneMoreThing(sideIdx);
      if (s.hp <= 0) {
        QF.UI.updateBattleHUD(match);
        if (match.isBossRaid) {
          handleBossPlayerDown(sideIdx);
        } else {
          handleSideKO(1 - sideIdx, sideIdx);
        }
        return;
      }
    }

    if (match.isDrill && QF.UI.showPanelToast) {
      QF.UI.showPanelToast(sideIdx, `💡 ${getGrammarRuleHint(s.rawQuestion || s.question)}`, '#fbbf24');
    }
    const baseLock = match.isDrill
      ? (s.wrongStreak >= 2 ? 2.10 : 1.15)
      : (s.awakenTimer > 0 && (s.fighter.id === 'taylor' || s.fighter.id === 'lisa'))
        ? 0.80
        : ((s.wrongStreak >= 3 ? 5.00 : (s.wrongStreak === 2 ? 3.20 : 1.80)) * (s.fighter.lockoutMult || 1));
    const lockDur = baseLock + extraLock;
    s.lockout = lockDur;
    s.feedbackTimer = lockDur;
    QF.UI.setPanelLock(sideIdx, true, isTimeout ? 'TIME OUT!' : 'MISS! RECOVERING...');
    if (QF.UI.syncPanelMeta) QF.UI.syncPanelMeta(sideIdx, s);
    QF.UI.updateBattleHUD(match);
    emitFX({ k: 'wrong', sideIdx, isTimeout: Boolean(isTimeout) });
    broadcastSnapshot(true);
  }

  function getAttackEffectKind(fighterId, isSuper) {
    if (fighterId === 'shakespeare') return isSuper ? 'stage_super' : 'quill';
    if (fighterId === 'taylor') return isSuper ? 'encore_super' : 'music';
    if (fighterId === 'elon') return isSuper ? 'spacex' : 'starlink';
    if (fighterId === 'jensen') return isSuper ? 'raytrace_super' : 'gpu_chips';
    if (fighterId === 'libai') return isSuper ? 'waterfall_super' : 'moon_slash';
    if (fighterId === 'luther') return isSuper ? 'reformation_super' : 'theses_scrolls';
    if (fighterId === 'churchill') return isSuper ? 'finest_hour_super' : 'victory_wave';
    if (fighterId === 'einstein') return isSuper ? 'blackhole' : 'relativity';
    if (fighterId === 'brucelee') return isSuper ? 'dragon_super' : 'dragon_strike';
    if (fighterId === 'beethoven') return isSuper ? 'symphony_super' : 'symphony_wave';
    if (fighterId === 'stevejobs') return isSuper ? 'spotlight' : 'retina';
    if (fighterId === 'zhugeliang') return isSuper ? 'eastwind_super' : 'gale_fan';
    if (fighterId === 'stevenhe') return isSuper ? 'emotional_super' : 'slipper_toss';
    if (fighterId === 'mrbeast') return isSuper ? 'beast_vault_drop' : 'beast_cash';
    if (fighterId === 'ishowspeed') return isSuper ? 'speed_siuuu' : 'speed_comet';
    if (fighterId === 'mrrene') return isSuper ? 'symphony_super' : 'symphony_wave';
    if (fighterId === 'mrbryan') return isSuper ? 'wand_super' : 'wand_sparkle';
    if (fighterId === 'mulan') return isSuper ? 'magnolia_super' : 'petal_slash';
    if (fighterId === 'joan') return isSuper ? 'divine_lance_super' : 'holy_lance';
    if (fighterId === 'curie') return isSuper ? 'nova_super' : 'radium_beam';
    if (fighterId === 'lisa') return isSuper ? 'venom_super' : 'neon_beat';
    return 'quill';
  }

  function dealDirectHit(attackerIdx, rawDmg, power, speedBonus, opts = {}) {
    if (!match || match.phase !== 'fight') return;
    const defenderIdx = 1 - attackerIdx;
    const atkActor = match.actors[attackerIdx];
    const defActor = match.actors[defenderIdx];
    const atkSide = match.sides[attackerIdx];
    const defSide = match.sides[defenderIdx];
    if (defSide.hp <= 0) return;

    const hm = QF.Renderer.getArenaMetrics();
    const dir = attackerIdx === 0 ? 1 : -1;

    const preMitDmg = rawDmg;
    let finalDmg = rawDmg;
    let shielded = false;
    let pierced = false;
    if (defSide.shield > 0) {
      if (opts.pierceShield) {
        defSide.shield = 0;
        pierced = true;
      } else {
        finalDmg = Math.max(2, Math.round(rawDmg * (1 - defSide.shield)));
        defSide.shield = 0;
        shielded = true;
      }
    }

    let fortressGuarded = false;
    if (!opts.pierceShield) {
      if (defSide.awakenTimer > 0 && defSide.fighter.id === 'churchill') {
        finalDmg = Math.max(2, Math.round(finalDmg * 0.60));
        fortressGuarded = true;
      } else if (defSide.fighter.id === 'churchill' && defSide.hp / defSide.maxHp <= 0.35) {
        finalDmg = Math.max(2, Math.round(finalDmg * 0.85));
        fortressGuarded = true;
      }
    }

    const matchup = (!opts.isThorns && QF.getAttributeMatchup)
      ? QF.getAttributeMatchup(atkSide.fighter.archetype, defSide.fighter.archetype)
      : { relation: 'neutral', mult: 1.0 };
    if (matchup.mult && matchup.mult !== 1) {
      finalDmg = Math.max(2, Math.round(finalDmg * matchup.mult));
    }

    let stanceGuarded = false;
    if (!opts.isThorns) {
      if (defSide.stance === 'guard') {
        finalDmg = Math.max(2, Math.round(finalDmg * 0.70));
        stanceGuarded = true;
      } else if (defSide.stance === 'fury') {
        finalDmg = Math.round(finalDmg * 1.20);
      }
    }

    if (!opts.pierceShield && defSide.stance !== 'fury') {
      const minMitigated = Math.max(2, Math.round(preMitDmg * 0.35));
      if (finalDmg < minMitigated) finalDmg = minMitigated;
    }

    defSide.hp = Math.max(0, defSide.hp - finalDmg);
    syncActiveToRoster(defSide);
    atkSide.damageDealt += finalDmg;

    if (defSide.awakenTimer <= 0 && defSide.hp > 0) {
      const prevDefAwk = defSide.awakenMeter;
      const dmgAwk = Math.min(26, Math.round(14 + finalDmg * 0.45));
      defSide.awakenMeter = Math.min(100, defSide.awakenMeter + dmgAwk);
      const defAwkTh = hasRelic(defSide, 'relic_golden_pen') ? 85 : 100;
      if (prevDefAwk < defAwkTh && defSide.awakenMeter >= defAwkTh && QF.Audio.awakenReady) {
        QF.Audio.awakenReady();
        QF.Effects.spawnPopup(defActor.x, hm.popupY - 26, '🔥 AWAKEN READY!', '#ffd23f', 0.95);
      }
    }

    const hitTier = power === 'super' ? 'super' : (opts.isCrit || atkSide.awakenTimer > 0) ? 'crit' : power;
    const hitOpts = {
      fighterId: atkActor.fighter.id,
      streak: atkSide.streak,
      isCrit: Boolean(opts.isCrit),
      isAwakened: atkSide.awakenTimer > 0,
      shielded: shielded || fortressGuarded,
      pierced
    };
    if (shielded || fortressGuarded || stanceGuarded) QF.Audio.shieldBlock();
    QF.Audio.hit(hitTier, hitOpts);
    if (QF.Stage3D && QF.Stage3D.triggerCameraPunch) QF.Stage3D.triggerCameraPunch(hitTier);

    const hitX = defActor.x;
    const hitY = hm.hitY;
    QF.Effects.triggerHitImpact(hitX, hitY, dir, atkActor.fighter, hitTier, hitOpts);
    emitFX({ k: 'hit', attackerIdx, defenderIdx, finalDmg, power, isCrit: Boolean(opts.isCrit), shielded: Boolean(shielded || fortressGuarded || stanceGuarded), pierced: Boolean(pierced) });

    if (matchup.relation === 'adv' && !opts.customLabel) {
      QF.Effects.spawnPopup(hitX, hm.popupY - 26, '▲ SUPER EFFECTIVE!', '#fde047', 0.88);
    } else if (matchup.relation === 'weak' && !opts.customLabel) {
      QF.Effects.spawnPopup(hitX, hm.popupY - 26, '▼ RESISTED', '#94a3b8', 0.82);
    }
    if (stanceGuarded) {
      QF.Effects.spawnPopup(hitX, hm.popupY - 46, '🛡️ GUARD -30%', '#60a5fa', 0.84);
    }

    const label = opts.customLabel
      ? `${opts.customLabel} -${finalDmg}`
      : pierced
        ? `ENCORE PIERCE -${finalDmg}!`
        : fortressGuarded
          ? `RESOLVE -${finalDmg}`
          : shielded
            ? `SHIELDED -${finalDmg}`
            : power === 'super'
              ? `SUPER -${finalDmg}!`
              : speedBonus >= 4 ? `FAST! -${finalDmg}` : `-${finalDmg}`;
    QF.Effects.spawnPopup(
      hitX,
      hm.popupY,
      label,
      pierced ? '#fda4af' : (shielded || fortressGuarded) ? '#7dd3fc' : power === 'super' ? '#ffe04d' : '#ffffff',
      power === 'super' ? 1.25 : 1.0
    );

    defActor.state = 'hit';
    defActor.pose = (shielded || fortressGuarded || stanceGuarded) ? 'guard' : 'hit';
    if (shielded || fortressGuarded || stanceGuarded) defActor.blockTimer = Math.max(defActor.blockTimer || 0, 0.55);
    defActor.flash = 0.95;
    defActor.animPhase = 'recoil';
    defActor.animTimer = 0;
    defActor.animOpts = { dir, heavy: power !== 'light', isKO: defSide.hp <= 0 };

    checkOneMoreThing(defenderIdx);

    // Thorns Aura Power Card: reflects 5 DMG back to attacker safely without recursion
    if (!opts.isThorns && defSide.hp > 0 && hasCard(defSide, 'thorns')) {
      const thDmg = 5;
      atkSide.hp = Math.max(0, atkSide.hp - thDmg);
      syncActiveToRoster(atkSide);
      defSide.damageDealt += thDmg;
      QF.Effects.spawnPopup(atkActor.x, hm.popupY - 24, '💥 THORNS -5!', '#10b981', 0.9);
      if (QF.UI.showPanelToast) QF.UI.showPanelToast(defenderIdx, '💥 THORNS REFLECTED -5 DMG!', '#34d399');
      atkActor.flash = 0.55;
      checkOneMoreThing(attackerIdx);
      if (atkSide.hp <= 0) {
        QF.UI.updateBattleHUD(match);
        handleSideKO(defenderIdx, attackerIdx);
        return;
      }
    }

    let counterDmg = 0;
    if (defSide.counterActive && defSide.hp > 0) {
      defSide.counterActive = false;
      counterDmg = 6;
    } else if (defSide.awakenTimer > 0 && defSide.fighter.id === 'churchill' && (defSide.awakenCountersLeft || 0) > 0 && defSide.hp > 0) {
      defSide.awakenCountersLeft -= 1;
      counterDmg = 5;
    }
    if (counterDmg > 0) {
      atkSide.hp = Math.max(0, atkSide.hp - counterDmg);
      syncActiveToRoster(atkSide);
      defSide.damageDealt += counterDmg;
      QF.Effects.spawnInventionEffect({
        kind: getAttackEffectKind(defActor.fighter.id, false),
        fromX: defActor.x,
        fromY: hitY,
        toX: atkActor.x,
        toY: hitY,
        color: defActor.fighter.color,
        accent: defActor.fighter.accent,
        duration: 0.45,
        hitAt: 0.1
      });
      QF.Effects.spawnPopup(atkActor.x, hm.popupY, `COUNTER -${counterDmg}!`, defActor.fighter.glow, 0.95);
      atkActor.flash = 0.7;
      checkOneMoreThing(attackerIdx);
      if (atkSide.hp <= 0) {
        QF.UI.updateBattleHUD(match);
        handleSideKO(defenderIdx, attackerIdx);
        return;
      }
    }

    QF.UI.updateBattleHUD(match);

    if (defSide.hp <= 0) {
      handleSideKO(attackerIdx, defenderIdx);
    }
  }

  function addBossBreak(amount, sideIdx) {
    if (!match || !match.isBossRaid || !match.boss || match.boss.hp <= 0) return;
    const boss = match.boss;
    if (boss.stunTimer > 0) return;
    const bSide = match.sides[sideIdx];
    const scaledAmt = Math.round(amount * (hasRelic(bSide, 'relic_tesla_coil') ? 1.2 : 1.0));
    boss.breakMeter = Math.min(100, boss.breakMeter + scaledAmt);
    if (boss.breakMeter >= 100) {
      boss.breakMeter = 0;
      boss.stunTimer = 7.0;
      boss.shieldHits = 0;
      boss.attackTimer = boss.attackInterval;
      const m = QF.Renderer.getArenaMetrics();
      QF.Audio.superMove();
      QF.Effects.cam.shake = 20;
      QF.Effects.spawnRing(boss.x, m.hitY, '#fde047', 190, 9);
      QF.Effects.spawnBurst(boss.x, m.hitY, '#fde047', '#38bdf8', 22, 480, 'star');
      QF.Effects.spawnPopup(boss.x, m.popupY - 22, '💥 STUNNED! 1.5× DMG +18 HP!', '#fde047', 1.25);
      QF.UI.showBanner('💥 BOSS STUNNED 7s — +18 HP & +25% ⚡!', 1350);
      for (let i = 0; i < 2; i++) {
        if (match.isBossSolo && i === 1) continue;
        const ts = match.sides[i];
        if (ts.hp > 0) {
          ts.hp = Math.min(ts.maxHp, ts.hp + 18);
          syncActiveToRoster(ts);
          const pm = ts.meter;
          ts.meter = Math.min(100, ts.meter + 25);
          if (pm < 100 && ts.meter >= 100) QF.Audio.readyChime(true);
          else if (pm < 50 && ts.meter >= 50) QF.Audio.readyChime(false);
          if (match.actors[i]) match.actors[i].superReady = ts.meter >= 100;
        }
      }
      emitFX({ k: 'boss_stun', sideIdx });
    }
  }

  function reviveCoopPartner(allyIdx, saviorIdx) {
    if (!match || !match.isBossRaid || match.isBossSolo) return;
    const ally = match.sides[allyIdx];
    if (!ally || ally.hp > 0) return;
    ally.hp = Math.min(ally.maxHp, 35);
    syncActiveToRoster(ally);
    ally.lockout = 0;
    ally.feedbackTimer = 0;
    ally.shield = Math.max(ally.shield, 0.35);
    const actor = match.actors[allyIdx];
    const m = QF.Renderer.getArenaMetrics();
    actor.state = 'idle';
    actor.pose = 'idle';
    actor.x = actor.homeX;
    actor.rot = 0;
    QF.Audio.skill();
    QF.Effects.spawnRing(actor.x, m.hitY, '#4ade80', 150, 7);
    QF.Effects.spawnPopup(actor.x, m.popupY - 22, '🤝 CO-OP REVIVE +35 HP!', '#4ade80', 1.05);
    QF.UI.setPanelLock(allyIdx, false);
    QF.UI.showBanner(`🤝 P${saviorIdx + 1} 3-STREAK REVIVES P${allyIdx + 1}!`, 1250);
    dealQuestion(allyIdx);
    emitFX({ k: 'boss_revive', allyIdx, saviorIdx });
  }

  function handleBossPlayerDown(sideIdx) {
    if (!match || !match.isBossRaid || match.phase !== 'fight') return;
    const s = match.sides[sideIdx];
    if (hasRelic(s, 'relic_churchill_v') && !s.churchillRelicUsed) {
      s.churchillRelicUsed = true;
      if (match.storyRun) match.storyRun.churchillRelicUsed = true;
      s.hp = Math.min(s.maxHp, 25);
      s.meter = 100;
      match.actors[sideIdx].superReady = true;
      syncActiveToRoster(s);
      const actor = match.actors[sideIdx];
      const m = QF.Renderer.getArenaMetrics();
      if (QF.Audio.awakenTransform) QF.Audio.awakenTransform(s.fighter.id);
      QF.Effects.spawnRing(actor.x, m.hitY, '#a855f7', 175, 8);
      QF.Effects.spawnPopup(actor.x, m.popupY - 28, '✌️ COURAGE MEDALLION! 25 HP + 100% ⚡', '#c084fc', 1.05);
      QF.UI.updateBattleHUD(match);
      return;
    }
    if (hasCard(s, 'second_wind') && !s.secondWindUsed) {
      s.secondWindUsed = true;
      s.hp = Math.min(s.maxHp, 15);
      s.meter = 100;
      match.actors[sideIdx].superReady = true;
      syncActiveToRoster(s);
      const actor = match.actors[sideIdx];
      const m = QF.Renderer.getArenaMetrics();
      if (QF.Audio.awakenTransform) QF.Audio.awakenTransform(s.fighter.id);
      QF.Effects.spawnRing(actor.x, m.hitY, '#ec4899', 165, 8);
      QF.Effects.spawnPopup(actor.x, m.popupY - 28, '💫 SECOND WIND! 15 HP + 100% ⚡', '#f472b6', 1.05);
      QF.UI.updateBattleHUD(match);
      return;
    }

    s.hp = 0;
    syncActiveToRoster(s);
    const a = match.actors[sideIdx];
    a.state = 'ko';
    a.pose = 'hit';
    a.animPhase = 'koFall';
    a.animTimer = 0;
    a.animOpts = { dir: -1 };
    QF.UI.setPanelLock(sideIdx, true, match.isBossSolo ? 'DEFEATED!' : 'DOWN! PARTNER 3-STREAK REVIVES!');

    const anyAlive = [0, 1].some(i => (!match.isBossSolo || i === 0) && match.sides[i].hp > 0);
    QF.UI.updateBattleHUD(match);
    if (!anyAlive) {
      finishBossRaid(false);
    } else {
      QF.UI.showBanner(`⚠️ P${sideIdx + 1} DOWN — BUILD A 3-STREAK TO REVIVE!`, 1400);
      broadcastSnapshot(true);
    }
  }

  function dealBossHit(attackerIdx, rawDmg, power, speedBonus, opts = {}) {
    if (!match || !match.isBossRaid || !match.boss || match.phase !== 'fight') return;
    const boss = match.boss;
    if (boss.hp <= 0) return;
    const atkActor = match.actors[attackerIdx];
    const atkSide = match.sides[attackerIdx];
    const hm = QF.Renderer.getArenaMetrics();

    let finalDmg = rawDmg;
    let unison = false;
    if (!match.isBossSolo && boss.lastHitBy !== -1 && boss.lastHitBy !== attackerIdx && (match.roundFightElapsed - boss.lastHitElapsed) <= 4.0) {
      unison = true;
      finalDmg += 12;
      QF.Effects.spawnPopup(boss.x, hm.popupY - 44, '🤝 DUO UNISON +12!', '#38bdf8', 1.0);
    }
    boss.lastHitBy = attackerIdx;
    boss.lastHitElapsed = match.roundFightElapsed;

    let warded = false;
    let pierced = false;
    if (boss.shieldHits > 0) {
      if (opts.pierceShield) {
        boss.shieldHits = 0;
        pierced = true;
        QF.Effects.spawnPopup(boss.x, hm.popupY - 26, '💥 WARD SHATTERED!', '#fda4af', 1.0);
      } else {
        boss.shieldHits--;
        finalDmg = Math.max(3, Math.round(finalDmg * 0.45));
        warded = true;
        QF.Audio.shieldBlock();
      }
    }

    if (boss.stunTimer > 0) {
      finalDmg = Math.round(finalDmg * 1.5);
      opts.isCrit = true;
    }

    boss.hp = Math.max(0, boss.hp - finalDmg);
    atkSide.damageDealt += finalDmg;
    boss.flash = 0.95;
    boss.hitFlashTimer = 0.25;
    boss.recoilTimer = 0.36;
    if (QF.Effects.spawnFloorDust) QF.Effects.spawnFloorDust(boss.x, hm.floorY, 1, '#cbd5e1', 7);

    const hitTier = power === 'super' ? 'super' : (opts.isCrit || atkSide.awakenTimer > 0) ? 'crit' : power;
    const hitOpts = {
      fighterId: atkActor.fighter.id,
      streak: atkSide.streak,
      isCrit: Boolean(opts.isCrit),
      isAwakened: atkSide.awakenTimer > 0,
      shielded: warded,
      pierced
    };
    QF.Audio.hit(hitTier, hitOpts);
    if (QF.Stage3D && QF.Stage3D.triggerCameraPunch) QF.Stage3D.triggerCameraPunch(hitTier);
    QF.Effects.triggerHitImpact(boss.x, hm.hitY, 1, atkActor.fighter, hitTier, hitOpts);

    const lbl = opts.customLabel
      ? `${opts.customLabel} -${finalDmg}`
      : (boss.stunTimer > 0 ? `STUN CRIT -${finalDmg}!` : warded ? `WARD -${finalDmg}` : power === 'super' ? `SUPER -${finalDmg}!` : `-${finalDmg}`);
    QF.Effects.spawnPopup(boss.x, hm.popupY, lbl, boss.stunTimer > 0 ? '#fde047' : (warded ? '#7dd3fc' : '#ffffff'), power === 'super' ? 1.25 : 1.0);
    emitFX({ k: 'boss_hit', attackerIdx, finalDmg, power, isCrit: Boolean(opts.isCrit), warded, pierced });

    if (boss.stunTimer <= 0 && boss.hp > 0) {
      const bonusBreak = atkSide.bossBreakBonus || 0;
      atkSide.bossBreakBonus = 0;
      const breakGain = (power === 'super' ? 32 : power === 'heavy' ? 19 : 13) + (speedBonus >= 4 ? 6 : 0) + (unison ? 8 : 0) + bonusBreak;
      addBossBreak(breakGain, attackerIdx);
    }

    if (boss.phase === 1 && boss.hp > 0 && boss.hp <= boss.maxHp * 0.50) {
      boss.phase = 2;
      boss.attackInterval = Math.max(boss.diff === 'heroic' ? 6.5 : 8.0, Math.round(((boss.baseInterval || boss.def.attackInterval || 12) * 0.88) * 10) / 10);
      boss.attackTimer = Math.min(boss.attackTimer, 5.5);
      if (boss.def.id === 'cleopatra' || boss.def.id === 'equation_hydra' || boss.def.id === 'leviathan' || boss.def.id === 'davinci' || boss.def.id === 'galileo' || boss.def.id === 'lord_null' || boss.def.special === 'shield_fog') {
        const baseSh = boss.def.id === 'lord_null' ? 3 : 2;
        const lensReduce = hasRelic(match.sides[0], 'relic_eclipse_lens') ? 1 : 0;
        boss.shieldHits = Math.max(1, baseSh - lensReduce);
      }
      if (match.storyRun && match.storyRun.turningPointMods && Number(match.storyRun.turningPointMods.phase2AwakenBoost) > 0) {
        const s0 = match.sides[0];
        if (s0 && s0.hp > 0) {
          s0.awakenMeter = Math.min(100, Math.max(s0.awakenMeter || 0, Number(match.storyRun.turningPointMods.phase2AwakenBoost)));
          if (QF.Audio.awakenReady) QF.Audio.awakenReady();
          QF.Effects.spawnPopup(match.actors[0].x, hm.popupY - 30, '🔥 COURAGE AWAKEN 100%!', '#ffd23f', 1.05);
        }
      }
      if (QF.Audio.domainClash) QF.Audio.domainClash();
      if (QF.Audio.setMusicMode) QF.Audio.setMusicMode('awakened');
      QF.Effects.cam.shake = 18;
      QF.Effects.spawnRing(boss.x, hm.hitY, boss.def.color, 210, 10);
      QF.UI.showBanner(`⚠️ ${boss.def.short} PHASE 2 — ENRAGED!`, 1350);
      if (QF.UI.showStoryBattleCutin) QF.UI.showStoryBattleCutin(boss.def, match.storyRun ? match.storyRun.chapterNum : null);
      emitFX({ k: 'boss_phase', phase: 2 });
    }

    QF.UI.updateBattleHUD(match);
    if (boss.hp <= 0) {
      finishBossRaid(true);
    } else {
      broadcastSnapshot(true);
    }
  }

  function triggerBossAttack() {
    if (!match || !match.isBossRaid || !match.boss || match.phase !== 'fight' || match.boss.hp <= 0) return;
    const boss = match.boss;
    const m = QF.Renderer.getArenaMetrics();
    const survivors = [0, 1].filter(i => (!match.isBossSolo || i === 0) && match.sides[i].hp > 0);
    if (!survivors.length) {
      finishBossRaid(false);
      return;
    }

    const hitAll = boss.def.special === 'hydra_beam' || boss.def.special === 'null_erasure' || (boss.phase === 2 && survivors.length === 2);
    const targets = hitAll ? survivors.slice() : [survivors[Math.floor(Math.random() * survivors.length)]];
    const quotes = boss.def.quotes || ['FACE MY POWER!'];
    const qTxt = quotes[Math.floor(Math.random() * quotes.length)];
    QF.Effects.spawnQuoteBubble(boss.x, m.quoteY, qTxt, boss.def.glow, 1);
    boss.flash = 0.7;
    boss.lungeTimer = 0.48;

    const beamKind = (boss.def.special === 'hydra_beam' || boss.def.special === 'overclock' || boss.def.special === 'mirror_sketch' || boss.def.special === 'eclipse_orbit' || boss.def.special === 'null_erasure') ? 'boss_beam' : 'boss_quake';
    const leadTargetActor = match.actors[targets[0]];
    if (QF.Audio.fighterAttack) QF.Audio.fighterAttack('einstein', boss.phase === 2);

    emitFX({ k: 'boss_atk', targets, quoteText: qTxt, beamKind });

    QF.Effects.spawnInventionEffect({
      kind: beamKind,
      fromX: boss.x - 45,
      fromY: m.hitY,
      toX: leadTargetActor ? leadTargetActor.x : m.w * 0.25,
      toY: m.hitY,
      color: boss.def.color,
      accent: boss.def.glow,
      duration: 0.62,
      hitAt: 0.28,
      onHit: () => {
        if (!match || match.phase !== 'fight' || !match.boss || match.boss.hp <= 0) return;
        const hm = QF.Renderer.getArenaMetrics();
        const rawBossDmg = Math.round((boss.atkDmg || boss.def.atkDmg || 12) * (boss.phase === 2 ? 1.12 : 1));
        for (const ti of targets) {
          const ts = match.sides[ti];
          const ta = match.actors[ti];
          if (!ts || ts.hp <= 0) continue;

          let dmg = rawBossDmg;
          let shielded = false;
          if (ts.shield > 0) {
            dmg = Math.max(2, Math.round(dmg * (1 - ts.shield)));
            ts.shield = 0;
            shielded = true;
          }
          if (ts.awakenTimer > 0 && ts.fighter.id === 'churchill') {
            dmg = Math.max(2, Math.round(dmg * 0.60));
            shielded = true;
          }
          if (ts.stance === 'guard') {
            dmg = Math.max(2, Math.round(dmg * 0.70));
            shielded = true;
          } else if (ts.stance === 'fury') {
            dmg = Math.round(dmg * 1.20);
          }

          ts.hp = Math.max(0, ts.hp - dmg);
          syncActiveToRoster(ts);

          if (shielded) QF.Audio.shieldBlock();
          QF.Audio.hit('heavy', { shielded });
          if (QF.Stage3D && QF.Stage3D.triggerCameraPunch) QF.Stage3D.triggerCameraPunch('boss');
          QF.Effects.triggerHitImpact(ta.x, hm.hitY, -1, { color: boss.def.color, glow: boss.def.glow }, 'heavy', { shielded });
          QF.Effects.spawnPopup(ta.x, hm.popupY, shielded ? `GUARDED -${dmg}` : `BOSS -${dmg}!`, shielded ? '#7dd3fc' : '#f87171', 1.05);

          ta.state = 'hit';
          ta.pose = 'hit';
          ta.flash = 0.9;
          ta.animPhase = 'recoil';
          ta.animTimer = 0;
          ta.animOpts = { dir: -1, heavy: true, isKO: ts.hp <= 0 };
          checkOneMoreThing(ti);

          if (ts.hp > 0) {
            const hasCompass = hasRelic(ts, 'relic_atlantis_compass');
            if ((boss.def.special === 'fog' || boss.def.special === 'shield_fog' || boss.def.special === 'abyss_tide') && !hasCompass) {
              ts.fogTimer = Math.max(ts.fogTimer, 3.0);
              if (QF.UI.syncPanelSabotage) QF.UI.syncPanelSabotage(ti, ts);
            } else if ((boss.def.special === 'overclock' || boss.def.special === 'mirror_sketch' || boss.def.special === 'null_erasure') && !hasCompass) {
              ts.overclockTimer = Math.max(ts.overclockTimer, 4.0);
              if (QF.UI.syncPanelSabotage) QF.UI.syncPanelSabotage(ti, ts);
            } else if ((boss.def.special === 'eclipse_orbit' || boss.def.special === 'null_erasure') && !shielded && ts.meter > 0) {
              ts.meter = Math.max(0, ts.meter - 10);
            }
          }

          if (hasCard(ts, 'thorns') && ts.hp > 0) {
            const thDmg = 6;
            boss.hp = Math.max(1, boss.hp - thDmg);
            ts.damageDealt += thDmg;
            QF.Effects.spawnPopup(boss.x, hm.popupY - 20, `💥 THORNS -${thDmg}`, '#34d399', 0.85);
          }
          const hasBossSkillCounter = Boolean(ts.counterActive);
          const hasBossAwkCounter = Boolean(!hasBossSkillCounter && ts.awakenTimer > 0 && ts.fighter.id === 'churchill' && (ts.awakenCountersLeft || 0) > 0);
          if ((hasBossSkillCounter || hasBossAwkCounter) && ts.hp > 0) {
            if (hasBossSkillCounter) ts.counterActive = false;
            else ts.awakenCountersLeft -= 1;
            const cDmg = hasBossSkillCounter ? 22 : 16;
            boss.hp = Math.max(1, boss.hp - cDmg);
            ts.damageDealt += cDmg;
            addBossBreak(16, ti);
            QF.Effects.spawnPopup(boss.x, hm.popupY - 36, `COUNTER -${cDmg} (+16% BREAK)!`, ts.fighter.glow, 0.98);
          }

          if (ts.hp <= 0) {
            handleBossPlayerDown(ti);
            if (!match || match.phase !== 'fight') return;
          }
        }
        QF.UI.updateBattleHUD(match);
        broadcastSnapshot(true);
      }
    });
  }

  function submitMatchLeaderboard(mySideIdx, won, bossCleared) {
    if (!match || !QF.Net || !QF.Net.submitScore) return;
    if ((QF.Net.isTeacherAccount && QF.Net.isTeacherAccount()) || (QF.Net.isGuestAccount && QF.Net.isGuestAccount()) || (QF.Net.isTeacher && QF.Net.isTeacher() && !(QF.Net.isLoggedIn && QF.Net.isLoggedIn()))) return;
    const s = match.sides[mySideIdx];
    if (!s || s.totalAnswered <= 0) return;
    const cfg = QF.STATE.settings || {};
    const acc = Math.round((s.correctCount / Math.max(1, s.totalAnswered)) * 100);
    const pts = Math.round(
      s.correctCount * 100 +
      acc * 2 +
      (s.maxCombo || 0) * 30 +
      (won ? 250 : 50) +
      (bossCleared ? 350 : 0) +
      ((match.isTowerMode ? (match.towerCleared || 0) : 0) * 120)
    );
    const rawName = (cfg.studentName || '').trim();
    const displayName = rawName || `${s.fighter.short} (${cfg.playMode === '2p' ? ('P' + (mySideIdx + 1)) : 'Hero'})`;
    const origList = (QF.SCHOOL_CLASSES && QF.SCHOOL_CLASSES.original) || ['Junior 1A', 'Junior 1B', 'Junior 1C', 'Junior 1D'];
    const streamList = (QF.SCHOOL_CLASSES && QF.SCHOOL_CLASSES.streaming) || ['J1 Class 1', 'J1 Class 2', 'J1 Class 3', 'J1 Class 4'];
    const className = origList.includes(cfg.studentClass) ? cfg.studentClass : 'Junior 1A';
    const streamClass = streamList.includes(cfg.studentStreamClass) ? cfg.studentStreamClass : 'J1 Class 1';
    const classNoNum = Math.round(Number(cfg.studentClassNo));
    const classNo = (cfg.studentClassNo && Number.isFinite(classNoNum) && classNoNum >= 1 && classNoNum <= 38) ? String(classNoNum) : '';
    const accObj = (QF.Net.getAccount && QF.Net.getAccount()) || null;
    QF.Net.submitScore({
      name: displayName,
      classNo,
      className,
      streamClass,
      fighterId: s.fighter.id,
      fighterShort: s.fighter.short,
      points: pts,
      wins: won ? 1 : 0,
      correct: s.correctCount,
      total: s.totalAnswered,
      bestCombo: s.maxCombo || 0,
      bossCleared: bossCleared ? 1 : 0,
      bossId: match.isBossRaid && match.boss ? match.boss.def.id : '',
      level: accObj ? accObj.level : 0,
      title: accObj ? accObj.titleName : '',
      partStats: s.partStats || {},
      questionStats: Object.values(s.questionLog || {}).slice(0, 40)
    });
    if (QF.Net.recordMatchReward) {
      QF.Net.recordMatchReward({
        correct: s.correctCount,
        total: s.totalAnswered,
        maxCombo: s.maxCombo || 0,
        won: Boolean(won),
        bossCleared: Boolean(bossCleared),
        isBossRaid: Boolean(match.isBossRaid),
        storyChapter: (match.storyRun && !match.storyRun.isMinion) ? (Number(match.storyRun.chapterNum) || 0) : 0,
        storyGauntlet: Boolean(match.storyRun && match.storyRun.turningPointChoice === 'ch8_gauntlet'),
        isExamSprint: Boolean(match.isExamSprint),
        isMistakeRetry: Boolean(match.isMistakeRetry),
        isTowerMode: Boolean(match.isTowerMode),
        towerCleared: match.isTowerMode ? (Number(match.towerCleared) || 0) : 0,
        fighterId: s.fighter ? s.fighter.id : '',
        bossDamageDealt: match.isBossRaid ? Math.round(s.damageDealt || 0) : 0,
        missedItems: (s.missedQuestions || []).slice(0, 25),
        masteredIds: (s.masteredIds || []).slice(0, 45)
      });
    }
  }

  function finishDrill() {
    if (!match || match.phase === 'matchOver') return;
    match.phase = 'matchOver';
    const s0 = match.sides[0];
    const acc = s0 && s0.totalAnswered ? (s0.correctCount / s0.totalAnswered) * 100 : 0;
    const passed = acc >= 60;
    const { w, h } = QF.Renderer.getSize();
    if (passed && QF.Effects.spawnConfetti) QF.Effects.spawnConfetti(w, h, 72);
    QF.Audio.win();
    QF.UI.clearPanels();
    QF.UI.updateBattleHUD(match);
    submitMatchLeaderboard(0, passed, false);
    QF.UI.showResultScreen(match, passed ? 0 : -1);
  }

  function startExamSprint() {
    const qs = buildExamSprintQuestions();
    if (!qs.length) return false;
    const sel = QF.getSelectedDeck(QF.STATE.settings);
    const labelMap = {
      EXAM: '2627 Final Exam Sprint',
      TEST1: 'Test 1 Exam Sprint',
      T1REV: 'Test 1 Revision Sprint',
      TEST2: 'Test 2 Exam Sprint',
      U14_16: 'U14–U16 Pronouns Sprint',
      ALL: 'All Units Exam Sprint'
    };
    const baseLabel = (sel && labelMap[sel.short]) || `${(sel && sel.short) || 'J1'} Exam Sprint`;
    QF.STATE.settings.bossMode = false;
    QF.STATE.settings.playMode = 'solo';
    if (QF.UI && QF.UI.syncViewportMode) QF.UI.syncViewportMode();
    if (QF.UI && QF.UI.showScreen) QF.UI.showScreen('battle');
    startMatch({
      isExamSprint: true,
      customQuestions: qs,
      topicLabel: `${baseLabel} (${qs.length} Qs)`
    });
    return true;
  }

  function startGrammarTower() {
    QF.STATE.settings.bossMode = false;
    QF.STATE.settings.playMode = 'solo';
    if (QF.UI && QF.UI.syncViewportMode) QF.UI.syncViewportMode();
    if (QF.UI && QF.UI.showScreen) QF.UI.showScreen('battle');
    startMatch({ isTowerMode: true });
    return true;
  }

  function startMistakeRetry(rawQuestions) {
    const valid = (Array.isArray(rawQuestions) ? rawQuestions : []).filter(q => q && Array.isArray(q.choices) && q.choices.length >= 2);
    if (!valid.length) return false;
    QF.STATE.settings.bossMode = false;
    QF.STATE.settings.playMode = 'solo';
    if (QF.UI && QF.UI.syncViewportMode) QF.UI.syncViewportMode();
    if (QF.UI && QF.UI.showScreen) QF.UI.showScreen('battle');
    startMatch({
      isMistakeRetry: true,
      customQuestions: valid.slice(0, 25),
      topicLabel: `Revenge Drill (${Math.min(25, valid.length)} Qs)`
    });
    return true;
  }

  function startCloudRevengeDrill() {
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    const saved = (acc && Array.isArray(acc.mistakes)) ? acc.mistakes : [];
    const qs = saved.map(m => m && m.rawQuestion).filter(q => q && Array.isArray(q.choices) && q.choices.length >= 2);
    if (!qs.length) return false;
    return startMistakeRetry(qs);
  }

  function finishBossRaid(victory) {
    if (!match || match.phase === 'matchOver') return;
    match.phase = 'matchOver';
    const { w, h } = QF.Renderer.getSize();
    const m = QF.Renderer.getArenaMetrics();
    if (victory && match.boss) {
      match.boss.hp = 0;
      match.sides[0].wins = 1;
      if (!match.isBossSolo) match.sides[1].wins = 1;
      QF.Audio.ko();
      QF.Effects.triggerKO(match.boss.x, m.hitY, match.sides[0].fighter.color, match.sides[0].cosmeticFinisher);
      if (QF.Effects.spawnConfetti) QF.Effects.spawnConfetti(w, h, 88);
      QF.Audio.win();
      [0, 1].forEach(i => {
        if ((!match.isBossSolo || i === 0) && match.sides[i].hp > 0) {
          match.actors[i].state = 'victory';
          match.actors[i].pose = 'victory';
          match.sides[i].petCheerTimer = 2.5;
        }
      });
    } else {
      QF.Audio.ko();
    }
    QF.UI.clearPanels();
    QF.UI.updateBattleHUD(match);
    if (match.storyRun && match.storyRun.isMinion) {
      if (!victory) {
        submitMatchLeaderboard(0, false, false);
      }
      const winIdx = victory ? 0 : -1;
      match.finalWinnerIdx = winIdx;
      match.finalBossVictory = Boolean(victory);
      clearTimeout(roundTimerHandle);
      roundTimerHandle = setTimeout(() => {
        if (!match) return;
        if (QF.UI && QF.UI.onStoryNodeComplete) QF.UI.onStoryNodeComplete(match, victory);
        else QF.UI.showResultScreen(match, winIdx);
      }, victory ? 950 : 700);
      return;
    }
    submitMatchLeaderboard(0, victory, victory);
    const winIdx = victory ? 0 : -1;
    match.finalWinnerIdx = winIdx;
    match.finalBossVictory = Boolean(victory);
    const resultSnap = buildSnapshot({ includeMissed: true });
    emitFX({ k: 'result', winnerIdx: winIdx, bossVictory: Boolean(victory), snap: resultSnap });
    if (isHostMode()) QF.Net.sendRelay({ ev: 'snap', snap: resultSnap });
    clearTimeout(roundTimerHandle);
    roundTimerHandle = setTimeout(() => {
      if (!match) return;
      if (match.storyRun && !match.storyRun.isMinion && QF.UI && QF.UI.onStoryBossFinish) {
        QF.UI.onStoryBossFinish(match, victory);
      } else {
        QF.UI.showResultScreen(match, winIdx);
      }
    }, victory ? 1200 : 750);
  }

  function executeAttack(attackerIdx, rawDmg, power, speedBonus, opts = {}) {
    cancelAllSkirmishes();
    const defenderIdx = 1 - attackerIdx;
    const atkActor = match.actors[attackerIdx];
    const defActor = match.actors[defenderIdx];
    const isBossTarget = Boolean(match.isBossRaid && match.boss);
    const m = QF.Renderer.getArenaMetrics();
    const w = m.stageW || m.w;
    const dir = isBossTarget ? 1 : (attackerIdx === 0 ? 1 : -1);
    const targetX = isBossTarget ? match.boss.x : defActor.x;
    const dashTargetX = isBossTarget ? (match.boss.x - w * 0.16) : (defActor.homeX - dir * (w * 0.14));

    const callouts = atkActor.fighter.callouts;
    const quoteText = power === 'super'
      ? `${atkActor.fighter.superName}!`
      : callouts[Math.floor(Math.random() * callouts.length)];
    QF.Effects.spawnQuoteBubble(atkActor.x, m.quoteY, quoteText, atkActor.fighter.glow, attackerIdx);
    emitFX({ k: 'attack', attackerIdx, power, quoteText });

    const applyHit = () => {
      if (isBossTarget) dealBossHit(attackerIdx, rawDmg, power, speedBonus, opts);
      else dealDirectHit(attackerIdx, rawDmg, power, speedBonus, opts);
    };
    const kind = getAttackEffectKind(atkActor.fighter.id, power === 'super');

    if (power === 'super') {
      QF.Audio.superMove();
      const cutImg = QF.Renderer.getPoseImage(atkActor.fighter, 'super', Boolean(atkActor.awakened));
      QF.Effects.triggerSuperCutin(attackerIdx, atkActor.fighter, cutImg);
      QF.UI.showActionPop(attackerIdx, atkActor.fighter, 'super', atkActor.fighter.superName, 'SECRET TECHNIQUE!');
      match.sides[attackerIdx].petSwoopTimer = 0.85;
      match.sides[attackerIdx].petCheerTimer = Math.max(match.sides[attackerIdx].petCheerTimer || 0, 1.6);

      atkActor.state = 'super';
      atkActor.pose = 'super';
      atkActor.animPhase = 'superWindup';
      atkActor.animTimer = 0;
      atkActor.animOpts = {
        dir,
        onImpact: () => {
          const im = QF.Renderer.getArenaMetrics();
          const tx = (match && match.isBossRaid && match.boss) ? match.boss.x : defActor.x;
          QF.Effects.spawnInventionEffect({
            kind,
            fromX: atkActor.x + dir * 60,
            fromY: im.hitY,
            toX: tx,
            toY: im.hitY,
            color: atkActor.fighter.color,
            accent: atkActor.fighter.accent,
            duration: 0.78,
            hitAt: 0.32,
            onHit: applyHit
          });
        }
      };
    } else {
      if (power === 'heavy') {
        match.sides[attackerIdx].petSwoopTimer = 0.55;
        match.sides[attackerIdx].petCheerTimer = Math.max(match.sides[attackerIdx].petCheerTimer || 0, 1.1);
      }
      atkActor.state = 'attack';
      atkActor.pose = 'attack';
      atkActor.animPhase = 'dash';
      atkActor.animTimer = 0;
      atkActor.animOpts = {
        targetX: dashTargetX,
        dir,
        heavy: power === 'heavy',
        onImpact: () => {
          const im = QF.Renderer.getArenaMetrics();
          const tx = (match && match.isBossRaid && match.boss) ? match.boss.x : defActor.x;
          QF.Effects.spawnInventionEffect({
            kind,
            fromX: atkActor.x + dir * 55,
            fromY: im.hitY,
            toX: tx,
            toY: im.hitY,
            color: atkActor.fighter.color,
            accent: atkActor.fighter.accent,
            duration: 0.52,
            hitAt: 0.28,
            onHit: applyHit
          });
        }
      };
    }
  }

  function triggerRoundKO(winnerIdx, loserIdx) {
    match.phase = 'roundOver';
    const winner = match.sides[winnerIdx];
    const loserActor = match.actors[loserIdx];
    const winActor = match.actors[winnerIdx];
    const m = QF.Renderer.getArenaMetrics();
    const { w, h } = m;

    winner.wins++;
    QF.Audio.ko();
    QF.Effects.triggerKO(loserActor.x, m.hitY, winActor.fighter.color, winner.cosmeticFinisher);
    if (QF.Effects.spawnConfetti) QF.Effects.spawnConfetti(w, h, 56);
    QF.Effects.spawnQuoteBubble(winActor.x, m.quoteY, `${winActor.fighter.short} VICTORY!`, '#ffd23f', winnerIdx);

    loserActor.state = 'ko';
    loserActor.pose = 'hit';
    loserActor.animPhase = 'koFall';
    loserActor.animTimer = 0;
    loserActor.animOpts = { dir: winnerIdx === 0 ? 1 : -1 };

    winActor.state = 'victory';
    winActor.pose = 'victory';
    winner.petCheerTimer = 2.5;
    winActor.x = winActor.homeX;
    winActor.rot = 0;
    winActor.yOffset = 0;

    QF.UI.clearPanels();
    QF.UI.updateBattleHUD(match);
    const koTxt = match.isRelay ? 'TEAM K.O.!' : 'K.O.!';
    QF.UI.showBanner(koTxt, 1600, true);
    emitFX({ k: 'ko', winnerIdx, loserIdx, banner: koTxt, finisherId: winner.cosmeticFinisher || 'fin_classic' });
    broadcastSnapshot(true);

    clearTimeout(roundTimerHandle);
    roundTimerHandle = setTimeout(() => {
      if (!match) return;
      if (winner.wins >= match.winsRequired) {
        finishMatch(winnerIdx);
      } else {
        match.round++;
        if (QF.STATE.settings.powerDraft !== false && match.sides[0].powerCards.length < match.round) {
          startPowerDraft(`ROUND ${match.round} POWER DRAFT — PICK UPGRADE!`, () => beginRound());
        } else {
          beginRound();
        }
      }
    }, 2200);
  }

  function triggerTimeUp() {
    if (match.isBossRaid) {
      finishBossRaid(false);
      return;
    }
    match.phase = 'roundOver';
    const sumTeamHp = s => s.roster.reduce((sum, slot) => sum + (slot.ko ? 0 : slot.hp), 0);
    const hp0 = match.isRelay ? sumTeamHp(match.sides[0]) : match.sides[0].hp;
    const hp1 = match.isRelay ? sumTeamHp(match.sides[1]) : match.sides[1].hp;
    QF.UI.clearPanels();

    if (Math.abs(hp0 - hp1) < 0.5) {
      QF.UI.showBanner('DRAW!', 1500);
      clearTimeout(roundTimerHandle);
      roundTimerHandle = setTimeout(() => {
        if (!match) return;
        match.round++;
        beginRound();
      }, 1900);
      return;
    }

    const winnerIdx = hp0 > hp1 ? 0 : 1;
    const loserIdx = 1 - winnerIdx;
    match.sides[winnerIdx].wins++;
    match.actors[winnerIdx].state = 'victory';
    match.actors[winnerIdx].pose = 'victory';
    match.sides[winnerIdx].petCheerTimer = 2.5;
    match.actors[loserIdx].state = 'hit';
    match.actors[loserIdx].pose = 'hit';
    QF.Audio.win();
    QF.UI.updateBattleHUD(match);
    QF.UI.showBanner('TIME UP!', 1500);
    emitFX({ k: 'time_up', winnerIdx, loserIdx });
    broadcastSnapshot(true);

    clearTimeout(roundTimerHandle);
    roundTimerHandle = setTimeout(() => {
      if (!match) return;
      if (match.sides[winnerIdx].wins >= match.winsRequired) {
        finishMatch(winnerIdx);
      } else {
        match.round++;
        if (QF.STATE.settings.powerDraft !== false && match.sides[0].powerCards.length < match.round) {
          startPowerDraft(`ROUND ${match.round} POWER DRAFT — PICK UPGRADE!`, () => beginRound());
        } else {
          beginRound();
        }
      }
    }, 2000);
  }

  function finishMatch(winnerIdx) {
    match.phase = 'matchOver';
    const { w, h } = QF.Renderer.getSize();
    if (QF.Effects.spawnConfetti) QF.Effects.spawnConfetti(w, h, 72);
    QF.Audio.win();
    const cfg = QF.STATE.settings || {};
    if (cfg.playMode === '2p') {
      submitMatchLeaderboard(winnerIdx, true, false);
    } else {
      submitMatchLeaderboard(0, winnerIdx === 0, false);
    }
    match.finalWinnerIdx = winnerIdx;
    match.finalBossVictory = false;
    const resultSnap = buildSnapshot({ includeMissed: true });
    emitFX({ k: 'result', winnerIdx, snap: resultSnap });
    if (isHostMode()) QF.Net.sendRelay({ ev: 'snap', snap: resultSnap });
    QF.UI.showResultScreen(match, winnerIdx);
  }

  function updateActor(actor, dt) {
    const dir = actor.side === 0 ? 1 : -1;
    actor.flash = Math.max(0, actor.flash - dt * 3.8);
    actor.transformTimer = Math.max(0, (actor.transformTimer || 0) - dt);
    actor.blockTimer = Math.max(0, actor.blockTimer - dt);

    for (let i = actor.ghosts.length - 1; i >= 0; i--) {
      actor.ghosts[i].alpha -= dt * 4.5;
      if (actor.ghosts[i].alpha <= 0) actor.ghosts.splice(i, 1);
    }

    if (actor.state === 'idle') {
      actor.x += (actor.homeX - actor.x) * Math.min(1, dt * 10);
      actor.yOffset *= Math.pow(0.05, dt);
      actor.rot *= Math.pow(0.05, dt);
      actor.skewX = (actor.skewX || 0) * Math.pow(0.02, dt);
      if (actor.blockTimer > 0) {
        actor.scaleXOffset = 0.045;
        actor.scaleYOffset = -0.045;
        actor.skewX = -dir * 0.07;
      } else {
        actor.scaleXOffset = 0;
        actor.scaleYOffset = 0;
      }
      actor.pose = 'idle';
      return;
    }

    actor.animTimer += dt;
    const m = QF.Renderer.getArenaMetrics();
    const jumpScale = Math.min(1, m.availableH / 260);

    if (actor.animPhase === 'skillHold') {
      if (actor.animTimer < 0.62) {
        const pulse = Math.sin((actor.animTimer / 0.62) * Math.PI);
        actor.pose = 'skill';
        actor.yOffset = -18 * jumpScale * pulse;
        actor.skewX = dir * 0.06 * pulse;
        actor.scaleXOffset = 0.06 * pulse;
        actor.scaleYOffset = 0.06 * pulse;
        if (actor.awakened && Math.random() < 0.5) {
          actor.ghosts.push({ x: actor.x, y: actor.yOffset, rot: actor.rot, pose: 'skill', alpha: 0.55 });
        }
      } else {
        actor.state = 'idle';
        actor.pose = 'idle';
        actor.yOffset = 0;
        actor.skewX = 0;
        actor.scaleXOffset = 0;
        actor.scaleYOffset = 0;
      }
    } else if (actor.animPhase === 'dash') {
      const t = actor.animTimer;
      if (t < 0.07) {
        const k = t / 0.07;
        actor.pose = 'guard';
        actor.x = actor.homeX - dir * 16 * k;
        actor.rot = -dir * 0.08 * k;
        actor.skewX = -dir * 0.14 * k;
        actor.scaleXOffset = 0.11 * k;
        actor.scaleYOffset = -0.11 * k;
      } else if (t < 0.21) {
        if (!actor.animOpts.dustLaunched) {
          actor.animOpts.dustLaunched = true;
          if (QF.Effects.spawnFloorDust) QF.Effects.spawnFloorDust(actor.x, m.floorY, -dir, actor.fighter.glow || '#e2e8f0', 8);
        }
        actor.pose = 'attack';
        const k = (t - 0.07) / 0.14;
        const ease = 1 - Math.pow(1 - k, 3);
        actor.x = actor.homeX + (actor.animOpts.targetX - actor.homeX) * ease;
        actor.rot = dir * 0.09;
        actor.skewX = dir * 0.18 * (1 - k * 0.35);
        actor.scaleXOffset = 0.10;
        actor.scaleYOffset = -0.03;
        if (Math.random() < (actor.awakened ? 0.96 : 0.84)) {
          actor.ghosts.push({ x: actor.x, y: actor.yOffset, rot: actor.rot, pose: 'attack', alpha: actor.awakened ? 0.92 : 0.8 });
        }
      } else if (!actor.animOpts.struck) {
        actor.animOpts.struck = true;
        actor.pose = 'attack';
        actor.x = actor.animOpts.targetX;
        actor.skewX = dir * 0.1;
        actor.scaleXOffset = 0.06;
        actor.scaleYOffset = -0.04;
        if (actor.animOpts.onImpact) actor.animOpts.onImpact();
      } else if (t < 0.46) {
        const k = (t - 0.21) / 0.25;
        actor.pose = 'attack';
        actor.rot = dir * 0.05 * (1 - k);
        actor.skewX = dir * 0.08 * (1 - k);
        actor.scaleXOffset = 0.04 * (1 - k);
        actor.scaleYOffset = -0.03 * (1 - k);
      } else if (t < 0.72) {
        const k = (t - 0.46) / 0.26;
        const smooth = k * k * (3 - 2 * k);
        actor.x = actor.animOpts.targetX + (actor.homeX - actor.animOpts.targetX) * smooth;
        actor.yOffset = -Math.sin(k * Math.PI) * 32 * jumpScale;
        actor.rot = -dir * 0.08 * Math.sin(k * Math.PI);
        actor.skewX = -dir * 0.10 * Math.sin(k * Math.PI);
        actor.pose = k < 0.68 ? 'guard' : 'idle';
        actor.scaleXOffset = k > 0.82 ? 0.05 * (1 - k) * 5 : 0;
        actor.scaleYOffset = k > 0.82 ? -0.05 * (1 - k) * 5 : 0;
      } else {
        if (!actor.animOpts.landDust) {
          actor.animOpts.landDust = true;
          if (QF.Effects.spawnFloorDust) QF.Effects.spawnFloorDust(actor.homeX, m.floorY, dir, '#94a3b8', 5);
        }
        actor.state = 'idle';
        actor.pose = 'idle';
        actor.x = actor.homeX;
        actor.yOffset = 0;
        actor.rot = 0;
        actor.skewX = 0;
        actor.scaleXOffset = 0;
        actor.scaleYOffset = 0;
      }
    } else if (actor.animPhase === 'superWindup') {
      const t = actor.animTimer;
      if (t < 0.50) {
        const k = t / 0.50;
        actor.pose = 'skill';
        actor.x = actor.homeX - dir * 14 * Math.sin(k * Math.PI);
        actor.yOffset = -22 * jumpScale * Math.sin(k * Math.PI * 0.5);
        actor.rot = -dir * 0.07 * k;
        actor.skewX = -dir * 0.10 * k;
        actor.scaleXOffset = 0.07 * k;
        actor.scaleYOffset = 0.07 * k;
        if (Math.random() < 0.6) actor.ghosts.push({ x: actor.x, y: actor.yOffset, rot: actor.rot, pose: 'skill', alpha: 0.65 });
      } else if (!actor.animOpts.launched) {
        actor.animOpts.launched = true;
        actor.pose = 'super';
        if (QF.Effects.spawnFloorDust) QF.Effects.spawnFloorDust(actor.x, m.floorY, -dir, actor.fighter.glow || '#ffd23f', 10);
        actor.x = actor.homeX + dir * 86;
        actor.rot = dir * 0.08;
        actor.skewX = dir * 0.14;
        actor.yOffset = -6 * jumpScale;
        actor.scaleXOffset = 0.09;
        actor.scaleYOffset = 0.04;
        actor.ghosts.push({ x: actor.homeX, y: -12 * jumpScale, rot: 0, pose: 'skill', alpha: 0.85 });
        if (actor.animOpts.onImpact) actor.animOpts.onImpact();
      } else if (t < 1.25) {
        const k = (t - 0.50) / 0.75;
        actor.pose = 'super';
        actor.rot = dir * 0.05 * (1 - k);
        actor.skewX = dir * 0.12 * (1 - k);
        actor.yOffset = -6 * jumpScale * (1 - k);
        actor.scaleXOffset = 0.06 * (1 - k);
        actor.scaleYOffset = 0.03 * (1 - k);
        if (t < 0.85 && Math.random() < 0.5) actor.ghosts.push({ x: actor.x, y: actor.yOffset, rot: actor.rot, pose: 'super', alpha: 0.6 });
      } else {
        actor.state = 'idle';
        actor.pose = 'idle';
        actor.x = actor.homeX;
        actor.yOffset = 0;
        actor.rot = 0;
        actor.skewX = 0;
        actor.scaleXOffset = 0;
        actor.scaleYOffset = 0;
      }
    } else if (actor.animPhase === 'recoil') {
      const t = actor.animTimer;
      actor.animOpts = actor.animOpts || {};
      const knock = actor.animOpts.heavy ? 60 : 36;
      if (!actor.animOpts.dustHit) {
        actor.animOpts.dustHit = true;
        if (QF.Effects.spawnFloorDust) QF.Effects.spawnFloorDust(actor.x, m.floorY, dir, '#cbd5e1', 6);
      }
      actor.pose = actor.blockTimer > 0 ? 'guard' : 'hit';
      if (t < 0.18) {
        const k = t / 0.18;
        actor.x = actor.homeX - dir * knock * k;
        actor.rot = -dir * 0.20 * k;
        actor.skewX = -dir * 0.18 * k;
        actor.yOffset = -Math.sin(k * Math.PI) * 16 * jumpScale;
        actor.scaleXOffset = -0.08 * k;
        actor.scaleYOffset = 0.07 * k;
      } else if (t < 0.46) {
        const k = (t - 0.18) / 0.28;
        actor.x = actor.homeX - dir * knock * (1 - k);
        actor.rot = -dir * 0.20 * (1 - k);
        actor.skewX = -dir * 0.18 * (1 - k);
        actor.scaleXOffset = -0.08 * (1 - k);
        actor.scaleYOffset = 0.07 * (1 - k);
        actor.yOffset = 0;
      } else if (!actor.animOpts?.isKO) {
        actor.state = 'idle';
        actor.pose = 'idle';
        actor.x = actor.homeX;
        actor.rot = 0;
        actor.skewX = 0;
        actor.scaleXOffset = 0;
        actor.scaleYOffset = 0;
      }
    } else if (actor.animPhase === 'koFall') {
      const t = actor.animTimer;
      const kDir = actor.animOpts.dir;
      if (t < 0.75) {
        const k = t / 0.75;
        actor.x = actor.homeX + kDir * 105 * k;
        actor.yOffset = -Math.sin(k * Math.PI) * 110 * jumpScale + k * 24 * jumpScale;
        actor.rot = kDir * (1.25 * k);
      } else {
        actor.x = actor.homeX + kDir * 105;
        actor.yOffset = 24 * jumpScale;
        actor.rot = kDir * 1.25;
      }
    } else if (actor.state === 'victory') {
      actor.yOffset = -Math.abs(Math.sin(actor.animTimer * 4.2)) * 16 * jumpScale;
      actor.rot = 0;
    } else if (actor.state === 'skirmish') {
      const t = actor.animTimer;
      const o = actor.animOpts || {};
      if (actor.animPhase === 'skirmishClash') {
        if (t < 0.22) {
          const k = t / 0.22;
          actor.x = actor.homeX + (o.targetX - actor.homeX) * (1 - Math.pow(1 - k, 2));
          actor.yOffset = -Math.sin(k * Math.PI * 0.5) * 26 * jumpScale;
          actor.rot = (o.dir || 1) * 0.1;
          if (Math.random() < 0.55) actor.ghosts.push({ x: actor.x, y: actor.yOffset, rot: actor.rot, pose: 'attack', alpha: 0.55 });
        } else if (!o.clashed) {
          o.clashed = true;
          actor.x = o.targetX;
          const midX = (m.w || 1280) * 0.5;
          QF.Effects.spawnSkirmishClash(midX, m.hitY - 12 * jumpScale, o.colA, o.colB);
          QF.Effects.cam.shake = Math.max(QF.Effects.cam.shake, 7);
        } else if (t < 0.42) {
          actor.yOffset = -22 * jumpScale;
          actor.rot = (o.dir || 1) * 0.06;
        } else if (t < 0.88) {
          const k = (t - 0.42) / 0.46;
          actor.x = o.targetX + (actor.homeX - o.targetX) * k;
          actor.yOffset = -Math.sin(k * Math.PI) * 38 * jumpScale;
          actor.rot = -(o.dir || 1) * 0.08 * (1 - k);
          actor.pose = 'idle';
        } else {
          cancelSkirmish(actor);
          actor.x = actor.homeX;
        }
      } else if (actor.animPhase === 'skirmishLeap') {
        if (t < 0.36) {
          const k = t / 0.36;
          actor.x = actor.homeX + (o.targetX - actor.homeX) * Math.sin(k * Math.PI * 0.5);
          actor.yOffset = -Math.sin(k * Math.PI) * 56 * jumpScale;
          actor.rot = (o.dir || 1) * 0.12 * Math.sin(k * Math.PI);
          if (Math.random() < 0.5) actor.ghosts.push({ x: actor.x, y: actor.yOffset, rot: actor.rot, pose: actor.pose, alpha: 0.45 });
        } else if (t < 0.78) {
          const k = (t - 0.36) / 0.42;
          actor.x = o.targetX + (actor.homeX - o.targetX) * k;
          actor.yOffset = -Math.sin((1 - k) * Math.PI * 0.5) * 18 * jumpScale;
          actor.rot = 0;
          actor.pose = 'idle';
        } else {
          if (!o.landed) {
            o.landed = true;
            QF.Effects.spawnRing(actor.homeX, m.floorY - 6, actor.fighter.glow || '#38bdf8', 75, 4);
          }
          cancelSkirmish(actor);
          actor.x = actor.homeX;
        }
      } else if (actor.animPhase === 'skirmishDeflect') {
        if (t < 0.25) {
          actor.yOffset = -14 * jumpScale * (t / 0.25);
        } else if (!o.sparked) {
          o.sparked = true;
          QF.Effects.spawnBurst(actor.x + (actor.side === 0 ? 30 : -30), m.hitY, o.col || '#38bdf8', '#ffffff', 12, 360, 'spark');
          QF.Effects.spawnRing(actor.x, m.hitY, o.col || '#38bdf8', 95, 5);
        } else if (t < 0.75) {
          actor.yOffset = -14 * jumpScale * (1 - (t - 0.25) / 0.5);
        } else {
          cancelSkirmish(actor);
          actor.x = actor.homeX;
        }
      } else if (actor.animPhase === 'skirmishWarp') {
        if (t < 0.14) {
          actor.yOffset = 10 * jumpScale * (t / 0.14);
        } else if (t < 0.48) {
          const k = (t - 0.14) / 0.34;
          actor.yOffset = -135 * jumpScale * Math.sin(k * Math.PI * 0.5);
          if (Math.random() < 0.6) actor.ghosts.push({ x: actor.x, y: actor.yOffset, rot: 0, pose: 'skill', alpha: 0.6 });
        } else if (!o.shifted) {
          o.shifted = true;
          if (actor.side === 0) {
            QF.Effects.triggerSceneJump(actor.fighter.glow || '#00e5ff');
            if (!match.isBossRaid && o.targetWorld) shiftStageWorld(o.targetWorld, true);
          }
        } else if (t < 0.96) {
          const k = (t - 0.48) / 0.48;
          actor.yOffset = -135 * jumpScale * Math.cos(k * Math.PI * 0.5);
          actor.pose = 'idle';
        } else {
          QF.Effects.spawnRing(actor.homeX, m.floorY - 6, '#ffffff', 105, 5);
          cancelSkirmish(actor);
          actor.x = actor.homeX;
        }
      } else {
        cancelSkirmish(actor);
      }
    }
  }

  function update(rawDt) {
    if (!match || match.paused) return;
    const { w, h } = QF.Renderer.getSize();
    const stage = QF.STAGES[QF.STATE.settings.stageIndex] || QF.STAGES[0];
    const dt = QF.Effects.update(rawDt, w, h, stage.id);

    for (const actor of match.actors) {
      updateActor(actor, dt);
    }
    if (match.sides) {
      for (const sd of match.sides) {
        if (!sd) continue;
        if (sd.petCheerTimer > 0) sd.petCheerTimer = Math.max(0, sd.petCheerTimer - dt);
        if (sd.petSwoopTimer > 0) sd.petSwoopTimer = Math.max(0, sd.petSwoopTimer - dt);
        if (sd.petActionTimer > 0) {
          sd.petActionTimer = Math.max(0, sd.petActionTimer - dt);
          if (sd.petActionTimer === 0) { sd.petActionKind = ''; sd.petGimmickText = ''; }
        }
      }
    }

    if (match.isBossRaid && match.boss) {
      match.boss.flash = Math.max(0, (match.boss.flash || 0) - dt * 3.8);
      match.boss.hitFlashTimer = Math.max(0, (match.boss.hitFlashTimer || 0) - dt);
      match.boss.recoilTimer = Math.max(0, (match.boss.recoilTimer || 0) - dt);
      match.boss.lungeTimer = Math.max(0, (match.boss.lungeTimer || 0) - dt);
    }

    if (isGuestMode()) {
      if (match.phase !== 'matchOver') {
        const staleMs = guestLastSnapAt ? (performance.now() - guestLastSnapAt) : 0;
        if (QF.Net && QF.Net.isReconnecting && QF.Net.isReconnecting()) {
          if (QF.UI.updateNetSyncBadge) QF.UI.updateNetSyncBadge('reconnecting', 0);
        } else if (staleMs > 1500) {
          if (QF.UI.updateNetSyncBadge) QF.UI.updateNetSyncBadge(staleMs > 4000 ? 'reconnecting' : 'syncing', 0);
          guestStaleReqAcc += rawDt;
          if (guestStaleReqAcc >= 1.2) {
            guestStaleReqAcc = 0;
            QF.Net.sendRelay({ ev: 'req_snap', lastSnapSeq: guestLastSnapSeq });
          }
        } else if (QF.UI.updateNetSyncBadge) {
          QF.UI.updateNetSyncBadge('live', QF.Net && QF.Net.getPingMs ? QF.Net.getPingMs() : 0);
        }
        if (guestPendingAnsQSeq !== -1 && (performance.now() - guestPendingAnsAt) > 1500) {
          guestPendingAnsQSeq = -1;
          document.querySelectorAll('#panel2 .answers button.pending-pick').forEach(b => b.classList.remove('pending-pick'));
          QF.Net.sendRelay({ ev: 'req_snap', lastSnapSeq: guestLastSnapSeq });
        }
      }
      return;
    }

    if (QF.STATE.settings.playMode === 'solo' && !match.isBossRaid && QF.AI && QF.AI.update) {
      QF.AI.update(match, rawDt);
    }

    if (isHostMode()) {
      if (QF.UI.updateNetSyncBadge) {
        if (QF.Net && QF.Net.isReconnecting && QF.Net.isReconnecting()) {
          QF.UI.updateNetSyncBadge('reconnecting', 0);
        } else {
          QF.UI.updateNetSyncBadge('live', QF.Net && QF.Net.getPingMs ? QF.Net.getPingMs() : 0);
        }
      }
      netSyncAcc += rawDt;
      if (netSyncAcc >= 0.15) {
        netSyncAcc = 0;
        broadcastSnapshot(false);
      }
    }

    if (match.phase === 'draft' && match.draftState && match.draftState.active) {
      match.draftState.timer = Math.max(0, match.draftState.timer - rawDt);
      if (QF.UI.updateDraftOverlay) QF.UI.updateDraftOverlay(match.draftState);
      if (match.draftState.timer <= 0) {
        match.draftState.active = false;
        finishPowerDraft();
      }
      return;
    }

    if (match.phase === 'clash' && match.clashState && match.clashState.active) {
      match.clashState.timer = Math.max(0, match.clashState.timer - rawDt);
      if (QF.UI.updateClashTimer) QF.UI.updateClashTimer(match.clashState.timer / match.clashState.maxTimer, match.clashState.timer);
      if (match.clashState.timer <= 0) {
        match.clashState.resolved = true;
        match.clashState.active = false;
        if (QF.UI.resolveClashOverlay) QF.UI.resolveClashOverlay(-1, -1, match.clashState.question.answer);
        clearTimeout(clashResolveHandle);
        clashResolveHandle = setTimeout(() => finishClashResolution(-1), 850);
      }
      return;
    }

    if (match.phase === 'fight') {
      match.roundFightElapsed = (match.roundFightElapsed || 0) + rawDt;
      if (!match.isDrill && !match.isBossRaid && !match.clashTriggeredThisRound && match.roundFightElapsed >= 22 && match.sides[0].hp > 0 && match.sides[1].hp > 0) {
        match.clashTriggeredThisRound = true;
        triggerGoldenClash();
        return;
      }
      if (!match.isDrill && !match.isBossRaid && QF.STATE.settings.arenaEvents !== false && Array.isArray(QF.ARENA_EVENTS) && QF.ARENA_EVENTS.length) {
        if (match.arenaEvent) {
          match.arenaEvent.timer = Math.max(0, match.arenaEvent.timer - rawDt);
          if (QF.UI.syncArenaEvent) QF.UI.syncArenaEvent(match.arenaEvent);
          if (match.arenaEvent.timer <= 0) {
            match.arenaEvent = null;
            if (QF.UI.syncArenaEvent) QF.UI.syncArenaEvent(null);
          }
        } else if (match.eventsTriggered < 2 && match.roundFightElapsed >= match.nextEventAt && match.sides[0].hp > 0 && match.sides[1].hp > 0) {
          const pool = QF.ARENA_EVENTS.filter(ev => ev.id !== match.lastEventId);
          const pick = (pool.length ? pool : QF.ARENA_EVENTS)[Math.floor(Math.random() * (pool.length || QF.ARENA_EVENTS.length))];
          match.arenaEvent = { ...pick, timer: pick.duration, maxTimer: pick.duration };
          match.lastEventId = pick.id;
          match.eventsTriggered++;
          match.nextEventAt = match.roundFightElapsed + 24;
          QF.Audio.skill();
          QF.UI.showBanner(`${pick.icon} ${pick.name}!`, 1350);
          if (QF.UI.syncArenaEvent) QF.UI.syncArenaEvent(match.arenaEvent);
        }
      }
      if (match.isBossRaid && match.boss && match.boss.hp > 0) {
        const b = match.boss;
        const prevTimerSec = Math.ceil(b.attackTimer);
        if (b.stunTimer > 0) {
          const prevStunSec = Math.ceil(b.stunTimer);
          b.stunTimer = Math.max(0, b.stunTimer - rawDt);
          if (Math.ceil(b.stunTimer) !== prevStunSec) QF.UI.updateBattleHUD(match);
        } else {
          const livingIndices = [0, 1].filter(i => (!match.isBossSolo || i === 0) && match.sides[i].hp > 0);
          const allBusyReading = livingIndices.length > 0 && livingIndices.every(i => match.sides[i].feedbackTimer > 0 || match.sides[i].lockout > 0);
          if (!allBusyReading) {
            b.attackTimer = Math.max(0, b.attackTimer - rawDt);
            if (Math.ceil(b.attackTimer) !== prevTimerSec) QF.UI.updateBattleHUD(match);
            if (b.attackTimer <= 0) {
              b.attackTimer = b.attackInterval;
              triggerBossAttack();
              if (!match || match.phase !== 'fight') return;
            }
          }
        }
      }
      if (match.roundTimeMax > 0) {
        match.roundTimeLeft = Math.max(0, match.roundTimeLeft - rawDt);
        QF.UI.updateClock(match.roundTimeLeft, match.roundTimeMax);
        const secLeft = Math.ceil(match.roundTimeLeft);
        if (secLeft >= 1 && secLeft <= 5 && secLeft !== match.lastCountdownSec) {
          match.lastCountdownSec = secLeft;
          if (QF.Audio.countdownTick) QF.Audio.countdownTick(secLeft);
        }
        if (match.roundTimeLeft <= 0) {
          triggerTimeUp();
          return;
        }
      }

      if (!match.pinchTriggered) {
        const lowTime = match.roundTimeMax > 0 && match.roundTimeLeft <= 10;
        const lowHp = match.sides.some(sd => sd.hp > 0 && sd.hp / sd.maxHp <= 0.30);
        if (lowTime || lowHp) {
          match.pinchTriggered = true;
          const anyAwk = match.sides.some(sd => sd.awakenTimer > 0);
          if (!anyAwk && QF.Audio.setMusicMode) QF.Audio.setMusicMode('pinch');
        }
      }

      match.streakEmberAcc = (match.streakEmberAcc || 0) + rawDt;
      if (match.streakEmberAcc >= 0.14) {
        match.streakEmberAcc = 0;
        const m = QF.Renderer.getArenaMetrics();
        for (let i = 0; i < 2; i++) {
          if (match.sides[i].streak >= 3 && QF.Effects.spawnStreakEmber) {
            QF.Effects.spawnStreakEmber(match.actors[i].x, m.floorY - 10, match.sides[i].fighter.color, match.sides[i].fighter.glow);
          }
        }
      }

      // Autonomous Thinking-Time Fight Choreography & Movie Scene Jumps
      match.choreoTimer = (match.choreoTimer !== undefined ? match.choreoTimer : 3.0) - rawDt;
      match.sceneJumpTimer = (match.sceneJumpTimer !== undefined ? match.sceneJumpTimer : 17.5) - rawDt;
      const anyAwakened = match.sides.some(sd => sd.awakenTimer > 0);
      const actorsReady = match.actors[0] && match.actors[0].state === 'idle' &&
        (match.isBossRaid ? (match.boss && match.boss.hp > 0) : (match.actors[1] && match.actors[1].state === 'idle'));
      const aliveOk = match.sides[0].hp > 0 && (match.isBossRaid || match.sides[1].hp > 0);
      if (actorsReady && aliveOk) {
        if (match.sceneJumpTimer <= 0 && !anyAwakened && !match.isBossRaid) {
          match.sceneJumpTimer = 17.0 + Math.random() * 5.0;
          match.choreoTimer = 3.2;
          const nextW = (QF.Stage3D && QF.Stage3D.getNextSceneWorldId) ? QF.Stage3D.getNextSceneWorldId(match.sides[0].fighter.id) : 'jensen';
          runSkirmishMove('warp', nextW);
          emitFX({ k: 'skirmish', kind: 'warp', worldId: nextW });
        } else if (match.choreoTimer <= 0) {
          match.choreoTimer = 3.0 + Math.random() * 1.6;
          const pool = ['clash', 'leap', 'deflect'];
          const kind = pool[Math.floor(Math.random() * pool.length)];
          runSkirmishMove(kind, '');
          emitFX({ k: 'skirmish', kind });
        }
      }

      let buffChanged = false;

      if (match.domainClash && match.domainClash.active) {
        match.domainClash.balance += (match.domainClash.targetBalance - match.domainClash.balance) * Math.min(1, rawDt * 6);
      }

      for (let pi = match.pendingStrikes.length - 1; pi >= 0; pi--) {
        const ps = match.pendingStrikes[pi];
        ps.delay -= rawDt;
        if (ps.delay <= 0) {
          match.pendingStrikes.splice(pi, 1);
          const pm = QF.Renderer.getArenaMetrics();
          if (match.isBossRaid && match.boss && match.boss.hp > 0) {
            dealBossHit(ps.attackerIdx, ps.dmg, 'heavy', 0, { customLabel: 'DLSS ECHO' });
            buffChanged = true;
            if (!match || match.phase !== 'fight') return;
            continue;
          }
          const defIdx = 1 - ps.attackerIdx;
          const atkS = match.sides[ps.attackerIdx];
          const defS = match.sides[defIdx];
          const defA = match.actors[defIdx];
          if (defS.hp > 0) {
            const gDmg = (defS.awakenTimer > 0 && defS.fighter.id === 'churchill') ? Math.max(2, Math.round(ps.dmg * 0.60)) : ps.dmg;
            defS.hp = Math.max(0, defS.hp - gDmg);
            syncActiveToRoster(defS);
            atkS.damageDealt += gDmg;
            QF.Effects.spawnInventionEffect({
              kind: 'gpu_chips',
              fromX: ps.fromX,
              fromY: pm.hitY,
              toX: defA.x,
              toY: pm.hitY,
              color: ps.color,
              accent: ps.accent,
              duration: 0.42,
              hitAt: 0.14
            });
            QF.Effects.spawnPopup(defA.x, pm.popupY, `DLSS ECHO -${gDmg}!`, '#a3e635', 0.95);
            defA.flash = 0.75;
            checkOneMoreThing(defIdx);
            buffChanged = true;
            if (defS.hp <= 0) {
              QF.UI.updateBattleHUD(match);
              handleSideKO(ps.attackerIdx, defIdx);
              return;
            }
          }
        }
      }

      for (let i = 0; i < 2; i++) {
        if (match.isBossSolo && i === 1) continue;
        const s = match.sides[i];
        s.roundElapsed += rawDt;

        // Beethoven Crescendo scaling: +2 DMG every 12s up to +10
        if (s.fighter.id === 'beethoven') {
          const newCresc = Math.min(10, Math.floor(s.roundElapsed / 12) * 2);
          if (newCresc !== s.crescendoBonus) {
            s.crescendoBonus = newCresc;
            buffChanged = true;
            if (QF.UI.showPanelToast) QF.UI.showPanelToast(i, `🎼 CRESCENDO: +${newCresc} DMG!`, '#818cf8');
            if (QF.UI.syncPanelMeta) QF.UI.syncPanelMeta(i, s);
          }
        }

        // Tag-Team bench red-life recovery (+1.5 HP/s)
        if (match.isRelay) {
          if (s.tagCooldown > 0) {
            const prevSec = Math.ceil(s.tagCooldown);
            s.tagCooldown = Math.max(0, s.tagCooldown - rawDt);
            if (Math.ceil(s.tagCooldown) !== prevSec) buffChanged = true;
          }
          s.roster.forEach((slot, rIdx) => {
            if (rIdx !== s.activeIdx && !slot.ko && slot.benchHealBank > 0 && slot.hp < slot.maxHp) {
              const heal = Math.min(rawDt * 1.5, slot.benchHealBank, slot.maxHp - slot.hp);
              slot.hp += heal;
              slot.benchHealBank -= heal;
            }
          });
        }

        if (s.awakenTimer > 0) {
          const prevSec = Math.ceil(s.awakenTimer);
          s.awakenTimer = Math.max(0, s.awakenTimer - rawDt);
          if (Math.ceil(s.awakenTimer) !== prevSec) buffChanged = true;
          if (s.awakenTimer <= 0) {
            match.actors[i].awakened = false;
            buffChanged = true;
            const anyAwk = match.sides.some(sd => sd.awakenTimer > 0);
            if (!anyAwk) {
              if (match.domainClash) match.domainClash.active = false;
              if (QF.Audio.setMusicMode) QF.Audio.setMusicMode(match.pinchTriggered ? 'pinch' : 'battle');
              shiftStageWorld(match.isBossRaid && match.boss ? match.boss.def.id : match.sides[0].fighter.id, true);
            } else {
              if (match.domainClash) match.domainClash.active = false;
              if (QF.Audio.setMusicMode) QF.Audio.setMusicMode('awakened');
              const remainingAwk = match.sides.find(sd => sd.awakenTimer > 0);
              if (remainingAwk) shiftStageWorld(remainingAwk.fighter.id, true);
            }
          }
        }
        if (s.speedBuffTimer > 0) {
          s.speedBuffTimer = Math.max(0, s.speedBuffTimer - rawDt);
          if (s.speedBuffTimer === 0) buffChanged = true;
        }
        if (s.freezeTimer > 0) {
          s.freezeTimer = Math.max(0, s.freezeTimer - rawDt);
          if (s.freezeTimer === 0) buffChanged = true;
        }
        if (s.fogTimer > 0) {
          const prevF = Math.ceil(s.fogTimer);
          s.fogTimer = Math.max(0, s.fogTimer - rawDt);
          if (s.fogTimer === 0 || Math.ceil(s.fogTimer) !== prevF) {
            buffChanged = true;
            if (s.fogTimer === 0 && QF.UI.syncPanelSabotage) QF.UI.syncPanelSabotage(i, s);
          }
        }
        if (s.overclockTimer > 0) {
          const prevO = Math.ceil(s.overclockTimer);
          s.overclockTimer = Math.max(0, s.overclockTimer - rawDt);
          if (s.overclockTimer === 0 || Math.ceil(s.overclockTimer) !== prevO) {
            buffChanged = true;
            if (s.overclockTimer === 0 && QF.UI.syncPanelSabotage) QF.UI.syncPanelSabotage(i, s);
          }
        }

        if (s.hp <= 0) {
          continue;
        }
        if (s.lockout > 0) {
          s.lockout = Math.max(0, s.lockout - rawDt);
          if (s.lockout <= 0) {
            QF.UI.setPanelLock(i, false);
            dealQuestion(i);
          }
        } else if (s.feedbackTimer > 0) {
          s.feedbackTimer = Math.max(0, s.feedbackTimer - rawDt);
          if (s.feedbackTimer <= 0) {
            dealQuestion(i);
          }
        } else if (s.question) {
          const eventFrozen = Boolean(match.arenaEvent && match.arenaEvent.id === 'frozen_clock');
          const isFrozen = s.freezeTimer > 0 || eventFrozen;
          if (!isFrozen) {
            let timerRate = 1.0;
            if (s.fighter.id === 'einstein') timerRate *= 0.75;
            if (s.awakenTimer > 0 && (s.fighter.id === 'luther' || s.fighter.id === 'einstein')) timerRate *= 0.5;
            if (s.overclockTimer > 0) timerRate *= 1.65;
            s.qTimer = Math.max(0, s.qTimer - rawDt * timerRate);
          }
          const qMax = getQMax(s);
          QF.UI.updateQuestionTimer(i, s.qTimer / qMax, isFrozen);
          if (s.qTimer <= 0) {
            handleWrongOrTimeout(i, true);
          }
        }
      }
      if (buffChanged) QF.UI.updateBattleHUD(match);
    }
  }

  function setPaused(val) {
    if (match) match.paused = val;
  }

  function stopMatch() {
    clearTimeout(roundTimerHandle);
    clearTimeout(clashResolveHandle);
    match = null;
    QF.STATE.match = null;
    guestRenderedQSeq = -1;
    guestRenderedFighter = '';
    guestMatchNetId = 0;
    guestLastSnapSeq = -1;
    guestLastSnapAt = 0;
    guestStaleReqAcc = 0;
    guestPendingAnsQSeq = -1;
    guestPendingAnsAt = 0;
    guestPendingDraftCard = '';
    guestResultShown = false;
    if (QF.Audio.setComboHype) QF.Audio.setComboHype(0);
    QF.Effects.clear();
    QF.UI.clearActionPops();
    if (QF.UI.hideDraftOverlay) QF.UI.hideDraftOverlay();
    if (QF.UI.hideClashOverlay) QF.UI.hideClashOverlay();
    if (QF.UI.hideStoryBattleCutin) QF.UI.hideStoryBattleCutin();
    if (QF.UI.syncArenaEvent) QF.UI.syncArenaEvent(null);
  }

  function handleRemoteAction(msg) {
    if (!isHostMode() || !match || !msg) return;
    const p = msg.payload || {};
    const t = msg.actionType;
    if (t === 'answer') {
      const s1 = match.sides && match.sides[1];
      if (p.qSeq && s1 && s1.qSeq && Number(p.qSeq) !== s1.qSeq) {
        broadcastSnapshot(true);
        return;
      }
      submitAnswer(1, Number(p.choiceIdx));
    } else if (t === 'boss_forge') submitBossForge(1, Boolean(p.isCorrect));
    else if (t === 'boss_heal') activateBossHeal(1);
    else if (t === 'skill') activateSkill(1);
    else if (t === 'super') activateSuper(1);
    else if (t === 'awaken') activateAwaken(1);
    else if (t === 'tag') tagSwitch(1, p.slotIdx);
    else if (t === 'bet') toggleBet(1);
    else if (t === 'stance') cycleStance(1);
    else if (t === 'draft') pickPowerCard(1, p.cardId);
    else if (t === 'clash') submitClashAnswer(1, Number(p.choiceIdx));
    broadcastSnapshot(true);
  }

  function handleSyncRequest() {
    if (!isHostMode() || !match) return;
    broadcastSnapshot(true, { includeMissed: match.phase === 'matchOver' });
  }

  function finishGuestResult(winnerIdx, bossVictory) {
    if (!match || guestResultShown) return;
    guestResultShown = true;
    match.phase = 'matchOver';
    const sz = QF.Renderer.getSize();
    if (QF.Effects.spawnConfetti && (winnerIdx >= 0 || bossVictory)) QF.Effects.spawnConfetti(sz.w, sz.h, 72);
    QF.Audio.win();
    QF.UI.clearPanels();
    const guestWon = match.isBossRaid ? Boolean(bossVictory) : (winnerIdx === 1);
    submitMatchLeaderboard(1, guestWon, Boolean(match.isBossRaid && bossVictory));
    QF.UI.showResultScreen(match, winnerIdx);
  }

  function makeGuestSide(ss) {
    const f = QF.FIGHTERS.find(x => x.id === ss.fighterId) || QF.FIGHTERS[0];
    const roster = (ss.roster || []).map(r => {
      const rf = QF.FIGHTERS.find(x => x.id === r.id) || f;
      return { fighter: rf, hp: r.hp, maxHp: r.maxHp, ko: Boolean(r.ko) };
    });
    return {
      side: ss.side,
      name: ss.name,
      roster: roster.length ? roster : [{ fighter: f, hp: ss.hp, maxHp: ss.maxHp, ko: false }],
      activeIdx: ss.activeIdx || 0,
      fighter: f,
      hp: ss.hp,
      maxHp: ss.maxHp,
      wins: ss.wins || 0,
      streak: ss.streak || 0,
      fastStreak: ss.fastStreak || 0,
      hitsLanded: ss.hitsLanded || 0,
      tagsUsed: ss.tagsUsed || 0,
      meter: ss.meter || 0,
      shield: ss.shield || 0,
      powerBuff: ss.powerBuff || 0,
      crescendoBonus: ss.crescendoBonus || 0,
      speedBuffTimer: ss.speedBuffTimer || 0,
      freezeTimer: ss.freezeTimer || 0,
      fogTimer: ss.fogTimer || 0,
      overclockTimer: ss.overclockTimer || 0,
      curseType: ss.curseType || null,
      tagCooldown: ss.tagCooldown || 0,
      betActive: Boolean(ss.betActive),
      wrongStreak: ss.wrongStreak || 0,
      betCooldown: ss.betCooldown || 0,
      betsUsedThisRound: ss.betsUsedThisRound || 0,
      awakenCountersLeft: ss.awakenCountersLeft || 0,
      stance: ss.stance || 'normal',
      powerCards: Array.isArray(ss.powerCards) ? ss.powerCards.slice() : [],
      counterActive: Boolean(ss.counterActive),
      hintReady: Boolean(ss.hintReady),
      awakenMeter: ss.awakenMeter || 0,
      awakenTimer: ss.awakenTimer || 0,
      awakenMax: ss.awakenMax || 14,
      awakenActivations: ss.awakenActivations || 0,
      eliminatedChoices: Array.isArray(ss.eliminatedChoices) ? ss.eliminatedChoices.slice() : [],
      missedQuestions: Array.isArray(ss.missedQuestions) ? ss.missedQuestions.slice() : [],
      masteredIds: [],
      questionLog: {},
      partStats: {},
      rawQuestion: ss.question || null,
      cosmeticAura: ss.cosmeticAura || 'aura_none',
      cosmeticSkin: ss.cosmeticSkin || 'skin_classic',
      cosmeticPet: ss.cosmeticPet || 'pet_none',
      cosmeticFinisher: ss.cosmeticFinisher || 'fin_classic',
      petCheerTimer: 0,
      petSwoopTimer: 0,
      petActionTimer: 0,
      petActionKind: '',
      petGimmickText: '',
      petCharge: ss.petCharge || 0,
      petRewindReady: ss.petRewindReady !== false,
      correctCount: ss.correctCount || 0,
      wrongCount: ss.wrongCount || 0,
      totalAnswered: ss.totalAnswered || 0,
      totalTimeUsed: ss.totalTimeUsed || 0,
      damageDealt: ss.damageDealt || 0,
      maxCombo: ss.maxCombo || 0,
      question: ss.question || null,
      qSeq: ss.qSeq || 0,
      qTimer: ss.qTimer || 15,
      qMax: ss.qMax || 15,
      lockout: ss.lockout || 0,
      feedbackTimer: ss.feedbackTimer || 0
    };
  }

  function startGuestMatch(snap) {
    if (!snap || !Array.isArray(snap.sides) || snap.sides.length < 2) return;
    stopMatch();
    const { w } = QF.Renderer.getSize();
    const s0 = makeGuestSide(snap.sides[0]);
    const s1 = makeGuestSide(snap.sides[1]);
    const gBossDef = snap.boss ? ((QF.BOSSES || []).find(b => b.id === snap.boss.id) || QF.BOSSES[0]) : null;
    match = {
      matchNetId: snap.matchId || 1,
      topicName: snap.topicName || 'ONLINE DUEL',
      round: snap.round || 1,
      teamMode: snap.teamMode || '1v1',
      isRelay: Boolean(snap.isRelay),
      isBossRaid: Boolean(snap.isBossRaid),
      isBossSolo: Boolean(snap.isBossSolo),
      winsRequired: snap.winsRequired || 2,
      maxHp: snap.maxHp || 100,
      qTimeMax: snap.qTimeMax || 15,
      roundTimeMax: snap.roundTimeMax || 60,
      roundTimeLeft: snap.roundTimeLeft || 60,
      phase: snap.phase || 'intro',
      paused: Boolean(snap.paused),
      arenaEvent: snap.arenaEvent || null,
      domainClash: snap.domainClash || { active: false, balance: 0.5, targetBalance: 0.5 },
      boss: (snap.boss && gBossDef) ? {
        def: gBossDef,
        id: gBossDef.id,
        x: w * 0.75,
        yOffset: 0,
        hp: snap.boss.hp,
        maxHp: snap.boss.maxHp,
        phase: snap.boss.phase || 1,
        breakMeter: snap.boss.breakMeter || 0,
        stunTimer: snap.boss.stunTimer || 0,
        attackTimer: snap.boss.attackTimer || 10,
        attackInterval: snap.boss.attackInterval || 10,
        shieldHits: snap.boss.shieldHits || 0,
        flash: 0,
        hitFlashTimer: 0
      } : null,
      draftState: null,
      clashState: null,
      sides: [s0, s1],
      actors: [createActor(0, s0.fighter, w), createActor(1, s1.fighter, w)]
    };
    if (match.isBossRaid) {
      match.actors[0].homeX = w * 0.17;
      match.actors[0].x = w * 0.17;
      match.actors[1].homeX = w * 0.34;
      match.actors[1].x = w * 0.34;
    }
    QF.STATE.match = match;
    guestMatchNetId = match.matchNetId;
    guestLastSnapSeq = -1;
    guestLastSnapAt = performance.now();
    guestResultShown = false;
    QF.UI.initBattleHUD(match);
    QF.UI.clearPanels();
    if (QF.UI.updateNetSyncBadge) QF.UI.updateNetSyncBadge('live', QF.Net && QF.Net.getPingMs ? QF.Net.getPingMs() : 0);
    applyRemoteSnapshot(snap);
  }

  function applyRemoteSnapshot(snap) {
    if (!snap || !Array.isArray(snap.sides) || snap.sides.length < 2) return;
    if (!match || (snap.matchId && guestMatchNetId && snap.matchId !== guestMatchNetId)) {
      startGuestMatch(snap);
      return;
    }
    if (typeof snap.snapSeq === 'number' && snap.snapSeq <= guestLastSnapSeq) {
      return;
    }
    if (typeof snap.snapSeq === 'number') guestLastSnapSeq = snap.snapSeq;
    guestLastSnapAt = performance.now();
    guestStaleReqAcc = 0;
    if (QF.UI.updateNetSyncBadge) QF.UI.updateNetSyncBadge('live', QF.Net && QF.Net.getPingMs ? QF.Net.getPingMs() : 0);
    match.round = snap.round;
    match.roundTimeMax = snap.roundTimeMax;
    match.roundTimeLeft = snap.roundTimeLeft;
    match.phase = snap.phase;
    match.paused = Boolean(snap.paused);
    match.arenaEvent = snap.arenaEvent || null;
    match.domainClash = snap.domainClash || { active: false, balance: 0.5, targetBalance: 0.5 };
    if (snap.boss && match.boss) {
      match.boss.hp = snap.boss.hp;
      match.boss.maxHp = snap.boss.maxHp;
      match.boss.phase = snap.boss.phase;
      match.boss.breakMeter = snap.boss.breakMeter;
      match.boss.stunTimer = snap.boss.stunTimer;
      match.boss.attackTimer = snap.boss.attackTimer;
      match.boss.attackInterval = snap.boss.attackInterval;
      match.boss.shieldHits = snap.boss.shieldHits;
    }

    if (QF.UI.syncArenaEvent) QF.UI.syncArenaEvent(match.arenaEvent);
    QF.UI.updateClock(match.roundTimeLeft, match.roundTimeMax);

    // Self-healing Draft Overlay sync
    if (snap.phase === 'draft' && snap.draft) {
      const mergedPicks = (snap.draft.picks || [null, null]).slice();
      if (!mergedPicks[1] && guestPendingDraftCard) mergedPicks[1] = guestPendingDraftCard;
      if (!match.draftState) {
        match.draftState = {
          active: true,
          title: snap.draft.title || 'POWER DRAFT — PICK 1 UPGRADE!',
          timer: snap.draft.timer,
          maxTimer: snap.draft.maxTimer || 8,
          options: snap.draft.options || [[], []],
          picks: mergedPicks
        };
        QF.UI.clearPanels();
        if (QF.UI.showDraftOverlay) QF.UI.showDraftOverlay(match.draftState, match);
      } else {
        match.draftState.timer = snap.draft.timer;
        match.draftState.maxTimer = snap.draft.maxTimer;
        match.draftState.picks = mergedPicks;
        if (QF.UI.updateDraftOverlay) QF.UI.updateDraftOverlay(match.draftState);
      }
    } else if (match.draftState || document.getElementById('draftOverlay')?.classList.contains('show')) {
      match.draftState = null;
      guestPendingDraftCard = '';
      if (QF.UI.hideDraftOverlay) QF.UI.hideDraftOverlay();
    }

    // Self-healing Golden Clash Overlay sync
    if (snap.phase === 'clash' && snap.clash) {
      if (!match.clashState && snap.clash.question) {
        match.clashState = {
          active: true,
          question: snap.clash.question,
          timer: snap.clash.timer,
          maxTimer: snap.clash.maxTimer || 12,
          busted: (snap.clash.busted || [false, false]).slice(),
          resolved: false
        };
        if (QF.UI.showClashOverlay) QF.UI.showClashOverlay(match.clashState, match);
      } else if (match.clashState) {
        match.clashState.timer = snap.clash.timer;
        match.clashState.maxTimer = snap.clash.maxTimer;
        match.clashState.busted = (snap.clash.busted || [false, false]).slice();
        if (QF.UI.updateClashTimer) QF.UI.updateClashTimer(snap.clash.timer / (snap.clash.maxTimer || 12), snap.clash.timer);
        if (QF.UI.markClashBusted) {
          if (match.clashState.busted[0]) QF.UI.markClashBusted(0);
          if (match.clashState.busted[1]) QF.UI.markClashBusted(1);
        }
      }
    } else if (match.clashState || document.getElementById('clashOverlay')?.classList.contains('show')) {
      match.clashState = null;
      if (QF.UI.hideClashOverlay) QF.UI.hideClashOverlay();
    }

    snap.sides.forEach((rs, idx) => {
      const ms = match.sides[idx];
      const f = QF.FIGHTERS.find(x => x.id === rs.fighterId) || ms.fighter;
      const fighterChanged = ms.fighter.id !== f.id;
      ms.name = rs.name;
      ms.fighter = f;
      ms.activeIdx = rs.activeIdx;
      ms.hp = rs.hp;
      ms.maxHp = rs.maxHp;
      ms.wins = rs.wins;
      ms.streak = rs.streak;
      ms.fastStreak = rs.fastStreak;
      ms.hitsLanded = rs.hitsLanded;
      ms.tagsUsed = rs.tagsUsed;
      ms.meter = rs.meter;
      ms.shield = rs.shield;
      ms.powerBuff = rs.powerBuff;
      ms.crescendoBonus = rs.crescendoBonus;
      ms.speedBuffTimer = rs.speedBuffTimer;
      ms.freezeTimer = rs.freezeTimer;
      ms.fogTimer = rs.fogTimer;
      ms.overclockTimer = rs.overclockTimer;
      ms.curseType = rs.curseType;
      ms.tagCooldown = rs.tagCooldown;
      ms.betActive = rs.betActive;
      ms.wrongStreak = rs.wrongStreak || 0;
      ms.betCooldown = rs.betCooldown || 0;
      ms.betsUsedThisRound = rs.betsUsedThisRound || 0;
      ms.awakenCountersLeft = rs.awakenCountersLeft || 0;
      ms.stance = rs.stance;
      ms.powerCards = rs.powerCards || [];
      ms.counterActive = rs.counterActive;
      ms.hintReady = rs.hintReady;
      ms.awakenMeter = rs.awakenMeter;
      ms.awakenTimer = rs.awakenTimer;
      ms.awakenMax = rs.awakenMax;
      ms.awakenActivations = rs.awakenActivations;
      ms.lockout = rs.lockout;
      ms.feedbackTimer = rs.feedbackTimer;
      ms.qTimer = rs.qTimer;
      ms.qMax = rs.qMax || 15;
      ms.eliminatedChoices = rs.eliminatedChoices || [];
      ms.correctCount = rs.correctCount;
      ms.wrongCount = rs.wrongCount;
      ms.totalAnswered = rs.totalAnswered;
      ms.totalTimeUsed = rs.totalTimeUsed;
      ms.damageDealt = rs.damageDealt;
      ms.maxCombo = rs.maxCombo;
      if (rs.cosmeticAura) ms.cosmeticAura = rs.cosmeticAura;
      if (rs.cosmeticSkin !== undefined) ms.cosmeticSkin = rs.cosmeticSkin;
      if (rs.cosmeticPet) ms.cosmeticPet = rs.cosmeticPet;
      if (typeof rs.petCharge === 'number') ms.petCharge = rs.petCharge;
      if (typeof rs.petRewindReady === 'boolean') ms.petRewindReady = rs.petRewindReady;
      if (rs.cosmeticFinisher) ms.cosmeticFinisher = rs.cosmeticFinisher;
      if (Array.isArray(rs.missedQuestions) && (idx === 1 || rs.missedQuestions.length)) {
        ms.missedQuestions = rs.missedQuestions.slice();
      }
      if (Array.isArray(rs.roster)) {
        ms.roster = rs.roster.map(rr => ({
          fighter: QF.FIGHTERS.find(x => x.id === rr.id) || f,
          hp: rr.hp,
          maxHp: rr.maxHp,
          ko: rr.ko
        }));
      }

      const actor = match.actors[idx];
      if (actor) {
        actor.fighter = f;
        actor.superReady = ms.meter >= 100;
        actor.awakened = ms.awakenTimer > 0;
      }
      if (fighterChanged && QF.UI.syncSideIdentity) {
        QF.UI.syncSideIdentity(match, idx);
      }
      if (idx === 1) {
        ms.qSeq = rs.qSeq || 0;
        ms.bossTask = rs.bossTask || null;
        const p2 = document.getElementById('panel2');
        const domNeedsRender = !p2 || p2.dataset.qseq !== String(ms.qSeq) || (!p2.querySelector('.answers') && !p2.querySelector('.forge-wrap'));
        if (rs.question && (ms.qSeq !== guestRenderedQSeq || f.id !== guestRenderedFighter || domNeedsRender)) {
          ms.question = rs.question;
          guestRenderedQSeq = ms.qSeq;
          guestRenderedFighter = f.id;
          guestPendingAnsQSeq = -1;
          QF.UI.renderQuestionPanel(ms);
          if (p2) p2.dataset.qseq = String(ms.qSeq);
        } else if (!rs.question && snap.phase === 'intro') {
          guestRenderedQSeq = -1;
          guestPendingAnsQSeq = -1;
        } else if (ms.question) {
          QF.UI.applyEliminatedChoices(1, ms.eliminatedChoices);
        }
        const wasLocked = p2?.classList.contains('locked');
        if (ms.lockout > 0 && !wasLocked) QF.UI.setPanelLock(1, true, 'RECOVERING...');
        else if (ms.lockout <= 0 && wasLocked) QF.UI.setPanelLock(1, false);
        const isFrozen = ms.freezeTimer > 0 || Boolean(match.arenaEvent && match.arenaEvent.id === 'frozen_clock');
        QF.UI.updateQuestionTimer(1, ms.qTimer / (ms.qMax || 15), isFrozen);
        if (QF.UI.syncPanelSabotage) QF.UI.syncPanelSabotage(1, ms);
        if (QF.UI.syncPanelMeta) QF.UI.syncPanelMeta(1, ms);
      }
    });

    QF.UI.updateBattleHUD(match);
    if (snap.phase === 'matchOver' && snap.result && !guestResultShown) {
      finishGuestResult(snap.result.winnerIdx, Boolean(snap.result.bossVictory));
    }
  }

  function handleRemoteFX(fx) {
    if (!fx || !fx.k) return;
    if (!match && fx.k !== 'result') return;
    const m = QF.Renderer.getArenaMetrics();
    if (fx.k === 'world') {
      if (QF.Stage3D && QF.Stage3D.setWorld) {
        const lbl = QF.Stage3D.setWorld(fx.worldId);
        if (QF.UI.showStageToast) QF.UI.showStageToast(fx.label || lbl);
      }
    } else if (fx.k === 'answer_fb') {
      if (match.sides[1] && (!fx.qSeq || match.sides[1].qSeq === fx.qSeq)) {
        guestPendingAnsQSeq = -1;
        QF.UI.markAnswerFeedback(1, fx.choiceIdx, fx.correctIdx, Boolean(fx.isCorrect));
        if (QF.UI.pulsePanel) QF.UI.pulsePanel(1, Boolean(fx.isCorrect), false);
        if (fx.isCorrect) {
          if (QF.Audio.correct) QF.Audio.correct((match.sides[1].streak || 0) + 1);
        } else {
          QF.Audio.wrong();
        }
      }
    } else if (fx.k === 'draft_show') {
      match.phase = 'draft';
      guestPendingDraftCard = '';
      match.draftState = { active: true, title: fx.title, timer: fx.maxTimer || 8, maxTimer: fx.maxTimer || 8, options: fx.options, picks: [null, null] };
      QF.UI.clearPanels();
      if (QF.UI.showDraftOverlay) QF.UI.showDraftOverlay(match.draftState, match);
    } else if (fx.k === 'draft_pick' && match.draftState) {
      const mergedPicks = (fx.picks || match.draftState.picks || [null, null]).slice();
      if (!mergedPicks[1] && guestPendingDraftCard) mergedPicks[1] = guestPendingDraftCard;
      match.draftState.picks = mergedPicks;
      if (QF.UI.updateDraftOverlay) QF.UI.updateDraftOverlay(match.draftState);
    } else if (fx.k === 'draft_hide') {
      match.draftState = null;
      guestPendingDraftCard = '';
      if (QF.UI.hideDraftOverlay) QF.UI.hideDraftOverlay();
    } else if (fx.k === 'round_intro') {
      guestRenderedQSeq = -1;
      QF.UI.clearPanels();
      QF.UI.showBanner(fx.banner || `ROUND ${match.round}`, 1100);
      QF.Audio.roundStart();
    } else if (fx.k === 'fight_go') {
      QF.UI.showBanner('FIGHT!', 850);
      if (QF.Audio.fightGo) QF.Audio.fightGo();
    } else if (fx.k === 'attack') {
      const a = match.actors[fx.attackerIdx];
      const d = match.actors[1 - fx.attackerIdx];
      if (!a || !d) return;
      const isBossT = Boolean(match.isBossRaid && match.boss);
      const dir = isBossT ? 1 : (fx.attackerIdx === 0 ? 1 : -1);
      const tx = isBossT ? match.boss.x : d.x;
      const dashX = isBossT ? (match.boss.x - m.w * 0.16) : (d.homeX - dir * (m.w * 0.14));
      const kind = getAttackEffectKind(a.fighter.id, fx.power === 'super');
      if (QF.Audio.fighterAttack) QF.Audio.fighterAttack(a.fighter.id, fx.power === 'super');
      if (fx.quoteText) QF.Effects.spawnQuoteBubble(a.x, m.quoteY, fx.quoteText, a.fighter.glow, fx.attackerIdx);
      if (fx.power === 'super') {
        QF.Audio.superMove();
        QF.UI.showActionPop(fx.attackerIdx, a.fighter, 'super', a.fighter.superName, 'SECRET TECHNIQUE!');
        if (match.sides[fx.attackerIdx]) {
          match.sides[fx.attackerIdx].petSwoopTimer = 0.85;
          match.sides[fx.attackerIdx].petCheerTimer = 1.6;
        }
        a.state = 'super'; a.pose = 'super'; a.animPhase = 'superWindup'; a.animTimer = 0;
        a.animOpts = { dir, onImpact: () => QF.Effects.spawnInventionEffect({ kind, fromX: a.x + dir * 55, fromY: m.hitY, toX: tx, toY: m.hitY, color: a.fighter.color, accent: a.fighter.accent, duration: 0.75, hitAt: 0.30 }) };
      } else {
        if (fx.power === 'heavy' && match.sides[fx.attackerIdx]) {
          match.sides[fx.attackerIdx].petSwoopTimer = 0.55;
          match.sides[fx.attackerIdx].petCheerTimer = Math.max(match.sides[fx.attackerIdx].petCheerTimer || 0, 1.1);
        }
        a.state = 'attack'; a.pose = 'attack'; a.animPhase = 'dash'; a.animTimer = 0;
        a.animOpts = { targetX: dashX, dir, heavy: fx.power === 'heavy', onImpact: () => QF.Effects.spawnInventionEffect({ kind, fromX: a.x + dir * 50, fromY: m.hitY, toX: tx, toY: m.hitY, color: a.fighter.color, accent: a.fighter.accent, duration: 0.48, hitAt: 0.25 }) };
      }
    } else if (fx.k === 'boss_hit' && match.boss) {
      const a = match.actors[fx.attackerIdx];
      if (!a) return;
      const tier = fx.power === 'super' ? 'super' : fx.isCrit ? 'crit' : (fx.power || 'light');
      if (fx.warded) QF.Audio.shieldBlock();
      QF.Audio.hit(tier, { fighterId: a.fighter.id, isCrit: fx.isCrit, shielded: fx.warded, pierced: fx.pierced });
      QF.Effects.triggerHitImpact(match.boss.x, m.hitY, 1, a.fighter, tier, {});
      QF.Effects.spawnPopup(match.boss.x, m.popupY, `-${fx.finalDmg}`, tier === 'super' ? '#ffe04d' : '#fff', tier === 'super' ? 1.25 : 1.0);
      match.boss.flash = 0.95;
      match.boss.hitFlashTimer = 0.25;
      match.boss.recoilTimer = 0.36;
    } else if (fx.k === 'boss_stun' && match.boss) {
      QF.Audio.superMove();
      QF.Effects.cam.shake = 20;
      QF.Effects.spawnRing(match.boss.x, m.hitY, '#fde047', 190, 9);
      QF.Effects.spawnPopup(match.boss.x, m.popupY - 22, '💥 STUNNED! 1.5× DMG!', '#fde047', 1.25);
      QF.UI.showBanner('💥 BOSS STUNNED — 1.5× DMG!', 1200);
    } else if (fx.k === 'boss_phase' && match.boss) {
      if (QF.Audio.domainClash) QF.Audio.domainClash();
      QF.Effects.cam.shake = 18;
      QF.Effects.spawnRing(match.boss.x, m.hitY, match.boss.def.color, 210, 10);
      QF.UI.showBanner(`⚠️ ${match.boss.def.short} PHASE 2 — ENRAGED!`, 1350);
      if (QF.UI.showStoryBattleCutin) QF.UI.showStoryBattleCutin(match.boss.def, null);
    } else if (fx.k === 'boss_atk' && match.boss) {
      const b = match.boss;
      if (fx.quoteText) QF.Effects.spawnQuoteBubble(b.x, m.quoteY, fx.quoteText, b.def.glow, 1);
      b.flash = 0.7;
      b.lungeTimer = 0.48;
      const leadA = match.actors[(fx.targets && fx.targets[0]) || 0];
      QF.Effects.spawnInventionEffect({
        kind: fx.beamKind || 'boss_quake',
        fromX: b.x - 45,
        fromY: m.hitY,
        toX: leadA ? leadA.x : m.w * 0.25,
        toY: m.hitY,
        color: b.def.color,
        accent: b.def.glow,
        duration: 0.62,
        hitAt: 0.28
      });
    } else if (fx.k === 'boss_revive') {
      const a = match.actors[fx.allyIdx];
      if (a) QF.Effects.spawnPopup(a.x, m.popupY - 22, '🤝 CO-OP REVIVE +35 HP!', '#4ade80', 1.05);
      QF.Audio.skill();
      QF.UI.showBanner(`🤝 P${fx.saviorIdx + 1} 3-STREAK REVIVES P${fx.allyIdx + 1}!`, 1250);
    } else if (fx.k === 'hit') {
      const a = match.actors[fx.attackerIdx];
      const d = match.actors[fx.defenderIdx];
      if (!a || !d) return;
      const dir = fx.attackerIdx === 0 ? 1 : -1;
      const tier = fx.power === 'super' ? 'super' : fx.isCrit ? 'crit' : (fx.power || 'light');
      if (fx.shielded) QF.Audio.shieldBlock();
      QF.Audio.hit(tier, { fighterId: a.fighter.id, isCrit: fx.isCrit, shielded: fx.shielded, pierced: fx.pierced });
      QF.Effects.triggerHitImpact(d.x, m.hitY, dir, a.fighter, tier, {});
      QF.Effects.spawnPopup(d.x, m.popupY, `-${fx.finalDmg}`, tier === 'super' ? '#ffe04d' : '#fff', tier === 'super' ? 1.25 : 1.0);
      d.state = 'hit'; d.pose = fx.shielded ? 'guard' : 'hit'; d.flash = 0.9; d.animPhase = 'recoil'; d.animTimer = 0; d.animOpts = { dir, heavy: fx.power !== 'light', isKO: false };
      if (fx.shielded) d.blockTimer = Math.max(d.blockTimer || 0, 0.55);
    } else if (fx.k === 'skill') {
      const a = match.actors[fx.sideIdx];
      if (!a) return;
      QF.Audio.skill();
      a.state = 'skill'; a.pose = 'skill'; a.animTimer = 0; a.animPhase = 'skillHold';
      QF.Effects.spawnRing(a.x, m.hitY, a.fighter.glow, 140, 7);
      QF.UI.showActionPop(fx.sideIdx, a.fighter, 'skill', a.fighter.skillName, a.fighter.skillShort);
    } else if (fx.k === 'awaken') {
      const a = match.actors[fx.sideIdx];
      if (!a) return;
      a.awakened = true; a.transformTimer = 0.95;
      if (QF.Audio.awakenTransform) QF.Audio.awakenTransform(a.fighter.id);
      if (QF.Audio.setMusicMode) QF.Audio.setMusicMode('awakened');
      const aw = a.fighter.awaken || {};
      if (QF.Effects.spawnTransformBurst) QF.Effects.spawnTransformBurst(a.x, m.floorY - m.spriteHeight * 0.14, aw.color || a.fighter.color, aw.glow || a.fighter.glow);
      QF.UI.showActionPop(fx.sideIdx, a.fighter, 'awaken', aw.name || 'AWAKENED', '🔥 AWAKEN OVERDRIVE!');
    } else if (fx.k === 'wrong') {
      const a = match.actors[fx.sideIdx];
      if (a) {
        a.blockTimer = 0.7;
        QF.Effects.spawnPopup(a.x, m.popupY, fx.isTimeout ? 'TIME OUT!' : 'MISS!', '#ff7070', 0.85);
      }
      QF.Audio.wrong();
    } else if (fx.k === 'tag') {
      const a = match.actors[fx.sideIdx];
      const f = QF.FIGHTERS.find(x => x.id === fx.fighterId);
      if (a && f) {
        a.fighter = f;
        a.x = fx.sideIdx === 0 ? -40 : m.w + 40;
        QF.Effects.spawnRing(a.homeX, m.hitY, f.glow, 140, 7);
        QF.UI.showActionPop(fx.sideIdx, f, 'skill', f.short, fx.isForcedKO ? 'KO RELAY SURGE!' : 'TACTICAL TAG-IN!');
      }
      QF.Audio.skill();
    } else if (fx.k === 'clash_show') {
      match.phase = 'clash';
      match.clashState = { active: true, question: fx.question, timer: 12, maxTimer: 12, busted: [false, false], resolved: false };
      if (QF.Audio.domainClash) QF.Audio.domainClash();
      if (QF.UI.showClashOverlay) QF.UI.showClashOverlay(match.clashState, match);
    } else if (fx.k === 'clash_busted') {
      QF.Audio.wrong();
      if (QF.UI.markClashBusted) QF.UI.markClashBusted(fx.sideIdx);
    } else if (fx.k === 'clash_resolve') {
      if (fx.winnerIdx >= 0 && QF.Audio.superMove) QF.Audio.superMove();
      if (QF.UI.resolveClashOverlay) QF.UI.resolveClashOverlay(fx.winnerIdx, fx.choiceIdx, fx.answer);
    } else if (fx.k === 'clash_hide') {
      match.clashState = null;
      if (QF.UI.hideClashOverlay) QF.UI.hideClashOverlay();
    } else if (fx.k === 'ko' || fx.k === 'time_up') {
      const la = match.actors[fx.loserIdx];
      const wa = match.actors[fx.winnerIdx];
      if (la && fx.k === 'ko') {
        la.state = 'ko'; la.pose = 'hit'; la.animPhase = 'koFall'; la.animTimer = 0; la.animOpts = { dir: fx.winnerIdx === 0 ? 1 : -1 };
        QF.Audio.ko();
        QF.Effects.triggerKO(la.x, m.hitY, wa ? wa.fighter.color : '#ffd23f', fx.finisherId || 'fin_classic');
      } else {
        QF.Audio.win();
      }
      if (wa) { wa.state = 'victory'; wa.pose = 'victory'; }
      QF.UI.clearPanels();
      QF.UI.showBanner(fx.banner || (fx.k === 'time_up' ? 'TIME UP!' : 'K.O.!'), 1500, fx.k === 'ko');
    } else if (fx.k === 'pet_gimmick') {
      const s = match.sides[fx.sideIdx];
      const a = match.actors[fx.sideIdx];
      if (s) {
        s.petActionKind = fx.kind || '';
        s.petActionTimer = 1.6;
        s.petCheerTimer = Math.max(s.petCheerTimer || 0, 1.75);
        s.petGimmickText = fx.text || '';
        if (fx.swoopDur > 0) s.petSwoopTimer = Math.max(s.petSwoopTimer || 0, fx.swoopDur);
      }
      if (a && fx.text) {
        const def = (QF.Characters && QF.Characters.getPetDef) ? QF.Characters.getPetDef(fx.petId) : null;
        QF.Effects.spawnPopup(a.x, m.popupY - 34, fx.text, (def && def.color) || '#fde047', 0.96);
      }
    } else if (fx.k === 'boss_heal') {
      const a = match.actors[fx.sideIdx];
      if (a) {
        QF.Effects.spawnRing(a.x, m.hitY, '#4ade80', 155, 8);
        QF.Effects.spawnPopup(a.x, m.popupY - 22, fx.healed > 0 ? `💚 MEDKIT +${fx.healed} HP!` : '💚 GUARD UP!', '#4ade80', 1.0);
        QF.UI.showActionPop(fx.sideIdx, a.fighter, 'skill', 'FIELD MEDKIT', 'HEAL & GUARD!');
      }
      QF.Audio.skill();
    } else if (fx.k === 'skirmish') {
      runSkirmishMove(fx.kind || 'clash', fx.worldId || '');
    } else if (fx.k === 'result') {
      if (fx.snap) applyRemoteSnapshot(fx.snap);
      finishGuestResult(fx.winnerIdx, Boolean(fx.bossVictory));
    }
  }

  return {
    startMatch,
    startExamSprint,
    startGrammarTower,
    startMistakeRetry,
    startCloudRevengeDrill,
    getGrammarRuleHint,
    startGuestMatch,
    applyRemoteSnapshot,
    handleRemoteAction,
    handleRemoteFX,
    handleSyncRequest,
    submitAnswer,
    submitBossForge,
    activateSkill,
    activateBossHeal,
    getBossSkillMeta,
    activateSuper,
    activateAwaken,
    tagSwitch,
    toggleBet,
    cycleStance,
    pickPowerCard,
    submitClashAnswer,
    getPassiveStatus,
    update,
    syncActorPositions: resetPositions,
    setPaused,
    stopMatch,
    getMatch: () => match
  };
})();
