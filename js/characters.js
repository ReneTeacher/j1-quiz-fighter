// Anime sprite resolver: loads transparent cel-shaded PNG fighter art per character and pose
window.QF = window.QF || {};

QF.Characters = (() => {
  function getSpriteUrl(fighterId, pose = 'idle', isAwakened = false) {
    const f = (QF.FIGHTERS || []).find(item => item.id === fighterId) || (QF.FIGHTERS || [])[0];
    if (!f || !f.sprites) return 'assets/characters/shakespeare_idle.png';
    if (isAwakened) {
      if (pose === 'idle') return f.sprites.awakened || f.sprites.idle;
      return f.sprites[pose] || f.sprites.awakened || f.sprites.idle;
    }
    return f.sprites[pose] || f.sprites.idle;
  }

  return {
    getSpriteUrl,
    getSvgDataUrl: getSpriteUrl
  };
})();
