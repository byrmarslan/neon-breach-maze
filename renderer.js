/** Canvas rendering, visibility, thermal effects, and HUD */
(function () {
  'use strict';
  const GameState = window.GameState;
  const { CONFIG, TILE } = GameState;
  function drawTileBackground(ctx, x, y, size, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, size, size);
  }
  GameState.Player.prototype.draw = function (ctx) {
      const isLevitating = this.isLevitating;
      const scale = this.visualScale;
      const thermal = this.thermalState;

      ctx.save();

      // Drop shadow
      if (isLevitating) {
        ctx.save();
        const shadowOffsetY = 14 * (scale - 0.95);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.ellipse(this.x, this.y + shadowOffsetY, this.radius * 1.15, this.radius * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(this.x, this.y + 3, this.radius * 0.9, this.radius * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // THERMAL AURA PULSE (6-Tier Piecewise Linear Color & Heartbeat Pulse)
      const pulseVal = Math.sin(performance.now() * 0.001 * thermal.pulseRate) * 0.5 + 0.5;
      const haloRadius = this.radius * 1.5 + pulseVal * 5;
      const haloGrad = ctx.createRadialGradient(this.x, this.y, this.radius * 0.5, this.x, this.y, haloRadius);
      haloGrad.addColorStop(0, `rgba(${thermal.rgbStr}, 0.5)`);
      haloGrad.addColorStop(0.65, `rgba(${thermal.rgbStr}, 0.2)`);
      haloGrad.addColorStop(1, `rgba(${thermal.rgbStr}, 0.0)`);
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(this.x, this.y, haloRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(this.x, this.y);
      ctx.scale(scale, scale);

      // Levitation Aura & Countdown Ring
      if (isLevitating) {
        const auraRadius = this.radius * 1.55 + Math.sin(this.pulsePhase * 2) * 2;
        const grad = ctx.createRadialGradient(0, 0, this.radius * 0.8, 0, 0, auraRadius);
        grad.addColorStop(0, 'rgba(168, 85, 247, 0.4)');
        grad.addColorStop(0.7, 'rgba(236, 72, 153, 0.25)');
        grad.addColorStop(1, 'rgba(236, 72, 153, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
        ctx.fill();

        // Countdown Ring (1.3s duration)
        const timeFraction = Math.max(0, this.antiGravTimer / CONFIG.ANTI_GRAV_DURATION);
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#c084fc';
        ctx.lineCap = 'round';
        ctx.shadowColor = '#8b5cf6';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        const startAngle = -Math.PI / 2;
        const endAngle = startAngle + timeFraction * Math.PI * 2;
        ctx.arc(0, 0, this.radius + 7, startAngle, endAngle, false);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Drone Body (Outer ring uses thermal color when grounded, violet when levitating)
      const droneRimColor = isLevitating ? '#a855f7' : thermal.color;
      ctx.fillStyle = droneRimColor;
      ctx.shadowColor = droneRimColor;
      ctx.shadowBlur = isLevitating ? 16 : (thermal.tierKey === 'VERY_CLOSE' || thermal.tierKey === 'CLOSE' ? 14 : 9);
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Inner Core
      const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, this.radius * 0.8);
      if (isLevitating) {
        coreGrad.addColorStop(0, '#ffffff');
        coreGrad.addColorStop(0.5, '#f472b6');
        coreGrad.addColorStop(1, '#9333ea');
      } else {
        coreGrad.addColorStop(0, '#f8fafc');
        coreGrad.addColorStop(0.5, thermal.color);
        coreGrad.addColorStop(1, '#0f172a');
      }
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 0.82, 0, Math.PI * 2);
      ctx.fill();

      // Facing Visor
      const facingAngle = Math.atan2(this.facing.y, this.facing.x);
      ctx.rotate(facingAngle);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(this.radius * 0.75, 0);
      ctx.lineTo(this.radius * 0.25, -this.radius * 0.38);
      ctx.lineTo(this.radius * 0.38, 0);
      ctx.lineTo(this.radius * 0.25, this.radius * 0.38);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
  };

  GameState.GhostHunter.prototype.draw = function (ctx) {
      ctx.save();
      ctx.globalAlpha = this.opacity;
      ctx.shadowColor = '#e879f9';
      ctx.shadowBlur = this.state === 'chasing' ? 18 : 10;
      const aura = ctx.createRadialGradient(this.x, this.y, 2, this.x, this.y, 18);
      aura.addColorStop(0, 'rgba(217, 70, 239, 0.9)');
      aura.addColorStop(0.55, 'rgba(168, 85, 247, 0.55)');
      aura.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#d946ef';
      ctx.beginPath();
      ctx.arc(this.x, this.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(this.x - 2.5, this.y - 1, 1.5, 0, Math.PI * 2);
      ctx.arc(this.x + 2.5, this.y - 1, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
  };

  GameState.Game.prototype.formatTime = function (seconds) {
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60);
      const ms = Math.floor((seconds % 1) * 10);
      return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${ms}`;
  };

  GameState.Game.prototype.updateHUD = function () {
      const gridDim = CONFIG.BASE_GRID + (this.level - 1) * CONFIG.GRID_INCREMENT;
      const sectorPrefix = this.currentLang === 'TR' ? 'SKT' : 'LVL';
      this.levelDisplay.textContent = `${sectorPrefix} ${this.level} (${gridDim}x${gridDim})`;

      this.breakerText.textContent = `${this.player.wallBreakers}`;
      this.antiGravCount.textContent = `${this.player.antiGravCharges}`;
      if (this.player.isLevitating) {
        const pct = Math.max(0, (this.player.antiGravTimer / CONFIG.ANTI_GRAV_DURATION) * 100);
        this.antiGravMeter.style.width = `${pct}%`;
        this.antiGravMeter.className = 'meter-fill active';
      } else {
        this.antiGravMeter.style.width = '0%';
        this.antiGravMeter.className = 'meter-fill';
      }

      this.timerDisplay.textContent = this.formatTime(this.gameTime);
      if (this.mapShiftDisplay && this.mapShiftProgress && this.mapShiftMeter) {
        const interval = this.mapShiftInterval;
        const remaining = Math.max(0, Math.min(interval, this.mapShiftTimeRemaining));
        this.mapShiftDisplay.textContent = this.formatTime(remaining);
        this.mapShiftMeter.style.width = `${(remaining / interval) * 100}%`;
        this.mapShiftProgress.setAttribute('aria-valuenow', remaining.toFixed(1));
        this.mapShiftProgress.setAttribute('aria-valuemax', String(interval));
      }
  };

  GameState.Game.prototype.draw = function () {
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;
      const tileSize = CONFIG.TILE_SIZE;

      ctx.save();

      // Screen shake
      if (this.screenShake > 0) {
        const sx = (Math.random() * 2 - 1) * this.screenShake;
        const sy = (Math.random() * 2 - 1) * this.screenShake;
        ctx.translate(sx, sy);
      }

      // Background clear
      ctx.fillStyle = '#090e17';
      ctx.fillRect(0, 0, w, h);

      // 1. Draw World Tiles
      this.drawWorld(ctx, tileSize);

      // 2. Draw Particles
      this.particles.draw(ctx);

      // 3. Draw the player before the fog; only the hunter pierces the darkness.
      this.player.draw(ctx);

      // 4. RENDER FOG OF WAR (STRICT RAYCASTED LINE-OF-SIGHT)
      this.renderDarknessMask(ctx, w, h, tileSize);
      this.drawNearbyLandmarkGlows(ctx, tileSize);

      if (this.hunter) this.hunter.draw(ctx);

      // 5. Red Trapped Flash Overlay
      if (this.redFlash > 0) {
        ctx.fillStyle = `rgba(244, 63, 94, ${Math.min(0.65, this.redFlash)})`;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.restore();
  };

  GameState.Game.prototype.drawWorld = function (ctx, tileSize) {
      for (let r = 0; r < this.maze.rows; r++) {
        for (let c = 0; c < this.maze.cols; c++) {
          const tile = this.maze.get(r, c);
          const px = c * tileSize;
          const py = r * tileSize;

          if (tile === TILE.FLOOR) {
            drawTileBackground(ctx, px, py, tileSize, '#0f172a');
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, py + 0.5, tileSize - 1, tileSize - 1);
            ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
            ctx.fillRect(px + tileSize / 2 - 1, py + tileSize / 2 - 1, 2, 2);
          } else if (tile === TILE.SOLID_WALL) {
            drawTileBackground(ctx, px, py, tileSize, '#1e293b');
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(px + 1, py + tileSize - 1);
            ctx.lineTo(px + 1, py + 1);
            ctx.lineTo(px + tileSize - 1, py + 1);
            ctx.stroke();
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(px + 4, py + 4, tileSize - 8, tileSize - 8);
          } else if (tile === TILE.BREAKABLE_WALL) {
            drawTileBackground(ctx, px, py, tileSize, '#78350f');
            ctx.fillStyle = '#b45309';
            ctx.fillRect(px + 2, py + 2, tileSize - 4, tileSize - 4);
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(px + 1.5, py + 1.5, tileSize - 3, tileSize - 3);

            const cracks = this.maze.breakableCrackOffsets.get(`${r},${c}`);
            if (cracks) {
              ctx.strokeStyle = '#fbbf24';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              for (const cr of cracks) {
                ctx.moveTo(px + cr.x1 * tileSize, py + cr.y1 * tileSize);
                ctx.lineTo(px + cr.mx * tileSize, py + cr.my * tileSize);
                ctx.lineTo(px + cr.x2 * tileSize, py + cr.y2 * tileSize);
              }
              ctx.stroke();
            }
          } else if (tile === TILE.HAZARD_TRAP) {
            const trap = this.maze.traps.find(t => t.r === r && t.c === c);
            const isActive = trap ? trap.active : true;

            if (isActive) {
              // Active glowing red/electric floor grate
              drawTileBackground(ctx, px, py, tileSize, '#450a0a');
              ctx.strokeStyle = '#f43f5e';
              ctx.lineWidth = 1.5;
              ctx.strokeRect(px + 2, py + 2, tileSize - 4, tileSize - 4);

              ctx.strokeStyle = 'rgba(244, 63, 94, 0.7)';
              ctx.beginPath();
              ctx.moveTo(px + 4, py + 10); ctx.lineTo(px + tileSize - 4, py + 10);
              ctx.moveTo(px + 4, py + tileSize / 2); ctx.lineTo(px + tileSize - 4, py + tileSize / 2);
              ctx.moveTo(px + 4, py + tileSize - 10); ctx.lineTo(px + tileSize - 4, py + tileSize - 10);
              ctx.stroke();

              const pulse = (Math.sin(this.portalAnimationAngle * 4 + r + c) + 1) * 0.25;
              ctx.fillStyle = `rgba(251, 113, 133, ${pulse + 0.3})`;
              ctx.beginPath();
              ctx.arc(px + tileSize / 2, py + tileSize / 2, 4, 0, Math.PI * 2);
              ctx.fill();
            } else {
              // Deactivated burnt-out dark gray grate (#334155) - single use triggered
              drawTileBackground(ctx, px, py, tileSize, '#1e293b');
              ctx.strokeStyle = '#334155';
              ctx.lineWidth = 1.5;
              ctx.strokeRect(px + 2, py + 2, tileSize - 4, tileSize - 4);

              ctx.strokeStyle = '#334155';
              ctx.beginPath();
              ctx.moveTo(px + 4, py + 10); ctx.lineTo(px + tileSize - 4, py + 10);
              ctx.moveTo(px + 4, py + tileSize / 2); ctx.lineTo(px + tileSize - 4, py + tileSize / 2);
              ctx.moveTo(px + 4, py + tileSize - 10); ctx.lineTo(px + tileSize - 4, py + tileSize - 10);
              ctx.stroke();

              // Dim burnt center indicator
              ctx.fillStyle = '#475569';
              ctx.beginPath();
              ctx.arc(px + tileSize / 2, py + tileSize / 2, 3, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (tile === TILE.SINGULARITY) {
            drawTileBackground(ctx, px, py, tileSize, '#0f172a');

            const cx = px + tileSize / 2;
            const cy = py + tileSize / 2;
            const pulse = Math.sin(this.portalAnimationAngle * 3) * 3;

            const vortexGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 14 + pulse);
            vortexGrad.addColorStop(0, '#c084fc');
            vortexGrad.addColorStop(0.5, '#7c3aed');
            vortexGrad.addColorStop(1, 'rgba(124, 58, 237, 0)');
            ctx.fillStyle = vortexGrad;
            ctx.beginPath();
            ctx.arc(cx, cy, 14 + pulse, 0, Math.PI * 2);
            ctx.fill();

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(this.portalAnimationAngle * 1.5);
            ctx.strokeStyle = '#e9d5ff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, 7, 0, Math.PI * 1.4);
            ctx.stroke();
            ctx.restore();
          } else if (tile === TILE.ALTAR) {
            drawTileBackground(ctx, px, py, tileSize, '#0f172a');

            const cx = px + tileSize / 2;
            const cy = py + tileSize / 2;

            ctx.fillStyle = '#1e293b';
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 1.5;
            ctx.fillRect(cx - 10, cy - 10, 20, 20);
            ctx.strokeRect(cx - 10, cy - 10, 20, 20);

            const floatY = Math.sin(this.portalAnimationAngle * 2.5 + r) * 3;
            ctx.fillStyle = '#fbbf24';
            ctx.shadowColor = '#f59e0b';
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(cx, cy + floatY, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
          } else if (tile === TILE.EXIT) {
            drawTileBackground(ctx, px, py, tileSize, '#064e3b');

            const cx = px + tileSize / 2;
            const cy = py + tileSize / 2;
            const pulseRadius = 11 + Math.sin(this.portalAnimationAngle * 3) * 2.5;

            const portalGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, tileSize * 0.65);
            portalGrad.addColorStop(0, 'rgba(52, 211, 153, 0.85)');
            portalGrad.addColorStop(0.5, 'rgba(16, 185, 129, 0.4)');
            portalGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
            ctx.fillStyle = portalGrad;
            ctx.beginPath();
            ctx.arc(cx, cy, tileSize * 0.65, 0, Math.PI * 2);
            ctx.fill();

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(this.portalAnimationAngle);
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = 2.5;
            ctx.shadowColor = '#10b981';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(0, 0, pulseRadius, 0, Math.PI * 1.5);
            ctx.stroke();

            ctx.rotate(-this.portalAnimationAngle * 2);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
  };

  GameState.Game.prototype.drawNearbyLandmarkGlows = function (ctx, tileSize) {
      const playerCell = {
        r: Math.floor(this.player.y / tileSize),
        c: Math.floor(this.player.x / tileSize),
      };
      const distances = this.maze.computeBFS(playerCell);
      const colors = {
        [TILE.HAZARD_TRAP]: [251, 113, 133],
        [TILE.SINGULARITY]: [192, 132, 252],
        [TILE.ALTAR]: [251, 191, 36],
      };

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let r = 1; r < this.maze.rows - 1; r++) {
        for (let c = 1; c < this.maze.cols - 1; c++) {
          const tile = this.maze.get(r, c);
          const color = colors[tile];
          if (!color) continue;

          if (tile === TILE.HAZARD_TRAP) {
            const trap = this.maze.traps.find((entry) => entry.r === r && entry.c === c);
            if (!trap || !trap.active) continue;
          }

          const distance = distances.get(`${r},${c}`);
          if (distance === undefined || distance > CONFIG.PROXIMITY_GLOW_DISTANCE) continue;

          const centerX = c * tileSize + tileSize / 2;
          const centerY = r * tileSize + tileSize / 2;
          if (!this.hasLineOfSight(this.player.x, this.player.y, centerX, centerY)) continue;

          const intensity = (CONFIG.PROXIMITY_GLOW_DISTANCE + 1 - distance) / CONFIG.PROXIMITY_GLOW_DISTANCE;
          const radius = tileSize * (0.32 + intensity * 0.1);
          const pulse = 0.75 + Math.sin(this.portalAnimationAngle * 4 + r + c) * 0.25;
          const glow = ctx.createRadialGradient(centerX, centerY, 1, centerX, centerY, radius);
          glow.addColorStop(0, `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${0.72 * intensity * pulse})`);
          glow.addColorStop(1, `rgba(${color[0]}, ${color[1]}, ${color[2]}, 0)`);
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
  };

  GameState.Game.prototype.computeVisibilityPolygon = function (px, py, maxDist, maze) {
      const numRays = 360;
      const stepSize = 2.0;
      const points = [];

      for (let i = 0; i < numRays; i++) {
        const angle = (i * 2 * Math.PI) / numRays;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        let hitX = px + cos * maxDist;
        let hitY = py + sin * maxDist;

        // Stop at the first wall regardless of levitation state.
        for (let dist = 4; dist <= maxDist; dist += stepSize) {
          const testX = px + cos * dist;
          const testY = py + sin * dist;
          const tr = Math.floor(testY / CONFIG.TILE_SIZE);
          const tc = Math.floor(testX / CONFIG.TILE_SIZE);

          if (maze.isTileSolidForPlayer(tr, tc, false)) {
            hitX = testX;
            hitY = testY;
            break;
          }
        }
        points.push({ x: hitX, y: hitY });
      }
      return points;
  };

  GameState.Game.prototype.hasLineOfSight = function (fromX, fromY, toX, toY) {
      const dx = toX - fromX;
      const dy = toY - fromY;
      const distance = Math.hypot(dx, dy);
      const steps = Math.ceil(distance / 2);
      const targetRow = Math.floor(toY / CONFIG.TILE_SIZE);
      const targetCol = Math.floor(toX / CONFIG.TILE_SIZE);

      for (let i = 1; i < steps; i++) {
        const progress = i / steps;
        const row = Math.floor((fromY + dy * progress) / CONFIG.TILE_SIZE);
        const col = Math.floor((fromX + dx * progress) / CONFIG.TILE_SIZE);
        if ((row !== targetRow || col !== targetCol) && this.maze.isTileSolidForPlayer(row, col, false)) return false;
      }
      return true;
  };

  GameState.Game.prototype.renderDarknessMask = function (ctx, w, h, tileSize) {
      const fCtx = this.fogCtx;
      const visionRadius = this.player.currentVisionRadius;
      const points = this.computeVisibilityPolygon(this.player.x, this.player.y, visionRadius, this.maze);

      // Unexplored tiles remain completely opaque, including during levitation.
      fCtx.clearRect(0, 0, w, h);
      fCtx.globalCompositeOperation = 'source-over';
      fCtx.fillStyle = '#000000';
      fCtx.fillRect(0, 0, w, h);

      fCtx.save();
      fCtx.globalCompositeOperation = 'destination-out';

      for (let r = 0; r < this.maze.rows; r++) {
        for (let c = 0; c < this.maze.cols; c++) {
          const centerX = c * tileSize + tileSize / 2;
          const centerY = r * tileSize + tileSize / 2;
          const distance = Math.hypot(centerX - this.player.x, centerY - this.player.y);
          if (distance <= visionRadius && this.hasLineOfSight(this.player.x, this.player.y, centerX, centerY)) {
            this.explored[r][c] = true;
          }
          if (this.explored[r][c]) {
            fCtx.fillRect(c * tileSize, r * tileSize, tileSize, tileSize);
          }
        }
      }

      if (points.length > 0) {
        fCtx.beginPath();
        fCtx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) fCtx.lineTo(points[i].x, points[i].y);
        fCtx.closePath();
        fCtx.fillStyle = '#000000';
        fCtx.fill();
      }

      fCtx.restore();
      ctx.drawImage(this.fogCanvas, 0, 0);

      const thermal = this.player.thermalState;
      ctx.save();
      if (points.length > 0) {
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
        ctx.closePath();
        ctx.clip();
      }
      const tintRadius = Math.min(visionRadius, tileSize * 2.2);
      const tintGrad = ctx.createRadialGradient(
        this.player.x, this.player.y, 2,
        this.player.x, this.player.y, tintRadius
      );
      const tintAlpha = 0.06 + (thermal.pulseRate / 10.5) * 0.12;
      tintGrad.addColorStop(0, `rgba(${thermal.rgbStr}, ${tintAlpha})`);
      tintGrad.addColorStop(1, `rgba(${thermal.rgbStr}, 0.0)`);
      ctx.fillStyle = tintGrad;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, tintRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
  };

})();