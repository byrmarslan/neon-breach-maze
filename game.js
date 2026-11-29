/**
 * NEON BREACH v2.1 // Quantum Labyrinth
 * Pure HTML5 Canvas, CSS3 & Vanilla JavaScript (Zero Dependencies)
 */

(function () {
  'use strict';
  const GameState = window.GameState = window.GameState || {};

  // ==========================================================================
  // 1. CONFIGURATION & CONSTANTS
  // ==========================================================================
  const CONFIG = {
    BASE_GRID: 19,
    GRID_INCREMENT: 4, // Level 1: 19x19, Level 2: 23x23, Level 3: 27x27...
    TILE_SIZE: 36,     // pixels per tile
    PLAYER_RADIUS: 12.5,
    PLAYER_SPEED: 160, // pixels per second
    ANTI_GRAV_DURATION: 1.3, // seconds (reduced as required)
    GROUND_VISION: 1.5,      // radius in tiles (tight raycasted line-of-sight)
    LEVITATION_VISION: 4.5,  // radius in tiles (still occluded by walls)
    START_ANTI_GRAV: 1,
    START_WALL_BREAKERS: 2,
    BREAKABLE_WALL_RATIO: 0.16,
    PROXIMITY_GLOW_DISTANCE: 4,
    MAP_SHIFT_INTERVAL: 120,
    MAP_SHIFT_INTERVAL_INCREMENT: 60,
    MAP_SHIFT_WARNING_DURATION: 2.5,
    GHOST_HUNTER_INTERVAL: 30,
    GHOST_HUNTER_DURATION: 5,
    GHOST_HUNTER_SPEED_RATIO: 0.475,
  };
  const CHECKPOINT_STORAGE_KEY = 'neon-breach-checkpoint-level';

  const TILE = {
    FLOOR: 0,
    SOLID_WALL: 1,
    BREAKABLE_WALL: 2,
    HAZARD_TRAP: 5,  // Electric floor grate
    SINGULARITY: 6,  // Unstable Singularity anomaly
    ALTAR: 7,        // Cosmic Altar pedestal
    EXIT: 9,         // Exit Portal
  };

  const THERMAL_TIERS = [
    { key: 'VERY_CLOSE', ratio: 0.05, rgb: [185, 28, 28],   pulseRate: 10.5, icon: '🌋' },
    { key: 'CLOSE',      ratio: 0.16, rgb: [239, 68, 68],   pulseRate: 7.2,  icon: '🔥' },
    { key: 'MID_CLOSE',  ratio: 0.28, rgb: [248, 113, 113], pulseRate: 4.8,  icon: '🌤️' },
    { key: 'MID_FAR',    ratio: 0.42, rgb: [37, 99, 235],   pulseRate: 3.2,  icon: '🌊' },
    { key: 'FAR',        ratio: 0.58, rgb: [56, 189, 248],  pulseRate: 2.0,  icon: '❄️' },
    { key: 'VERY_FAR',   ratio: 0.75, rgb: [186, 230, 253], pulseRate: 1.2,  icon: '🧊' }
  ];

  function calculateThermalState(ratio, dist) {
    let rgb, pulseRate, tierKey, icon;

    if (ratio <= THERMAL_TIERS[0].ratio) {
      rgb = [...THERMAL_TIERS[0].rgb];
      pulseRate = THERMAL_TIERS[0].pulseRate;
      tierKey = THERMAL_TIERS[0].key;
      icon = THERMAL_TIERS[0].icon;
    } else if (ratio >= THERMAL_TIERS[THERMAL_TIERS.length - 1].ratio) {
      const last = THERMAL_TIERS[THERMAL_TIERS.length - 1];
      rgb = [...last.rgb];
      pulseRate = last.pulseRate;
      tierKey = last.key;
      icon = last.icon;
    } else {
      let idx = 0;
      for (let i = 0; i < THERMAL_TIERS.length - 1; i++) {
        if (ratio >= THERMAL_TIERS[i].ratio && ratio <= THERMAL_TIERS[i + 1].ratio) {
          idx = i;
          break;
        }
      }
      const k1 = THERMAL_TIERS[idx];
      const k2 = THERMAL_TIERS[idx + 1];
      const t = (ratio - k1.ratio) / (k2.ratio - k1.ratio);

      const r = Math.round(k1.rgb[0] + t * (k2.rgb[0] - k1.rgb[0]));
      const g = Math.round(k1.rgb[1] + t * (k2.rgb[1] - k1.rgb[1]));
      const b = Math.round(k1.rgb[2] + t * (k2.rgb[2] - k1.rgb[2]));
      rgb = [r, g, b];
      pulseRate = k1.pulseRate + t * (k2.pulseRate - k1.pulseRate);

      if (t < 0.5) {
        tierKey = k1.key;
        icon = k1.icon;
      } else {
        tierKey = k2.key;
        icon = k2.icon;
      }
    }

    return {
      tierKey,
      cssClass: tierKey.toLowerCase(),
      rgb,
      rgbStr: `${rgb[0]}, ${rgb[1]}, ${rgb[2]}`,
      color: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`,
      pulseRate,
      icon,
      dist,
      ratio
    };
  }

  // ==========================================================================
  // 2. PROCEDURAL SOUND SYNTHESIZER (Web Audio API)
  // ==========================================================================
  class SoundSystem {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    toggle() {
      this.enabled = !this.enabled;
      return this.enabled;
    }

    playWallBreak() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.25);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.06));
      }

      const whiteNoise = this.ctx.createBufferSource();
      whiteNoise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(120, now + 0.24);

      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.7, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.24);

      whiteNoise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);
      whiteNoise.start(now);

      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.22);
      oscGain.gain.setValueAtTime(0.8, now);
      oscGain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
      osc.connect(oscGain);
      oscGain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    }

    playLevitate() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.35);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.35, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.38);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    }

    playTrapped() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(130, now);
      osc.frequency.setValueAtTime(90, now + 0.15);
      osc.frequency.setValueAtTime(65, now + 0.3);

      gain.gain.setValueAtTime(0.6, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.48);
    }

    playHazard() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.setValueAtTime(80, now + 0.1);

      gain.gain.setValueAtTime(0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.28);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    playMapShiftWarning() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.linearRampToValueAtTime(880, now + 0.2);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    }

    playMapShift() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.4);

      gain.gain.setValueAtTime(0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.48);
    }

    playTeleport(isWin) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isWin ? 'sine' : 'sawtooth';
      if (isWin) {
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(1200, now + 0.45);
      } else {
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.5);
      }

      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.52);
    }

    playReward() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const notes = [587.33, 739.99, 880.0, 1174.66];
      notes.forEach((freq, idx) => {
        const now = this.ctx.currentTime + idx * 0.08;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.32);
      });
    }

    playVictory() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const now = this.ctx.currentTime + idx * 0.11;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.45);
      });
    }

    playTone(freq, duration = 0.15) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playEmptyClick() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  }

  // ==========================================================================
  // 4. MAZE GENERATION & PATHFINDING
  // ==========================================================================
  class Maze {
    constructor(cols, rows) {
      this.cols = cols;
      this.rows = rows;
      this.grid = [];
      this.startPos = { r: 1, c: 1 };
      this.exitPos = { r: rows - 2, c: cols - 2 };
      this.breakableCrackOffsets = new Map();
      this.traps = [];
      this.singularities = [];
      this.altars = [];
      this.generate();
    }

    generate() {
      // 1. Initialize grid with solid walls
      this.grid = [];
      for (let r = 0; r < this.rows; r++) {
        this.grid.push(new Array(this.cols).fill(TILE.SOLID_WALL));
      }

      // 2. Recursive Backtracker using stack
      const stack = [];
      const startR = 1;
      const startC = 1;
      this.grid[startR][startC] = TILE.FLOOR;
      stack.push([startR, startC]);

      while (stack.length > 0) {
        const [cr, cc] = stack[stack.length - 1];
        const neighbors = [];
        const dirs = [
          [-2, 0, -1, 0],
          [2, 0, 1, 0],
          [0, -2, 0, -1],
          [0, 2, 0, 1],
        ];

        for (const [dr, dc, wr, wc] of dirs) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr > 0 && nr < this.rows - 1 && nc > 0 && nc < this.cols - 1) {
            if (this.grid[nr][nc] === TILE.SOLID_WALL) {
              neighbors.push([nr, nc, cr + wr, cc + wc]);
            }
          }
        }

        if (neighbors.length > 0) {
          const [nextR, nextC, wallR, wallC] = neighbors[Math.floor(Math.random() * neighbors.length)];
          this.grid[wallR][wallC] = TILE.FLOOR;
          this.grid[nextR][nextC] = TILE.FLOOR;
          stack.push([nextR, nextC]);
        } else {
          stack.pop();
        }
      }

      // 3. Strategic Breakable Walls (~16% of eligible separating walls)
      const eligibleWalls = [];
      for (let r = 1; r < this.rows - 1; r++) {
        for (let c = 1; c < this.cols - 1; c++) {
          if (this.grid[r][c] === TILE.SOLID_WALL) {
            const hSeparates = this.grid[r][c - 1] === TILE.FLOOR && this.grid[r][c + 1] === TILE.FLOOR;
            const vSeparates = this.grid[r - 1][c] === TILE.FLOOR && this.grid[r + 1][c] === TILE.FLOOR;
            if (hSeparates || vSeparates) {
              eligibleWalls.push([r, c]);
            }
          }
        }
      }

      for (let i = eligibleWalls.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [eligibleWalls[i], eligibleWalls[j]] = [eligibleWalls[j], eligibleWalls[i]];
      }

      const countToConvert = Math.max(5, Math.floor(eligibleWalls.length * CONFIG.BREAKABLE_WALL_RATIO));
      this.breakableCrackOffsets.clear();

      for (let i = 0; i < countToConvert && i < eligibleWalls.length; i++) {
        const [r, c] = eligibleWalls[i];
        this.grid[r][c] = TILE.BREAKABLE_WALL;

        const cracks = [];
        const numCracks = 2 + Math.floor(Math.random() * 2);
        for (let k = 0; k < numCracks; k++) {
          const sideA = Math.random() < 0.5 ? 0.2 : 0.8;
          const sideB = 1.0 - sideA;
          cracks.push({
            x1: sideA + (Math.random() - 0.5) * 0.2,
            y1: 0.15 + Math.random() * 0.2,
            mx: 0.5 + (Math.random() - 0.5) * 0.3,
            my: 0.5 + (Math.random() - 0.5) * 0.3,
            x2: sideB + (Math.random() - 0.5) * 0.2,
            y2: 0.85 - Math.random() * 0.2,
          });
        }
        this.breakableCrackOffsets.set(`${r},${c}`, cracks);
      }

      // 4. RANDOM START & EXIT
      this.placeRandomStartAndExit();

      // 5. HAZARDS & FLOOR TRAPS
      this.placeHazardTraps();

      // 6. UNSTABLE SINGULARITIES & COSMIC ALTARS
      this.placeEncounters();
    }

    placeRandomStartAndExit() {
      const floors = [];
      for (let r = 1; r < this.rows - 1; r++) {
        for (let c = 1; c < this.cols - 1; c++) {
          if (this.grid[r][c] === TILE.FLOOR) {
            floors.push({ r, c });
          }
        }
      }

      const startCandidate = floors[Math.floor(Math.random() * floors.length)];
      this.startPos = { r: startCandidate.r, c: startCandidate.c };

      const distMap = this.computeBFS(this.startPos);
      const span = (this.cols - 2) + (this.rows - 2);
      const minDistance = Math.floor(span * 0.60);

      let validExits = [];
      let maxDist = 0;
      let furthestCell = null;

      for (const cell of floors) {
        const d = distMap.get(`${cell.r},${cell.c}`);
        if (d !== undefined) {
          if (d > maxDist) {
            maxDist = d;
            furthestCell = cell;
          }
          if (d >= minDistance) {
            validExits.push(cell);
          }
        }
      }

      if (validExits.length > 0) {
        this.exitPos = validExits[Math.floor(Math.random() * validExits.length)];
      } else if (furthestCell) {
        this.exitPos = furthestCell;
      } else {
        this.exitPos = { r: this.rows - 2, c: this.cols - 2 };
      }

      this.grid[this.exitPos.r][this.exitPos.c] = TILE.EXIT;
    }

    computeBFS(start, treatWallsAsBlock = true) {
      const dist = new Map();
      const queue = [[start.r, start.c]];
      dist.set(`${start.r},${start.c}`, 0);

      while (queue.length > 0) {
        const [cr, cc] = queue.shift();
        const d = dist.get(`${cr},${cc}`);

        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (const [dr, dc] of dirs) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr > 0 && nr < this.rows - 1 && nc > 0 && nc < this.cols - 1) {
            const key = `${nr},${nc}`;
            if (!dist.has(key)) {
              const tile = this.grid[nr][nc];
              let isPassable = false;
              if (treatWallsAsBlock) {
                isPassable = (tile === TILE.FLOOR || tile === TILE.EXIT || tile === TILE.HAZARD_TRAP || tile === TILE.SINGULARITY || tile === TILE.ALTAR);
              } else {
                isPassable = true;
              }
              if (isPassable) {
                dist.set(key, d + 1);
                queue.push([nr, nc]);
              }
            }
          }
        }
      }
      return dist;
    }

    placeHazardTraps() {
      this.traps = [];
      // Requirement: Spawn only 1 trap on smaller levels (<= 23) and at most 2 on larger levels
      const numTraps = this.cols <= 23 ? 1 : 2;
      const floors = [];
      const pathSet = this.findShortestPathCells(this.startPos, this.exitPos);

      for (let r = 2; r < this.rows - 2; r++) {
        for (let c = 2; c < this.cols - 2; c++) {
          if (this.grid[r][c] === TILE.FLOOR) {
            const onCritPath = pathSet.has(`${r},${c}`);
            if (!onCritPath && (r !== this.startPos.r || c !== this.startPos.c) && (r !== this.exitPos.r || c !== this.exitPos.c)) {
              floors.push({ r, c });
            }
          }
        }
      }

      for (let i = 0; i < numTraps && floors.length > 0; i++) {
        const idx = Math.floor(Math.random() * floors.length);
        const { r, c } = floors.splice(idx, 1)[0];
        this.grid[r][c] = TILE.HAZARD_TRAP;
        this.traps.push({ r, c, active: true });
      }
    }

    placeEncounters() {
      this.singularities = [];
      this.altars = [];

      const openCells = [];
      for (let r = 2; r < this.rows - 2; r++) {
        for (let c = 2; c < this.cols - 2; c++) {
          if (this.grid[r][c] === TILE.FLOOR) {
            if ((r !== this.startPos.r || c !== this.startPos.c) && (r !== this.exitPos.r || c !== this.exitPos.c)) {
              openCells.push({ r, c });
            }
          }
        }
      }

      for (let i = openCells.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [openCells[i], openCells[j]] = [openCells[j], openCells[i]];
      }

      const numSingularities = 1;
      for (let i = 0; i < numSingularities && openCells.length > 0; i++) {
        const { r, c } = openCells.pop();
        this.grid[r][c] = TILE.SINGULARITY;
        this.singularities.push({ r, c, active: true });
      }

      const numAltars = 3 + Math.floor((this.cols - CONFIG.BASE_GRID) / 8) + Math.floor(Math.random() * 2);
      for (let i = 0; i < numAltars && openCells.length > 0; i++) {
        const { r, c } = openCells.pop();
        this.grid[r][c] = TILE.ALTAR;
        this.altars.push({ r, c, active: true });
      }
    }

    findShortestPathCells(start, end) {
      const parent = new Map();
      const queue = [[start.r, start.c]];
      parent.set(`${start.r},${start.c}`, null);

      while (queue.length > 0) {
        const [cr, cc] = queue.shift();
        if (cr === end.r && cc === end.c) break;

        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (const [dr, dc] of dirs) {
          const nr = cr + dr;
          const nc = cc + dc;
          const key = `${nr},${nc}`;
          if (!parent.has(key)) {
            const tile = this.get(nr, nc);
            if (tile === TILE.FLOOR || tile === TILE.EXIT || tile === TILE.HAZARD_TRAP) {
              parent.set(key, [cr, cc]);
              queue.push([nr, nc]);
            }
          }
        }
      }

      const pathSet = new Set();
      let curr = [end.r, end.c];
      while (curr) {
        pathSet.add(`${curr[0]},${curr[1]}`);
        curr = parent.get(`${curr[0]},${curr[1]}`);
      }
      return pathSet;
    }

    isTileSolidForPlayer(r, c, isLevitating) {
      if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) return true;

      const tile = this.grid[r][c];
      const isBoundary = r <= 0 || r >= this.rows - 1 || c <= 0 || c >= this.cols - 1;

      if (isLevitating) {
        return isBoundary;
      }

      return tile === TILE.SOLID_WALL || tile === TILE.BREAKABLE_WALL;
    }

    get(r, c) {
      if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) {
        return TILE.SOLID_WALL;
      }
      return this.grid[r][c];
    }

    set(r, c, val) {
      if (r >= 0 && r < this.rows && c >= 0 && c < this.cols) {
        this.grid[r][c] = val;
      }
    }

    openSafeZone(center) {
      const startRow = Math.max(1, Math.min(this.rows - 4, center.r - 1));
      const startCol = Math.max(1, Math.min(this.cols - 4, center.c - 1));
      for (let r = startRow; r < startRow + 3; r++) {
        for (let c = startCol; c < startCol + 3; c++) {
          if (this.grid[r][c] !== TILE.EXIT) this.grid[r][c] = TILE.FLOOR;
        }
      }
    }

    ensureReachable(start, end) {
      if (this.computeBFS(start).has(`${end.r},${end.c}`)) return;

      let r = start.r;
      let c = start.c;
      while (c !== end.c) {
        c += Math.sign(end.c - c);
        if (this.grid[r][c] !== TILE.EXIT) this.grid[r][c] = TILE.FLOOR;
      }
      while (r !== end.r) {
        r += Math.sign(end.r - r);
        if (this.grid[r][c] !== TILE.EXIT) this.grid[r][c] = TILE.FLOOR;
      }
    }

    findNearestSafeFloor(worldX, worldY) {
      let nearest = null;
      let shortestDistance = Infinity;
      const tileSize = CONFIG.TILE_SIZE;

      for (let r = 1; r < this.rows - 1; r++) {
        for (let c = 1; c < this.cols - 1; c++) {
          if (this.grid[r][c] !== TILE.FLOOR) continue;

          const centerX = c * tileSize + tileSize / 2;
          const centerY = r * tileSize + tileSize / 2;
          const distance = Math.hypot(centerX - worldX, centerY - worldY);
          if (distance < shortestDistance) {
            shortestDistance = distance;
            nearest = { r, c };
          }
        }
      }

      if (!nearest) throw new Error('Maze has no safe floor tile for levitation landing.');
      return nearest;
    }

    limitHazardTraps(count) {
      const availableTraps = this.traps.filter(trap => this.grid[trap.r][trap.c] === TILE.HAZARD_TRAP);
      const retainedTraps = availableTraps.slice(0, count);
      for (const trap of availableTraps.slice(count)) {
        this.grid[trap.r][trap.c] = TILE.FLOOR;
      }
      this.traps = retainedTraps;
    }
  }

  class ParticleSystem {
    constructor() {
      this.particles = [];
      this.floatingTexts = [];
    }

    spawnParticles(count, createParticle) {
      for (let i = 0; i < count; i++) {
        this.particles.push(createParticle());
      }
    }

    spawnDebris(x, y, count = 26) {
      this.spawnParticles(count, () => {
        const angle = Math.random() * Math.PI * 2;
        const speed = 40 + Math.random() * 160;
        return {
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2.5 + Math.random() * 4.5,
          color: Math.random() > 0.3 ? '#f59e0b' : '#fbbf24',
          alpha: 1.0,
          decay: 1.8 + Math.random() * 1.5,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 8,
        };
      });
    }

    spawnQuantumGlitch(x, y, count = 35) {
      this.spawnParticles(count, () => {
        const angle = Math.random() * Math.PI * 2;
        const speed = 60 + Math.random() * 160;
        return {
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2.5 + Math.random() * 4,
          color: Math.random() > 0.4 ? '#f43f5e' : '#a855f7',
          alpha: 1.0,
          decay: 2.0 + Math.random() * 1.5,
          rotation: 0,
          vRot: 0,
        };
      });
    }

    spawnCelebration(x, y, count = 50) {
      this.spawnParticles(count, () => {
        const angle = Math.random() * Math.PI * 2;
        const speed = 50 + Math.random() * 200;
        return {
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 3 + Math.random() * 4.5,
          color: ['#10b981', '#34d399', '#38bdf8', '#fbbf24', '#c084fc', '#ef4444'][Math.floor(Math.random() * 6)],
          alpha: 1.0,
          decay: 0.8 + Math.random() * 1.0,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 10,
        };
      });
    }

    spawnFloatText(text, x, y, color = '#38bdf8') {
      this.floatingTexts.push({
        text, x, y, vy: -35, alpha: 1.0, color,
      });
    }

    update(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.88, dt * 60);
        p.vy *= Math.pow(0.88, dt * 60);
        p.rotation += p.vRot * dt;
        p.alpha -= p.decay * dt;

        if (p.alpha <= 0) {
          this.particles.splice(i, 1);
        }
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const t = this.floatingTexts[i];
        t.y += t.vy * dt;
        t.alpha -= 1.2 * dt;
        if (t.alpha <= 0) {
          this.floatingTexts.splice(i, 1);
        }
      }
    }

    draw(ctx) {
      for (const p of this.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      }

      for (const t of this.floatingTexts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, t.alpha);
        ctx.font = 'bold 12px monospace';
        ctx.fillStyle = t.color;
        ctx.textAlign = 'center';
        ctx.shadowColor = t.color;
        ctx.shadowBlur = 6;
        ctx.fillText(t.text, t.x, t.y);
        ctx.restore();
      }
    }

    clear() {
      this.particles = [];
      this.floatingTexts = [];
    }

  }
  class Player {
    constructor(startX, startY, soundSystem, particleSystem) {
      this.startX = startX;
      this.startY = startY;
      this.x = startX;
      this.y = startY;
      this.radius = CONFIG.PLAYER_RADIUS;
      this.facing = { x: 1, y: 0 };

      this.sound = soundSystem;
      this.particles = particleSystem;

      this.wallBreakers = CONFIG.START_WALL_BREAKERS;
      this.antiGravCharges = CONFIG.START_ANTI_GRAV;   // 1

      this.wallsDestroyedCount = 0;

      this.isLevitating = false;
      this.antiGravTimer = 0;
      this.visualScale = 1.0;
      this.pulsePhase = 0;

      // Vision interpolation (Ground vision reduced to 1.5 tiles; Levitation is 4.5 tiles)
      this.currentVisionRadius = CONFIG.GROUND_VISION * CONFIG.TILE_SIZE;
      this.thermalState = calculateThermalState(0.8, 1000);
    }

    reset(startX, startY) {
      this.startX = startX;
      this.startY = startY;
      this.x = startX;
      this.y = startY;
      this.facing = { x: 1, y: 0 };
      this.isLevitating = false;
      this.antiGravTimer = 0;
      this.visualScale = 1.0;
      this.wallBreakers = CONFIG.START_WALL_BREAKERS;
      this.antiGravCharges = CONFIG.START_ANTI_GRAV;
      this.wallsDestroyedCount = 0;
      this.currentVisionRadius = CONFIG.GROUND_VISION * CONFIG.TILE_SIZE;
    }

    triggerAntiGravity() {
      if (this.isLevitating) return false;
      if (this.antiGravCharges <= 0) {
        this.sound.playEmptyClick();
        return false;
      }

      this.antiGravCharges--;
      this.isLevitating = true;
      this.antiGravTimer = CONFIG.ANTI_GRAV_DURATION;
      this.sound.playLevitate();
      this.particles.spawnFloatText('ANTI-GRAV AERIAL SCOUT (4.5 Tiles)', this.x, this.y - 22, '#c084fc');
      return true;
    }

    breakWallFacing(maze) {
      if (this.wallBreakers <= 0) {
        this.sound.playEmptyClick();
        return { success: false, reason: 'NO_CHARGES' };
      }

      const tileSize = CONFIG.TILE_SIZE;
      const curCol = Math.floor(this.x / tileSize);
      const curRow = Math.floor(this.y / tileSize);

      const pDir = Math.abs(this.facing.x) >= Math.abs(this.facing.y)
        ? { x: Math.sign(this.facing.x) || 1, y: 0 }
        : { x: 0, y: Math.sign(this.facing.y) || 1 };

      const targetCol = curCol + pDir.x;
      const targetRow = curRow + pDir.y;

      let brokenTile = null;
      if (maze.get(targetRow, targetCol) === TILE.BREAKABLE_WALL) {
        brokenTile = { r: targetRow, c: targetCol };
      } else {
        const offsets = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        let minDist = Infinity;
        for (const [dr, dc] of offsets) {
          const nr = curRow + dr;
          const nc = curCol + dc;
          if (maze.get(nr, nc) === TILE.BREAKABLE_WALL) {
            const tileCenterX = nc * tileSize + tileSize / 2;
            const tileCenterY = nr * tileSize + tileSize / 2;
            const dist = Math.hypot(tileCenterX - this.x, tileCenterY - this.y);
            if (dist < minDist && dist < tileSize * 1.35) {
              minDist = dist;
              brokenTile = { r: nr, c: nc };
            }
          }
        }
      }

      if (brokenTile) {
        maze.set(brokenTile.r, brokenTile.c, TILE.FLOOR);
        this.wallBreakers--;
        this.wallsDestroyedCount++;

        const tileCenterX = brokenTile.c * tileSize + tileSize / 2;
        const tileCenterY = brokenTile.r * tileSize + tileSize / 2;
        this.particles.spawnDebris(tileCenterX, tileCenterY, 32);
        this.particles.spawnFloatText('WALL BREACHED!', tileCenterX, tileCenterY, '#fbbf24');
        this.sound.playWallBreak();
        return { success: true, tile: brokenTile };
      }

      this.sound.playEmptyClick();
      return { success: false, reason: 'NOT_FACING_BREAKABLE' };
    }

    update(dt, inputDir, maze, exitPos) {
      this.pulsePhase += dt * 4;

      // Update 6-Tier Smoothly Interpolated Thermal State
      const tileSize = CONFIG.TILE_SIZE;
      const exitCenterX = exitPos.c * tileSize + tileSize / 2;
      const exitCenterY = exitPos.r * tileSize + tileSize / 2;
      const dist = Math.hypot(this.x - exitCenterX, this.y - exitCenterY);
      const maxSpan = Math.hypot(maze.cols * tileSize, maze.rows * tileSize);
      let ratio = dist / maxSpan;

      if (dist <= tileSize * 2.5) {
        ratio = Math.min(ratio, 0.04);
      }

      this.thermalState = calculateThermalState(ratio, dist);

      // Vision range switches immediately with levitation.
      const targetVision = (this.isLevitating ? CONFIG.LEVITATION_VISION : CONFIG.GROUND_VISION) * CONFIG.TILE_SIZE;
      this.currentVisionRadius = targetVision;

      // Levitation countdown
      if (this.isLevitating) {
        this.antiGravTimer -= dt;
        this.visualScale += (1.3 - this.visualScale) * Math.min(1, dt * 10);

        if (this.antiGravTimer <= 0) {
          this.isLevitating = false;
          this.antiGravTimer = 0;

          const tr = Math.floor(this.y / tileSize);
          const tc = Math.floor(this.x / tileSize);
          if (maze.isTileSolidForPlayer(tr, tc, false)) {
            const landing = maze.findNearestSafeFloor(this.x, this.y);
            this.x = landing.c * tileSize + tileSize / 2;
            this.y = landing.r * tileSize + tileSize / 2;
            this.particles.spawnQuantumGlitch(this.x, this.y, 24);
          }
        }
      } else {
        this.visualScale += (1.0 - this.visualScale) * Math.min(1, dt * 10);
      }

      // Movement
      const isMoving = inputDir.x !== 0 || inputDir.y !== 0;
      if (isMoving) {
        const len = Math.hypot(inputDir.x, inputDir.y);
        const vx = (inputDir.x / len) * CONFIG.PLAYER_SPEED;
        const vy = (inputDir.y / len) * CONFIG.PLAYER_SPEED;

        this.facing.x = inputDir.x / len;
        this.facing.y = inputDir.y / len;

        this.moveAndSlide(vx * dt, vy * dt, maze);
      }

      // Check Floor Traps (if on ground, single-use active state)
      if (!this.isLevitating) {
        const tr = Math.floor(this.y / tileSize);
        const tc = Math.floor(this.x / tileSize);
        if (maze.get(tr, tc) === TILE.HAZARD_TRAP) {
          const trap = maze.traps.find(t => t.r === tr && t.c === tc);
          if (trap && trap.active) {
            const tileCenterX = tc * tileSize + tileSize / 2;
            const tileCenterY = tr * tileSize + tileSize / 2;
            if (Math.hypot(this.x - tileCenterX, this.y - tileCenterY) < tileSize * 0.45) {
              trap.active = false; // Permanently deactivate single-use trap
              this.sound.playHazard();
              this.particles.spawnQuantumGlitch(this.x, this.y, 35);
              this.x = this.startX;
              this.y = this.startY;
              this.facing = { x: 1, y: 0 };
              return { event: 'HAZARD_TOUCHED' };
            }
          }
        }
      }

      return null;
    }

    moveAndSlide(deltaX, deltaY, maze) {
      this.x += deltaX;
      this.resolveAxisCollision(true, maze);
      this.y += deltaY;
      this.resolveAxisCollision(false, maze);
    }

    resolveAxisCollision(isXAxis, maze) {
      const tileSize = CONFIG.TILE_SIZE;
      const r = this.radius;

      const minCol = Math.floor((this.x - r) / tileSize);
      const maxCol = Math.floor((this.x + r) / tileSize);
      const minRow = Math.floor((this.y - r) / tileSize);
      const maxRow = Math.floor((this.y + r) / tileSize);

      for (let row = minRow; row <= maxRow; row++) {
        for (let col = minCol; col <= maxCol; col++) {
          if (maze.isTileSolidForPlayer(row, col, this.isLevitating)) {
            const tileLeft = col * tileSize;
            const tileRight = tileLeft + tileSize;
            const tileTop = row * tileSize;
            const tileBottom = tileTop + tileSize;

            const closestX = Math.max(tileLeft, Math.min(this.x, tileRight));
            const closestY = Math.max(tileTop, Math.min(this.y, tileBottom));

            const distX = this.x - closestX;
            const distY = this.y - closestY;
            const distSq = distX * distX + distY * distY;

            if (distSq < r * r) {
              if (isXAxis) {
                const penY = Math.min(r - 0.001, Math.abs(distY));
                const neededDistX = Math.sqrt(Math.max(0, r * r - penY * penY));
                if (distX < 0) {
                  this.x = closestX - neededDistX;
                } else if (distX > 0) {
                  this.x = closestX + neededDistX;
                } else {
                  this.x = (this.facing.x >= 0) ? tileLeft - r : tileRight + r;
                }
              } else {
                const penX = Math.min(r - 0.001, Math.abs(distX));
                const neededDistY = Math.sqrt(Math.max(0, r * r - penX * penX));
                if (distY < 0) {
                  this.y = closestY - neededDistY;
                } else if (distY > 0) {
                  this.y = closestY + neededDistY;
                } else {
                  this.y = (this.facing.y >= 0) ? tileTop - r : tileBottom + r;
                }
              }
            }
          }
        }
      }
    }

  }

  class GhostHunter {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.state = 'chasing';
      this.remaining = CONFIG.GHOST_HUNTER_DURATION;
      this.pathRefresh = 0;
      this.targetX = x;
      this.targetY = y;
      this.opacity = 1;
    }

    update(dt, player, maze) {
      if (this.state === 'chasing') {
        this.remaining -= dt;
        this.pathRefresh -= dt;
        if (this.pathRefresh <= 0) {
          this.chooseNextStep(player, maze);
          this.pathRefresh = 0.18;
        }

        this.moveTowards(this.targetX, this.targetY, CONFIG.PLAYER_SPEED * CONFIG.GHOST_HUNTER_SPEED_RATIO * dt);
        if (Math.hypot(this.x - player.x, this.y - player.y) < player.radius + 9) return 'CAUGHT';
        if (this.remaining <= 0) {
          this.state = 'returning';
          const wall = this.findNearestWall(maze);
          this.targetX = wall.c * CONFIG.TILE_SIZE + CONFIG.TILE_SIZE / 2;
          this.targetY = wall.r * CONFIG.TILE_SIZE + CONFIG.TILE_SIZE / 2;
        }
      } else if (this.state === 'returning') {
        if (this.moveTowards(this.targetX, this.targetY, CONFIG.PLAYER_SPEED * 1.4 * dt)) {
          this.state = 'fading';
        }
      } else {
        this.opacity = Math.max(0, this.opacity - dt * 2.5);
        if (this.opacity <= 0) return 'VANISHED';
      }

      return null;
    }

    chooseNextStep(player, maze) {
      const tileSize = CONFIG.TILE_SIZE;
      const playerCell = {
        r: Math.floor(player.y / tileSize),
        c: Math.floor(player.x / tileSize),
      };
      const hunterCell = {
        r: Math.floor(this.y / tileSize),
        c: Math.floor(this.x / tileSize),
      };
      const distances = maze.computeBFS(playerCell);
      const currentDistance = distances.get(`${hunterCell.r},${hunterCell.c}`);
      let nextCell = hunterCell;
      let bestDistance = currentDistance === undefined ? Infinity : currentDistance;

      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const r = hunterCell.r + dr;
        const c = hunterCell.c + dc;
        const distance = distances.get(`${r},${c}`);
        if (distance !== undefined && distance < bestDistance && !maze.isTileSolidForPlayer(r, c, false)) {
          bestDistance = distance;
          nextCell = { r, c };
        }
      }

      if (nextCell.r === hunterCell.r && nextCell.c === hunterCell.c) {
        if (maze.isTileSolidForPlayer(playerCell.r, playerCell.c, false)) {
          this.targetX = hunterCell.c * tileSize + tileSize / 2;
          this.targetY = hunterCell.r * tileSize + tileSize / 2;
        } else {
          this.targetX = player.x;
          this.targetY = player.y;
        }
      } else {
        this.targetX = nextCell.c * tileSize + tileSize / 2;
        this.targetY = nextCell.r * tileSize + tileSize / 2;
      }
    }

    findNearestWall(maze) {
      const tileSize = CONFIG.TILE_SIZE;
      let nearest = { r: 0, c: 0 };
      let shortestDistance = Infinity;
      for (let r = 0; r < maze.rows; r++) {
        for (let c = 0; c < maze.cols; c++) {
          if (!maze.isTileSolidForPlayer(r, c, false)) continue;
          const x = c * tileSize + tileSize / 2;
          const y = r * tileSize + tileSize / 2;
          const distance = Math.hypot(this.x - x, this.y - y);
          if (distance < shortestDistance) {
            shortestDistance = distance;
            nearest = { r, c };
          }
        }
      }
      return nearest;
    }

    moveTowards(x, y, distance) {
      const dx = x - this.x;
      const dy = y - this.y;
      const remaining = Math.hypot(dx, dy);
      if (remaining <= distance || remaining === 0) {
        this.x = x;
        this.y = y;
        return true;
      }
      this.x += (dx / remaining) * distance;
      this.y += (dy / remaining) * distance;
      return false;
    }
  }

  class Game {
    constructor() {
      this.canvas = document.getElementById('gameCanvas');
      this.ctx = this.canvas.getContext('2d');

      this.fogCanvas = document.createElement('canvas');
      this.fogCtx = this.fogCanvas.getContext('2d');

      // HUD elements
      this.levelDisplay = document.getElementById('levelDisplay');
      this.breakerText = document.getElementById('breakerText');
      this.antiGravCount = document.getElementById('antiGravCount');
      this.antiGravMeter = document.getElementById('antiGravMeter');
      this.timerDisplay = document.getElementById('timerDisplay');
      this.mapShiftDisplay = document.getElementById('mapShiftDisplay');
      this.mapShiftProgress = document.getElementById('mapShiftProgress');
      this.mapShiftMeter = document.getElementById('mapShiftMeter');
      this.btnRestart = document.getElementById('btnRestart');
      this.btnSound = document.getElementById('btnSound');
      this.soundIcon = document.getElementById('soundIcon');
      this.btnLang = document.getElementById('btnLang');
      this.btnPause = document.getElementById('btnPause');
      this.btnPauseText = document.getElementById('btnPauseText');
      this.btnFullscreen = document.getElementById('btnFullscreen');
      this.touchControls = document.getElementById('touchControls');
      this.btnTouchBreak = document.getElementById('touchBreak');
      this.btnTouchFly = document.getElementById('touchFly');
      this.pauseOverlay = document.getElementById('pauseOverlay');
      this.hunterStatus = document.getElementById('hunterStatus');
      this.appContainer = document.querySelector('.app-container');

      this.screenAlert = document.getElementById('screenAlert');
      this.alertTitle = document.getElementById('alertTitle');
      this.alertDesc = document.getElementById('alertDesc');
      this.mapShiftWarning = document.getElementById('mapShiftWarning');
      this.mapShiftTimerText = document.getElementById('mapShiftTimerText');

      this.victoryModal = document.getElementById('victoryModal');
      this.btnNextLevel = document.getElementById('btnNextLevel');
      this.btnNextLevelText = document.getElementById('btnNextLevelText');
      this.vicTitle = document.getElementById('vicTitle');
      this.vicTime = document.getElementById('vicTime');
      this.vicNextGrid = document.getElementById('vicNextGrid');
      this.pauseOverlayTitle = document.getElementById('pauseOverlayTitle');
      this.pauseOverlayDesc = document.getElementById('pauseOverlayDesc');
      this.hunterStatusText = document.getElementById('hunterStatusText');

      this.currentLang = 'TR'; // Default to Turkish

      this.sound = new SoundSystem();
      this.particles = new ParticleSystem();
      this.encounters = new GameState.EncounterManager(this);

      this.progressLoadError = false;
      this.checkpointLevel = this.loadCheckpoint();
      this.level = this.checkpointLevel;
      this.mapShiftInterval = CONFIG.MAP_SHIFT_INTERVAL;
      this.mapShiftTimeRemaining = this.mapShiftInterval;
      this.mapShiftWarningActive = false;
      this.mapShiftPulseTimer = 0;
      this.hunterSpawnTimer = CONFIG.GHOST_HUNTER_INTERVAL;
      this.hunterStatusRefresh = 0;
      this.hunter = null;

      this.gameTime = 0;
      this.isGameOver = false;
      this.isPaused = false;
      this.isManualPaused = false;
      this.screenShake = 0;
      this.redFlash = 0;
      this.portalAnimationAngle = 0;

      this.input = { up: false, down: false, left: false, right: false };
      this.keyboardInput = { up: false, down: false, left: false, right: false };
      this.touchDirectionPointers = new Map();
      this.lastTime = performance.now();
      this.alertTimeout = null;

      this.applyTranslations();
      this.initLevel(this.level);
      this.initEvents();
      if (this.progressLoadError) {
        this.triggerAlert(this.t('save_error_title'), this.t('save_error_desc'));
      }

      requestAnimationFrame(this.loop.bind(this));
    }

    loadCheckpoint() {
      try {
        const savedLevel = window.localStorage.getItem(CHECKPOINT_STORAGE_KEY);
        if (savedLevel === null) return 1;

        const level = Number(savedLevel);
        const gridSize = CONFIG.BASE_GRID + (level - 1) * CONFIG.GRID_INCREMENT;
        if (!Number.isSafeInteger(level) || level < 1 || !Number.isSafeInteger(gridSize)) {
          throw new Error('Saved sector checkpoint is invalid');
        }
        return level;
      } catch (error) {
        this.progressLoadError = true;
        console.error('Failed to load sector checkpoint:', error);
        return 1;
      }
    }

    saveCheckpoint(level) {
      if (level <= this.checkpointLevel) return;
      try {
        window.localStorage.setItem(CHECKPOINT_STORAGE_KEY, String(level));
        this.checkpointLevel = level;
      } catch (error) {
        console.error('Failed to save sector checkpoint:', error);
        this.triggerAlert(this.t('save_error_title'), this.t('save_error_desc'));
      }
    }

    initLevel(lvl) {
      this.level = lvl;
      this.clearMovementInputs();
      const gridDim = CONFIG.BASE_GRID + (lvl - 1) * CONFIG.GRID_INCREMENT;

      this.canvas.width = gridDim * CONFIG.TILE_SIZE;
      this.canvas.height = gridDim * CONFIG.TILE_SIZE;
      this.fogCanvas.width = this.canvas.width;
      this.fogCanvas.height = this.canvas.height;

      this.maze = new Maze(gridDim, gridDim);
      this.trapsRemaining = this.maze.traps.length;
      this.levelStartPos = { ...this.maze.startPos };
      this.explored = Array.from({ length: gridDim }, () => new Array(gridDim).fill(false));
      this.mapShiftTimeRemaining = this.mapShiftInterval;
      this.mapShiftWarningActive = false;
      this.mapShiftPulseTimer = 0;
      this.mapShiftWarning.classList.remove('show');
      this.hunterSpawnTimer = CONFIG.GHOST_HUNTER_INTERVAL;
      this.hunterStatusRefresh = 0;
      this.hunter = null;

      const startWorldX = this.maze.startPos.c * CONFIG.TILE_SIZE + CONFIG.TILE_SIZE / 2;
      const startWorldY = this.maze.startPos.r * CONFIG.TILE_SIZE + CONFIG.TILE_SIZE / 2;

      if (!this.player) {
        this.player = new Player(startWorldX, startWorldY, this.sound, this.particles);
      } else {
        this.player.reset(startWorldX, startWorldY);
      }

      this.particles.clear();
      this.gameTime = 0;
      this.isGameOver = false;
      this.isPaused = false;
      this.isManualPaused = false;
      this.screenShake = 0;
      this.redFlash = 0;

      this.victoryModal.classList.remove('active');
      this.screenAlert.classList.remove('show');
      this.pauseOverlay.classList.remove('show');
      this.appContainer.classList.remove('game-paused');
      this.hunterStatus.hidden = true;
      this.btnPause.disabled = false;
      this.btnPause.setAttribute('aria-pressed', 'false');
      this.btnPauseText.textContent = this.t('btn_pause');
      if (this.alertTimeout) clearTimeout(this.alertTimeout);

      this.updateHUD();
    }

    initEvents() {
      document.addEventListener('fullscreenchange', () => this.updateFullscreenControl());

      this.touchControls.querySelectorAll('[data-direction]').forEach((button) => {
        button.addEventListener('pointerdown', (event) => {
          event.preventDefault();
          if (this.isPaused || this.isGameOver) return;
          this.touchDirectionPointers.set(event.pointerId, button.dataset.direction);
          button.setPointerCapture(event.pointerId);
          this.syncMovementInputs();
        });

        const releaseDirection = (event) => {
          if (this.touchDirectionPointers.delete(event.pointerId)) {
            this.syncMovementInputs();
          }
        };
        button.addEventListener('pointerup', releaseDirection);
        button.addEventListener('pointercancel', releaseDirection);
        button.addEventListener('lostpointercapture', releaseDirection);
      });

      window.addEventListener('keydown', (e) => {
        if (e.code === 'Escape' && document.fullscreenElement === this.appContainer) {
          e.preventDefault();
          this.toggleFullscreen();
          return;
        }

        if (e.code === 'Space' && this.touchControls.contains(e.target)) return;

        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          e.preventDefault();
        }

        this.sound.init();
        if (e.code === 'KeyP') {
          if (!e.repeat) this.togglePause();
          return;
        }
        if (this.isPaused || this.isGameOver) return;

        switch (e.code) {
          case 'KeyW':
          case 'ArrowUp':
            this.keyboardInput.up = true;
            break;
          case 'KeyS':
          case 'ArrowDown':
            this.keyboardInput.down = true;
            break;
          case 'KeyA':
          case 'ArrowLeft':
            this.keyboardInput.left = true;
            break;
          case 'KeyD':
          case 'ArrowRight':
            this.keyboardInput.right = true;
            break;
          case 'Space':
            this.useWallBreaker();
            break;
          case 'ShiftLeft':
          case 'ShiftRight':
            this.useAntiGravity();
            break;
          case 'KeyR':
            this.initLevel(this.level);
            break;
        }
        this.syncMovementInputs();
      });

      window.addEventListener('keyup', (e) => {
        switch (e.code) {
          case 'KeyW':
          case 'ArrowUp':
            this.keyboardInput.up = false;
            break;
          case 'KeyS':
          case 'ArrowDown':
            this.keyboardInput.down = false;
            break;
          case 'KeyA':
          case 'ArrowLeft':
            this.keyboardInput.left = false;
            break;
          case 'KeyD':
          case 'ArrowRight':
            this.keyboardInput.right = false;
            break;
        }
        this.syncMovementInputs();
      });

      window.addEventListener('blur', () => {
        this.clearMovementInputs();
      });

      this.btnRestart.addEventListener('click', () => {
        this.sound.init();
        this.initLevel(this.level);
      });

      this.btnSound.addEventListener('click', () => {
        const enabled = this.sound.toggle();
        this.soundIcon.textContent = enabled ? '🔊' : '🔇';
      });

      this.btnNextLevel.addEventListener('click', () => {
        this.victoryModal.classList.remove('active');
        this.initLevel(this.level + 1);
      });

      if (this.btnLang) {
        this.btnLang.addEventListener('click', () => {
          this.toggleLanguage();
        });
      }

      this.btnPause.addEventListener('click', () => {
        this.sound.init();
        this.togglePause();
      });

      this.btnFullscreen.addEventListener('click', () => {
        this.toggleFullscreen();
      });

      this.btnTouchBreak.addEventListener('click', () => {
        this.sound.init();
        this.useWallBreaker();
      });

      this.btnTouchFly.addEventListener('click', () => {
        this.sound.init();
        this.useAntiGravity();
      });
    }

    syncMovementInputs() {
      const touchDirections = new Set(this.touchDirectionPointers.values());
      for (const direction of ['up', 'down', 'left', 'right']) {
        this.input[direction] = this.keyboardInput[direction] || touchDirections.has(direction);
      }
    }

    clearMovementInputs() {
      this.touchDirectionPointers.clear();
      for (const direction of ['up', 'down', 'left', 'right']) {
        this.keyboardInput[direction] = false;
        this.input[direction] = false;
      }
    }

    useWallBreaker() {
      if (this.isPaused || this.isGameOver) return;
      const result = this.player.breakWallFacing(this.maze);
      if (result.success) this.screenShake = 10;
      this.updateHUD();
    }

    useAntiGravity() {
      if (this.isPaused || this.isGameOver) return;
      if (this.player.triggerAntiGravity()) this.updateHUD();
    }

    togglePause() {
      if (this.isGameOver || this.encounters.modal.classList.contains('active')) return;

      this.isManualPaused = !this.isManualPaused;
      this.isPaused = this.isManualPaused;
      this.pauseOverlay.classList.toggle('show', this.isManualPaused);
      this.appContainer.classList.toggle('game-paused', this.isManualPaused);
      this.btnPauseText.textContent = this.t(this.isManualPaused ? 'btn_resume' : 'btn_pause');
      this.btnPause.setAttribute('aria-pressed', String(this.isManualPaused));
      this.clearMovementInputs();
    }

    updateFullscreenControl() {
      const isFullscreen = document.fullscreenElement === this.appContainer;
      const label = this.t(isFullscreen ? 'title_exit_fullscreen' : 'title_fullscreen');
      this.btnFullscreen.setAttribute('aria-label', label);
      this.btnFullscreen.setAttribute('aria-pressed', String(isFullscreen));
      this.btnFullscreen.title = label;
    }

    async toggleFullscreen() {
      try {
        if (document.fullscreenElement === this.appContainer) {
          await document.exitFullscreen();
        } else {
          if (!this.appContainer.requestFullscreen) {
            throw new Error('Fullscreen API is not supported');
          }
          await this.appContainer.requestFullscreen();
        }
      } catch (error) {
        console.error('Fullscreen toggle failed:', error);
        this.triggerAlert(this.t('fullscreen_error_title'), this.t('fullscreen_error_desc'));
      }
    }

    setHunterStatusVisible(visible) {
      this.hunterStatus.hidden = !visible;
    }

    updateHunterStatus(dt) {
      if (!this.hunter) return;
      this.hunterStatusRefresh -= dt;
      if (this.hunterStatusRefresh > 0) return;
      this.hunterStatusRefresh = 0.3;

      const tileSize = CONFIG.TILE_SIZE;
      const playerCell = {
        r: Math.floor(this.player.y / tileSize),
        c: Math.floor(this.player.x / tileSize),
      };
      const hunterCell = {
        r: Math.floor(this.hunter.y / tileSize),
        c: Math.floor(this.hunter.x / tileSize),
      };
      const pathDistance = this.maze.computeBFS(playerCell).get(`${hunterCell.r},${hunterCell.c}`);
      const distance = Number.isFinite(pathDistance)
        ? Math.max(1, pathDistance)
        : Math.max(1, Math.round(Math.hypot(this.hunter.x - this.player.x, this.hunter.y - this.player.y) / tileSize));

      const angle = Math.atan2(this.hunter.y - this.player.y, this.hunter.x - this.player.x);
      const directions = [
        'east', 'southeast', 'south', 'southwest',
        'west', 'northwest', 'north', 'northeast',
      ];
      const directionIndex = Math.round(angle / (Math.PI / 4) + directions.length) % directions.length;
      const direction = this.t(`direction_${directions[directionIndex]}`);
      this.hunterStatusText.textContent = `${this.t('hunter_active')} • ${this.t('hunter_position', distance, direction)}`;
    }

    updateMapShift(dt) {
      this.mapShiftTimeRemaining = Math.max(0, this.mapShiftTimeRemaining - dt);

      if (!this.mapShiftWarningActive && this.mapShiftTimeRemaining <= CONFIG.MAP_SHIFT_WARNING_DURATION) {
        this.mapShiftWarningActive = true;
        this.mapShiftWarning.classList.add('show');
        this.sound.playMapShiftWarning();
      }

      if (this.mapShiftWarningActive) {
        this.mapShiftTimerText.textContent = this.t('map_shift_timer', Math.ceil(this.mapShiftTimeRemaining));
        this.screenShake = Math.max(this.screenShake, 5);
        this.mapShiftPulseTimer -= dt;
        if (this.mapShiftPulseTimer <= 0) {
          this.particles.spawnQuantumGlitch(this.player.x, this.player.y, 5);
          this.mapShiftPulseTimer = 0.35;
        }
      }

      if (this.mapShiftTimeRemaining <= 0) this.executeMapShift();
    }

    executeMapShift() {
      const tileSize = CONFIG.TILE_SIZE;
      const playerCell = {
        r: Math.floor(this.player.y / tileSize),
        c: Math.floor(this.player.x / tileSize),
      };
      const levelStartCell = { ...this.levelStartPos };
      const nextMaze = new Maze(this.maze.cols, this.maze.rows);

      nextMaze.openSafeZone(playerCell);
      nextMaze.openSafeZone(levelStartCell);
      nextMaze.startPos = levelStartCell;
      nextMaze.ensureReachable(playerCell, nextMaze.exitPos);
      nextMaze.limitHazardTraps(this.trapsRemaining);
      this.trapsRemaining = nextMaze.traps.length;

      if (this.hunter) this.particles.spawnQuantumGlitch(this.hunter.x, this.hunter.y, 12);
      this.setHunterStatusVisible(false);
      this.hunter = null;
      this.maze = nextMaze;
      this.explored = Array.from({ length: nextMaze.rows }, () => new Array(nextMaze.cols).fill(false));
      this.mapShiftInterval += CONFIG.MAP_SHIFT_INTERVAL_INCREMENT;
      this.mapShiftTimeRemaining = this.mapShiftInterval;
      this.mapShiftWarningActive = false;
      this.mapShiftPulseTimer = 0;
      this.mapShiftWarning.classList.remove('show');
      this.sound.playMapShift();
      this.screenShake = 20;
      this.particles.spawnQuantumGlitch(this.player.x, this.player.y, 35);
      this.player.update(0, { x: 0, y: 0 }, this.maze, this.maze.exitPos);
      this.updateHUD();
    }

    spawnGhostHunter() {
      const playerCell = {
        r: Math.floor(this.player.y / CONFIG.TILE_SIZE),
        c: Math.floor(this.player.x / CONFIG.TILE_SIZE),
      };
      const distances = this.maze.computeBFS(playerCell);
      const candidates = [];

      for (let r = 1; r < this.maze.rows - 1; r++) {
        for (let c = 1; c < this.maze.cols - 1; c++) {
          const distance = distances.get(`${r},${c}`);
          if (distance >= 6 && distance <= 8 && this.maze.get(r, c) === TILE.FLOOR) {
            candidates.push({ r, c });
          }
        }
      }

      if (candidates.length === 0) return false;
      const spawn = candidates[Math.floor(Math.random() * candidates.length)];
      const centerX = spawn.c * CONFIG.TILE_SIZE + CONFIG.TILE_SIZE / 2;
      const centerY = spawn.r * CONFIG.TILE_SIZE + CONFIG.TILE_SIZE / 2;
      this.hunter = new GhostHunter(centerX, centerY);
      this.hunterStatusRefresh = 0;
      this.updateHunterStatus(0);
      this.setHunterStatusVisible(true);
      return true;
    }

    updateGhostHunter(dt) {
      if (!this.hunter) {
        this.hunterSpawnTimer -= dt;
        if (this.hunterSpawnTimer <= 0) {
          this.spawnGhostHunter();
          this.hunterSpawnTimer = CONFIG.GHOST_HUNTER_INTERVAL;
        }
        return;
      }

      const result = this.hunter.update(dt, this.player, this.maze);
      this.updateHunterStatus(dt);
      if (result === 'CAUGHT') {
        this.player.x = this.player.startX;
        this.player.y = this.player.startY;
        this.player.facing = { x: 1, y: 0 };
        this.player.isLevitating = false;
        this.player.antiGravTimer = 0;
        this.player.visualScale = 1;
        this.player.currentVisionRadius = CONFIG.GROUND_VISION * CONFIG.TILE_SIZE;
        this.particles.spawnQuantumGlitch(this.player.x, this.player.y, 40);
        this.hunter = null;
        this.setHunterStatusVisible(false);
        this.triggerAlert(this.t('alert_hunter_title'), this.t('alert_hunter_desc'));
      } else if (result === 'VANISHED') {
        this.particles.spawnQuantumGlitch(this.hunter.x, this.hunter.y, 22);
        this.hunter = null;
        this.setHunterStatusVisible(false);
      }
    }

    triggerAlert(title, desc) {
      this.redFlash = 1.0;
      this.screenShake = 22;
      this.alertTitle.textContent = title;
      this.alertDesc.textContent = desc;
      this.screenAlert.classList.add('show');
      if (this.alertTimeout) clearTimeout(this.alertTimeout);
      this.alertTimeout = setTimeout(() => {
        this.screenAlert.classList.remove('show');
      }, 2600);
    }

    triggerVictory() {
      this.isGameOver = true;
      this.btnPause.disabled = true;
      this.saveCheckpoint(this.level + 1);
      this.sound.playVictory();
      this.particles.spawnCelebration(this.player.x, this.player.y, 60);

      this.vicTitle.textContent = this.t('vic_title', this.level);
      this.vicTime.textContent = this.formatTime(this.gameTime);
      const nextDim = CONFIG.BASE_GRID + this.level * CONFIG.GRID_INCREMENT;
      this.vicNextGrid.textContent = `${nextDim}x${nextDim}`;

      setTimeout(() => {
        this.victoryModal.classList.add('active');
      }, 350);
    }

    loop(currentTime) {
      if (this.isPaused) {
        this.lastTime = currentTime;
        requestAnimationFrame(this.loop.bind(this));
        return;
      }

      const dt = Math.min(0.08, (currentTime - this.lastTime) / 1000);
      this.lastTime = currentTime;

      this.update(dt);
      this.draw();

      requestAnimationFrame(this.loop.bind(this));
    }

    update(dt) {
      if (!this.isGameOver && !this.isPaused) {
        this.gameTime += dt;

        const inputDir = { x: 0, y: 0 };
        if (this.input.up) inputDir.y -= 1;
        if (this.input.down) inputDir.y += 1;
        if (this.input.left) inputDir.x -= 1;
        if (this.input.right) inputDir.x += 1;

        const playerRes = this.player.update(dt, inputDir, this.maze, this.maze.exitPos);
        if (playerRes) {
          if (playerRes.event === 'HAZARD_TOUCHED') {
            this.trapsRemaining = Math.max(0, this.trapsRemaining - 1);
            this.triggerAlert(this.t('alert_hazard_title'), this.t('alert_hazard_desc'));
          }
        }

        this.updateGhostHunter(dt);
        this.updateMapShift(dt);

        // Check Exit Portal collision
        const exitCenterX = this.maze.exitPos.c * CONFIG.TILE_SIZE + CONFIG.TILE_SIZE / 2;
        const exitCenterY = this.maze.exitPos.r * CONFIG.TILE_SIZE + CONFIG.TILE_SIZE / 2;
        if (Math.hypot(this.player.x - exitCenterX, this.player.y - exitCenterY) < CONFIG.TILE_SIZE * 0.45) {
          this.triggerVictory();
        }

        // Check Encounter Proximity (Singularities & Altars)
        const tr = Math.floor(this.player.y / CONFIG.TILE_SIZE);
        const tc = Math.floor(this.player.x / CONFIG.TILE_SIZE);
        const curTile = this.maze.get(tr, tc);

        if (curTile === TILE.SINGULARITY) {
          this.encounters.startSingularity(tr, tc);
        } else if (curTile === TILE.ALTAR) {
          this.encounters.startAltar(tr, tc);
        }

      }

      this.particles.update(dt);
      this.portalAnimationAngle += dt * 2.2;

      if (this.screenShake > 0) {
        this.screenShake = Math.max(0, this.screenShake - dt * 25);
      }
      if (this.redFlash > 0) {
        this.redFlash = Math.max(0, this.redFlash - dt * 1.8);
      }

      this.updateHUD();
    }

  }

  Object.assign(GameState, { CONFIG, TILE, THERMAL_TIERS, calculateThermalState, SoundSystem, ParticleSystem, Maze, Player, GhostHunter, Game });
  window.addEventListener('DOMContentLoaded', () => {
    new GameState.Game();
  });
})();