// Cinematic 2.5D HD Painted World Director (Zero low-poly WebGL, 100% OFFLINE_SAFE)
window.QF = window.QF || {};

QF.Stage3D = (() => {
  const WORLDS = {
    elon:           { label: 'MARS ORBITAL LAUNCHPAD',         img: 'assets/worlds/world_elon.webp',           ambient: 'embers',    rim: '#38bdf8', glow: 'rgba(249, 115, 22, 0.16)' },
    mrbeast:        { label: '$1,000,000 CHALLENGE DOME',      img: 'assets/worlds/world_mrbeast.webp',        ambient: 'sparks',    rim: '#fde047', glow: 'rgba(250, 204, 21, 0.16)' },
    ishowspeed:     { label: 'WORLD CUP HYPER STADIUM',        img: 'assets/worlds/world_ishowspeed.webp',     ambient: 'sparks',    rim: '#ef4444', glow: 'rgba(239, 68, 68, 0.16)' },
    shakespeare:    { label: 'GLOBE THEATRE ROYAL STAGE',      img: 'assets/worlds/world_shakespeare.webp',    ambient: 'embers',    rim: '#fbbf24', glow: 'rgba(245, 158, 11, 0.14)' },
    taylor:         { label: 'ERAS WORLD TOUR ARENA',          img: 'assets/worlds/world_taylor.webp',         ambient: 'petals',    rim: '#f472b6', glow: 'rgba(236, 72, 153, 0.16)' },
    jensen:         { label: 'SILICON GPU SUPERCORE',          img: 'assets/worlds/world_jensen.webp',         ambient: 'sparks',    rim: '#84cc16', glow: 'rgba(132, 204, 22, 0.15)' },
    libai:          { label: 'MISTY TANG MOONLIT PEAKS',       img: 'assets/worlds/world_libai.webp',          ambient: 'stars',     rim: '#7dd3fc', glow: 'rgba(56, 189, 248, 0.14)' },
    luther:         { label: 'GOTHIC PRINTING CATHEDRAL',      img: 'assets/worlds/world_luther.webp',         ambient: 'embers',    rim: '#fde047', glow: 'rgba(251, 191, 36, 0.14)' },
    churchill:      { label: 'WESTMINSTER WAR ROOM',           img: 'assets/worlds/world_churchill.webp',      ambient: 'rain',      rim: '#f59e0b', glow: 'rgba(245, 158, 11, 0.13)' },
    einstein:       { label: 'SPACETIME RELATIVITY COSMOS',    img: 'assets/worlds/world_einstein.webp',       ambient: 'stars',     rim: '#c084fc', glow: 'rgba(168, 85, 247, 0.16)' },
    brucelee:       { label: 'DRAGON PAGODA DOJO',             img: 'assets/worlds/world_brucelee.webp',       ambient: 'petals',    rim: '#fb923c', glow: 'rgba(249, 115, 22, 0.16)' },
    beethoven:      { label: 'VIENNESE SYMPHONY HALL',         img: 'assets/worlds/world_beethoven.webp',      ambient: 'embers',    rim: '#fde047', glow: 'rgba(234, 179, 8, 0.15)' },
    stevejobs:      { label: 'INFINITE KEYNOTE AUDITORIUM',    img: 'assets/worlds/world_stevejobs.webp',      ambient: 'sparks',    rim: '#38bdf8', glow: 'rgba(14, 165, 233, 0.15)' },
    zhugeliang:     { label: 'RED CLIFFS STRATEGIST PAVILION', img: 'assets/worlds/world_zhugeliang.webp',     ambient: 'leaves',    rim: '#34d399', glow: 'rgba(16, 185, 129, 0.14)' },
    stevenhe:       { label: 'EMOTIONAL DAMAGE DOJO',          img: 'assets/worlds/world_stevenhe.webp',       ambient: 'leaves',    rim: '#ef4444', glow: 'rgba(239, 68, 68, 0.15)' },
    mrrene:         { label: 'HALL OF DISCIPLINE & SYMPHONY',  img: 'assets/worlds/world_mrrene.webp',         ambient: 'sparks',    rim: '#38bdf8', glow: 'rgba(56, 189, 248, 0.24)' },
    mrbryan:        { label: 'DREAMY WAND & NEN SANCTUARY',    img: 'assets/worlds/world_mrbryan.webp',        ambient: 'petals',    rim: '#f472b6', glow: 'rgba(236, 72, 153, 0.24)' },
    mulan:          { label: 'GREAT WALL BLOSSOM WATCHTOWER',  img: 'assets/worlds/world_mulan.webp',          ambient: 'petals',    rim: '#fb7185', glow: 'rgba(225, 29, 72, 0.20)' },
    joan:           { label: 'GOTHIC CATHEDRAL COURTYARD',     img: 'assets/worlds/world_joan.webp',           ambient: 'stars',     rim: '#fde047', glow: 'rgba(59, 130, 246, 0.20)' },
    curie:          { label: 'LUMINOUS PARISIAN PHYSICS LAB',  img: 'assets/worlds/world_curie.webp',          ambient: 'sparks',    rim: '#22d3ee', glow: 'rgba(6, 182, 212, 0.22)' },
    lisa:           { label: 'NEON PINK WORLD TOUR STADIUM',   img: 'assets/worlds/world_lisa.webp',           ambient: 'sparks',    rim: '#f472b6', glow: 'rgba(236, 72, 153, 0.22)' },
    tense_rex:      { label: 'JURASSIC CLOCKWORK VOLCANO',     img: 'assets/worlds/world_tense_rex.webp',      ambient: 'embers',    rim: '#f97316', glow: 'rgba(239, 68, 68, 0.18)' },
    cleopatra:      { label: 'PYRAMIDS OF GIZA & NILE TEMPLE', img: 'assets/worlds/world_cleopatra.webp',      ambient: 'stars',     rim: '#facc15', glow: 'rgba(250, 204, 21, 0.16)' },
    tesla:          { label: 'WARDENCLYFFE LIGHTNING TOWER',   img: 'assets/worlds/world_tesla.webp',          ambient: 'lightning', rim: '#38bdf8', glow: 'rgba(56, 189, 248, 0.18)' },
    equation_hydra: { label: 'HYPER-GEOMETRY VOID',            img: 'assets/worlds/world_equation_hydra.webp', ambient: 'sparks',    rim: '#10b981', glow: 'rgba(16, 185, 129, 0.17)' },
    leviathan:      { label: 'SUNKEN ATLANTIS TRENCH',         img: 'assets/worlds/world_leviathan.webp',      ambient: 'rain',      rim: '#0ea5e9', glow: 'rgba(14, 165, 233, 0.20)' },
    davinci:        { label: 'RENAISSANCE SKY WORKSHOP',       img: 'assets/worlds/world_davinci.webp',        ambient: 'embers',    rim: '#f59e0b', glow: 'rgba(245, 158, 11, 0.20)' },
    galileo:        { label: 'CELESTIAL ECLIPSE OBSERVATORY',  img: 'assets/worlds/world_galileo.webp',        ambient: 'stars',     rim: '#eab308', glow: 'rgba(234, 179, 8, 0.20)' },
    lord_null:      { label: 'CITADEL OF BLANK PAGES',         img: 'assets/worlds/world_lord_null.webp',      ambient: 'sparks',    rim: '#f43f5e', glow: 'rgba(244, 63, 94, 0.22)' }
  };

  const MOVIE_WORLDS = ['elon', 'brucelee', 'jensen', 'shakespeare', 'einstein', 'beethoven', 'stevejobs', 'zhugeliang', 'taylor', 'mrbeast', 'ishowspeed', 'mulan', 'joan', 'curie', 'lisa', 'cleopatra', 'tesla'];

  // Start on the first Home Hub hero so boot only downloads one painted world.
  const DEFAULT_WORLD = (Array.isArray(QF.FIGHTERS) && QF.FIGHTERS[0] && WORLDS[QF.FIGHTERS[0].id]) ? QF.FIGHTERS[0].id : 'elon';
  let currentWorldId = DEFAULT_WORLD;
  let prevWorldId = DEFAULT_WORLD;
  let blendT = 1.0;
  let camYawTarget = 0;
  let camYaw = 0;
  let camPunch = 0;
  let camShake = 0;

  function init(canvasEl) {
    if (canvasEl) {
      try {
        canvasEl.style.display = 'none';
      } catch (_) {}
    }
    return false;
  }

  function resize() {}

  function setWorld(worldId) {
    const nextId = WORLDS[worldId] ? worldId : 'elon';
    if (nextId !== currentWorldId) {
      prevWorldId = currentWorldId;
      currentWorldId = nextId;
      blendT = 0.0;
    }
    return WORLDS[nextId].label;
  }

  function getWorldLabel(worldId) {
    const w = WORLDS[worldId];
    return w ? w.label : 'STORM ARENA';
  }

  function getNextSceneWorldId(excludeId) {
    const pool = MOVIE_WORLDS.filter(id => WORLDS[id] && id !== excludeId && id !== currentWorldId);
    if (!pool.length) return 'elon';
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function setChoreographyCamera(yawVal, punchImpulse = 0) {
    camYawTarget = Math.max(-3.2, Math.min(3.2, Number(yawVal) || 0));
    if (punchImpulse > 0) camPunch = Math.min(0.85, camPunch + punchImpulse);
  }

  function triggerCameraPunch(kind) {
    if (kind === 'super' || kind === 'awaken') {
      camPunch = Math.min(1.0, camPunch + 0.85);
      camShake = Math.min(1.0, camShake + 0.65);
      camYawTarget = (Math.random() - 0.5) * 2.2;
    } else if (kind === 'boss') {
      camPunch = Math.min(1.0, camPunch + 0.65);
      camShake = Math.min(1.0, camShake + 0.55);
    } else {
      camPunch = Math.min(0.6, camPunch + 0.25);
      camShake = Math.min(0.45, camShake + 0.18);
    }
  }

  function render(t, rawDt) {
    const dt = Math.min(0.05, Math.max(0.001, rawDt || 0.016));
    blendT = Math.min(1.0, blendT + dt * 1.55);
    camPunch = Math.max(0, camPunch - dt * 2.6);
    camShake = Math.max(0, camShake - dt * 3.0);
    camYaw += (camYawTarget - camYaw) * Math.min(1, dt * 4.0);
    camYawTarget *= Math.pow(0.18, dt);
  }

  function getWorldState() {
    const cur = WORLDS[currentWorldId] || WORLDS.elon;
    const prev = WORLDS[prevWorldId] || cur;
    return {
      currentId: currentWorldId,
      prevId: prevWorldId,
      blendT: blendT * blendT * (3 - 2 * blendT),
      label: cur.label,
      img: cur.img,
      prevImg: prev.img,
      ambient: cur.ambient,
      rim: cur.rim,
      glow: cur.glow,
      camYaw,
      camPunch,
      camShake
    };
  }

  function getAllWorldUrls() {
    return Object.values(WORLDS).map(w => w.img);
  }

  return {
    init,
    isReady: () => false,
    resize,
    setWorld,
    getCurrentWorld: () => currentWorldId,
    getWorldLabel,
    getNextSceneWorldId,
    setChoreographyCamera,
    triggerCameraPunch,
    getWorldState,
    getAllWorldUrls,
    render
  };
})();
