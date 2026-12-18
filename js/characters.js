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

  return {
    getSkinDef,
    getEquippedSkinId,
    getSpriteUrl,
    getPetDef,
    getPetSpriteUrl,
    getThumbUrl,
    getSvgDataUrl: getSpriteUrl
  };
})();
