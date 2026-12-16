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

  function getSpriteUrl(fighterId, pose = 'idle', isAwakened = false, skinId = null) {
    const f = (QF.FIGHTERS || []).find(item => item.id === fighterId) || (QF.FIGHTERS || [])[0];
    if (!f || !f.sprites) return 'assets/characters/shakespeare_idle.png';
    const sid = skinId === null ? getEquippedSkinId(f.id) : skinId;
    const sk = getSkinDef(sid);
    if (sk && sk.fighterId === f.id && sk.sprites) {
      if (isAwakened) {
        if (pose === 'idle') return f.sprites.awakened || sk.sprites.idle;
        return sk.sprites[pose] || sk.sprites.attack || sk.sprites.idle;
      }
      return sk.sprites[pose] || sk.sprites.idle;
    }
    if (isAwakened) {
      if (pose === 'idle') return f.sprites.awakened || f.sprites.idle;
      return f.sprites[pose] || f.sprites.awakened || f.sprites.idle;
    }
    return f.sprites[pose] || f.sprites.idle;
  }

  return {
    getSkinDef,
    getEquippedSkinId,
    getSpriteUrl,
    getSvgDataUrl: getSpriteUrl
  };
})();
