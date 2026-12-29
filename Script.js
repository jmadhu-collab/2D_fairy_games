(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const bloomCountEl = document.getElementById("bloomCount");
  const levelCountEl = document.getElementById("levelCount");
  const scoreCountEl = document.getElementById("scoreCount");
  const restoredCountEl = document.getElementById("restoredCount");
  const timerCountEl = document.getElementById("timerCount");
  const mainMenuEl = document.getElementById("mainMenu");
  const playLevel1Btn = document.getElementById("playLevel1Btn");
  const playLevel2Btn = document.getElementById("playLevel2Btn");
  const instructionsBtn = document.getElementById("instructionsBtn");
  const instructionsPanel = document.getElementById("instructionsPanel");
  const menuBtn = document.getElementById("menuBtn");
  const muteBtn = document.getElementById("muteBtn");

  let width = 0;
  let height = 0;
  let dpr = 1;
  let time = 0;

  const stars = [];
  const fireflies = [];
  const grassBlades = [];
  const trees = [];
  const bushes = [];
  const rocks = [];
  const fences = [];
  const mushrooms = [];
  const magicalPlants = [];
  const flowers = [];
  const sparkles = [];

  const fairy = {
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    wingPhase: 0,
    speed: 4.5,
    padding: 28,
    radius: 16,
  };

  const INTERACTION_RANGE = 68;
  const POINTS_PER_PLANT = 100;
  let currentLevel = 1;
  let gameMode = "menu";
  let level2Unlocked = false;
  let levelTimeRemaining = 0; // Countdown in seconds for Level 2+
  let level1Completed = false;
  let level2Completed = false;
  let level2Failed = false;
  let lastFrameTime = performance.now();
  let score = 0;
  let successBanner = { text: "", timer: 0 };
  const floatingRewards = [];

  const puzzleState = {
    hasWater: false,
    hasLight: false,
    stonesActivated: 0,
  };

  let waterSource = null;
  let lightSource = null;
  const magicStones = [];
  const movingBlockers = [];
  const collectibles = [];

  const keysPressed = new Set();

  // Lightweight Web Audio API Synthesizer for Garden Music & SFX
  let audioCtx = null;
  let masterGain = null;
  let isMuted = false;
  let bgmInterval = null;
  const BGM_NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
  let bgmStep = 0;

  function ensureAudio() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioCtx = new AudioContextClass();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = isMuted ? 0 : 0.35;
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    if (!bgmInterval) {
      bgmInterval = setInterval(() => {
        if (!audioCtx || isMuted || gameMode !== "playing") return;
        const freq = BGM_NOTES[bgmStep % BGM_NOTES.length];
        bgmStep += 1;
        playTone(freq, 0.7, "sine", 0.06);
      }, 950);
    }
  }

  function playTone(freq, duration = 0.2, type = "sine", volume = 0.18, delay = 0) {
    if (!audioCtx || !masterGain || isMuted) return;
    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playInteractSound() {
    ensureAudio();
    playTone(523.25, 0.18, "triangle", 0.2);
  }

  function playRewardSound() {
    ensureAudio();
    playTone(587.33, 0.16, "sine", 0.22, 0);
    playTone(880.0, 0.25, "sine", 0.22, 0.08);
  }

  function playWinSound() {
    ensureAudio();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      playTone(f, 0.35, "triangle", 0.22, idx * 0.1);
    });
  }

  function playLoseSound() {
    ensureAudio();
    [392.0, 349.23, 293.66].forEach((f, idx) => {
      playTone(f, 0.35, "sine", 0.2, idx * 0.14);
    });
  }

  const FLOWER_PALETTES = [
    { petal: "#ff8fab", glow: "rgba(255, 143, 171, 0.5)", center: "#ffe599" },
    { petal: "#a0c4ff", glow: "rgba(160, 196, 255, 0.5)", center: "#fff3b0" },
    { petal: "#cdb4db", glow: "rgba(205, 180, 219, 0.5)", center: "#ffd6a5" },
    { petal: "#9bf6ff", glow: "rgba(155, 246, 255, 0.5)", center: "#fdffb6" },
    { petal: "#ffcad4", glow: "rgba(255, 202, 212, 0.5)", center: "#ffd166" },
  ];

  function randomRange(min, max) {
    return Math.random() * (max - min) + min;
  }

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (fairy.x === 0 && fairy.y === 0) {
      fairy.x = width * 0.5;
      fairy.y = height * 0.48;
      fairy.targetX = fairy.x;
      fairy.targetY = fairy.y;
    }

    initScenery();
  }

  function initScenery() {
    // 1. Stars
    stars.length = 0;
    const starCount = Math.floor((width * height) / 9500);
    for (let i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height * 0.58,
        radius: randomRange(0.7, 2.0),
        twinkleSpeed: randomRange(0.015, 0.045),
        phase: Math.random() * Math.PI * 2,
      });
    }

    // 2. Fireflies
    fireflies.length = 0;
    const fireflyCount = Math.max(24, Math.floor(width / 42));
    for (let i = 0; i < fireflyCount; i++) {
      fireflies.push({
        x: Math.random() * width,
        y: randomRange(height * 0.22, height * 0.9),
        vx: randomRange(-0.35, 0.35),
        vy: randomRange(-0.25, 0.25),
        radius: randomRange(1.6, 3.2),
        phase: Math.random() * Math.PI * 2,
      });
    }

    // 3. Framing Fantasy Trees (placed on left & right edges so center stays open)
    trees.length = 0;
    trees.push(
      {
        x: width * 0.07,
        y: height * 0.78,
        trunkHeight: height * 0.28,
        lean: 16,
        canopyRadius: Math.min(width, height) * 0.13,
        leafColor: "#1b5e57",
        highlightColor: "#48bfa9",
        blossomColor: "#ff9ebb",
      },
      {
        x: width * 0.17,
        y: height * 0.73,
        trunkHeight: height * 0.21,
        lean: -10,
        canopyRadius: Math.min(width, height) * 0.095,
        leafColor: "#184e59",
        highlightColor: "#56cfe1",
        blossomColor: "#cdb4db",
      },
      {
        x: width * 0.93,
        y: height * 0.79,
        trunkHeight: height * 0.3,
        lean: -18,
        canopyRadius: Math.min(width, height) * 0.135,
        leafColor: "#1b5e57",
        highlightColor: "#48bfa9",
        blossomColor: "#ffd6a5",
      },
      {
        x: width * 0.83,
        y: height * 0.73,
        trunkHeight: height * 0.2,
        lean: 12,
        canopyRadius: Math.min(width, height) * 0.09,
        leafColor: "#1e5245",
        highlightColor: "#64dfdf",
        blossomColor: "#ff8fab",
      }
    );

    // 4. Bushes (nestled along the perimeter and tree bases)
    bushes.length = 0;
    const bushPositions = [
      { x: width * 0.04, y: height * 0.82, r: 34, berries: "#ff8fab" },
      { x: width * 0.13, y: height * 0.79, r: 28, berries: "#a0c4ff" },
      { x: width * 0.24, y: height * 0.76, r: 24, berries: "#ffd166" },
      { x: width * 0.76, y: height * 0.76, r: 24, berries: "#cdb4db" },
      { x: width * 0.87, y: height * 0.8, r: 30, berries: "#9bf6ff" },
      { x: width * 0.96, y: height * 0.83, r: 35, berries: "#ff8fab" },
    ];
    for (const b of bushPositions) {
      bushes.push(b);
    }

    // 5. Rocks (mossy stepping stones & perimeter boulders)
    rocks.length = 0;
    const rockPositions = [
      { x: width * 0.11, y: height * 0.87, rx: 28, ry: 16, moss: true },
      { x: width * 0.29, y: height * 0.89, rx: 20, ry: 11, moss: true },
      { x: width * 0.44, y: height * 0.91, rx: 22, ry: 10, moss: false },
      { x: width * 0.57, y: height * 0.89, rx: 19, ry: 9, moss: true },
      { x: width * 0.71, y: height * 0.9, rx: 24, ry: 12, moss: false },
      { x: width * 0.89, y: height * 0.88, rx: 30, ry: 17, moss: true },
    ];
    for (const r of rockPositions) {
      rocks.push(r);
    }

    // 5b. Fences (decorative fantasy garden fences along side perimeters)
    fences.length = 0;
    fences.push(
      { x: width * 0.02, y: height * 0.68, w: 96, h: 22 },
      { x: width * 0.86, y: height * 0.68, w: 96, h: 22 }
    );

    // 6. Glowing Mushrooms (near trees, bushes, and rocks)
    mushrooms.length = 0;
    const mushroomSpots = [
      { x: width * 0.09, y: height * 0.86, scale: 1.05, capColor: "#7bdff2" },
      { x: width * 0.15, y: height * 0.84, scale: 0.75, capColor: "#f2b5d4" },
      { x: width * 0.26, y: height * 0.82, scale: 0.85, capColor: "#b8f2e6" },
      { x: width * 0.74, y: height * 0.83, scale: 0.85, capColor: "#cdb4db" },
      { x: width * 0.85, y: height * 0.85, scale: 1.1, capColor: "#7bdff2" },
      { x: width * 0.91, y: height * 0.87, scale: 0.8, capColor: "#f2b5d4" },
    ];
    for (const m of mushroomSpots) {
      mushrooms.push(m);
    }

    // 6b. Magical Plants (damaged/inactive & restored/glowing states for future puzzles)
    magicalPlants.length = 0;
    const plantConfigs = [
      {
        id: "plant-1",
        x: width * 0.19,
        y: height * 0.78,
        state: "damaged",
        color: "#72efdd",
        glowColor: "rgba(114, 239, 221, 0.55)",
      },
      {
        id: "plant-2",
        x: width * 0.34,
        y: height * 0.75,
        state: "restored",
        color: "#ff9ebb",
        glowColor: "rgba(255, 158, 187, 0.55)",
      },
      {
        id: "plant-3",
        x: width * 0.5,
        y: height * 0.77,
        state: "damaged",
        color: "#b8c0ff",
        glowColor: "rgba(184, 192, 255, 0.55)",
      },
      {
        id: "plant-4",
        x: width * 0.66,
        y: height * 0.75,
        state: "restored",
        color: "#ffd166",
        glowColor: "rgba(255, 209, 102, 0.55)",
      },
      {
        id: "plant-5",
        x: width * 0.81,
        y: height * 0.79,
        state: "damaged",
        color: "#9bf6ff",
        glowColor: "rgba(155, 246, 255, 0.55)",
      },
    ];
    for (const p of plantConfigs) {
      magicalPlants.push({
        ...p,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // 6c. Environmental Puzzle Objects (Water Source, Magic Stones, Light Source)
    waterSource = {
      x: width * 0.14,
      y: height * 0.69,
      radius: 26,
      collected: puzzleState.hasWater,
    };

    magicStones.length = 0;
    magicStones.push(
      { id: "stone-1", x: width * 0.41, y: height * 0.71, activated: false },
      { id: "stone-2", x: width * 0.59, y: height * 0.71, activated: false }
    );
    puzzleState.stonesActivated = 0;

    lightSource = {
      x: width * 0.86,
      y: height * 0.66,
      radius: 22,
      collected: puzzleState.hasLight,
    };

    initCollectibles();
    updateScoreHud();

    // 7. Grass blades
    grassBlades.length = 0;
    const bladeCount = Math.floor(width / 7);
    for (let i = 0; i < bladeCount; i++) {
      grassBlades.push({
        x: (i / bladeCount) * width + randomRange(-4, 4),
        height: randomRange(20, 52),
        lean: randomRange(-6, 6),
        phase: Math.random() * Math.PI * 2,
        hue: randomRange(138, 162),
      });
    }

    // 8. Initial ambient flowers (only if none planted yet)
    if (flowers.length === 0) {
      const initialSpots = [
        { x: width * 0.21, y: height * 0.86 },
        { x: width * 0.36, y: height * 0.83 },
        { x: width * 0.5, y: height * 0.85 },
        { x: width * 0.64, y: height * 0.82 },
        { x: width * 0.79, y: height * 0.87 },
      ];
      for (const spot of initialSpots) {
        const palette = FLOWER_PALETTES[Math.floor(Math.random() * FLOWER_PALETTES.length)];
        flowers.push({
          x: spot.x,
          y: spot.y,
          stemHeight: randomRange(28, 46),
          petalCount: Math.floor(randomRange(5, 8)),
          petalSize: randomRange(7, 10),
          palette,
          phase: Math.random() * Math.PI * 2,
          growth: 1,
        });
      }
      bloomCountEl.textContent = String(flowers.length);
    }
  }

  function spawnSparkles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + randomRange(-0.2, 0.2);
      const speed = randomRange(0.8, 2.6);
      sparkles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.4,
        life: 1,
        decay: randomRange(0.018, 0.035),
        radius: randomRange(1.5, 3.2),
        color,
      });
    }
  }

  function plantFlower(x, y) {
    const minY = height * 0.7;
    const clampedY = Math.max(minY, Math.min(height - 18, y));
    const palette = FLOWER_PALETTES[Math.floor(Math.random() * FLOWER_PALETTES.length)];

    flowers.push({
      x,
      y: clampedY,
      stemHeight: randomRange(28, 54),
      petalCount: Math.floor(randomRange(5, 8)),
      petalSize: randomRange(7, 11),
      palette,
      phase: Math.random() * Math.PI * 2,
      growth: 0,
    });

    bloomCountEl.textContent = String(flowers.length);
    spawnSparkles(x, clampedY - 24, palette.petal, 14);
  }

  function drawSkyAndMoon() {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.78);
    skyGrad.addColorStop(0, "#080d1e");
    skyGrad.addColorStop(0.5, "#132245");
    skyGrad.addColorStop(1, "#1e3d4c");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Soft aurora glow
    const aurora = ctx.createRadialGradient(
      width * 0.42,
      height * 0.24,
      20,
      width * 0.42,
      height * 0.24,
      width * 0.48
    );
    aurora.addColorStop(0, "rgba(104, 216, 184, 0.16)");
    aurora.addColorStop(0.5, "rgba(160, 196, 255, 0.09)");
    aurora.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aurora;
    ctx.fillRect(0, 0, width, height * 0.75);

    // Twinkling stars
    for (const s of stars) {
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(time * s.twinkleSpeed + s.phase));
      ctx.fillStyle = `rgba(255, 250, 224, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing moon
    const moonX = width * 0.78;
    const moonY = height * 0.18;
    const moonHalo = ctx.createRadialGradient(moonX, moonY, 12, moonX, moonY, 95);
    moonHalo.addColorStop(0, "rgba(255, 243, 196, 0.45)");
    moonHalo.addColorStop(1, "rgba(255, 243, 196, 0)");
    ctx.fillStyle = moonHalo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 95, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff5d6";
    ctx.beginPath();
    ctx.arc(moonX, moonY, 28, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHillsAndMeadow() {
    // Distant hills
    ctx.fillStyle = "#102833";
    ctx.beginPath();
    ctx.moveTo(0, height * 0.72);
    ctx.quadraticCurveTo(width * 0.25, height * 0.61, width * 0.55, height * 0.7);
    ctx.quadraticCurveTo(width * 0.8, height * 0.78, width, height * 0.66);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Foreground meadow
    const meadowGrad = ctx.createLinearGradient(0, height * 0.68, 0, height);
    meadowGrad.addColorStop(0, "#17423a");
    meadowGrad.addColorStop(0.45, "#0f2e28");
    meadowGrad.addColorStop(1, "#081c18");
    ctx.fillStyle = meadowGrad;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.74);
    ctx.quadraticCurveTo(width * 0.35, height * 0.68, width * 0.7, height * 0.73);
    ctx.quadraticCurveTo(width * 0.88, height * 0.76, width, height * 0.71);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
  }

  function drawTrees() {
    for (const t of trees) {
      const topX = t.x + t.lean;
      const topY = t.y - t.trunkHeight;

      // Trunk
      ctx.strokeStyle = "#4a3525";
      ctx.lineWidth = 16;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.quadraticCurveTo(t.x + t.lean * 0.3, t.y - t.trunkHeight * 0.5, topX, topY);
      ctx.stroke();

      // Canopy clusters
      const r = t.canopyRadius;
      ctx.fillStyle = t.leafColor;
      ctx.beginPath();
      ctx.arc(topX, topY, r, 0, Math.PI * 2);
      ctx.arc(topX - r * 0.65, topY + r * 0.2, r * 0.72, 0, Math.PI * 2);
      ctx.arc(topX + r * 0.65, topY + r * 0.2, r * 0.72, 0, Math.PI * 2);
      ctx.fill();

      // Canopy highlight
      ctx.fillStyle = t.highlightColor;
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(topX - r * 0.2, topY - r * 0.25, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Glowing tree blossoms
      ctx.fillStyle = t.blossomColor;
      ctx.shadowColor = t.blossomColor;
      ctx.shadowBlur = 8;
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.25 + 0.4;
        const bx = topX + Math.cos(angle) * r * 0.55;
        const by = topY + Math.sin(angle) * r * 0.4;
        ctx.beginPath();
        ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    }
  }

  function drawBushes() {
    for (const b of bushes) {
      ctx.fillStyle = "#14453d";
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.arc(b.x - b.r * 0.65, b.y + b.r * 0.2, b.r * 0.72, 0, Math.PI * 2);
      ctx.arc(b.x + b.r * 0.65, b.y + b.r * 0.2, b.r * 0.72, 0, Math.PI * 2);
      ctx.fill();

      // Glowing berries/flowers on bush
      ctx.fillStyle = b.berries;
      ctx.shadowColor = b.berries;
      ctx.shadowBlur = 6;
      const offsets = [
        [-0.4, -0.2],
        [0.2, -0.35],
        [0.5, 0.05],
        [-0.1, 0.15],
      ];
      for (const [ox, oy] of offsets) {
        ctx.beginPath();
        ctx.arc(b.x + ox * b.r, b.y + oy * b.r, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    }
  }

  function drawFences() {
    for (const f of fences) {
      ctx.save();
      // Horizontal rails
      ctx.fillStyle = "#6f4e37";
      ctx.fillRect(f.x, f.y + 4, f.w, 5);
      ctx.fillRect(f.x, f.y + 14, f.w, 5);

      // Vertical posts
      ctx.fillStyle = "#8b5e3c";
      const postCount = 4;
      for (let i = 0; i < postCount; i++) {
        const px = f.x + (i * (f.w - 10)) / (postCount - 1);
        ctx.beginPath();
        ctx.roundRect(px, f.y - 4, 10, f.h + 6, 3);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawRocks() {
    for (const r of rocks) {
      ctx.save();
      ctx.translate(r.x, r.y);

      // Rock body
      ctx.fillStyle = "#3b4d59";
      ctx.beginPath();
      ctx.ellipse(0, 0, r.rx, r.ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft highlight
      ctx.fillStyle = "#526978";
      ctx.beginPath();
      ctx.ellipse(-r.rx * 0.2, -r.ry * 0.25, r.rx * 0.55, r.ry * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Optional moss cap
      if (r.moss) {
        ctx.fillStyle = "#2d6a4f";
        ctx.beginPath();
        ctx.ellipse(-r.rx * 0.1, -r.ry * 0.55, r.rx * 0.6, r.ry * 0.3, 0, 0, Math.PI);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  function isPlantPuzzleSolved(plant) {
    if (plant.id === "plant-1") return puzzleState.hasWater;
    if (plant.id === "plant-3") return puzzleState.stonesActivated >= magicStones.length;
    if (plant.id === "plant-5") return puzzleState.hasLight;
    return true;
  }

  function getPlantHint(plant) {
    if (plant.id === "plant-1" && !puzzleState.hasWater) {
      return "Needs Moonlit Water (Visit Spring)";
    }
    if (plant.id === "plant-3" && puzzleState.stonesActivated < magicStones.length) {
      return `Activate Magic Stones (${puzzleState.stonesActivated}/${magicStones.length})`;
    }
    if (plant.id === "plant-5" && !puzzleState.hasLight) {
      return "Needs Fairy Light (Visit Lantern)";
    }
    return "Press E to Restore";
  }

  function getNearestInteractable() {
    let best = null;
    let bestDistSq = INTERACTION_RANGE * INTERACTION_RANGE;

    // Check damaged magical plants
    for (const p of magicalPlants) {
      if (p.state !== "damaged") continue;
      const dx = fairy.x - p.x;
      const dy = fairy.y - (p.y - 16);
      const distSq = dx * dx + dy * dy;
      if (distSq <= bestDistSq) {
        bestDistSq = distSq;
        best = { kind: "plant", obj: p, x: p.x, y: p.y - 54, label: getPlantHint(p) };
      }
    }

    // Check Water Source
    if (waterSource && !puzzleState.hasWater) {
      const dx = fairy.x - waterSource.x;
      const dy = fairy.y - waterSource.y;
      const distSq = dx * dx + dy * dy;
      if (distSq <= bestDistSq) {
        bestDistSq = distSq;
        best = { kind: "water", obj: waterSource, x: waterSource.x, y: waterSource.y - 36, label: "Press E to Collect Water" };
      }
    }

    // Check Magic Stones
    for (const s of magicStones) {
      if (s.activated) continue;
      const dx = fairy.x - s.x;
      const dy = fairy.y - s.y;
      const distSq = dx * dx + dy * dy;
      if (distSq <= bestDistSq) {
        bestDistSq = distSq;
        best = { kind: "stone", obj: s, x: s.x, y: s.y - 38, label: "Press E to Activate Stone" };
      }
    }

    // Check Light Source
    if (lightSource && !puzzleState.hasLight) {
      const dx = fairy.x - lightSource.x;
      const dy = fairy.y - lightSource.y;
      const distSq = dx * dx + dy * dy;
      if (distSq <= bestDistSq) {
        bestDistSq = distSq;
        best = { kind: "light", obj: lightSource, x: lightSource.x, y: lightSource.y - 40, label: "Press E to Gather Light" };
      }
    }

    return best;
  }

  function formatTimer(seconds) {
    const safe = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${mins}:${String(secs).padStart(2, "0")}`;
  }

  function updateScoreHud() {
    const restoredCount = magicalPlants.filter((p) => p.state === "restored").length;
    levelCountEl.textContent = String(currentLevel);
    scoreCountEl.textContent = String(score);
    restoredCountEl.textContent = `${restoredCount}/${magicalPlants.length}`;
    timerCountEl.textContent = currentLevel === 1 ? "No Limit" : formatTimer(levelTimeRemaining);
    timerCountEl.classList.toggle("timer-warning", currentLevel >= 2 && levelTimeRemaining <= 15);
  }

  function updateTimer(deltaSeconds) {
    if (gameMode !== "playing" || currentLevel === 1 || level2Completed || level2Failed) return;
    if (levelTimeRemaining > 0) {
      levelTimeRemaining = Math.max(0, levelTimeRemaining - deltaSeconds);
      timerCountEl.textContent = formatTimer(levelTimeRemaining);
      timerCountEl.classList.toggle("timer-warning", levelTimeRemaining <= 15);
      if (levelTimeRemaining <= 0) {
        level2Failed = true;
        playLoseSound();
      }
    }
  }

  function setPlantState(plant, nextState) {
    if (nextState !== "damaged" && nextState !== "restored") return;
    if (plant.state === nextState) return;
    const wasDamaged = plant.state === "damaged";
    plant.state = nextState;
    if (nextState === "restored" && wasDamaged) {
      score += POINTS_PER_PLANT;
      updateScoreHud();
      playRewardSound();
      spawnSparkles(plant.x, plant.y - 26, plant.color, 24);
      spawnSparkles(plant.x, plant.y - 26, "#ffd166", 12);
      floatingRewards.push({
        x: plant.x,
        y: plant.y - 44,
        text: `+${POINTS_PER_PLANT}`,
        life: 1,
      });
      successBanner = { text: `Magical Plant Restored! +${POINTS_PER_PLANT} pts`, timer: 120 };

      const allRestored = magicalPlants.every((p) => p.state === "restored");
      if (allRestored && currentLevel === 1 && !level1Completed) {
        level1Completed = true;
        level2Unlocked = true;
        if (playLevel2Btn) {
          playLevel2Btn.disabled = false;
          playLevel2Btn.textContent = "Play Level 2";
        }
        playWinSound();
        spawnSparkles(fairy.x, fairy.y, "#ffe8a3", 32);
      } else if (allRestored && currentLevel === 2 && !level2Completed && !level2Failed) {
        level2Completed = true;
        const timeBonus = Math.ceil(levelTimeRemaining) * 5;
        score += timeBonus;
        updateScoreHud();
        playWinSound();
        spawnSparkles(fairy.x, fairy.y, "#ffe8a3", 36);
      }
    }
  }

  function drawMagicalPlants() {
    for (const p of magicalPlants) {
      const isRestored = p.state === "restored";
      const sway = isRestored ? Math.sin(time * 0.03 + p.phase) * 3 : 0;
      const pulse = isRestored ? 0.75 + 0.25 * Math.sin(time * 0.06 + p.phase) : 0;

      ctx.save();
      ctx.translate(p.x, p.y);

      // Subtle magical ground aura for restored plants
      if (isRestored) {
        const aura = ctx.createRadialGradient(0, -18, 4, 0, -18, 36);
        aura.addColorStop(0, p.glowColor);
        aura.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = pulse;
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, -18, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Base leaves
      ctx.fillStyle = isRestored ? "#2d6a4f" : "#3a4542";
      ctx.beginPath();
      ctx.ellipse(-9, -3, 9, 4, -0.35, 0, Math.PI * 2);
      ctx.ellipse(9, -3, 9, 4, 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Stem (drooping when damaged, upright when restored)
      const topX = isRestored ? sway : 8;
      const topY = isRestored ? -34 : -20;
      ctx.strokeStyle = isRestored ? "#52b788" : "#5c6763";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(isRestored ? sway * 0.4 : 6, topY * 0.5, topX, topY);
      ctx.stroke();

      // Magical bud / blossom
      ctx.save();
      ctx.translate(topX, topY);
      if (isRestored) {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 14 * pulse;
        ctx.fillStyle = p.color;
        for (let i = 0; i < 6; i++) {
          ctx.save();
          ctx.rotate((Math.PI * 2 * i) / 6);
          ctx.beginPath();
          ctx.ellipse(0, -7, 3.5, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#fff9db";
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Closed, muted bud for damaged/inactive state
        ctx.fillStyle = "#6c757d";
        ctx.beginPath();
        ctx.ellipse(0, 2, 4.5, 6.5, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();
    }
  }

  function initCollectibles() {
    collectibles.length = 0;
    const spots = [
      { kind: "crystal", x: width * 0.24, y: height * 0.42, points: 50, color: "#72efdd" },
      { kind: "star", x: width * 0.5, y: height * 0.28, points: 75, color: "#ffd166" },
      { kind: "dust", x: width * 0.76, y: height * 0.42, points: 30, color: "#ff8fab" },
      { kind: "crystal", x: width * 0.38, y: height * 0.58, points: 50, color: "#b8c0ff" },
      { kind: "dust", x: width * 0.62, y: height * 0.58, points: 30, color: "#9bf6ff" },
    ];
    for (const s of spots) {
      collectibles.push({
        ...s,
        collected: false,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  function checkCollectibles() {
    if (level2Failed) return;
    const collectRadius = fairy.radius + 14;
    const collectRadiusSq = collectRadius * collectRadius;

    for (const c of collectibles) {
      if (c.collected) continue;
      const dx = fairy.x - c.x;
      const dy = fairy.y - c.y;
      if (dx * dx + dy * dy <= collectRadiusSq) {
        c.collected = true;
        score += c.points;
        updateScoreHud();
        playRewardSound();
        spawnSparkles(c.x, c.y, c.color, 18);
        floatingRewards.push({
          x: c.x,
          y: c.y - 16,
          text: `+${c.points}`,
          life: 1,
        });
      }
    }
  }

  function drawCollectibles() {
    for (const c of collectibles) {
      if (c.collected) continue;
      const bob = Math.sin(time * 0.06 + c.phase) * 4;
      const cx = c.x;
      const cy = c.y + bob;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.shadowColor = c.color;
      ctx.shadowBlur = 12;

      if (c.kind === "crystal") {
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(7, 0);
        ctx.lineTo(0, 10);
        ctx.lineTo(-7, 0);
        ctx.closePath();
        ctx.fill();
      } else if (c.kind === "star") {
        ctx.fillStyle = c.color;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const outerAngle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
          const innerAngle = outerAngle + Math.PI / 5;
          const ox = Math.cos(outerAngle) * 10;
          const oy = Math.sin(outerAngle) * 10;
          const ix = Math.cos(innerAngle) * 4.5;
          const iy = Math.sin(innerAngle) * 4.5;
          if (i === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
          ctx.lineTo(ix, iy);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        // Fairy dust cluster
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.arc(-6, -3, 2.5, 0, Math.PI * 2);
        ctx.arc(6, 3, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  function initLevel2Blockers() {
    movingBlockers.length = 0;
    // 1. Fast horizontal moving magical stone (upper-mid lane)
    movingBlockers.push({
      kind: "stone",
      x: width * 0.3,
      y: height * 0.52,
      radius: 20,
      vx: 155,
      vy: 0,
      minX: width * 0.2,
      maxX: width * 0.8,
      minY: height * 0.52,
      maxY: height * 0.52,
    });
    // 2. Vertical moving garden barrier (center gap)
    movingBlockers.push({
      kind: "barrier",
      x: width * 0.5,
      y: height * 0.44,
      w: 78,
      h: 18,
      vx: 0,
      vy: 115,
      minX: width * 0.5,
      maxX: width * 0.5,
      minY: height * 0.3,
      maxY: height * 0.66,
    });
    // 3. Lower-mid horizontal moving garden barrier (near plants)
    movingBlockers.push({
      kind: "barrier",
      x: width * 0.68,
      y: height * 0.64,
      w: 84,
      h: 18,
      vx: -135,
      vy: 0,
      minX: width * 0.24,
      maxX: width * 0.76,
      minY: height * 0.64,
      maxY: height * 0.64,
    });
  }

  function resetFairyPosition() {
    fairy.x = width * 0.5;
    fairy.y = height * 0.48;
    fairy.targetX = fairy.x;
    fairy.targetY = fairy.y;
  }

  function startLevel1() {
    currentLevel = 1;
    gameMode = "playing";
    score = 0;
    level1Completed = false;
    level2Completed = false;
    level2Failed = false;
    levelTimeRemaining = 0;
    puzzleState.hasWater = false;
    puzzleState.hasLight = false;
    puzzleState.stonesActivated = 0;
    movingBlockers.length = 0;
    sparkles.length = 0;
    floatingRewards.length = 0;

    const titleEl = document.querySelector(".hud-title");
    if (titleEl) {
      titleEl.textContent = "Fairy Garden • Level 1: Training";
    }

    resetFairyPosition();
    initScenery();
    if (mainMenuEl) mainMenuEl.hidden = true;
    updateScoreHud();
  }

  function startLevel2() {
    currentLevel = 2;
    gameMode = "playing";
    if (level2Completed || level2Failed) {
      score = 0;
    }
    level1Completed = false;
    level2Completed = false;
    level2Failed = false;
    levelTimeRemaining = 90;
    puzzleState.hasWater = false;
    puzzleState.hasLight = false;
    puzzleState.stonesActivated = 0;
    sparkles.length = 0;
    floatingRewards.length = 0;

    for (const p of magicalPlants) {
      p.state = "damaged";
    }
    for (const s of magicStones) {
      s.activated = false;
    }

    const titleEl = document.querySelector(".hud-title");
    if (titleEl) {
      titleEl.textContent = "Fairy Garden • Level 2: Enchanted Challenge";
    }

    resetFairyPosition();
    initLevel2Blockers();
    initCollectibles();
    if (mainMenuEl) mainMenuEl.hidden = true;
    updateScoreHud();
    successBanner = { text: "Level 2: Enchanted Garden Challenge! Beat the 90s Timer!", timer: 150 };
  }

  function updateMovingBlockers(deltaSeconds) {
    if (currentLevel < 2) return;

    for (const b of movingBlockers) {
      b.x += b.vx * deltaSeconds;
      b.y += b.vy * deltaSeconds;

      if (b.vx !== 0) {
        if (b.x <= b.minX) {
          b.x = b.minX;
          b.vx = Math.abs(b.vx);
        } else if (b.x >= b.maxX) {
          b.x = b.maxX;
          b.vx = -Math.abs(b.vx);
        }
      }

      if (b.vy !== 0) {
        if (b.y <= b.minY) {
          b.y = b.minY;
          b.vy = Math.abs(b.vy);
        } else if (b.y >= b.maxY) {
          b.y = b.maxY;
          b.vy = -Math.abs(b.vy);
        }
      }
    }
  }

  function drawMovingBlockers() {
    if (currentLevel < 2) return;

    for (const b of movingBlockers) {
      ctx.save();
      if (b.kind === "stone") {
        ctx.translate(b.x, b.y);
        ctx.fillStyle = "#5a4fcf";
        ctx.shadowColor = "#c77dff";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#e0aaff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      } else if (b.kind === "barrier") {
        ctx.fillStyle = "#7f4f24";
        ctx.strokeStyle = "#ffd166";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 6);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawPuzzleObjects() {
    // 1. Water Source (Moonlit Spring)
    if (waterSource) {
      ctx.save();
      ctx.translate(waterSource.x, waterSource.y);
      const ripple = Math.sin(time * 0.07) * 2;
      ctx.fillStyle = "rgba(72, 202, 228, 0.35)";
      ctx.beginPath();
      ctx.ellipse(0, 0, waterSource.radius + 6 + ripple, 12 + ripple * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = puzzleState.hasWater ? "#48cae4" : "#90e0ef";
      ctx.shadowColor = "#48cae4";
      ctx.shadowBlur = puzzleState.hasWater ? 6 : 14;
      ctx.beginPath();
      ctx.ellipse(0, 0, waterSource.radius, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Magic Stones
    for (const s of magicStones) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.fillStyle = s.activated ? "#5a4fcf" : "#495057";
      ctx.beginPath();
      ctx.moveTo(-12, 10);
      ctx.lineTo(-8, -14);
      ctx.lineTo(0, -20);
      ctx.lineTo(9, -12);
      ctx.lineTo(12, 10);
      ctx.closePath();
      ctx.fill();

      // Rune symbol
      ctx.strokeStyle = s.activated ? "#e0aaff" : "#adb5bd";
      ctx.shadowColor = s.activated ? "#c77dff" : "transparent";
      ctx.shadowBlur = s.activated ? 12 : 0;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(0, 4);
      ctx.moveTo(-5, -3);
      ctx.lineTo(5, -3);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Light Source (Fairy Lantern)
    if (lightSource) {
      ctx.save();
      ctx.translate(lightSource.x, lightSource.y);
      ctx.strokeStyle = "#6c584c";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(0, -6);
      ctx.stroke();

      ctx.fillStyle = puzzleState.hasLight ? "#ffd166" : "#fff3b0";
      ctx.shadowColor = "#ffd166";
      ctx.shadowBlur = puzzleState.hasLight ? 8 : 18;
      ctx.beginPath();
      ctx.arc(0, -10, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawMushrooms() {
    for (const m of mushrooms) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.scale(m.scale, m.scale);

      // Stem
      ctx.fillStyle = "#e9ecef";
      ctx.beginPath();
      ctx.roundRect(-4, -14, 8, 16, 4);
      ctx.fill();

      // Cap glow
      ctx.fillStyle = m.capColor;
      ctx.shadowColor = m.capColor;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, -14, 14, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;

      // Spots
      ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
      ctx.beginPath();
      ctx.arc(-5, -20, 2, 0, Math.PI * 2);
      ctx.arc(4, -18, 1.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function drawGrass() {
    const baseY = height;
    for (const b of grassBlades) {
      const sway = Math.sin(time * 0.025 + b.phase) * 5 + b.lean;
      ctx.strokeStyle = `hsla(${b.hue}, 48%, 28%, 0.78)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x, baseY);
      ctx.quadraticCurveTo(b.x + sway * 0.5, baseY - b.height * 0.55, b.x + sway, baseY - b.height);
      ctx.stroke();
    }
  }

  function drawFlowers() {
    for (const f of flowers) {
      if (f.growth < 1) {
        f.growth = Math.min(1, f.growth + 0.05);
      }

      const sway = Math.sin(time * 0.03 + f.phase) * 4;
      const topX = f.x + sway;
      const topY = f.y - f.stemHeight * f.growth;

      // Stem
      ctx.strokeStyle = "#52b788";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.quadraticCurveTo(f.x + sway * 0.4, (f.y + topY) * 0.5, topX, topY);
      ctx.stroke();

      // Bloom
      ctx.save();
      ctx.translate(topX, topY);
      ctx.scale(f.growth, f.growth);

      ctx.shadowColor = f.palette.glow;
      ctx.shadowBlur = 14;
      ctx.fillStyle = f.palette.petal;

      for (let i = 0; i < f.petalCount; i++) {
        const angle = (Math.PI * 2 * i) / f.petalCount;
        ctx.save();
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.ellipse(0, -f.petalSize * 0.85, f.petalSize * 0.42, f.petalSize * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.shadowBlur = 0;
      ctx.fillStyle = f.palette.center;
      ctx.beginPath();
      ctx.arc(0, 0, f.petalSize * 0.42, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function drawFireflies() {
    for (const f of fireflies) {
      f.x += f.vx + Math.sin(time * 0.015 + f.phase) * 0.2;
      f.y += f.vy + Math.cos(time * 0.015 + f.phase) * 0.15;

      if (f.x < -10) f.x = width + 10;
      if (f.x > width + 10) f.x = -10;
      if (f.y < height * 0.2) f.y = height * 0.9;
      if (f.y > height * 0.95) f.y = height * 0.25;

      const glowAlpha = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.04 + f.phase));
      ctx.fillStyle = `rgba(216, 255, 148, ${glowAlpha.toFixed(2)})`;
      ctx.shadowColor = "rgba(216, 255, 148, 0.8)";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  function drawSparkles() {
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const sp = sparkles[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.life -= sp.decay;

      if (sp.life <= 0) {
        sparkles.splice(i, 1);
        continue;
      }

      ctx.globalAlpha = sp.life;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function clampFairyPosition() {
    const minX = fairy.padding;
    const maxX = Math.max(minX, width - fairy.padding);
    const minY = fairy.padding;
    const maxY = Math.max(minY, height - fairy.padding);

    fairy.targetX = Math.max(minX, Math.min(maxX, fairy.targetX));
    fairy.targetY = Math.max(minY, Math.min(maxY, fairy.targetY));
    fairy.x = Math.max(minX, Math.min(maxX, fairy.x));
    fairy.y = Math.max(minY, Math.min(maxY, fairy.y));
  }

  function pushOutOfCircle(cx, cy, cr) {
    const dx = fairy.x - cx;
    const dy = fairy.y - cy;
    const minDist = fairy.radius + cr;
    const distSq = dx * dx + dy * dy;

    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq) || 0.001;
      const overlap = minDist - dist;
      fairy.x += (dx / dist) * overlap;
      fairy.y += (dy / dist) * overlap;
    }
  }

  function pushOutOfRect(rx, ry, rw, rh) {
    const closestX = Math.max(rx, Math.min(fairy.x, rx + rw));
    const closestY = Math.max(ry, Math.min(fairy.y, ry + rh));
    const dx = fairy.x - closestX;
    const dy = fairy.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < fairy.radius * fairy.radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.001) {
        const overlap = fairy.radius - dist;
        fairy.x += (dx / dist) * overlap;
        fairy.y += (dy / dist) * overlap;
      } else {
        // Fallback if center is inside rect
        fairy.y = ry - fairy.radius;
      }
    }
  }

  function resolveObstacleCollisions() {
    // 1. Trees (trunk base collider)
    for (const t of trees) {
      pushOutOfCircle(t.x, t.y - 10, 16);
    }

    // 2. Rocks (elliptical/circular collider)
    for (const r of rocks) {
      pushOutOfCircle(r.x, r.y, Math.max(r.rx, r.ry) * 0.78);
    }

    // 3. Fences (AABB collider)
    for (const f of fences) {
      pushOutOfRect(f.x, f.y - 2, f.w, f.h);
    }

    // 4. Moving Blockers (Level 2+)
    if (currentLevel >= 2) {
      for (const b of movingBlockers) {
        if (b.kind === "stone") {
          pushOutOfCircle(b.x, b.y, b.radius);
        } else if (b.kind === "barrier") {
          pushOutOfRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
        }
      }
    }
  }

  function updateFairyMovement() {
    if (gameMode !== "playing" || level2Failed) {
      fairy.wingPhase += 0.12;
      return;
    }
    let dx = 0;
    let dy = 0;

    if (keysPressed.has("w") || keysPressed.has("arrowup")) dy -= 1;
    if (keysPressed.has("s") || keysPressed.has("arrowdown")) dy += 1;
    if (keysPressed.has("a") || keysPressed.has("arrowleft")) dx -= 1;
    if (keysPressed.has("d") || keysPressed.has("arrowright")) dx += 1;

    if (dx !== 0 || dy !== 0) {
      if (dx !== 0 && dy !== 0) {
        const inv = 1 / Math.SQRT2;
        dx *= inv;
        dy *= inv;
      }
      fairy.targetX += dx * fairy.speed;
      fairy.targetY += dy * fairy.speed;
    }

    fairy.x += (fairy.targetX - fairy.x) * 0.14;
    fairy.y += (fairy.targetY - fairy.y) * 0.14;

    resolveObstacleCollisions();
    clampFairyPosition();

    // Keep target synced with resolved position when using keyboard
    if (dx !== 0 || dy !== 0) {
      fairy.targetX = fairy.x;
      fairy.targetY = fairy.y;
      if (time % 6 === 0 && sparkles.length < 120) {
        spawnSparkles(fairy.x, fairy.y + 8, "#ffe8a3", 1);
      }
    }

    fairy.wingPhase += 0.24;
  }

  function drawInteractionPrompt() {
    const target = getNearestInteractable();
    if (!target) return;

    const label = target.label;
    const px = target.x;
    const py = target.y + Math.sin(time * 0.08) * 3;

    ctx.save();
    ctx.font = "600 13px 'Trebuchet MS', 'Segoe UI', sans-serif";
    const textWidth = ctx.measureText(label).width;
    const boxW = textWidth + 20;
    const boxH = 26;

    ctx.fillStyle = "rgba(10, 20, 40, 0.82)";
    ctx.strokeStyle = "rgba(255, 232, 163, 0.7)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(px - boxW / 2, py - boxH / 2, boxW, boxH, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffe8a3";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, px, py + 0.5);
    ctx.restore();
  }

  function drawFloatingRewards() {
    for (let i = floatingRewards.length - 1; i >= 0; i--) {
      const r = floatingRewards[i];
      r.y -= 0.7;
      r.life -= 0.018;
      if (r.life <= 0) {
        floatingRewards.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = r.life;
      ctx.font = "700 18px 'Trebuchet MS', 'Segoe UI', sans-serif";
      ctx.fillStyle = "#ffe8a3";
      ctx.shadowColor = "rgba(255, 209, 102, 0.85)";
      ctx.shadowBlur = 10;
      ctx.textAlign = "center";
      ctx.fillText(r.text, r.x, r.y);
      ctx.restore();
    }
  }

  function drawLevelCompleteOverlay() {
    if (!level1Completed && !level2Completed && !level2Failed) return;

    ctx.save();
    const boxW = Math.min(480, width - 40);
    const boxH = 126;
    const bx = width / 2;
    const by = height * 0.34;

    ctx.fillStyle = "rgba(10, 24, 42, 0.9)";
    ctx.strokeStyle = level2Failed ? "rgba(255, 143, 171, 0.85)" : "rgba(255, 232, 163, 0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx - boxW / 2, by - boxH / 2, boxW, boxH, 18);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (level1Completed) {
      ctx.font = "700 24px 'Trebuchet MS', 'Segoe UI', sans-serif";
      ctx.fillStyle = "#ffe8a3";
      ctx.fillText("Level 1 Complete!", bx, by - 26);

      ctx.font = "600 15px 'Trebuchet MS', 'Segoe UI', sans-serif";
      ctx.fillStyle = "#9ef0c8";
      ctx.fillText(`All ${magicalPlants.length} Magical Plants Restored • Score: ${score}`, bx, by + 6);

      ctx.font = "400 13px 'Trebuchet MS', 'Segoe UI', sans-serif";
      ctx.fillStyle = "rgba(244, 247, 255, 0.85)";
      ctx.fillText("Press ENTER to advance to Level 2 (Moving Blockers & Timer)", bx, by + 36);
    } else if (level2Completed) {
      ctx.font = "700 24px 'Trebuchet MS', 'Segoe UI', sans-serif";
      ctx.fillStyle = "#ffe8a3";
      ctx.fillText("Level 2 Complete!", bx, by - 26);

      ctx.font = "600 15px 'Trebuchet MS', 'Segoe UI', sans-serif";
      ctx.fillStyle = "#9ef0c8";
      ctx.fillText(`Enchanted Garden Restored! • Final Score: ${score}`, bx, by + 6);

      ctx.font = "400 13px 'Trebuchet MS', 'Segoe UI', sans-serif";
      ctx.fillStyle = "rgba(244, 247, 255, 0.85)";
      ctx.fillText("Press R to replay Level 2", bx, by + 36);
    } else if (level2Failed) {
      ctx.font = "700 24px 'Trebuchet MS', 'Segoe UI', sans-serif";
      ctx.fillStyle = "#ff8fab";
      ctx.fillText("Time's Up!", bx, by - 26);

      ctx.font = "600 15px 'Trebuchet MS', 'Segoe UI', sans-serif";
      ctx.fillStyle = "#f4f7ff";
      ctx.fillText(`The Enchanted Garden needs you • Score: ${score}`, bx, by + 6);

      ctx.font = "400 13px 'Trebuchet MS', 'Segoe UI', sans-serif";
      ctx.fillStyle = "rgba(244, 247, 255, 0.85)";
      ctx.fillText("Press R to retry Level 2", bx, by + 36);
    }

    ctx.restore();
  }

  function drawSuccessBanner() {
    if (successBanner.timer <= 0) return;
    successBanner.timer -= 1;

    const alpha = Math.min(1, successBanner.timer / 30);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = "700 16px 'Trebuchet MS', 'Segoe UI', sans-serif";
    const textWidth = ctx.measureText(successBanner.text).width;
    const boxW = textWidth + 32;
    const boxH = 34;
    const bx = width / 2;
    const by = 68;

    ctx.fillStyle = "rgba(16, 48, 42, 0.85)";
    ctx.strokeStyle = "rgba(158, 240, 200, 0.8)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bx - boxW / 2, by - boxH / 2, boxW, boxH, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#9ef0c8";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(successBanner.text, bx, by + 0.5);
    ctx.restore();
  }

  function drawFairy() {
    updateFairyMovement();

    const idleBob = Math.sin(time * 0.055) * 6;
    const idleTilt = Math.sin(time * 0.03) * 0.06;
    const fx = fairy.x;
    const fy = fairy.y + idleBob;
    const wingFlutter = Math.sin(fairy.wingPhase) * 0.28;

    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(idleTilt);

    // Soft magical aura for clear visibility
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 38);
    aura.addColorStop(0, "rgba(255, 240, 180, 0.48)");
    aura.addColorStop(0.55, "rgba(160, 224, 255, 0.22)");
    aura.addColorStop(1, "rgba(160, 224, 255, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();

    // Iridescent fairy wings (upper & lower pairs)
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(wingFlutter);

      // Upper wing
      const upperGrad = ctx.createLinearGradient(0, -14, 24, -4);
      upperGrad.addColorStop(0, "rgba(189, 224, 254, 0.85)");
      upperGrad.addColorStop(1, "rgba(205, 180, 219, 0.55)");
      ctx.fillStyle = upperGrad;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(2, -4);
      ctx.quadraticCurveTo(24, -22, 26, -6);
      ctx.quadraticCurveTo(22, 4, 2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Lower wing
      ctx.fillStyle = "rgba(155, 246, 255, 0.6)";
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.quadraticCurveTo(18, 4, 16, 14);
      ctx.quadraticCurveTo(8, 14, 2, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    // Colorful petal dress
    const dressGrad = ctx.createLinearGradient(0, -2, 0, 18);
    dressGrad.addColorStop(0, "#ff70a6");
    dressGrad.addColorStop(1, "#9d4edd");
    ctx.fillStyle = dressGrad;
    ctx.beginPath();
    ctx.moveTo(-5, -2);
    ctx.lineTo(5, -2);
    ctx.lineTo(10, 16);
    ctx.quadraticCurveTo(0, 20, -10, 16);
    ctx.closePath();
    ctx.fill();

    // Golden sash
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(-5, -2, 10, 3);

    // Legs / tiny boots
    ctx.strokeStyle = "#ffe5d9";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-3, 16);
    ctx.lineTo(-4, 22);
    ctx.moveTo(3, 16);
    ctx.lineTo(4, 22);
    ctx.stroke();

    // Head
    ctx.fillStyle = "#ffe5d9";
    ctx.beginPath();
    ctx.arc(0, -10, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // Flowing hair
    ctx.fillStyle = "#ffbe0b";
    ctx.beginPath();
    ctx.arc(0, -12, 6.8, Math.PI, 0);
    ctx.lineTo(7, -6);
    ctx.quadraticCurveTo(0, -9, -7, -6);
    ctx.closePath();
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#2b2d42";
    ctx.beginPath();
    ctx.arc(-2.2, -9.5, 1, 0, Math.PI * 2);
    ctx.arc(2.2, -9.5, 1, 0, Math.PI * 2);
    ctx.fill();

    // Tiny glowing wand
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6, 2);
    ctx.lineTo(14, -6);
    ctx.stroke();

    ctx.fillStyle = "#fff3b0";
    ctx.shadowColor = "#ffe599";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(15, -7, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  function animate(now = performance.now()) {
    const deltaSeconds = Math.min(0.1, (now - lastFrameTime) / 1000);
    lastFrameTime = now;
    time += 1;
    updateTimer(deltaSeconds);
    updateMovingBlockers(deltaSeconds);
    drawSkyAndMoon();
    drawHillsAndMeadow();
    drawTrees();
    drawFences();
    drawBushes();
    drawRocks();
    drawMushrooms();
    drawPuzzleObjects();
    drawMovingBlockers();
    drawCollectibles();
    drawMagicalPlants();
    drawFlowers();
    drawGrass();
    drawFireflies();
    drawSparkles();
    drawFairy();
    checkCollectibles();
    drawInteractionPrompt();
    drawFloatingRewards();
    drawSuccessBanner();
    drawLevelCompleteOverlay();

    requestAnimationFrame(animate);
  }

  canvas.addEventListener("pointermove", (event) => {
    fairy.targetX = event.clientX;
    fairy.targetY = event.clientY;
  });

  canvas.addEventListener("pointerdown", (event) => {
    fairy.targetX = event.clientX;
    fairy.targetY = event.clientY;
    plantFlower(event.clientX, event.clientY);
  });

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      event.preventDefault();
      keysPressed.add(key);
    } else if (key === "enter" && level1Completed && currentLevel === 1) {
      startLevel2();
    } else if (key === "r" && currentLevel === 1 && level1Completed) {
      startLevel1();
    } else if (key === "r" && currentLevel === 2 && (level2Completed || level2Failed)) {
      startLevel2();
    } else if (key === "e" && !event.repeat && !level2Failed) {
      const target = getNearestInteractable();
      if (!target) return;

      if (target.kind === "water") {
        puzzleState.hasWater = true;
        playInteractSound();
        spawnSparkles(target.obj.x, target.obj.y, "#90e0ef", 16);
        successBanner = { text: "Collected Moonlit Water!", timer: 110 };
      } else if (target.kind === "stone") {
        target.obj.activated = true;
        puzzleState.stonesActivated += 1;
        playInteractSound();
        spawnSparkles(target.obj.x, target.obj.y - 6, "#c77dff", 16);
        successBanner = {
          text: `Magic Stone Activated (${puzzleState.stonesActivated}/${magicStones.length})`,
          timer: 110,
        };
      } else if (target.kind === "light") {
        puzzleState.hasLight = true;
        playInteractSound();
        spawnSparkles(target.obj.x, target.obj.y - 10, "#ffd166", 16);
        successBanner = { text: "Gathered Fairy Light!", timer: 110 };
      } else if (target.kind === "plant") {
        if (isPlantPuzzleSolved(target.obj)) {
          setPlantState(target.obj, "restored");
        } else {
          successBanner = { text: getPlantHint(target.obj), timer: 110 };
        }
      }
    }
  });

  window.addEventListener("keyup", (event) => {
    keysPressed.delete(event.key.toLowerCase());
  });

  window.addEventListener("blur", () => {
    keysPressed.clear();
  });

  if (playLevel1Btn) {
    playLevel1Btn.addEventListener("click", () => {
      ensureAudio();
      startLevel1();
    });
  }

  if (playLevel2Btn) {
    playLevel2Btn.addEventListener("click", () => {
      if (level2Unlocked) {
        ensureAudio();
        startLevel2();
      }
    });
  }

  if (muteBtn) {
    muteBtn.addEventListener("click", () => {
      ensureAudio();
      isMuted = !isMuted;
      if (masterGain) {
        masterGain.gain.value = isMuted ? 0 : 0.35;
      }
      muteBtn.textContent = isMuted ? "Sound: Off" : "Sound: On";
    });
  }

  if (instructionsBtn && instructionsPanel) {
    instructionsBtn.addEventListener("click", () => {
      instructionsPanel.hidden = !instructionsPanel.hidden;
    });
  }

  if (menuBtn && mainMenuEl) {
    menuBtn.addEventListener("click", () => {
      gameMode = "menu";
      mainMenuEl.hidden = false;
    });
  }

  window.addEventListener("resize", resizeCanvas);

  resizeCanvas();
  animate();
})();
