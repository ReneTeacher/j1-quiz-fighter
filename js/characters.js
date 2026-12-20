// Anime sprite resolver: loads transparent cel-shaded PNG fighter art per character and pose
window.QF = window.QF || {};

QF.Characters = (() => {
  function getSkinDef(skinId) {
    if (!skinId || skinId === 'skin_classic') return null;
    const items = (QF.PROGRESSION && QF.PROGRESSION.SHOP_ITEMS) || [];
    return items.find(it => it && it.kind === 'skin' && it.id === skinId && it.sprites) || null;
  }

  function getEquippedSkinId(fighterId) {
    const acc = (QF.Net && QF.Net.getAccount && QF.Net.getAccount()) || null;
    if (!acc || !acc.equippedSkins || typeof acc.equippedSkins !== 'object') return '';
    return acc.equippedSkins[fighterId] || '';
  }

  function resolvePoseUrl(sprites, pose, fallbackSprites) {
    const src = sprites || {};
    const base = fallbackSprites || src;
    if (pose === 'guard') return src.guard || base.guard || src.idle || base.idle;
    if (pose === 'super') return src.super || base.super || src.skill || src.attack || base.skill || src.idle || base.idle;
    if (pose === 'victory') return src.victory || base.victory || src.awakened || base.awakened || src.skill || src.idle || base.idle;
    return src[pose] || base[pose] || src.idle || base.idle;
  }

  function getSpriteUrl(fighterId, pose = 'idle', isAwakened = false, skinId = null) {
    const f = (QF.FIGHTERS || []).find(item => item.id === fighterId) || (QF.FIGHTERS || [])[0];
    if (!f || !f.sprites) return 'assets/characters/shakespeare_idle.webp';
    const sid = skinId === null ? getEquippedSkinId(f.id) : skinId;
    const sk = getSkinDef(sid);
    if (sk && sk.fighterId === f.id && sk.sprites) {
      if (isAwakened) {
        if (pose === 'idle') return f.sprites.awakened || sk.sprites.idle;
        return resolvePoseUrl(sk.sprites, pose, f.sprites);
      }
      return resolvePoseUrl(sk.sprites, pose, f.sprites);
    }
    if (isAwakened) {
      if (pose === 'idle') return f.sprites.awakened || f.sprites.idle;
      return resolvePoseUrl(f.sprites, pose, f.sprites) || f.sprites.awakened || f.sprites.idle;
    }
    return resolvePoseUrl(f.sprites, pose, f.sprites);
  }

  function getPetDef(petId) {
    if (!petId || petId === 'pet_none') return null;
    const items = (QF.PROGRESSION && QF.PROGRESSION.SHOP_ITEMS) || [];
    return items.find(it => it && it.kind === 'pet' && it.id === petId && it.sprites) || null;
  }

  function getPetSpriteUrl(petId, pose = 'idle') {
    const p = getPetDef(petId);
    if (!p || !p.sprites) return '';
    return p.sprites[pose] || p.sprites.idle || '';
  }

  // Lightweight WebP previews (~30 KB instead of full-res WebP) for portraits, roster tiles and shop cards.
  // Battle and Home Hub showcase keep the full-resolution WebPs.
  const THUMB_RE = /^assets\/(?:characters\/[a-z0-9_]+_idle|skins\/skin_[a-z0-9_]+_(?:idle|attack|skill))\.(?:png|webp)$/i;
  function getThumbUrl(url) {
    const u = String(url || '');
    const bossM = /^assets\/bosses\/(tense_rex|cleopatra|tesla|equation_hydra|leviathan|davinci|galileo|lord_null)\.(?:png|webp)$/i.exec(u);
    if (bossM) return 'assets/thumbs/boss_' + bossM[1].toLowerCase() + '.webp';
    const minM = /^assets\/bosses\/(minion_[a-z0-9_]+)\.(?:png|webp)$/i.exec(u);
    if (minM) return 'assets/thumbs/' + minM[1].toLowerCase() + '.webp';
    if (!THUMB_RE.test(u)) return u;
    return 'assets/thumbs/' + u.split('/').pop().replace(/\.(?:png|webp)$/i, '.webp');
  }

  // Universal head-to-boot normalization multipliers so tall weapons/banners/hats/props
  // never shrink a fighter's human body compared to the rest of the roster (and poses stay consistent).
  const BODY_SCALE_MAP = {
    joan:        { idle: 1.36, guard: 1.34, hit: 1.34, skill: 1.24, awakened: 1.34, victory: 1.30, attack: 1.00, super: 1.02 },
    stevenhe:    { idle: 1.12, guard: 1.08, hit: 1.06, skill: 1.10, awakened: 1.12, attack: 1.04, super: 1.08, victory: 1.10 },
    zhugeliang:  { idle: 1.08, guard: 1.06, attack: 1.04, skill: 1.08, super: 1.06, hit: 1.04, awakened: 1.10, victory: 1.06 },
    shakespeare: { idle: 1.08, guard: 1.06, attack: 1.04, skill: 1.06, super: 1.06, hit: 1.04, awakened: 1.08, victory: 1.04 },
    beethoven:   { idle: 1.06, guard: 1.04, attack: 1.02, skill: 1.06, super: 1.06, hit: 1.04, awakened: 1.08, victory: 1.04 },
    mrbryan:     { idle: 1.02, guard: 1.06, attack: 1.04, skill: 1.08, super: 1.18, hit: 1.06, awakened: 1.12, victory: 1.04 },
    mulan:       { idle: 1.08, guard: 1.06, attack: 1.06, skill: 1.08, super: 1.06, hit: 1.06, awakened: 1.10, victory: 1.06 },
    curie:       { default: 1.06, awakened: 1.08 },
    lisa:        { default: 1.06, awakened: 1.08 },
    stevejobs:   { default: 1.06, awakened: 1.08 },
    luther:      { default: 1.06, awakened: 1.08 },
    libai:       { default: 1.06, awakened: 1.08 },
    einstein:    { default: 1.07, idle: 1.08, awakened: 1.08 },
    taylor:      { default: 1.04, awakened: 1.06 },
    mrrene:      { idle: 1.02, guard: 1.04, attack: 1.04, skill: 1.04, super: 1.06, hit: 1.04, awakened: 1.06, victory: 1.02 },
    elon:        { default: 1.00, super: 1.10 },
    ishowspeed:  { default: 1.00, attack: 1.04 }
  };

  function getScaleMult(fighterId, pose = 'idle') {
    const entry = BODY_SCALE_MAP[fighterId];
    if (!entry) return 1.0;
    if (entry[pose] !== undefined) return entry[pose];
    return entry.default !== undefined ? entry.default : 1.0;
  }

  return {
    getSkinDef,
    getEquippedSkinId,
    getSpriteUrl,
    getScaleMult,
    getPetDef,
    getPetSpriteUrl,
    getThumbUrl,
    getSvgDataUrl: getSpriteUrl
  };
})();
