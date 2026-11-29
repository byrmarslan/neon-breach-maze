/** Cosmic Altar and Unstable Singularity encounters */
(function () {
  'use strict';
  const GameState = window.GameState;
  const { CONFIG, TILE } = GameState;
  class EncounterManager {
    constructor(game) {
      this.game = game;
      this.modal = document.getElementById('encounterModal');
      this.encCard = document.getElementById('encounterCard');
      this.encBadge = document.getElementById('encBadge');
      this.encTitle = document.getElementById('encTitle');
      this.encDesc = document.getElementById('encDesc');
      this.encBody = document.getElementById('encBody');
      this.encFooter = document.getElementById('encFooter');

      this.cleanupFn = null;
    }

    rollAltarSingleReward() {
      const isBreaker = Math.random() < 2 / 3;
      const amount = isBreaker ? 2 : (this.game.level >= 5 ? 2 : 1);
      if (isBreaker) {
        this.game.player.wallBreakers += amount;
        return {
          type: 'BREAKER',
          amount,
          name: this.game.t('reward_breaker', amount)
        };
      } else {
        this.game.player.antiGravCharges += amount;
        return {
          type: 'ANTIGRAV',
          amount,
          name: this.game.t('reward_antigrav', amount)
        };
      }
    }

    openEncounter(badgeKey, badgeClass, setup) {
      this.game.clearMovementInputs();
      this.game.isPaused = true;
      this.game.btnPause.disabled = true;
      this.encBadge.textContent = this.game.t(badgeKey);
      this.encBadge.className = badgeClass;
      setup();
      this.modal.classList.add('active');
    }

    startSingularity(tileR, tileC) {
      const gameType = Math.random() < 0.5 ? 'FREQUENCY_LOCK' : 'SIGNAL_MEMORY';
      this.openEncounter('badge_singularity', 'modal-badge badge-purple', () => {
        if (gameType === 'FREQUENCY_LOCK') {
          this.runFrequencyLock(tileR, tileC);
        } else {
          this.runSignalMemory(tileR, tileC);
        }
      });
    }

    startAltar(tileR, tileC) {
      const roll = Math.random();
      const gameType = roll < 0.45 ? 'SHELL_GAME' : (roll < 0.75 ? 'COSMIC_DIE' : 'COIN_FLIP');
      this.openEncounter('badge_altar', 'modal-badge badge-amber', () => {
        if (gameType === 'SHELL_GAME') {
          this.runShellGame(tileR, tileC);
        } else if (gameType === 'COSMIC_DIE') {
          this.runCosmicDie(tileR, tileC);
        } else {
          this.runCoinFlip(tileR, tileC);
        }
      });
    }

    closeEncounter(onComplete) {
      if (this.cleanupFn) this.cleanupFn();
      this.modal.classList.remove('active');
      this.game.isPaused = false;
      this.game.btnPause.disabled = this.game.isGameOver;
      if (onComplete) onComplete();
    }

    finishEncounter(isWin, winText, loseText, onComplete) {
      this.encFooter.innerHTML = '';
      const banner = document.createElement('div');
      banner.className = `outcome-banner ${isWin ? 'win' : 'lose'}`;
      banner.textContent = isWin ? winText : loseText;
      this.encFooter.appendChild(banner);
      const btnClose = document.createElement('button');
      btnClose.className = 'btn btn-primary btn-large';
      btnClose.style.marginTop = '10px';
      btnClose.textContent = this.game.t('modal_proceed');
      btnClose.onclick = () => this.closeEncounter(onComplete);
      this.encFooter.appendChild(btnClose);
    }

    runFrequencyLock(tileR, tileC) {
      this.encTitle.textContent = this.game.t('enc_freq_title');
      this.encDesc.textContent = this.game.t('enc_freq_desc');

      this.encBody.innerHTML = `
        <div class="freq-container">
          <div class="freq-track" id="freqTrack">
            <div class="freq-target" id="freqTarget" style="left: 38%; width: 24%;"></div>
            <div class="freq-needle" id="freqNeedle" style="left: 0%;"></div>
          </div>
          <div class="freq-locks">
            <span class="lock-pip" id="lock0"></span>
            <span class="lock-pip" id="lock1"></span>
            <span class="lock-pip" id="lock2"></span>
          </div>
        </div>
      `;

      this.encFooter.innerHTML = `
        <button id="btnLock" class="btn btn-primary btn-large">${this.game.t('enc_freq_btn')}</button>
      `;

      const needle = document.getElementById('freqNeedle');
      const btnLock = document.getElementById('btnLock');

      let locks = 0;
      let fails = 0;
      let pos = 0;
      let dir = 1;
      let speed = 75;
      let animId = null;
      let lastTime = performance.now();
      let finished = false;

      const targetStart = 38;
      const targetEnd = 62;

      const updateNeedle = (now) => {
        const dt = (now - lastTime) / 1000;
        lastTime = now;

        pos += dir * speed * dt;
        if (pos >= 100) { pos = 100; dir = -1; }
        if (pos <= 0) { pos = 0; dir = 1; }
        needle.style.left = `${pos}%`;

        if (!finished) {
          animId = requestAnimationFrame(updateNeedle);
        }
      };
      animId = requestAnimationFrame(updateNeedle);

      const handleAttempt = () => {
        if (finished) return;
        this.game.sound.playTone(pos >= targetStart && pos <= targetEnd ? 880 : 200, 0.1);

        if (pos >= targetStart && pos <= targetEnd) {
          document.getElementById(`lock${locks}`).classList.add('locked');
          locks++;
          speed += 25;
          if (locks >= 3) {
            finished = true;
            cancelAnimationFrame(animId);
            this.handleSingularityOutcome(true, tileR, tileC);
          }
        } else {
          fails++;
          locks = 0;
          [0, 1, 2].forEach(i => document.getElementById(`lock${i}`).className = 'lock-pip');
          if (fails >= 2) {
            finished = true;
            cancelAnimationFrame(animId);
            this.handleSingularityOutcome(false, tileR, tileC);
          }
        }
      };

      const keyHandler = (e) => {
        if (e.code === 'Space') {
          e.preventDefault();
          handleAttempt();
        }
      };
      window.addEventListener('keydown', keyHandler);
      btnLock.onclick = handleAttempt;

      this.cleanupFn = () => {
        finished = true;
        cancelAnimationFrame(animId);
        window.removeEventListener('keydown', keyHandler);
      };
    }

    runSignalMemory(tileR, tileC) {
      this.encTitle.textContent = this.game.t('enc_mem_title');
      this.encDesc.textContent = this.game.t('enc_mem_desc');

      this.encBody.innerHTML = `
        <div class="memory-container">
          <div class="memory-grid">
            <button class="mem-btn w" data-key="W">W<span>▲</span></button>
            <button class="mem-btn a" data-key="A">A<span>◀</span></button>
            <button class="mem-btn s" data-key="S">S<span>▼</span></button>
            <button class="mem-btn d" data-key="D">D<span>▶</span></button>
          </div>
          <div class="memory-timer-wrap">
            <div class="memory-timer-bar" id="memTimerBar"></div>
          </div>
        </div>
      `;

      this.encFooter.innerHTML = `<span id="memStatus" style="font-family: monospace; font-size: 0.8rem; color: #94a3b8;">${this.game.t('enc_mem_status_watch')}</span>`;

      const keys = ['W', 'A', 'S', 'D'];
      const sequence = [
        keys[Math.floor(Math.random() * 4)],
        keys[Math.floor(Math.random() * 4)],
        keys[Math.floor(Math.random() * 4)],
        keys[Math.floor(Math.random() * 4)],
      ];

      const buttons = {
        W: this.encBody.querySelector('.mem-btn.w'),
        A: this.encBody.querySelector('.mem-btn.a'),
        S: this.encBody.querySelector('.mem-btn.s'),
        D: this.encBody.querySelector('.mem-btn.d'),
      };

      let playerIndex = 0;
      let acceptingInput = false;
      let timer = 6.0;
      let timerInterval = null;
      let finished = false;

      let flashIdx = 0;
      const flashStep = () => {
        if (flashIdx < sequence.length) {
          const k = sequence[flashIdx];
          const btn = buttons[k];
          btn.classList.add('flash');
          this.game.sound.playTone(400 + flashIdx * 150, 0.15);
          setTimeout(() => {
            btn.classList.remove('flash');
            flashIdx++;
            setTimeout(flashStep, 150);
          }, 350);
        } else {
          acceptingInput = true;
          const memStatus = document.getElementById('memStatus');
          if (memStatus) {
            memStatus.textContent = this.game.t('enc_mem_status_repeat');
            memStatus.style.color = '#38bdf8';
          }
          startTimer();
        }
      };
      setTimeout(flashStep, 500);

      const startTimer = () => {
        const bar = document.getElementById('memTimerBar');
        timerInterval = setInterval(() => {
          timer -= 0.05;
          if (bar) bar.style.width = `${Math.max(0, (timer / 6.0) * 100)}%`;
          if (timer <= 0) {
            clearInterval(timerInterval);
            if (!finished) {
              finished = true;
              this.handleSingularityOutcome(false, tileR, tileC);
            }
          }
        }, 50);
      };

      const handlePlayerPress = (k) => {
        if (!acceptingInput || finished) return;
        const expected = sequence[playerIndex];

        if (buttons[k]) {
          buttons[k].classList.add('flash');
          setTimeout(() => buttons[k].classList.remove('flash'), 180);
        }

        if (k === expected) {
          this.game.sound.playTone(550 + playerIndex * 120, 0.12);
          playerIndex++;
          if (playerIndex >= sequence.length) {
            finished = true;
            clearInterval(timerInterval);
            this.handleSingularityOutcome(true, tileR, tileC);
          }
        } else {
          finished = true;
          clearInterval(timerInterval);
          this.game.sound.playTone(180, 0.25);
          this.handleSingularityOutcome(false, tileR, tileC);
        }
      };

      const keyHandler = (e) => {
        let code = e.code;
        if (code === 'KeyW' || code === 'ArrowUp') handlePlayerPress('W');
        else if (code === 'KeyA' || code === 'ArrowLeft') handlePlayerPress('A');
        else if (code === 'KeyS' || code === 'ArrowDown') handlePlayerPress('S');
        else if (code === 'KeyD' || code === 'ArrowRight') handlePlayerPress('D');
      };
      window.addEventListener('keydown', keyHandler);

      Object.keys(buttons).forEach(k => {
        buttons[k].onclick = () => handlePlayerPress(k);
      });

      this.cleanupFn = () => {
        finished = true;
        if (timerInterval) clearInterval(timerInterval);
        window.removeEventListener('keydown', keyHandler);
      };
    }

    handleSingularityOutcome(isWin, tileR, tileC) {
      this.game.maze.set(tileR, tileC, TILE.FLOOR);
      this.game.sound.playTeleport(isWin);

      if (isWin) {
        const targetDist = this.findWormholeTargetCell();
        this.finishEncounter(
          true,
          this.game.t('enc_sing_win'),
          '',
          () => {
            this.game.player.x = targetDist.c * CONFIG.TILE_SIZE + CONFIG.TILE_SIZE / 2;
            this.game.player.y = targetDist.r * CONFIG.TILE_SIZE + CONFIG.TILE_SIZE / 2;
            this.game.particles.spawnCelebration(this.game.player.x, this.game.player.y, 40);
          }
        );
      } else {
        const furthest = this.findFurthestCellFromExit();
        this.finishEncounter(
          false,
          '',
          this.game.t('enc_sing_lose'),
          () => {
            this.game.player.x = furthest.c * CONFIG.TILE_SIZE + CONFIG.TILE_SIZE / 2;
            this.game.player.y = furthest.r * CONFIG.TILE_SIZE + CONFIG.TILE_SIZE / 2;
            this.game.particles.spawnQuantumGlitch(this.game.player.x, this.game.player.y, 50);
          }
        );
      }
    }

    findWormholeTargetCell() {
      const exitPos = this.game.maze.exitPos;
      const distFromExit = this.game.maze.computeBFS(exitPos);

      const playerCell = {
        r: Math.floor(this.game.player.y / CONFIG.TILE_SIZE),
        c: Math.floor(this.game.player.x / CONFIG.TILE_SIZE),
      };
      const curDist = distFromExit.get(`${playerCell.r},${playerCell.c}`) || 20;
      const desiredDist = Math.max(3, Math.floor(curDist * 0.45));

      let bestCell = { r: 1, c: 1 };
      let bestDiff = Infinity;

      for (let r = 1; r < this.game.maze.rows - 1; r++) {
        for (let c = 1; c < this.game.maze.cols - 1; c++) {
          if (this.game.maze.grid[r][c] === TILE.FLOOR) {
            const d = distFromExit.get(`${r},${c}`);
            if (d !== undefined) {
              const diff = Math.abs(d - desiredDist);
              if (diff < bestDiff) {
                bestDiff = diff;
                bestCell = { r, c };
              }
            }
          }
        }
      }
      return bestCell;
    }

    findFurthestCellFromExit() {
      const exitPos = this.game.maze.exitPos;
      const distFromExit = this.game.maze.computeBFS(exitPos);

      let maxDist = -1;
      let furthest = { r: 1, c: 1 };

      for (let r = 1; r < this.game.maze.rows - 1; r++) {
        for (let c = 1; c < this.game.maze.cols - 1; c++) {
          if (this.game.maze.grid[r][c] === TILE.FLOOR) {
            const d = distFromExit.get(`${r},${c}`);
            if (d !== undefined && d > maxDist) {
              maxDist = d;
              furthest = { r, c };
            }
          }
        }
      }
      return furthest;
    }

    runShellGame(tileR, tileC) {
      this.encTitle.textContent = this.game.t('enc_shell_title');
      this.encDesc.textContent = this.game.t('enc_shell_desc');

      // Slot center offsets: Slot 0 = -96px, Slot 1 = 0px, Slot 2 = +96px
      const slotOffsets = [-96, 0, 96];

      // Numberless, identical cups (no numerals or labels)
      this.encBody.innerHTML = `
        <div class="shell-stage" id="shellStage">
          <div class="shell-pedestal-line"></div>
          <div class="red-ball-element" id="shellRedBall" style="left: calc(50% + ${slotOffsets[1]}px); display: none;"></div>
          <div class="cup-wrapper" id="cup0" data-cup="0" style="left: 50%; transform: translate(${slotOffsets[0] - 36}px, 0px);">
            <div class="cup-mesh"></div>
          </div>
          <div class="cup-wrapper" id="cup1" data-cup="1" style="left: 50%; transform: translate(${slotOffsets[1] - 36}px, 0px);">
            <div class="cup-mesh"></div>
          </div>
          <div class="cup-wrapper" id="cup2" data-cup="2" style="left: 50%; transform: translate(${slotOffsets[2] - 36}px, 0px);">
            <div class="cup-mesh"></div>
          </div>
        </div>
      `;

      this.encFooter.innerHTML = `<span id="shellStatus" style="font-family: monospace; font-size: 0.8rem; color: #fbbf24;">${this.game.t('enc_shell_revealing')}</span>`;

      const cups = [
        document.getElementById('cup0'),
        document.getElementById('cup1'),
        document.getElementById('cup2'),
      ];
      const redBall = document.getElementById('shellRedBall');
      const statusText = document.getElementById('shellStatus');

      let ballCup = Math.floor(Math.random() * cups.length);
      // Track cup positions: cupPositions[cupId] = currentSlot (0, 1, or 2)
      const cupSlots = [0, 1, 2];

      let isInteractive = false;
      let activeAnimId = null;

      // STEP 1: REVEAL & HIDE
      // Lift winning cup to reveal the bright red ball
      setTimeout(() => {
        redBall.style.left = `calc(50% + ${slotOffsets[cupSlots[ballCup]]}px)`;
        redBall.style.display = 'block';
        cups[ballCup].style.transform = `translate(${slotOffsets[cupSlots[ballCup]] - 36}px, -46px)`;
        this.game.sound.playTone(784, 0.25);

        // Lower cup back down after 1.1s
        setTimeout(() => {
          cups[ballCup].style.transform = `translate(${slotOffsets[cupSlots[ballCup]] - 36}px, 0px)`;
          this.game.sound.playTone(520, 0.15);

          // Hide red ball completely
          setTimeout(() => {
            redBall.style.display = 'none';
            if (statusText) {
              statusText.textContent = this.game.t('enc_shell_shuffling');
              statusText.style.color = '#38bdf8';
            }
            // Start 6 curved vertical arc swaps
            setTimeout(startShuffling, 350);
          }, 300);
        }, 1100);
      }, 400);

      // STEP 2: VISUAL SHUFFLE (6 distinct curved vertical arc swaps)
      const shufflePairs = Array.from({ length: 6 }, () => {
        const slotA = Math.floor(Math.random() * slotOffsets.length);
        let slotB = Math.floor(Math.random() * (slotOffsets.length - 1));
        if (slotB >= slotA) slotB++;
        return [slotA, slotB];
      });
      let currentSwap = 0;

      const easeInOutQuad = (t) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;

      const startShuffling = () => {
        if (currentSwap < shufflePairs.length) {
          const [slotA, slotB] = shufflePairs[currentSwap];
          currentSwap++;

          // Find which cups are currently in slotA and slotB
          const cupA = cupSlots.indexOf(slotA);
          const cupB = cupSlots.indexOf(slotB);

          const startXA = slotOffsets[slotA] - 36;
          const endXA = slotOffsets[slotB] - 36;
          const startXB = slotOffsets[slotB] - 36;
          const endXB = slotOffsets[slotA] - 36;

          this.game.sound.playTone(340 + currentSwap * 60, 0.08);

          const duration = 340; // ms
          const startTime = performance.now();

          const animateSwap = (now) => {
            const elapsed = now - startTime;
            const t = Math.min(1.0, elapsed / duration);
            const p = easeInOutQuad(t);

            // Cup A arcs upwards (-28px at midpoint)
            const curXA = startXA + (endXA - startXA) * p;
            const curYA = -Math.sin(p * Math.PI) * 28;
            cups[cupA].style.transform = `translate(${curXA}px, ${curYA}px)`;

            // Cup B arcs downwards (+28px at midpoint)
            const curXB = startXB + (endXB - startXB) * p;
            const curYB = Math.sin(p * Math.PI) * 28;
            cups[cupB].style.transform = `translate(${curXB}px, ${curYB}px)`;

            if (t < 1.0) {
              activeAnimId = requestAnimationFrame(animateSwap);
            } else {
              // Swap finished
              cups[cupA].style.transform = `translate(${endXA}px, 0px)`;
              cups[cupB].style.transform = `translate(${endXB}px, 0px)`;
              cupSlots[cupA] = slotB;
              cupSlots[cupB] = slotA;

              // Settle pause then next swap
              setTimeout(startShuffling, 60);
            }
          };
          activeAnimId = requestAnimationFrame(animateSwap);
        } else {
          // STEP 3: GUESS & REVEAL
          isInteractive = true;
          if (statusText) {
            statusText.textContent = this.game.t('enc_shell_guess');
            statusText.style.color = '#fbbf24';
          }

          cups.forEach((c) => c.classList.add('clickable'));
        }
      };

      // Click handler on cups
      cups.forEach((cup, idx) => {
        cup.onclick = () => {
          if (!isInteractive) return;
          isInteractive = false;
          cups.forEach((c) => c.classList.remove('clickable'));

          // Lift all 3 cups simultaneously to reveal the red ball
          cups.forEach((c, cIdx) => {
            const slot = cupSlots[cIdx];
            c.style.transform = `translate(${slotOffsets[slot] - 36}px, -48px)`;
          });

          // Show the red ball under its true cup
          const winningSlot = cupSlots[ballCup];
          redBall.style.left = `calc(50% + ${slotOffsets[winningSlot]}px)`;
          redBall.style.display = 'block';

          const won = idx === ballCup || Math.random() < 0.5;
          this.handleShellGameResult(won, tileR, tileC);
        };
      });

      this.cleanupFn = () => {
        isInteractive = false;
        if (activeAnimId) cancelAnimationFrame(activeAnimId);
      };
    }

    handleShellGameResult(isWin, tileR, tileC) {
      this.game.maze.set(tileR, tileC, TILE.FLOOR);

      if (isWin) {
        this.game.sound.playReward();
        // 2:1 ratio favoring Wall Breakers (67% Breaker, 33% Anti-Gravity)
        const reward = this.rollAltarSingleReward();
        const winMsg = this.game.t('enc_shell_win', reward.name);
        this.finishEncounter(true, winMsg, '', () => this.game.updateHUD());
      } else {
        this.game.sound.playTone(200, 0.25);
        this.finishEncounter(false, '', this.game.t('enc_shell_lose'), () => {});
      }
    }

    runCosmicDie(tileR, tileC) {
      this.encTitle.textContent = this.game.t('enc_die_title');
      this.encDesc.textContent = this.game.t('enc_die_desc');

      this.encBody.innerHTML = `
        <div class="die-container">
          <div class="cosmic-die" id="dieFace">?</div>
        </div>
      `;

      this.encFooter.innerHTML = `<button id="btnRoll" class="btn btn-primary btn-large">${this.game.t('enc_die_btn')}</button>`;

      const die = document.getElementById('dieFace');
      const btnRoll = document.getElementById('btnRoll');
      let rolling = false;

      btnRoll.onclick = () => {
        if (rolling) return;
        rolling = true;
        btnRoll.disabled = true;
        die.classList.add('rolling');

        let rollsLeft = 14;
        const cycle = () => {
          rollsLeft--;
          die.textContent = Math.floor(1 + Math.random() * 6);
          this.game.sound.playTone(300 + Math.random() * 400, 0.05);

          if (rollsLeft > 0) {
            setTimeout(cycle, 80);
          } else {
            die.classList.remove('rolling');
            const finalRoll = Math.floor(1 + Math.random() * 6);
            die.textContent = finalRoll;
            this.handleDieResult(finalRoll, tileR, tileC);
          }
        };
        cycle();
      };
    }

    handleDieResult(roll, tileR, tileC) {
      this.game.maze.set(tileR, tileC, TILE.FLOOR);

      if (roll >= 3) {
        this.game.sound.playReward();
        let msg = '';
        const antiGravAmount = this.game.level >= 5 ? 2 : 1;
        if (roll === 6) {
          this.game.player.wallBreakers += 2;
          this.game.player.antiGravCharges += antiGravAmount;
          msg = this.game.t('enc_die_jackpot', 2, antiGravAmount);
        } else {
          const reward = this.rollAltarSingleReward();
          msg = reward.type === 'BREAKER'
            ? this.game.t('enc_die_breaker', roll, reward.amount)
            : this.game.t('enc_die_antigrav', roll, reward.amount);
        }
        this.finishEncounter(true, msg, '', () => this.game.updateHUD());
      } else {
        this.game.sound.playTone(200, 0.2);
        this.finishEncounter(false, '', this.game.t('enc_die_void', roll), () => {});
      }
    }

    runCoinFlip(tileR, tileC) {
      this.encTitle.textContent = this.game.t('enc_coin_title');
      this.encDesc.textContent = this.game.t('enc_coin_desc');

      this.encBody.innerHTML = `
        <div class="coin-container">
          <div class="quantum-coin" id="coinFace">?</div>
          <div class="coin-choices">
            <button class="btn btn-primary" id="btnHeads">${this.game.t('enc_coin_heads')}</button>
            <button class="btn btn-secondary" id="btnTails" style="color: var(--accent-amber-bright); border-color: rgba(245, 158, 11, 0.4);">${this.game.t('enc_coin_tails')}</button>
          </div>
        </div>
      `;

      this.encFooter.innerHTML = '';

      const coin = document.getElementById('coinFace');
      const btnHeads = document.getElementById('btnHeads');
      const btnTails = document.getElementById('btnTails');

      const doFlip = (choice) => {
        btnHeads.disabled = true;
        btnTails.disabled = true;
        coin.classList.add('flipping');

        setTimeout(() => {
          coin.classList.remove('flipping');
          const outcome = Math.random() < 2 / 3
            ? choice
            : (choice === 'HEADS' ? 'TAILS' : 'HEADS');
          coin.textContent = outcome === 'HEADS' ? 'H' : 'T';
          coin.style.background = outcome === 'HEADS'
            ? 'radial-gradient(circle at 30% 30%, #38bdf8, #0369a1)'
            : 'radial-gradient(circle at 30% 30%, #fbbf24, #b45309)';

          const won = choice === outcome;
          this.handleCoinResult(won, outcome, tileR, tileC);
        }, 850);
      };

      btnHeads.onclick = () => doFlip('HEADS');
      btnTails.onclick = () => doFlip('TAILS');
    }

    handleCoinResult(won, outcome, tileR, tileC) {
      this.game.maze.set(tileR, tileC, TILE.FLOOR);
      const outcomeName = outcome === 'HEADS' ? this.game.t('coin_heads_name') : this.game.t('coin_tails_name');

      if (won) {
        this.game.sound.playReward();
        // 2:1 ratio favoring Wall Breakers (67% Breaker, 33% Anti-Gravity)
        const reward = this.rollAltarSingleReward();
        const winMsg = this.game.t('enc_coin_win', outcomeName, reward.name);
        this.finishEncounter(true, winMsg, '', () => this.game.updateHUD());
      } else {
        this.game.sound.playTone(200, 0.2);
        this.finishEncounter(false, '', this.game.t('enc_coin_lose', outcomeName), () => {});
      }
    }

  }
  GameState.EncounterManager = EncounterManager;
})();