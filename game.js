/* =====================================================================
   ÆTHER — Les Fils Brisés   (v2)
   Action-puzzle 2D. Mécanique signature : l'ÉCHO.
   Maintiens [E] pour enregistrer tes actions ; au relâcher un fantôme
   les rejoue en boucle. Il appuie sur les dalles, sert de plateforme,
   sert de leurre contre les boss.

   NOUVEAU dans cette version :
   - Échos MIROIR (reflet) et LENT (relecture ralentie)  -> touches 1/2/3
   - Combat de BOSS (les échos servent de leurres)
   - Énigme INTER-ÉPOQUES passé/présent  -> touche T
   - Sélection des Actes + sauvegarde de la progression (localStorage)
   ===================================================================== */
(function () {
  "use strict";

  // ----------------------- Constantes monde -----------------------
  const TILE = 40;
  const COLS = 24, ROWS = 14;
  const W = COLS * TILE;   // 960
  const H = ROWS * TILE;   // 560
  const PW = 24, PH = 34;

  const SPEED = 260;
  const GRAV = 2000;
  const JUMP = 645;        // apex ≈ 104px
  const VMAX = 1400;
  const STEP = 1 / 120;
  const MAXREC = 600;      // 5 s
  const MAXECHO = 3;
  const BOSS_SPEED = 150;

  const FLOOR_TOP = (ROWS - 1) * TILE; // 520

  // métadonnées des capacités d'écho
  const ABIL = {
    normal: { label: "Normal", color: null },           // color = palette.echo
    mirror: { label: "Miroir", color: "#7af0ff" },
    slow:   { label: "Lent",   color: "#ffd36b" },
  };

  // ----------------------- Niveaux / Actes -----------------------
  // Légende : # mur  D porte  _ dalle  ^ piques  X portail  P départ
  //           B boss  S graine(passé)  G pousse(présent, solide si "grown")
  const LEVELS = [
    { // 0
      name: "Acte I", era: "La Graine — Âge d'Or", kind: "platform",
      abilities: ["normal"],
      hint: "Flèches / A-D pour bouger • Espace / W pour sauter • Atteins le portail lumineux.",
      pal: { skyTop: "#15514f", skyBottom: "#2c8f6c", tile: "#c39a3f", tileTop: "#e6c46b", accent: "#ffd873", echo: "#ffe9a6", particle: "#ffe9a6" },
      map: [
        "........................",
        "........................",
        "........................",
        "........................",
        "..................X.....",
        ".................####...",
        "........................",
        ".............###........",
        "........................",
        ".........###............",
        "........................",
        "....###.................",
        ".P......................",
        "########################",
      ],
    },
    { // 1
      name: "Acte II", era: "La Fêlure — La Chute", kind: "platform",
      abilities: ["normal"],
      hint: "Monte sur la dalle et MAINTIENS [E] sans bouger : l'écho immobile garde la dalle enfoncée, la porte s'ouvre.",
      pal: { skyTop: "#3a1c4a", skyBottom: "#a83a2c", tile: "#7a4636", tileTop: "#a9614a", accent: "#ff8a4a", echo: "#ffb486", particle: "#ff8a4a" },
      map: [
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "............D...........",
        "............D...........",
        "............D...........",
        "............D...........",
        "............D...........",
        ".P...._.....D.......X...",
        "########################",
      ],
    },
    { // 2
      name: "Acte III", era: "Les Cendres — Le Monde Mort", kind: "platform",
      abilities: ["normal"],
      hint: "Deux dalles à maintenir EN MÊME TEMPS : tisse DEUX échos immobiles, un sur chaque dalle. (C = effacer)",
      pal: { skyTop: "#202a33", skyBottom: "#46535e", tile: "#525c66", tileTop: "#6e7a85", accent: "#9fd8e6", echo: "#bfeaf3", particle: "#9fd8e6" },
      map: [
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "..............D.........",
        "..............D.........",
        "..............D.........",
        "..............D.........",
        "..............D.........",
        ".P.._...._....D.....X...",
        "########################",
      ],
    },
    { // 3
      name: "Acte IV", era: "Les Cendres — L'Ascension", kind: "platform",
      abilities: ["normal"],
      hint: "Le portail est trop haut. Tisse un écho immobile au sol, recule, puis SAUTE sur sa tête pour rebondir plus haut.",
      pal: { skyTop: "#1b2a30", skyBottom: "#34505a", tile: "#436069", tileTop: "#5d818c", accent: "#7fe6c8", echo: "#aef3df", particle: "#7fe6c8" },
      map: [
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "................X.......",
        "..............#####.....",
        "........................",
        ".P......................",
        "########################",
      ],
    },
    { // 4 — MIROIR
      name: "Acte V", era: "Le Reflet — La Salle des Glaces", kind: "platform",
      abilities: ["normal", "mirror"],
      mirrorAxis: 340,
      hint: "Va contre le mur central pour te poser sur ta dalle. Tisse un écho NORMAL (1), puis un écho MIROIR (2) : son reflet pressera la dalle inaccessible de l'autre côté. Les deux dalles ouvrent la porte.",
      pal: { skyTop: "#102a3a", skyBottom: "#1f5a6e", tile: "#2e6e7e", tileTop: "#56a3b3", accent: "#66f0ff", echo: "#aef6ff", particle: "#66f0ff" },
      map: [
        "..........#.............",
        "..........#.............",
        "..........#.............",
        "..........#.............",
        "..........#.............",
        "..........#.............",
        "..........#.....D.......",
        "..........#.....D.......",
        "..........#.....D.......",
        "..........#.....D.......",
        "..........#.....D.......",
        "..........#.....D.......",
        "....._....#_.P..D...X...",
        "########################",
      ],
    },
    { // 5 — INTER-ÉPOQUES
      name: "Acte VI", era: "Les Deux Âges — Le Fil du Temps", kind: "timeshift",
      abilities: ["normal"],
      hint: "Touche [T] pour voyager entre PASSÉ et PRÉSENT. Réveille les deux graines dans le passé : au présent, les pousses auront grandi en escalier vers le portail.",
      palPast: { skyTop: "#1f5520", skyBottom: "#3f8f3a", tile: "#6a7a3a", tileTop: "#9fbf5a", accent: "#ffe06b", echo: "#e6ffae", particle: "#d8ffa0" },
      palPresent: { skyTop: "#2b2b33", skyBottom: "#50525a", tile: "#55585f", tileTop: "#797d86", accent: "#9fd8e6", echo: "#cfeaf2", particle: "#9fd8e6" },
      past: [
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        ".P..S..........S........",
        "########################",
      ],
      present: [
        "........................",
        "........................",
        "........................",
        "........................",
        "................X.......",
        "...............GGG......",
        "........................",
        "............GG..........",
        "........................",
        "........GG..............",
        "........................",
        "....GG..................",
        ".P......................",
        "########################",
      ],
    },
    { // 6 — BOSS 1 (Gardien : poursuite + leurre)
      name: "Acte VII", era: "La Fracture — Le Gardien Brisé", kind: "boss", bossType: "guardian",
      abilities: ["normal", "slow"],
      hint: "Le Gardien fonce sur la présence la plus proche. Tisse un écho-LEURRE (au loin) pour l'attirer : pendant qu'il chasse l'écho, son cœur s'ouvre — touche-le ! 3 coups. (touche brillante = vulnérable)",
      pal: { skyTop: "#200818", skyBottom: "#5a1030", tile: "#5a2540", tileTop: "#8a3a60", accent: "#ff4d6d", echo: "#ff9db0", particle: "#ff4d6d" },
      map: [
        "........................",
        "........................",
        "........................",
        "........................",
        "............B...........",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "......#.........#.......",
        ".P....#.........#..X....",
        "########################",
      ],
    },
    { // 7 — FINALE
      name: "Acte VIII", era: "Le Dernier Fil — Hors du temps", kind: "platform",
      abilities: ["normal", "mirror", "slow"],
      mirrorAxis: 480,
      hint: "Tout converge : un écho sur la dalle ouvre la porte, franchis les piques, puis un écho-tremplin t'élève vers le portail. (Toutes les capacités 1/2/3 sont là — expérimente !)",
      pal: { skyTop: "#160c3a", skyBottom: "#3a1060", tile: "#553a8a", tileTop: "#7b5cc0", accent: "#c08bff", echo: "#9af0ff", particle: "#c08bff" },
      map: [
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "..........D.............",
        "..........D.............",
        "..........D......X......",
        "..........D....#####....",
        "..........D.............",
        ".P.._.....D..^^.........",
        "########################",
      ],
    },
    { // 8 — BOSS 2 (Écho Premier : projectiles + fenêtre d'ouverture)
      name: "Acte IX", era: "L'Écho Premier — La Source", kind: "boss", bossType: "weaver",
      abilities: ["normal"],
      hint: "L'Écho Premier tisse la lumière en éclats. Esquive (un écho immobile sert de BOUCLIER), et quand il descend et s'ouvre (doré), saute le frapper. 4 coups.",
      pal: { skyTop: "#0c1430", skyBottom: "#102a5a", tile: "#243a6e", tileTop: "#3f5fa0", accent: "#7ad0ff", echo: "#bfeaff", particle: "#7ad0ff" },
      map: [
        "........................",
        "........................",
        "........................",
        "............B...........",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        "........................",
        ".....#..........#.......",
        ".P...#..........#...X...",
        "########################",
      ],
    },
  ];

  // ----------------------- Cinématiques (narration entre les Actes) -----------------------
  const CINE = {
    0: ["Au commencement, le Temps était une corde tendue entre les étoiles.",
        "Les Tisseurs la gardaient, nouant le passé au présent.",
        "Puis la corde se mit à s'effilocher. Tu es le dernier.",
        "Apprends à tisser tes échos."],
    1: ["La première fêlure courut dans le ciel d'Aethelgard.",
        "Les heures se mirent à fuir comme le sable entre les doigts.",
        "Une porte se referme. Seul un autre toi peut la retenir."],
    2: ["Tu avances dans un monde déjà mort,",
        "cendre d'un futur qui n'aurait jamais dû être.",
        "Deux verrous. Deux fantômes. Avance."],
    3: ["Là où le Temps s'est brisé, il n'y a plus d'escaliers.",
        "Pour t'élever, il te faudra grimper sur tes propres pas."],
    4: ["La Salle des Glaces te renvoie mille toi-mêmes.",
        "L'un d'eux peut atteindre ce que tu ne peux pas.",
        "Apprends à faire confiance à ton reflet."],
    5: ["Ici, hier et aujourd'hui se touchent du bout des doigts.",
        "Plante une graine dans le passé,",
        "et récolte un chemin dans le présent."],
    6: ["Au cœur de la Fracture veille le Gardien Brisé,",
        "geôlier du Temps effondré.",
        "Il ne voit que ce qui bouge. Donne-lui une ombre à poursuivre."],
    7: ["Le dernier fil pend au-dessus du vide.",
        "À son extrémité, une lueur ancienne t'attend.",
        "Tout ce que tu as appris, il te le faudra."],
    8: ["Le voici : l'Écho Premier, le tout premier Tisseur —",
        "celui qui voulut figer le Temps pour ne jamais rien perdre.",
        "Il tisse la lumière en armes. Abrite-toi, et frappe quand il s'ouvre."],
  };
  const ENDING = {
    title: "Le Temps recousu", sub: "— Fin —", accent: "#c08bff",
    lines: ["L'Écho Premier s'éteint dans un dernier éclat.",
            "Fil à fil, la corde du Temps se renoue.",
            "Aethelgard respire à nouveau.",
            "Tu n'es plus le dernier Tisseur : tu es le premier d'un monde recousu."],
  };

  // ----------------------- État global -----------------------
  let canvas, ctx;
  let state = "title";        // title | select | playing | levelComplete | win
  let levelIndex = 0;
  let cur = LEVELS[0];
  let kind = "platform";

  let solidTiles = [], doors = [], plates = [], spikes = [], exit = null;
  let spawn = { x: 40, y: 40 };
  const player = { x: 40, y: 40, w: PW, h: PH, vx: 0, vy: 0, onGround: false, face: 1, invuln: 0 };

  let echoes = [];
  let recording = false;
  let recFrames = [];
  let selAbility = 0;          // index dans cur.abilities
  let mirrorAxis = W / 2;

  let doorsOpen = false, prevDoorsOpen = false;
  let flash = 0, flashHit = 0;
  let gameTime = 0;

  // timeshift
  let era = "past";
  let pastData = null, presentData = null, seeds = [];
  let grown = false;

  // boss
  let boss = null, bossDead = false, exitActive = true;
  let projectiles = [];

  // cinématiques
  let cineData = null, cineNext = "play", cineTime = 0, pendingLevel = 0;

  // sélection / sauvegarde
  let unlocked = 0;
  let selectIndex = 0;

  const keys = {};
  const pressedOnce = {};

  const dust = [];
  for (let i = 0; i < 60; i++) {
    dust.push({ x: Math.random() * W, y: Math.random() * H, r: 0.5 + Math.random() * 2, spd: 5 + Math.random() * 18, ph: Math.random() * Math.PI * 2 });
  }

  // ----------------------- Sauvegarde -----------------------
  function loadProgress() {
    try { const v = parseInt(localStorage.getItem("aether_unlocked"), 10); return isNaN(v) ? 0 : Math.max(0, Math.min(LEVELS.length - 1, v)); }
    catch (e) { return 0; }
  }
  function saveProgress() { try { localStorage.setItem("aether_unlocked", String(unlocked)); } catch (e) {} }
  function unlock(i) { if (i > unlocked) { unlocked = i; saveProgress(); } }

  // ----------------------- Audio -----------------------
  const audio = { ctx: null, muted: false, master: null };
  function initAudio() {
    if (audio.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.22;
    audio.master.connect(audio.ctx.destination);
  }
  function tone(freq, dur, type, vol, when) {
    if (!audio.ctx || audio.muted) return;
    type = type || "sine"; vol = vol == null ? 1 : vol; when = when || 0;
    const t0 = audio.ctx.currentTime + when;
    const o = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    o.connect(g); g.connect(audio.master);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function sfx(name) {
    if (!audio.ctx || audio.muted) return;
    switch (name) {
      case "jump": tone(440, 0.12, "square", 0.4); tone(660, 0.10, "square", 0.25, 0.02); break;
      case "echoSpawn": tone(523, 0.18, "sine", 0.45); tone(784, 0.24, "sine", 0.35, 0.05); tone(1046, 0.30, "triangle", 0.22, 0.10); break;
      case "door": tone(196, 0.40, "sawtooth", 0.25); tone(392, 0.50, "sine", 0.28, 0.05); tone(587, 0.50, "sine", 0.22, 0.12); break;
      case "death": tone(170, 0.28, "sawtooth", 0.45); tone(80, 0.40, "sawtooth", 0.35, 0.05); break;
      case "complete": [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.30, "triangle", 0.38, i * 0.10)); break;
      case "win": [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.55, "triangle", 0.40, i * 0.14)); break;
      case "hit": tone(880, 0.10, "square", 0.4); tone(1320, 0.18, "triangle", 0.3, 0.03); break;
      case "shift": tone(330, 0.25, "sine", 0.35); tone(495, 0.30, "triangle", 0.28, 0.06); break;
      case "grow": tone(294, 0.30, "triangle", 0.35); tone(440, 0.35, "sine", 0.3, 0.06); tone(660, 0.4, "sine", 0.25, 0.12); break;
      case "select": tone(660, 0.07, "square", 0.3); break;
      case "deny": tone(160, 0.18, "sawtooth", 0.35); break;
    }
  }

  // ----------------------- Parsing de carte -----------------------
  function parseMap(map) {
    const d = { solid: [], doors: [], plates: [], spikes: [], grow: [], seeds: [], exit: null, spawn: { x: 40, y: 40 }, boss: null };
    for (let r = 0; r < map.length; r++) {
      const row = map[r];
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        const x = c * TILE, y = r * TILE;
        if (ch === "#") d.solid.push({ x, y, w: TILE, h: TILE });
        else if (ch === "D") d.doors.push({ x, y, w: TILE, h: TILE });
        else if (ch === "_") d.plates.push({ x: x + 2, y: y, w: TILE - 4, h: TILE, tx: x, ty: y, on: false });
        else if (ch === "^") d.spikes.push({ x: x + 4, y: y + 14, w: TILE - 8, h: TILE - 14, tx: x, ty: y });
        else if (ch === "G") d.grow.push({ x, y, w: TILE, h: TILE });
        else if (ch === "S") d.seeds.push({ x: x + 2, y: y, w: TILE - 4, h: TILE, tx: x, ty: y, latched: false });
        else if (ch === "X") d.exit = { x: x + 6, y: y + 2, w: TILE - 12, h: TILE - 4, cx: x + TILE / 2, cy: y + TILE / 2 };
        else if (ch === "P") d.spawn = { x: x + (TILE - PW) / 2, y: y + (TILE - PH) };
        else if (ch === "B") d.boss = { x: x + (TILE - 44) / 2, y: y, w: 44, h: 44 };
      }
    }
    return d;
  }

  // ----------------------- Chargement de niveau -----------------------
  function loadLevel(i) {
    levelIndex = i;
    cur = LEVELS[i];
    kind = cur.kind;
    echoes = []; recording = false; recFrames = [];
    selAbility = 0;
    mirrorAxis = cur.mirrorAxis != null ? cur.mirrorAxis : W / 2;
    flash = 0; flashHit = 0;
    boss = null; bossDead = false; exitActive = true; projectiles = [];
    seeds = []; grown = false; pastData = null; presentData = null;

    if (kind === "timeshift") {
      pastData = parseMap(cur.past);
      presentData = parseMap(cur.present);
      seeds = pastData.seeds;
      era = "past";
      spawn = pastData.spawn;
      buildEra();
    } else {
      const d = parseMap(cur.map);
      solidTiles = d.solid; doors = d.doors; plates = d.plates; spikes = d.spikes; exit = d.exit;
      spawn = d.spawn;
      if (kind === "boss") {
        const bt = cur.bossType || "guardian";
        if (d.boss) {
          boss = { x: d.boss.x, y: d.boss.y, w: 44, h: 44, hp: (bt === "weaver" ? 4 : 3), hitCd: 0, vuln: false, intro: 1.4, type: bt };
          if (bt === "weaver") { boss.vx = 95; boss.shootCd = 1.4; boss.cycleCd = 4.0; boss.mode = "float"; boss.modeTime = 0; }
        } else boss = null;
        exitActive = false; // s'active à la mort du boss
      }
    }

    player.x = spawn.x; player.y = spawn.y;
    player.vx = 0; player.vy = 0; player.onGround = false; player.face = 1;
    player.invuln = (kind === "boss") ? 1.6 : 0;
    doorsOpen = plates.length === 0;
    prevDoorsOpen = doorsOpen;
  }

  // Reconstruit la géométrie active selon l'époque (timeshift)
  function buildEra() {
    const d = (era === "past") ? pastData : presentData;
    solidTiles = d.solid.slice();
    doors = []; plates = []; spikes = d.spikes.slice();
    exit = d.exit;
    if (era === "present" && grown) {
      for (const g of presentData.grow) solidTiles.push(g);
    }
    doorsOpen = true;
  }

  function resetPlayerToSpawn() {
    player.x = spawn.x; player.y = spawn.y;
    player.vx = 0; player.vy = 0; player.onGround = false; player.invuln = 1.0;
  }

  // ----------------------- Échos -----------------------
  function startRecording() {
    if (state !== "playing" || recording) return;
    recording = true; recFrames = [];
  }
  function stopRecording() {
    if (!recording) return;
    recording = false;
    if (recFrames.length > 3) {
      if (echoes.length >= MAXECHO) echoes.shift();
      const type = cur.abilities[selAbility] || "normal";
      const e = { frames: recFrames, t: 0, sub: 0, type: type, x: 0, y: 0, w: PW, h: PH };
      applyEchoPos(e);
      echoes.push(e);
      sfx("echoSpawn");
    }
    recFrames = [];
  }
  function applyEchoPos(e) {
    const f = e.frames[e.t];
    e.y = f.y;
    if (e.type === "mirror") e.x = mirrorAxis * 2 - f.x - PW;
    else e.x = f.x;
  }
  function advanceEcho(e) {
    if (e.type === "slow") {
      e.sub += 1;
      if (e.sub >= 2) { e.sub = 0; e.t = (e.t + 1) % e.frames.length; }
    } else {
      e.t = (e.t + 1) % e.frames.length;
    }
    applyEchoPos(e);
  }

  // ----------------------- Collisions -----------------------
  function aabb(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  function resolveX(p, s) {
    if (!aabb(p, s)) return;
    if (p.vx > 0) p.x = s.x - p.w;
    else if (p.vx < 0) p.x = s.x + s.w;
    p.vx = 0;
  }
  function resolveY(p, s) {
    if (!aabb(p, s)) return;
    if (p.vy > 0) { p.y = s.y - p.h; p.onGround = true; }
    else if (p.vy < 0) { p.y = s.y + s.h; }
    p.vy = 0;
  }

  // physique commune du joueur (mouvement + saut + collisions tuiles/portes + échos)
  function movePlayer(dt) {
    let move = 0;
    if (keys["ArrowLeft"] || keys["KeyA"]) move -= 1;
    if (keys["ArrowRight"] || keys["KeyD"]) move += 1;
    player.vx = move * SPEED;
    if (move !== 0) player.face = move;

    if ((pressedOnce["Space"] || pressedOnce["ArrowUp"] || pressedOnce["KeyW"]) && player.onGround) {
      player.vy = -JUMP; player.onGround = false; sfx("jump");
    }

    player.x += player.vx * dt;
    for (const s of solidTiles) resolveX(player, s);
    if (!doorsOpen) for (const d of doors) resolveX(player, d);
    if (player.x < 0) player.x = 0;
    if (player.x > W - player.w) player.x = W - player.w;

    const prevBottom = player.y + player.h;
    player.vy += GRAV * dt;
    if (player.vy > VMAX) player.vy = VMAX;
    player.y += player.vy * dt;
    player.onGround = false;
    for (const s of solidTiles) resolveY(player, s);
    if (!doorsOpen) for (const d of doors) resolveY(player, d);

    // échos = plateformes unidirectionnelles
    for (const e of echoes) {
      if (player.vy >= 0 &&
          prevBottom <= e.y + 6 &&
          player.x + player.w > e.x + 3 &&
          player.x < e.x + e.w - 3 &&
          player.y + player.h >= e.y &&
          player.y + player.h <= e.y + e.h) {
        player.y = e.y - player.h; player.vy = 0; player.onGround = true;
      }
    }
  }

  function updatePlates() {
    let pressed = 0;
    for (const p of plates) {
      p.on = false;
      if (aabb(player, p)) p.on = true;
      else { for (const e of echoes) { if (aabb(e, p)) { p.on = true; break; } } }
      if (p.on) pressed++;
    }
    doorsOpen = plates.length === 0 ? true : pressed === plates.length;
    if (doorsOpen && !prevDoorsOpen && doors.length > 0) sfx("door");
    prevDoorsOpen = doorsOpen;
  }

  // ----------------------- Update : aiguillage -----------------------
  function update(dt) {
    if (state !== "playing") return;
    if (player.invuln > 0) player.invuln -= dt;

    if (recording) { recFrames.push({ x: player.x, y: player.y }); if (recFrames.length >= MAXREC) stopRecording(); }
    for (const e of echoes) advanceEcho(e);

    if (kind === "boss") return updateBoss(dt);
    if (kind === "timeshift") return updateTimeshift(dt);
    return updatePlatform(dt);
  }

  function updatePlatform(dt) {
    updatePlates();
    movePlayer(dt);
    if (player.y > H + 200) { resetPlayerToSpawn(); return; }
    for (const sp of spikes) { if (aabb(player, sp)) { sfx("death"); flash = 0.5; resetPlayerToSpawn(); return; } }
    if (exit && exitActive && aabb(player, exit)) completeLevel();
  }

  function updateTimeshift(dt) {
    movePlayer(dt);
    if (player.y > H + 200) { resetPlayerToSpawn(); return; }
    // réveil des graines (passé)
    if (era === "past") {
      for (const s of seeds) {
        if (!s.latched && (aabb(player, s) || echoes.some(e => aabb(e, s)))) {
          s.latched = true; sfx("grow");
          if (seeds.every(z => z.latched)) grown = true;
        }
      }
    }
    for (const sp of spikes) { if (aabb(player, sp)) { sfx("death"); flash = 0.5; resetPlayerToSpawn(); return; } }
    if (exit && aabb(player, exit)) completeLevel();
  }

  function bossCenter() { return { x: boss.x + boss.w / 2, y: boss.y + boss.h / 2 }; }

  function updateBoss(dt) {
    movePlayer(dt);
    if (player.y > H + 200) { resetPlayerToSpawn(); }
    for (const sp of spikes) { if (aabb(player, sp)) { sfx("death"); flash = 0.5; resetPlayerToSpawn(); } }

    if (boss && !bossDead) {
      if (boss.intro > 0) { boss.intro -= dt; boss.vuln = false; }
      else if (boss.type === "weaver") updateWeaver(dt);
      else updateGuardian(dt);
    }

    if (exit && exitActive && aabb(player, exit)) completeLevel();
  }

  function clampBoss() {
    if (boss.x < 8) boss.x = 8; if (boss.x > W - boss.w - 8) boss.x = W - boss.w - 8;
    if (boss.y < 36) boss.y = 36; if (boss.y > FLOOR_TOP - boss.h - 6) boss.y = FLOOR_TOP - boss.h - 6;
  }
  function killBoss() { bossDead = true; exitActive = true; projectiles = []; sfx("complete"); }

  // BOSS 1 — Le Gardien : poursuit la présence la plus proche, vulnérable quand il chasse un écho
  function updateGuardian(dt) {
    if (boss.hitCd > 0) boss.hitCd -= dt;
    const bc = bossCenter();
    const targets = [{ x: player.x + player.w / 2, y: player.y + player.h / 2, echo: false }];
    for (const e of echoes) targets.push({ x: e.x + e.w / 2, y: e.y + e.h / 2, echo: true });
    let best = targets[0], bestD = Infinity;
    for (const t of targets) {
      const d = (t.x - bc.x) * (t.x - bc.x) + (t.y - bc.y) * (t.y - bc.y);
      if (d < bestD) { bestD = d; best = t; }
    }
    boss.vuln = best.echo && boss.hitCd <= 0;
    let tx = best.x, ty = best.y, sp = BOSS_SPEED;
    if (boss.hitCd > 0.6) { tx = player.x + player.w / 2; ty = player.y + player.h / 2; sp = -BOSS_SPEED * 1.2; }
    const dx = tx - bc.x, dy = ty - bc.y, len = Math.hypot(dx, dy) || 1;
    boss.x += (dx / len) * sp * dt; boss.y += (dy / len) * sp * dt; clampBoss();
    const hitBox = { x: boss.x - 8, y: boss.y - 8, w: boss.w + 16, h: boss.h + 16 };
    if (boss.hitCd <= 0 && boss.vuln && aabb(player, hitBox)) {
      boss.hp -= 1; sfx("hit"); flashHit = 0.4; boss.hitCd = 1.3;
      const rx = bc.x - (player.x + player.w / 2), ry = bc.y - (player.y + player.h / 2), rl = Math.hypot(rx, ry) || 1;
      boss.x += (rx / rl) * 80; boss.y += (ry / rl) * 60; clampBoss();
      if (boss.hp <= 0) killBoss();
    } else if (boss.hitCd <= 0 && !boss.vuln && player.invuln <= 0 && aabb(player, boss)) {
      sfx("death"); flash = 0.5; resetPlayerToSpawn(); boss.hitCd = 0.5;
    }
  }

  // BOSS 2 — L'Écho Premier : flotte en haut et tire des éclats, descend et s'ouvre par cycles
  function updateWeaver(dt) {
    if (boss.hitCd > 0) boss.hitCd -= dt;
    const bc = bossCenter();
    if (boss.mode === "float") {
      boss.vuln = false;
      boss.x += boss.vx * dt;
      if (boss.x < 16) { boss.x = 16; boss.vx = Math.abs(boss.vx); }
      if (boss.x > W - boss.w - 16) { boss.x = W - boss.w - 16; boss.vx = -Math.abs(boss.vx); }
      boss.y += (108 - boss.y) * Math.min(1, dt * 3);
      boss.shootCd -= dt;
      if (boss.shootCd <= 0) {
        const px = player.x + player.w / 2, py = player.y + player.h / 2;
        const dx = px - bc.x, dy = py - bc.y, l = Math.hypot(dx, dy) || 1, spd = 215;
        projectiles.push({ x: bc.x, y: bc.y, vx: dx / l * spd, vy: dy / l * spd, r: 7 });
        sfx("shoot");
        boss.shootCd = Math.max(0.75, 1.8 - (4 - boss.hp) * 0.28);
      }
      boss.cycleCd -= dt;
      if (boss.cycleCd <= 0) { boss.mode = "vuln"; boss.modeTime = 2.2; }
    } else { // vuln : descend et s'ouvre
      boss.vuln = boss.hitCd <= 0;
      boss.y += (438 - boss.y) * Math.min(1, dt * 3);
      boss.modeTime -= dt;
      if (boss.modeTime <= 0) { boss.mode = "float"; boss.shootCd = 0.8; boss.cycleCd = 5.0; }
      const hb = { x: boss.x - 8, y: boss.y - 8, w: boss.w + 16, h: boss.h + 16 };
      if (boss.hitCd <= 0 && boss.vuln && aabb(player, hb)) {
        boss.hp -= 1; sfx("hit"); flashHit = 0.4; boss.hitCd = 0.9;
        boss.y -= 46; if (boss.modeTime > 0.4) boss.modeTime = 0.4;
        if (boss.hp <= 0) killBoss();
      }
    }
    updateProjectiles(dt);
  }

  function updateProjectiles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      let dead = (p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20);
      if (!dead) for (const s of solidTiles) { if (p.x > s.x && p.x < s.x + s.w && p.y > s.y && p.y < s.y + s.h) { dead = true; break; } }
      if (!dead) for (const e of echoes) { if (p.x > e.x && p.x < e.x + e.w && p.y > e.y && p.y < e.y + e.h) { dead = true; break; } }
      if (!dead && player.invuln <= 0 && p.x > player.x && p.x < player.x + player.w && p.y > player.y && p.y < player.y + player.h) {
        dead = true; sfx("death"); flash = 0.5; resetPlayerToSpawn();
      }
      if (dead) projectiles.splice(i, 1);
    }
  }

  function completeLevel() {
    sfx("complete");
    state = "levelComplete";
  }

  function advanceLevel() {
    if (levelIndex + 1 < LEVELS.length) {
      unlock(levelIndex + 1);
      enterAct(levelIndex + 1);
    } else {
      unlock(LEVELS.length - 1);
      sfx("win");
      showCinematic(ENDING, "title");
    }
  }

  // ----------------------- Flux cinématique -----------------------
  function showCinematic(data, next) { cineData = data; cineNext = next; cineTime = 0; state = "cinematic"; }
  function startLevelNow() { loadLevel(pendingLevel); state = "playing"; }
  function enterAct(i) {
    pendingLevel = i;
    if (CINE[i]) {
      const lv = LEVELS[i];
      const pal = lv.pal || lv.palPast || {};
      showCinematic({ title: lv.name, sub: lv.era, lines: CINE[i], accent: pal.accent || "#c08bff" }, "play");
    } else {
      startLevelNow();
    }
  }
  function endCinematic() {
    if (cineNext === "play") startLevelNow();
    else state = "title";
  }

  function toggleEra() {
    if (kind !== "timeshift") return;
    era = (era === "past") ? "present" : "past";
    echoes = []; recording = false; recFrames = [];
    buildEra();
    // anti-blocage : remonte le joueur s'il se retrouve dans un solide
    let tries = 0;
    while (tries < 14 && solidTiles.some(s => aabb(player, s))) { player.y -= 4; tries++; }
    player.vy = 0;
    sfx("shift");
  }

  // ----------------------- Rendu : helpers -----------------------
  function roundRect(x, y, w, h, r) {
    if (r > w / 2) r = w / 2; if (r > h / 2) r = h / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function hexA(hex, a) {
    if (!hex || hex[0] !== "#") return hex || "rgba(255,255,255," + a + ")";
    let r, g, b;
    if (hex.length === 4) { r = parseInt(hex[1] + hex[1], 16); g = parseInt(hex[2] + hex[2], 16); b = parseInt(hex[3] + hex[3], 16); }
    else { r = parseInt(hex.slice(1, 3), 16); g = parseInt(hex.slice(3, 5), 16); b = parseInt(hex.slice(5, 7), 16); }
    return "rgba(" + r + "," + g + "," + b + "," + a + ")";
  }
  function curPal() {
    if (kind === "timeshift") return (era === "past") ? cur.palPast : cur.palPresent;
    return cur.pal;
  }

  function drawBackground(pal) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal.skyTop); g.addColorStop(1, pal.skyBottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 3; i++) {
      const cx = (W * (0.2 + i * 0.3)) + Math.sin(gameTime * 0.1 + i) * 30;
      const cy = H * 0.35 + Math.cos(gameTime * 0.08 + i) * 20;
      const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 220);
      rg.addColorStop(0, hexA(pal.accent, 0.10)); rg.addColorStop(1, hexA(pal.accent, 0));
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
    ctx.fillStyle = pal.particle;
    for (const d of dust) {
      d.y -= d.spd * (1 / 60); if (d.y < -5) { d.y = H + 5; d.x = Math.random() * W; }
      ctx.globalAlpha = 0.15 + 0.15 * Math.sin(gameTime * 2 + d.ph);
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function drawTiles(pal) {
    for (const s of solidTiles) {
      ctx.fillStyle = pal.tile; roundRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2, 6); ctx.fill();
      ctx.fillStyle = pal.tileTop; roundRect(s.x + 3, s.y + 3, s.w - 6, 6, 3); ctx.fill();
    }
  }
  function drawDoors(pal) {
    for (const d of doors) {
      if (doorsOpen) {
        ctx.strokeStyle = hexA(pal.accent, 0.25); ctx.setLineDash([4, 6]);
        ctx.strokeRect(d.x + 6, d.y + 1, d.w - 12, d.h - 2); ctx.setLineDash([]);
      } else {
        const g = ctx.createLinearGradient(d.x, 0, d.x + d.w, 0);
        g.addColorStop(0, hexA(pal.accent, 0.15)); g.addColorStop(0.5, hexA(pal.accent, 0.55)); g.addColorStop(1, hexA(pal.accent, 0.15));
        ctx.fillStyle = g; ctx.fillRect(d.x + 4, d.y, d.w - 8, d.h);
        ctx.strokeStyle = hexA("#ffffff", 0.25 + 0.2 * Math.sin(gameTime * 4 + d.y)); ctx.lineWidth = 1;
        for (let k = 0; k < 3; k++) { const yy = d.y + ((gameTime * 60 + k * d.h / 3) % d.h); ctx.beginPath(); ctx.moveTo(d.x + 6, yy); ctx.lineTo(d.x + d.w - 6, yy); ctx.stroke(); }
      }
    }
  }
  function drawPlates(pal) {
    for (const p of plates) {
      const y = p.ty + TILE - 9;
      ctx.fillStyle = p.on ? pal.accent : "rgba(255,255,255,0.18)";
      roundRect(p.tx + 6, y, TILE - 12, 7, 3); ctx.fill();
      if (p.on) {
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        const rg = ctx.createRadialGradient(p.tx + TILE / 2, y, 0, p.tx + TILE / 2, y, 40);
        rg.addColorStop(0, hexA(pal.accent, 0.5)); rg.addColorStop(1, hexA(pal.accent, 0));
        ctx.fillStyle = rg; ctx.fillRect(p.tx - 20, y - 40, TILE + 40, 60); ctx.restore();
      }
    }
  }
  function drawSeeds(pal) {
    for (const s of seeds) {
      const cx = s.tx + TILE / 2, cy = s.ty + TILE - 6;
      if (s.latched) {
        ctx.strokeStyle = hexA(pal.accent, 0.9); ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx - 6, cy - 14, cx - 2, cy - 22); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - 2, cy - 14); ctx.quadraticCurveTo(cx + 10, cy - 16, cx + 8, cy - 24); ctx.stroke();
        ctx.fillStyle = hexA(pal.accent, 0.9);
        ctx.beginPath(); ctx.ellipse(cx + 6, cy - 24, 5, 3, -0.6, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.beginPath(); ctx.ellipse(cx, cy - 4, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        const rg = ctx.createRadialGradient(cx, cy - 4, 0, cx, cy - 4, 22);
        rg.addColorStop(0, hexA(pal.accent, 0.5)); rg.addColorStop(1, hexA(pal.accent, 0));
        ctx.fillStyle = rg; ctx.fillRect(cx - 22, cy - 26, 44, 44); ctx.restore();
      }
    }
  }
  function drawSpikes() {
    for (const sp of spikes) {
      const bx = sp.tx, by = sp.ty + TILE;
      ctx.fillStyle = "#1a1320";
      for (let k = 0; k < 4; k++) { const x = bx + 2 + k * 9; ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x + 4.5, by - 24); ctx.lineTo(x + 9, by); ctx.closePath(); ctx.fill(); }
      ctx.strokeStyle = "rgba(255,90,90,0.6)"; ctx.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) { const x = bx + 2 + k * 9; ctx.beginPath(); ctx.moveTo(x + 4.5, by - 24); ctx.lineTo(x + 4.5, by - 6); ctx.stroke(); }
    }
  }
  function drawExit(pal) {
    if (!exit) return;
    const cx = exit.cx, cy = exit.cy;
    const a = exitActive ? 1 : 0.25;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 46);
    rg.addColorStop(0, hexA(pal.accent, 0.6 * a)); rg.addColorStop(1, hexA(pal.accent, 0));
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, 46, 0, Math.PI * 2); ctx.fill();
    for (let k = 0; k < 3; k++) {
      const rr = 8 + k * 5 + Math.sin(gameTime * 3 + k) * 2;
      ctx.strokeStyle = hexA("#ffffff", (0.8 - k * 0.22) * a); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, rr, gameTime * (1 + k), gameTime * (1 + k) + Math.PI * 1.5); ctx.stroke();
    }
    ctx.fillStyle = hexA("#ffffff", a); ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function echoColor(e, pal) { return ABIL[e.type] && ABIL[e.type].color ? ABIL[e.type].color : pal.echo; }
  function drawEcho(e, pal) {
    const col = echoColor(e, pal);
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let k = 1; k <= 5; k++) {
      const idx = ((e.t - k * 4) % e.frames.length + e.frames.length) % e.frames.length;
      const f = e.frames[idx];
      const fx = (e.type === "mirror") ? (mirrorAxis * 2 - f.x - PW) : f.x;
      ctx.globalAlpha = 0.10 - k * 0.015; ctx.fillStyle = col;
      roundRect(fx, f.y, e.w, e.h, 6); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = hexA(col, 0.30); roundRect(e.x, e.y, e.w, e.h, 6); ctx.fill();
    ctx.strokeStyle = hexA(col, 0.9); ctx.lineWidth = 1.5; roundRect(e.x + 0.5, e.y + 0.5, e.w - 1, e.h - 1, 6); ctx.stroke();
    ctx.fillStyle = hexA("#ffffff", 0.85); ctx.beginPath(); ctx.arc(e.x + e.w / 2, e.y + e.h * 0.38, 2.5, 0, Math.PI * 2); ctx.fill();
    // pictogramme du type
    if (e.type === "mirror" || e.type === "slow") {
      ctx.fillStyle = hexA(col, 0.95); ctx.font = "9px 'Trebuchet MS', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(e.type === "mirror" ? "◑" : "≋", e.x + e.w / 2, e.y + e.h * 0.66);
    }
    ctx.restore();
  }
  function drawPlayer(pal) {
    const p = player;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const rg = ctx.createRadialGradient(p.x + p.w / 2, p.y + p.h / 2, 0, p.x + p.w / 2, p.y + p.h / 2, 34);
    rg.addColorStop(0, hexA(pal.accent, 0.45)); rg.addColorStop(1, hexA(pal.accent, 0));
    ctx.fillStyle = rg; ctx.fillRect(p.x - 24, p.y - 24, p.w + 48, p.h + 48); ctx.restore();
    ctx.globalAlpha = (p.invuln > 0 && Math.floor(gameTime * 16) % 2 === 0) ? 0.4 : 1;
    ctx.fillStyle = "#f6f3e6"; roundRect(p.x, p.y, p.w, p.h, 7); ctx.fill();
    ctx.fillStyle = hexA(pal.accent, 0.9); roundRect(p.x, p.y, p.w, 8, 5); ctx.fill();
    ctx.fillStyle = "#2a2630"; const ex = p.x + p.w / 2 + p.face * 4;
    ctx.beginPath(); ctx.arc(ex, p.y + p.h * 0.42, 3, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    if (recording) { ctx.strokeStyle = "rgba(255,70,70," + (0.5 + 0.4 * Math.sin(gameTime * 12)) + ")"; ctx.lineWidth = 2; roundRect(p.x - 3, p.y - 3, p.w + 6, p.h + 6, 9); ctx.stroke(); }
  }
  function drawRecPath(pal) {
    if (!recording || recFrames.length < 2) return;
    const col = (cur.abilities[selAbility] === "mirror") ? ABIL.mirror.color : (cur.abilities[selAbility] === "slow" ? ABIL.slow.color : pal.echo);
    ctx.strokeStyle = hexA(col, 0.5); ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i < recFrames.length; i += 3) {
      const f = recFrames[i]; const x = f.x + PW / 2, y = f.y + PH / 2;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    if (cur.abilities[selAbility] === "mirror") {
      ctx.strokeStyle = hexA(ABIL.mirror.color, 0.25); ctx.setLineDash([3, 5]);
      ctx.beginPath(); ctx.moveTo(mirrorAxis, 40); ctx.lineTo(mirrorAxis, H - 34); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  function drawBoss(pal) {
    if (!boss || bossDead) return;
    if (boss.type === "weaver") { drawWeaver(); return; }
    const cx = boss.x + boss.w / 2, cy = boss.y + boss.h / 2;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const col = boss.vuln ? "#ffe27a" : "#ff3b5c";
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 60);
    rg.addColorStop(0, hexA(col, 0.6)); rg.addColorStop(1, hexA(col, 0));
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, 60, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // corps "fracturé"
    ctx.fillStyle = boss.vuln ? "#3a2a10" : "#2a0a18";
    ctx.beginPath();
    const spikes = 8;
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (i / (spikes * 2)) * Math.PI * 2 + gameTime * 0.6;
      const rad = (i % 2 === 0 ? boss.w / 2 : boss.w / 3.2);
      const x = cx + Math.cos(ang) * rad, y = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = boss.vuln ? "#ffe27a" : "#ff5d77"; ctx.lineWidth = 2; ctx.stroke();
    // cœur
    ctx.fillStyle = boss.vuln ? "#fff2b0" : "#ff8aa0";
    ctx.beginPath(); ctx.arc(cx, cy, boss.vuln ? 8 + Math.sin(gameTime * 8) * 2 : 5, 0, Math.PI * 2); ctx.fill();
    // PV
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < boss.hp ? "#ff5d77" : "rgba(255,255,255,0.18)";
      ctx.beginPath(); ctx.arc(cx - 16 + i * 16, boss.y - 12, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  function drawWeaver() {
    const cx = boss.x + boss.w / 2, cy = boss.y + boss.h / 2;
    const open = boss.vuln;
    const col = open ? "#ffe27a" : "#7ad0ff";
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const R = open ? 72 : 50;
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    rg.addColorStop(0, hexA(col, open ? 0.7 : 0.5)); rg.addColorStop(1, hexA(col, 0));
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (!open) {
      ctx.fillStyle = hexA(col, 0.85);
      for (let k = 0; k < 4; k++) {
        const a = gameTime * 1.5 + k * Math.PI / 2;
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(gameTime * (open ? 0.4 : 1.0));
    const r = boss.w / 2;
    ctx.fillStyle = open ? "#3a2e10" : "#0e1f3a";
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.7, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.7, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    ctx.fillStyle = open ? "#fff2b0" : "#bfeaff";
    ctx.beginPath(); ctx.arc(cx, cy, open ? 7 + Math.sin(gameTime * 9) * 3 : 4, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < boss.hp ? "#7ad0ff" : "rgba(255,255,255,0.18)";
      ctx.beginPath(); ctx.arc(cx - 24 + i * 16, boss.y - 12, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  function drawProjectiles() {
    for (const p of projectiles) {
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      const rg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 14);
      rg.addColorStop(0, "rgba(170,230,255,0.9)"); rg.addColorStop(1, "rgba(120,200,255,0)");
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#eaffff";
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(gameTime * 6 + p.x);
      ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.lineTo(p.r, 0); ctx.lineTo(0, p.r); ctx.lineTo(-p.r, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  function drawVignette() {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.8);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.45)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  function drawHUD(pal) {
    ctx.fillStyle = "rgba(0,0,0,0.32)"; ctx.fillRect(0, 0, W, 40);
    ctx.textBaseline = "middle"; ctx.font = "700 16px 'Trebuchet MS', sans-serif";
    ctx.fillStyle = pal.accent; ctx.textAlign = "left"; ctx.fillText("ÆTHER", 14, 20);
    ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.font = "13px 'Trebuchet MS', sans-serif";
    ctx.fillText(cur.name + "  ·  " + (kind === "timeshift" ? (cur.era + "  [" + (era === "past" ? "PASSÉ" : "PRÉSENT") + "]") : cur.era), 86, 20);

    // capacités d'écho (si plusieurs)
    if (cur.abilities.length > 1) {
      let bx = W / 2 - 90;
      ctx.font = "12px 'Trebuchet MS', sans-serif";
      for (let i = 0; i < cur.abilities.length; i++) {
        const ab = cur.abilities[i]; const sel = i === selAbility;
        const col = ABIL[ab].color || pal.echo;
        ctx.fillStyle = sel ? col : "rgba(255,255,255,0.35)";
        ctx.textAlign = "left";
        const lbl = (i + 1) + "·" + ABIL[ab].label;
        ctx.fillText(lbl, bx, 20);
        if (sel) { ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.strokeRect(bx - 4, 8, ctx.measureText(lbl).width + 8, 24); }
        bx += ctx.measureText(lbl).width + 18;
      }
    } else if (kind === "timeshift") {
      ctx.textAlign = "center"; ctx.fillStyle = pal.accent; ctx.font = "12px 'Trebuchet MS', sans-serif";
      ctx.fillText("[T] changer d'époque", W / 2, 20);
    }

    ctx.textAlign = "right"; ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.font = "13px 'Trebuchet MS', sans-serif";
    ctx.fillText("Échos " + echoes.length + "/" + MAXECHO, W - 14, 20);
    for (let k = 0; k < MAXECHO; k++) { ctx.fillStyle = k < echoes.length ? pal.accent : "rgba(255,255,255,0.2)"; ctx.beginPath(); ctx.arc(W - 96 - k * 14, 20, 4, 0, Math.PI * 2); ctx.fill(); }

    if (recording) {
      ctx.fillStyle = "rgba(255,60,60," + (0.6 + 0.4 * Math.sin(gameTime * 10)) + ")"; ctx.beginPath(); ctx.arc(W / 2 - 150, 20, 5, 0, Math.PI * 2); ctx.fill();
      const bw = 70, frac = recFrames.length / MAXREC;
      ctx.fillStyle = "rgba(255,255,255,0.2)"; ctx.fillRect(W / 2 - 140, 16, bw, 8);
      ctx.fillStyle = "#ff5050"; ctx.fillRect(W / 2 - 140, 16, bw * frac, 8);
    }

    ctx.fillStyle = "rgba(0,0,0,0.34)"; ctx.fillRect(0, H - 34, W, 34);
    ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.font = "13px 'Trebuchet MS', sans-serif"; ctx.textAlign = "center";
    ctx.fillText(cur.hint, W / 2, H - 17);
    ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.textAlign = "left"; ctx.font = "11px 'Trebuchet MS', sans-serif";
    ctx.fillText("E écho · C effacer · R recommencer · Échap menu · M son", 14, H - 44);
  }

  // ----------------------- Rendu : écrans -----------------------
  function centerText(lines) {
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const l of lines) { ctx.font = l.font; ctx.fillStyle = l.color; ctx.fillText(l.text, l.x != null ? l.x : W / 2, l.y); }
  }
  function drawTitle() {
    const pal = LEVELS[LEVELS.length - 1].pal;
    drawBackground(pal);
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = hexA(pal.accent, 0.12); ctx.fillRect(0, 0, W, H); ctx.restore();
    const cont = LEVELS[unlocked];
    centerText([
      { text: "ÆTHER", font: "800 84px 'Trebuchet MS', sans-serif", color: "#ffffff", y: H * 0.30 },
      { text: "L E S   F I L S   B R I S É S", font: "600 20px 'Trebuchet MS', sans-serif", color: hexA(pal.accent, 0.95), y: H * 0.42 },
      { text: "▶  ESPACE — continuer (" + cont.name + ")", font: "700 18px 'Trebuchet MS', sans-serif", color: "#ffffff", y: H * 0.56 + 5 * Math.sin(gameTime * 3) },
      { text: "S — choisir un Acte      N — nouvelle partie", font: "15px 'Trebuchet MS', sans-serif", color: "rgba(255,255,255,0.8)", y: H * 0.66 },
      { text: "Bouger ← → / A D   ·   Sauter Espace/W   ·   Tisser un écho : maintenir E", font: "13px 'Trebuchet MS', sans-serif", color: "rgba(255,255,255,0.55)", y: H * 0.8 },
    ]);
  }
  function drawSelect() {
    const pal = LEVELS[LEVELS.length - 1].pal;
    drawBackground(pal);
    centerText([{ text: "CHOISIS TON ACTE", font: "800 34px 'Trebuchet MS', sans-serif", color: "#ffffff", y: 70 }]);
    const cols = 4, cw = 200, ch = 104, gapx = 18, gapy = 16;
    const totalW = cols * cw + (cols - 1) * gapx;
    const x0 = (W - totalW) / 2;
    const y0 = 104;
    for (let i = 0; i < LEVELS.length; i++) {
      const cxi = i % cols, cyi = Math.floor(i / cols);
      const x = x0 + cxi * (cw + gapx), y = y0 + cyi * (ch + gapy);
      const lvl = LEVELS[i];
      const locked = i > unlocked;
      const seld = i === selectIndex;
      ctx.fillStyle = locked ? "rgba(20,16,40,0.7)" : hexA(lvl.pal ? lvl.pal.skyBottom : "#3a1060", 0.7);
      roundRect(x, y, cw, ch, 12); ctx.fill();
      ctx.lineWidth = seld ? 3 : 1;
      ctx.strokeStyle = seld ? "#ffffff" : "rgba(255,255,255,0.18)";
      roundRect(x, y, cw, ch, 12); ctx.stroke();
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = locked ? "rgba(255,255,255,0.35)" : "#ffffff";
      ctx.font = "700 17px 'Trebuchet MS', sans-serif"; ctx.fillText(lvl.name, x + cw / 2, y + 26);
      ctx.font = "11px 'Trebuchet MS', sans-serif"; ctx.fillStyle = locked ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.8)";
      wrapText(lvl.era, x + cw / 2, y + 50, cw - 24, 15);
      if (locked) { ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.font = "18px 'Trebuchet MS', sans-serif"; ctx.fillText("🔒", x + cw / 2, y + ch - 16); }
      else { ctx.fillStyle = hexA(lvl.pal ? lvl.pal.accent : "#c08bff", 0.95); ctx.font = "700 12px 'Trebuchet MS', sans-serif"; ctx.fillText(i < unlocked ? "✓ terminé" : "▶ jouable", x + cw / 2, y + ch - 16); }
    }
    centerText([{ text: "← → ↑ ↓ naviguer    ·    Entrée / Espace jouer    ·    Échap retour", font: "13px 'Trebuchet MS', sans-serif", color: "rgba(255,255,255,0.7)", y: H - 30 }]);
  }
  function wrapText(text, cx, y, maxW, lh) {
    const words = text.split(" "); let line = ""; const lines = [];
    for (const w of words) { const test = line ? line + " " + w : w; if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test; }
    if (line) lines.push(line);
    for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], cx, y + i * lh);
  }
  function drawOverlayPanel(title, sub, foot, pal) {
    drawVignette(); ctx.fillStyle = "rgba(8,6,16,0.6)"; ctx.fillRect(0, 0, W, H);
    centerText([
      { text: title, font: "800 52px 'Trebuchet MS', sans-serif", color: "#ffffff", y: H * 0.4 },
      { text: sub, font: "18px 'Trebuchet MS', sans-serif", color: hexA(pal.accent, 0.95), y: H * 0.52 },
      { text: foot, font: "700 17px 'Trebuchet MS', sans-serif", color: "rgba(255,255,255,0.9)", y: H * 0.66 + 5 * Math.sin(gameTime * 3) },
    ]);
  }

  function drawCinematic() {
    if (!cineData) return;
    const accent = cineData.accent || "#c08bff";
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#0a0716"); g.addColorStop(1, "#140a24");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // le « fil du temps » qui ondule
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let s = 0; s < 3; s++) {
      ctx.strokeStyle = hexA(accent, 0.10 + s * 0.06); ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 12) {
        const y = H * 0.5 + Math.sin(x * 0.012 + gameTime * 1.2 + s) * (30 + s * 14) + (s - 1) * 18;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = accent;
    for (const d of dust) {
      d.y -= d.spd * (1 / 60); if (d.y < -5) { d.y = H + 5; d.x = Math.random() * W; }
      ctx.globalAlpha = 0.10 + 0.10 * Math.sin(gameTime * 2 + d.ph);
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "700 15px 'Trebuchet MS', sans-serif"; ctx.fillStyle = hexA(accent, 0.9);
    ctx.fillText((cineData.title || "") + (cineData.sub ? "   ·   " + cineData.sub : ""), W / 2, H * 0.2);
    const lines = cineData.lines || [];
    const startY = H * 0.36, lh = 34;
    let allShown = true;
    for (let i = 0; i < lines.length; i++) {
      const a = Math.max(0, Math.min(1, (cineTime - (0.5 + i * 1.1)) / 0.8));
      if (a < 1) allShown = false;
      ctx.font = "20px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = "rgba(245,243,230," + a + ")";
      ctx.fillText(lines[i], W / 2, startY + i * lh);
    }
    if (allShown) {
      ctx.font = "700 16px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = "rgba(255,255,255," + (0.6 + 0.4 * Math.sin(gameTime * 3)) + ")";
      ctx.fillText(cineNext === "play" ? "ESPACE ▸ commencer l'Acte" : "ESPACE ▸ continuer", W / 2, H * 0.82);
    }
    ctx.font = "12px 'Trebuchet MS', sans-serif"; ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.fillText("Échap — passer", W / 2, H * 0.9);
  }

  function render() {
    if (state === "title") { drawTitle(); return; }
    if (state === "select") { drawSelect(); return; }
    if (state === "cinematic") { drawCinematic(); return; }
    const pal = curPal();
    drawBackground(pal);
    drawTiles(pal);
    drawDoors(pal);
    drawPlates(pal);
    if (kind === "timeshift" && era === "past") drawSeeds(pal);
    drawSpikes();
    drawExit(pal);
    if (kind === "boss") { drawBoss(pal); drawProjectiles(); }
    for (const e of echoes) drawEcho(e, pal);
    drawRecPath(pal);
    drawPlayer(pal);
    drawVignette();
    drawHUD(pal);

    if (flashHit > 0) { ctx.fillStyle = "rgba(255,255,180," + (flashHit * 0.4) + ")"; ctx.fillRect(0, 0, W, H); }
    if (flash > 0) { ctx.fillStyle = "rgba(255,40,40," + (flash * 0.6) + ")"; ctx.fillRect(0, 0, W, H); }

    if (state === "levelComplete") {
      const last = levelIndex + 1 >= LEVELS.length;
      drawOverlayPanel(last ? "Dernier fil tissé" : "Acte accompli", cur.era, last ? "ESPACE — sceller le temps" : "ESPACE — Acte suivant", pal);
    } else if (state === "win") {
      drawOverlayPanel("Le temps est recousu.", "Tu as traversé les huit âges d'Aethelgard.", "ESPACE — retour au menu", pal);
    }
  }

  // ----------------------- Entrées clavier -----------------------
  function onKeyDown(e) {
    const c = e.code;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(c) !== -1) e.preventDefault();
    if (c === "KeyM") { audio.muted = !audio.muted; return; }

    if (state === "title") {
      if (c === "Space") { startGame(unlocked); }
      else if (c === "KeyN") { startGame(0); }
      else if (c === "KeyS") { selectIndex = unlocked; state = "select"; sfx("select"); }
      return;
    }
    if (state === "select") {
      const cols = 4;
      if (c === "ArrowLeft") { selectIndex = Math.max(0, selectIndex - 1); sfx("select"); }
      else if (c === "ArrowRight") { selectIndex = Math.min(LEVELS.length - 1, selectIndex + 1); sfx("select"); }
      else if (c === "ArrowUp") { selectIndex = Math.max(0, selectIndex - cols); sfx("select"); }
      else if (c === "ArrowDown") { selectIndex = Math.min(LEVELS.length - 1, selectIndex + cols); sfx("select"); }
      else if (c === "Enter" || c === "Space") { if (selectIndex <= unlocked) startGame(selectIndex); else sfx("deny"); }
      else if (c === "Escape") { state = "title"; }
      return;
    }
    if (state === "cinematic") { if (c === "Space" || c === "Enter" || c === "Escape") endCinematic(); return; }
    if (state === "levelComplete") { if (c === "Space" || c === "Enter") advanceLevel(); return; }
    if (state === "win") { if (c === "Space" || c === "Enter") { state = "title"; } return; }

    // état playing
    if (!keys[c]) pressedOnce[c] = true;
    keys[c] = true;
    if (c === "KeyR") loadLevel(levelIndex);
    else if (c === "KeyC") { echoes = []; recording = false; recFrames = []; }
    else if (c === "KeyE") startRecording();
    else if (c === "KeyT") toggleEra();
    else if (c === "Escape") { state = "title"; }
    else if (c === "Digit1" && cur.abilities.length > 0) { selAbility = 0; sfx("select"); }
    else if (c === "Digit2" && cur.abilities.length > 1) { selAbility = 1; sfx("select"); }
    else if (c === "Digit3" && cur.abilities.length > 2) { selAbility = 2; sfx("select"); }
  }
  function onKeyUp(e) { const c = e.code; keys[c] = false; if (c === "KeyE") stopRecording(); }

  function startGame(idx) {
    initAudio(); if (audio.ctx && audio.ctx.state === "suspended") audio.ctx.resume();
    enterAct(idx);
  }

  // ----------------------- Boucle -----------------------
  let last = 0, acc = 0;
  function frame(now) {
    let dt = (now - last) / 1000; last = now; if (dt > 0.25) dt = 0.25;
    gameTime = now / 1000; acc += dt;
    if (state === "cinematic") cineTime += dt;
    let steps = 0;
    while (acc >= STEP && steps < 12) { update(STEP); acc -= STEP; steps++; }
    for (const k in pressedOnce) pressedOnce[k] = false;
    if (flash > 0) flash = Math.max(0, flash - dt * 2);
    if (flashHit > 0) flashHit = Math.max(0, flashHit - dt * 2.5);
    render();
    requestAnimationFrame(frame);
  }

  function init() {
    canvas = document.getElementById("game");
    ctx = canvas.getContext("2d");
    unlocked = loadProgress();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    loadLevel(0);
    last = performance.now();
    requestAnimationFrame(frame);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
