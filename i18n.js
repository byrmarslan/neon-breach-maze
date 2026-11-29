/** Turkish and English game translations */
(function () {
  'use strict';
  const GameState = window.GameState;
  const I18N = {
    TR: {
      label_sector: 'SEKTÖR',
      label_breakers: 'DUVAR KIRMA',
      label_antigrav: 'SÜZÜLME (1.3sn)',
      label_map_shift: 'KOZMİK KAYMA',
      label_time: 'SÜRE',
      btn_restart: 'Yeniden Başlat',
      btn_pause: 'Duraklat',
      btn_resume: 'Devam Et',
      title_fullscreen: 'Tam ekranı aç',
      title_exit_fullscreen: 'Tam ekrandan çık',
      fullscreen_error_title: 'TAM EKRAN AÇILAMADI',
      fullscreen_error_desc: 'Tarayıcı tam ekran modunu başlatamadı.',
      btn_next_level: 'Sonraki Sektöre Gir',
      title_sector: 'Mevcut Labirent Sektörü',
      title_breakers: 'Duvar Kırıcı Hakları (Sadece Kozmik Sunaklardan kazanılır)',
      title_antigrav: 'Yerçekimsiz Süzülme (1.3sn, duvarların engellediği 4.5 kare görüş, oto-yenilenme yok)',
      title_map_shift: 'Kozmik kaymaya kalan süre',
      title_restart: 'Sektörü Yeniden Başlat (R)',
      title_sound: 'Ses Aç/Kapat',
      title_lang: 'Dil Değiştir / Switch Language (TR/EN)',
      legend_move: 'Hareket',
      legend_break: 'Duvar Kır',
      legend_fly: 'Süzülme (1.3sn)',
      legend_restart: 'Yeniden Başlat',
      legend_pause: 'Duraklat / Devam Et',
      touch_controls: 'Dokunmatik kontroller',
      touch_directions: 'Yön kontrolleri',
      touch_actions: 'Eylem kontrolleri',
      touch_up: 'Yukarı',
      touch_down: 'Aşağı',
      touch_left: 'Sola',
      touch_right: 'Sağa',
      touch_break: 'Duvar kır',
      touch_fly: 'Süzül',
      // Alerts
      alert_hazard_title: 'ELEKTRO-IZGARA TUZAĞI!',
      alert_hazard_desc: 'Elektrikli ızgaraya basıldı! Tuzak kalıcı olarak devre dışı kaldı.',
      alert_hunter_title: 'HAYALET AVCI YAKALADI!',
      alert_hunter_desc: 'Avcı seni yakaladı! Başlangıç hücresine dönülüyorsun...',
      hunter_active: 'HAYALET AVCI AKTİF',
      hunter_position: (distance, direction) => `${distance} hücre ${direction} yönünde • Mor parıltıyı takip et`,
      direction_east: 'doğu',
      direction_southeast: 'güneydoğu',
      direction_south: 'güney',
      direction_southwest: 'güneybatı',
      direction_west: 'batı',
      direction_northwest: 'kuzeybatı',
      direction_north: 'kuzey',
      direction_northeast: 'kuzeydoğu',
      map_shift_title: 'KOZMİK KAYMA YAKLAŞIYOR',
      map_shift_timer: (t) => `Harita ${t}sn içinde yeniden şekilleniyor...`,
      pause_title: 'OYUN DURAKLATILDI',
      pause_desc: "Devam etmek için P'ye veya düğmeye bas.",
      save_error_title: 'İLERLEME KAYDEDİLEMEDİ',
      save_error_desc: 'Tarayıcı kaydına erişilemedi; bölüm ilerlemesi saklanamayabilir.',
      // Victory Modal
      vic_title: (lvl) => `SEKTÖR ${lvl} TAMAMLANDI!`,
      vic_time: 'SEKTÖR SÜRESİ',
      vic_next_grid: 'SONRAKİ HARİTA',
      // Encounters & Modals
      modal_proceed: 'Devam Et',
      reward_breaker: (amount) => `+${amount} Duvar Kırıcı`,
      reward_antigrav: (amount) => `+${amount} Süzülme Hakkı`,
      coin_heads_name: 'YAZI',
      coin_tails_name: 'TURA',
      badge_singularity: 'KARADELİK TEKİLLİĞİ',
      badge_altar: 'KOZMİK SUNAK',
      // Singularity 1: Frequency Lock
      enc_freq_title: 'FREKANS KİLİDİ',
      enc_freq_desc: 'Hedef rezonans bölgesine 3 kez kilitlen! [SPACE] tuşuna bas veya STABİLİZE ET düğmesine tıkla.',
      enc_freq_btn: 'STABİLİZE ET [SPACE]',
      // Singularity 2: Memory Core
      enc_mem_title: 'BELLEK ÇEKİRDEĞİ',
      enc_mem_desc: '4 darbeli vektör dizisini ezberle, ardından 6 saniye içinde tekrarla!',
      enc_mem_status_watch: 'DİZİ İLETİLİYOR...',
      enc_mem_status_repeat: 'ŞİMDİ DİZİYİ TEKRARLA!',
      // Singularity outcomes
      enc_sing_win: 'SOLUCAN DELİĞİ STABİLİZE EDİLDİ! Çıkış Portalına ~%50 daha yakına ışınlandın!',
      enc_sing_lose: 'KARA DELİK ÇÖKTÜ! Sektörün en uzak ucuna fırlatıldın!',
      // Altar 1: Three-Cup Shell Game
      enc_shell_desc: 'Kırmızı topu bul',
      enc_shell_win: (r) => `Kazandın: ${r}`,
      enc_shell_lose: 'Kaybettin.',
      // Altar 2: Cosmic Die
      enc_die_btn: 'ZAR AT',
      enc_die_jackpot: (breakers, antiGrav) => `+${breakers} Duvar Kırıcı, +${antiGrav} Süzülme`,
      enc_die_breaker: (r, amount) => `+${amount} Duvar Kırıcı`,
      enc_die_antigrav: (r, amount) => `+${amount} Süzülme`,
      enc_die_void: (r) => 'Ödül yok.',
      // Altar 3: Quantum Coin Flip
      enc_coin_desc: 'Yazı mı, tura mı?',
      enc_coin_heads: 'YAZI',
      enc_coin_tails: 'TURA',
      enc_coin_win: (out, r) => `Kazandın: ${r}`,
      enc_coin_lose: () => 'Kaybettin.',
    },
    EN: {
      label_sector: 'SECTOR',
      label_breakers: 'WALL BREAKERS',
      label_antigrav: 'LEVITATION (1.3s)',
      label_map_shift: 'COSMIC SHIFT',
      label_time: 'TIME',
      btn_restart: 'Restart',
      btn_pause: 'Pause',
      btn_resume: 'Resume',
      title_fullscreen: 'Enter fullscreen',
      title_exit_fullscreen: 'Exit fullscreen',
      fullscreen_error_title: 'FULLSCREEN UNAVAILABLE',
      fullscreen_error_desc: 'The browser could not enter fullscreen mode.',
      btn_next_level: 'Enter Next Sector',
      title_sector: 'Current Maze Sector',
      title_breakers: 'Wall Breaker Charges (Earned only from Cosmic Altars)',
      title_antigrav: 'Anti-Gravity Levitation (1.3s duration, 4.5-tile range with wall occlusion, no auto-regen)',
      title_map_shift: 'Time remaining until the cosmic shift',
      title_restart: 'Restart Sector (R)',
      title_sound: 'Toggle Sound',
      title_lang: 'Switch Language / Dil Değiştir (TR/EN)',
      legend_move: 'Movement',
      legend_break: 'Break Wall',
      legend_fly: 'Levitation (1.3s)',
      legend_restart: 'Restart',
      legend_pause: 'Pause / Resume',
      touch_controls: 'Touch controls',
      touch_directions: 'Movement controls',
      touch_actions: 'Action controls',
      touch_up: 'Up',
      touch_down: 'Down',
      touch_left: 'Left',
      touch_right: 'Right',
      touch_break: 'Break wall',
      touch_fly: 'Levitate',
      // Alerts
      alert_hazard_title: 'ELECTRO-GRID HAZARD!',
      alert_hazard_desc: 'Electric grate stepped on! Trap is permanently deactivated.',
      alert_hunter_title: 'GHOST HUNTER CAUGHT YOU!',
      alert_hunter_desc: 'The hunter caught you! Returning to the level start...',
      hunter_active: 'GHOST HUNTER ACTIVE',
      hunter_position: (distance, direction) => `${distance} tiles ${direction} • Follow the violet glow`,
      direction_east: 'east',
      direction_southeast: 'southeast',
      direction_south: 'south',
      direction_southwest: 'southwest',
      direction_west: 'west',
      direction_northwest: 'northwest',
      direction_north: 'north',
      direction_northeast: 'northeast',
      map_shift_title: 'COSMIC SHIFT IMMINENT',
      map_shift_timer: (t) => `The maze reshapes in ${t}s...`,
      pause_title: 'GAME PAUSED',
      pause_desc: 'Press P or the button to resume.',
      save_error_title: 'PROGRESS NOT SAVED',
      save_error_desc: 'Browser storage is unavailable; sector progress may not be saved.',
      // Victory Modal
      vic_title: (lvl) => `SECTOR ${lvl} CLEARED!`,
      vic_time: 'SECTOR TIME',
      vic_next_grid: 'NEXT SECTOR',
      // Encounters & Modals
      modal_proceed: 'Proceed',
      reward_breaker: (amount) => `+${amount} Wall Breaker ${amount === 1 ? 'Charge' : 'Charges'}`,
      reward_antigrav: (amount) => `+${amount} Anti-Gravity ${amount === 1 ? 'Charge' : 'Charges'}`,
      coin_heads_name: 'HEADS',
      coin_tails_name: 'TAILS',
      badge_singularity: 'UNSTABLE SINGULARITY',
      badge_altar: 'COSMIC ALTAR',
      // Singularity 1: Frequency Lock
      enc_freq_title: 'FREQUENCY LOCK',
      enc_freq_desc: 'Lock onto the resonance zone 3 times in a row! Press [SPACE] or click STABILIZE.',
      enc_freq_btn: 'STABILIZE [SPACE]',
      // Singularity 2: Memory Core
      enc_mem_title: 'MEMORY MATRIX',
      enc_mem_desc: 'Memorize the 4-pulse vector sequence, then repeat it within 6 seconds!',
      enc_mem_status_watch: 'TRANSMITTING PATTERN...',
      enc_mem_status_repeat: 'REPEAT PATTERN NOW!',
      // Singularity outcomes
      enc_sing_win: 'WORMHOLE STABILIZED! Teleported ~50% closer to the Exit Portal!',
      enc_sing_lose: 'BLACK HOLE COLLAPSE! Flung to the farthest sector edge!',
      // Altar 1: Three-Cup Shell Game
      enc_shell_desc: 'Find the red ball',
      enc_shell_win: (r) => `Won: ${r}`,
      enc_shell_lose: 'You lost.',
      // Altar 2: Cosmic Die
      enc_die_btn: 'ROLL DIE',
      enc_die_jackpot: (breakers, antiGrav) => `+${breakers} Wall Breakers, +${antiGrav} Levitation`,
      enc_die_breaker: (r, amount) => `+${amount} Wall Breaker${amount === 1 ? '' : 's'}`,
      enc_die_antigrav: (r, amount) => `+${amount} Levitation`,
      enc_die_void: (r) => 'No reward.',
      // Altar 3: Quantum Coin Flip
      enc_coin_desc: 'Heads or tails?',
      enc_coin_heads: 'HEADS',
      enc_coin_tails: 'TAILS',
      enc_coin_win: (out, r) => `Won: ${r}`,
      enc_coin_lose: () => 'You lost.',
    }
  };
  GameState.I18N = I18N;
  GameState.Game.prototype.t = function (key, ...args) {
      const dict = I18N[this.currentLang] || I18N.TR;
      let val = dict[key] || (I18N.EN && I18N.EN[key]) || key;
      if (typeof val === 'function') {
        return val(...args);
      }
      args.forEach((arg, i) => {
        val = val.replace(`{${i}}`, arg);
      });
      return val;
  };

  GameState.Game.prototype.toggleLanguage = function () {
      this.currentLang = this.currentLang === 'TR' ? 'EN' : 'TR';
      if (this.btnLang) {
        this.btnLang.textContent = this.currentLang;
      }
      document.documentElement.lang = this.currentLang.toLowerCase();
      this.applyTranslations();
      this.updateHUD();
  };

  GameState.Game.prototype.applyTranslations = function () {
      const setTxt = (id, text) => {
        const el = document.getElementById(id);
        if (el && text !== undefined) el.textContent = text;
      };

      setTxt('labelSector', this.t('label_sector'));
      setTxt('labelBreakers', this.t('label_breakers'));
      setTxt('labelAntiGrav', this.t('label_antigrav'));
      setTxt('labelMapShift', this.t('label_map_shift'));
      setTxt('labelTime', this.t('label_time'));
      setTxt('btnRestartText', this.t('btn_restart'));
      setTxt('btnPauseText', this.t(this.isManualPaused ? 'btn_resume' : 'btn_pause'));
      setTxt('btnNextLevelText', this.t('btn_next_level'));
      this.updateFullscreenControl();
      setTxt('touchBreakText', this.t('touch_break'));
      setTxt('touchFlyText', this.t('touch_fly'));

      const touchLabels = [
        ['touchControls', 'touch_controls'],
        ['touchDpad', 'touch_directions'],
        ['touchActions', 'touch_actions'],
        ['touchUp', 'touch_up'],
        ['touchDown', 'touch_down'],
        ['touchLeft', 'touch_left'],
        ['touchRight', 'touch_right'],
        ['touchBreak', 'touch_break'],
        ['touchFly', 'touch_fly']
      ];
      touchLabels.forEach(([id, key]) => {
        const el = document.getElementById(id);
        if (el) el.setAttribute('aria-label', this.t(key));
      });

      setTxt('labelVicTime', this.t('vic_time'));
      setTxt('labelVicNextGrid', this.t('vic_next_grid'));
      if (this.isGameOver) {
        setTxt('vicTitle', this.t('vic_title', this.level));
      }

      setTxt('mapShiftWarningTitle', this.t('map_shift_title'));
      setTxt('hunterStatusText', this.t('hunter_active'));
      setTxt('pauseOverlayTitle', this.t('pause_title'));
      setTxt('pauseOverlayDesc', this.t('pause_desc'));
      if (this.hunter) {
        this.hunterStatusRefresh = 0;
        this.updateHunterStatus(0);
      }
      const mapShiftProgress = document.getElementById('mapShiftProgress');
      if (mapShiftProgress) mapShiftProgress.setAttribute('aria-label', this.t('title_map_shift'));

      // Update HUD tooltips
      const levelCard = document.querySelector('.level-card');
      if (levelCard) levelCard.title = this.t('title_sector');
      const breakerCard = document.querySelector('.hud-card[title*="Duvar"], .hud-card[title*="Wall"]');
      if (breakerCard) breakerCard.title = this.t('title_breakers');
      const antiGravCard = document.querySelector('.anti-grav-card');
      if (antiGravCard) antiGravCard.title = this.t('title_antigrav');
      if (this.btnRestart) this.btnRestart.title = this.t('title_restart');
      if (this.btnSound) this.btnSound.title = this.t('title_sound');
      if (this.btnLang) this.btnLang.title = this.t('title_lang');
  };

})();