(function () {
  'use strict';

  var SDK = window.VoltSDK;
  var Audio = window.VoltAudio;
  var VL = window.VoltLevels;

  var LED_PALETTE = {
    amber: { core: '#fff5d1', glow: '#ffbe4f', dark: '#5a4320', ring: '#d89b32' },
    cyan: { core: '#e3fffb', glow: '#38f2d8', dark: '#1a4c47', ring: '#2bc4af' },
    emerald: { core: '#e5ffef', glow: '#47f09a', dark: '#1b4e34', ring: '#2ec97b' },
    rose: { core: '#ffe5ec', glow: '#ff6b8f', dark: '#572231', ring: '#d94c70' }
  };

  var I18N = {
    en: {
      level: 'LEVEL',
      moves: 'MOVES',
      score: 'SCORE',
      leds: 'LEDS',
      hint: 'Hint',
      reset: 'Reset',
      guide: 'Guide',
      tagline: 'Rotate copper traces to power every LED.',
      play: 'Play',
      cont: 'Continue',
      levels: 'Levels',
      controlsHint: 'Tap or click tiles • Arrow keys + Space',
      circuitOnline: 'CIRCUIT ONLINE',
      levelClear: function (id) { return 'Level ' + id + ' Clear!'; },
      winMoves: 'Moves',
      winScore: 'Total Score',
      allComplete: 'All 30 circuits powered! You mastered the workbench.',
      nextLevel: 'Next Level',
      playAgain: 'Play Again',
      replay: 'Replay',
      paused: 'Paused',
      pausedSub: 'Progress is saved automatically.',
      selectTitle: 'Select Circuit',
      tiers: ['Tier 1 · Starter Bench (4×4)', 'Tier 2 · Maker Lab (5×5)', 'Tier 3 · Master Circuit (6×6)'],
      guideTitle: 'Workbench Guide',
      guideHtml: [
        '<strong>Tap or click</strong> any unlocked copper trace to rotate it 90° clockwise.',
        '<strong>Connect power (5V)</strong> to every LED dome until the whole circuit lights up.',
        'Tiles with <strong>brass corner pins</strong> are fixed anchors. Match or beat Par for <strong>3 stars</strong>!',
        'Keyboard: <strong>Arrow / WASD</strong> to move, <strong>Space / Enter</strong> to rotate, <strong>H</strong> for hint, <strong>R</strong> to reset.'
      ],
      sfxTitle: 'Sound Effects',
      sfxDesc: 'Tactile clicks and LED chimes (respects YouTube audio setting).',
      on: 'ON',
      off: 'OFF'
    },
    ko: {
      level: '레벨',
      moves: '이동',
      score: '점수',
      leds: 'LED',
      hint: '힌트',
      reset: '초기화',
      guide: '안내',
      tagline: '구리 회로를 돌려 모든 LED에 불을 켜세요.',
      play: '시작하기',
      cont: '이어하기',
      levels: '레벨 선택',
      controlsHint: '타일 터치/클릭 • 방향키 + 스페이스바',
      circuitOnline: '회로 연결 완료',
      levelClear: function (id) { return '레벨 ' + id + ' 클리어!'; },
      winMoves: '이동 수',
      winScore: '총 점수',
      allComplete: '30개 회로를 모두 연결했습니다! 공방 마스터 달성!',
      nextLevel: '다음 레벨',
      playAgain: '처음부터',
      replay: '다시 풀기',
      paused: '일시정지',
      pausedSub: '진행 상황은 자동으로 저장됩니다.',
      selectTitle: '회로 선택',
      tiers: ['티어 1 · 입문 작업대 (4×4)', '티어 2 · 메이커 랩 (5×5)', '티어 3 · 마스터 회로 (6×6)'],
      guideTitle: '작업대 안내',
      guideHtml: [
        '잠기지 않은 구리 배선을 <strong>터치/클릭</strong>하면 시계 방향으로 90° 회전합니다.',
        '<strong>5V 전원</strong>에서 모든 LED까지 전기가 이어지도록 배선을 연결하세요.',
        '<strong>황동 핀</strong>이 박힌 타일은 고정 부품입니다. 기준 이동(Par) 이하로 풀면 <strong>별 3개</strong>!',
        '키보드: <strong>방향키 / WASD</strong> 이동, <strong>Space / Enter</strong> 회전, <strong>H</strong> 힌트, <strong>R</strong> 초기화.'
      ],
      sfxTitle: '효과음',
      sfxDesc: '클릭음 및 점등 사운드 (YouTube 음소거 설정과 연동됩니다).',
      on: '켜짐',
      off: '꺼짐'
    }
  };

  // DOM references
  var canvas = document.getElementById('board');
  var ctx = canvas.getContext('2d');
  var stageEl = document.querySelector('.stage');
  var titleOverlay = document.getElementById('title-overlay');
  var winOverlay = document.getElementById('win-overlay');
  var pauseOverlay = document.getElementById('pause-overlay');
  var levelsDialog = document.getElementById('levels-dialog');
  var helpDialog = document.getElementById('help-dialog');
  var levelsContainer = document.getElementById('levels-container');

  // Game state
  var lang = 'en';
  var saveState = { v: 1, highestUnlocked: 1, stars: {}, bestMoves: {}, bestScore: 0 };
  var currentLevelIndex = 0;
  var rots = [];
  var visualAngles = [];
  var targetAngles = [];
  var lockShake = [];
  var circuit = { powered: [], dist: [], totalLeds: 0, litLeds: 0, solved: false };
  var moves = 0;
  var hintIndex = -1;
  var mode = 'title'; // 'title' | 'playing' | 'won'
  var paused = false;
  var focusIndex = 0;
  var showFocusRing = false;
  var hoverIndex = -1;
  var winTimer = null;
  var particles = [];
  var prevLitSet = [];

  // Canvas geometry
  var boardRect = { x: 0, y: 0, w: 0, h: 0, cell: 0, pad: 0 };
  var rafId = null;
  var lastTime = 0;
  var animClock = 0;

  function computeBestScore(state) {
    var score = 0;
    Object.keys(state.stars).forEach(function (k) {
      var lvl = parseInt(k, 10);
      var st = state.stars[k];
      if (lvl >= 1 && lvl <= VL.LEVELS.length && st >= 1) {
        score += st * 100 + lvl * 10;
      }
    });
    return score;
  }

  function applyLocalization() {
    var t = I18N[lang] || I18N.en;
    document.documentElement.lang = lang;
    document.getElementById('lbl-level').textContent = t.level;
    document.getElementById('lbl-moves').textContent = t.moves;
    document.getElementById('lbl-score').textContent = t.score;
    document.getElementById('lbl-leds').textContent = t.leds;
    document.getElementById('lbl-hint').textContent = t.hint;
    document.getElementById('lbl-reset').textContent = t.reset;
    document.getElementById('lbl-help').textContent = t.guide;
    document.getElementById('lbl-tagline').textContent = t.tagline;
    document.getElementById('btn-play').textContent = saveState.highestUnlocked > 1 ? t.cont : t.play;
    document.getElementById('btn-title-levels').textContent = t.levels;
    document.getElementById('btn-win-levels').textContent = t.levels;
    document.getElementById('btn-replay').textContent = t.replay;
    document.getElementById('lbl-controls-hint').textContent = t.controlsHint;
    document.getElementById('win-kicker').textContent = t.circuitOnline;
    document.getElementById('lbl-win-moves').textContent = t.winMoves;
    document.getElementById('lbl-win-score').textContent = t.winScore;
    document.getElementById('win-complete-msg').textContent = t.allComplete;
    document.getElementById('lbl-paused').textContent = t.paused;
    document.getElementById('lbl-paused-sub').textContent = t.pausedSub;
    document.getElementById('levels-title').textContent = t.selectTitle;
    document.getElementById('help-title').textContent = t.guideTitle;
    document.getElementById('guide-1').innerHTML = t.guideHtml[0];
    document.getElementById('guide-2').innerHTML = t.guideHtml[1];
    document.getElementById('guide-3').innerHTML = t.guideHtml[2];
    document.getElementById('guide-4').innerHTML = t.guideHtml[3];
    document.getElementById('lbl-sfx-title').textContent = t.sfxTitle;
    document.getElementById('lbl-sfx-desc').textContent = t.sfxDesc;
    updateSfxButton();
  }

  function updateSfxButton() {
    var t = I18N[lang] || I18N.en;
    var btn = document.getElementById('btn-sfx-toggle');
    var enabled = Audio.isSfxEnabled();
    btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    btn.textContent = enabled ? t.on : t.off;
  }

  function updateHud() {
    var lvl = VL.LEVELS[currentLevelIndex];
    var padded = String(lvl.id).padStart(2, '0');
    document.getElementById('val-level').innerHTML =
      padded + '<span class="stat-sub">/' + VL.LEVELS.length + '</span>';
    document.getElementById('val-moves').innerHTML =
      String(moves) + '<span class="stat-sub" id="val-par">/' + lvl.par + '</span>';
    document.getElementById('val-score').textContent = String(saveState.bestScore);
    document.getElementById('val-leds').textContent = circuit.litLeds + '/' + circuit.totalLeds;
  }

  function buildLevelsDialog() {
    var t = I18N[lang] || I18N.en;
    levelsContainer.innerHTML = '';
    for (var tier = 1; tier <= 3; tier += 1) {
      var section = document.createElement('section');
      var heading = document.createElement('h2');
      heading.className = 'tier-heading';
      heading.textContent = t.tiers[tier - 1];
      section.appendChild(heading);

      var grid = document.createElement('div');
      grid.className = 'levels-grid';

      for (var i = 0; i < VL.LEVELS.length; i += 1) {
        var lvl = VL.LEVELS[i];
        if (lvl.tier !== tier) continue;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lvl-btn';
        if (i === currentLevelIndex) btn.classList.add('current');
        var stars = saveState.stars[String(lvl.id)] || 0;
        if (stars > 0) btn.classList.add('cleared');
        btn.disabled = lvl.id > saveState.highestUnlocked;

        var num = document.createElement('span');
        num.className = 'lvl-num';
        num.textContent = String(lvl.id).padStart(2, '0');
        btn.appendChild(num);

        var stSpan = document.createElement('span');
        stSpan.className = 'lvl-stars';
        stSpan.textContent = stars > 0 ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : (btn.disabled ? '·' : '☆☆☆');
        btn.appendChild(stSpan);

        (function (idx) {
          btn.addEventListener('click', function () {
            Audio.unlock();
            Audio.playUiClick();
            levelsDialog.close();
            loadLevel(idx, false);
            mode = 'playing';
            titleOverlay.classList.add('hidden');
            winOverlay.classList.add('hidden');
          });
        })(i);

        grid.appendChild(btn);
      }

      section.appendChild(grid);
      levelsContainer.appendChild(section);
    }
  }

  function loadLevel(index, keepMode) {
    if (winTimer) {
      clearTimeout(winTimer);
      winTimer = null;
    }
    currentLevelIndex = Math.max(0, Math.min(VL.LEVELS.length - 1, index));
    var lvl = VL.LEVELS[currentLevelIndex];
    rots = lvl.tiles.map(function (t) { return t.initRot; });
    visualAngles = rots.map(function (r) { return r * (Math.PI / 2); });
    targetAngles = visualAngles.slice();
    lockShake = rots.map(function () { return 0; });
    moves = 0;
    hintIndex = -1;
    particles = [];

    circuit = VL.evaluateCircuit(lvl.cols, lvl.rows, lvl.tiles, rots);
    prevLitSet = lvl.tiles.map(function (t, i) { return t.type === 'led' && circuit.powered[i]; });

    // Place keyboard focus on first unlocked tile
    focusIndex = 0;
    for (var i = 0; i < lvl.tiles.length; i += 1) {
      if (!lvl.tiles[i].locked && lvl.tiles[i].type !== 'empty') {
        focusIndex = i;
        break;
      }
    }

    if (!keepMode) {
      winOverlay.classList.add('hidden');
    }
    resizeCanvas();
    updateHud();
  }

  function resizeCanvas() {
    var rect = stageEl.getBoundingClientRect();
    var maxW = Math.max(180, rect.width - 6);
    var maxH = Math.max(180, rect.height - 6);
    var side = Math.floor(Math.min(maxW, maxH));
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    canvas.style.width = side + 'px';
    canvas.style.height = side + 'px';
    canvas.width = Math.max(1, Math.round(side * dpr));
    canvas.height = Math.max(1, Math.round(side * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var lvl = VL.LEVELS[currentLevelIndex];
    var pad = Math.max(14, Math.round(side * 0.055));
    var inner = side - pad * 2;
    var cell = inner / Math.max(lvl.cols, lvl.rows);
    var gridW = cell * lvl.cols;
    var gridH = cell * lvl.rows;
    boardRect = {
      side: side,
      pad: pad,
      x: (side - gridW) / 2,
      y: (side - gridH) / 2,
      w: gridW,
      h: gridH,
      cell: cell
    };
  }

  function spawnBurst(cx, cy, color, count) {
    for (var i = 0; i < count; i += 1) {
      var angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      var speed = 42 + Math.random() * 95;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.38,
        age: 0,
        size: 2 + Math.random() * 2.8,
        color: color
      });
    }
  }

  function rotateTile(idx) {
    if (paused || mode !== 'playing') return;
    var lvl = VL.LEVELS[currentLevelIndex];
    var tile = lvl.tiles[idx];
    if (!tile || tile.type === 'empty') return;

    Audio.unlock();
    if (tile.locked) {
      lockShake[idx] = 1;
      Audio.playLockedTap();
      return;
    }

    rots[idx] = (rots[idx] + 1) % 4;
    targetAngles[idx] += Math.PI / 2;
    moves += 1;
    if (hintIndex === idx && VL.clicksToSolution(rots[idx], tile.solRot, tile.baseMask) === 0) {
      hintIndex = -1;
    }

    Audio.playRotate();

    var prevSolved = circuit.solved;
    circuit = VL.evaluateCircuit(lvl.cols, lvl.rows, lvl.tiles, rots);

    // Check newly lit LEDs for satisfying chimes & spark bursts
    var litIndex = 0;
    for (var i = 0; i < lvl.tiles.length; i += 1) {
      if (lvl.tiles[i].type === 'led') {
        var nowLit = circuit.powered[i];
        if (nowLit && !prevLitSet[i]) {
          var r = Math.floor(i / lvl.cols);
          var c = i % lvl.cols;
          var cx = boardRect.x + (c + 0.5) * boardRect.cell;
          var cy = boardRect.y + (r + 0.5) * boardRect.cell;
          var pal = LED_PALETTE[lvl.tiles[i].color] || LED_PALETTE.amber;
          spawnBurst(cx, cy, pal.glow, 16);
          if (!circuit.solved) {
            Audio.playLedLit(litIndex);
          }
        }
        prevLitSet[i] = nowLit;
        litIndex += 1;
      }
    }

    updateHud();

    if (circuit.solved && !prevSolved) {
      handleWin();
    }
  }

  function handleWin() {
    mode = 'won';
    var lvl = VL.LEVELS[currentLevelIndex];
    var stars = moves <= lvl.par ? 3 : (moves <= lvl.par + 4 ? 2 : 1);

    var key = String(lvl.id);
    var prevStars = saveState.stars[key] || 0;
    if (stars > prevStars) saveState.stars[key] = stars;
    var prevBest = saveState.bestMoves[key] || 9999;
    if (moves < prevBest) saveState.bestMoves[key] = moves;
    if (lvl.id >= saveState.highestUnlocked && lvl.id < VL.LEVELS.length) {
      saveState.highestUnlocked = lvl.id + 1;
    }

    var oldScore = saveState.bestScore;
    saveState.bestScore = computeBestScore(saveState);
    updateHud();

    SDK.saveData(saveState);
    if (saveState.bestScore > oldScore) {
      SDK.sendScore(saveState.bestScore);
    }

    Audio.playWin();

    // Celebratory burst across every LED
    for (var i = 0; i < lvl.tiles.length; i += 1) {
      if (lvl.tiles[i].type === 'led') {
        var r = Math.floor(i / lvl.cols);
        var c = i % lvl.cols;
        var pal = LED_PALETTE[lvl.tiles[i].color] || LED_PALETTE.amber;
        spawnBurst(
          boardRect.x + (c + 0.5) * boardRect.cell,
          boardRect.y + (r + 0.5) * boardRect.cell,
          pal.glow,
          24
        );
      }
    }

    winTimer = setTimeout(function () {
      showWinOverlay(lvl, stars);
    }, 360);
  }

  function showWinOverlay(lvl, stars) {
    var t = I18N[lang] || I18N.en;
    document.getElementById('win-title').textContent = t.levelClear(lvl.id);
    document.getElementById('win-moves').textContent = moves + ' / ' + lvl.par;
    document.getElementById('win-score').textContent = String(saveState.bestScore);

    var starsEl = document.getElementById('win-stars');
    starsEl.innerHTML = '';
    for (var s = 1; s <= 3; s += 1) {
      var sp = document.createElement('span');
      sp.className = s <= stars ? 'star-on' : 'star-off';
      sp.textContent = '★';
      starsEl.appendChild(sp);
    }

    var isFinal = lvl.id === VL.LEVELS.length;
    var completeMsg = document.getElementById('win-complete-msg');
    var nextBtn = document.getElementById('btn-next');
    if (isFinal) {
      completeMsg.classList.remove('hidden');
      nextBtn.textContent = t.playAgain;
    } else {
      completeMsg.classList.add('hidden');
      nextBtn.textContent = t.nextLevel;
    }
    winOverlay.classList.remove('hidden');
  }

  function triggerHint() {
    if (paused || mode !== 'playing') return;
    var lvl = VL.LEVELS[currentLevelIndex];
    var idx = VL.findHintIndex(lvl.tiles, rots);
    if (idx >= 0) {
      Audio.unlock();
      Audio.playHint();
      hintIndex = idx;
      focusIndex = idx;
    }
  }

  function triggerReset() {
    if (paused) return;
    Audio.unlock();
    Audio.playUiClick();
    if (mode === 'title') {
      mode = 'playing';
      titleOverlay.classList.add('hidden');
    }
    mode = 'playing';
    loadLevel(currentLevelIndex, false);
  }

  function hitTestCell(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    var x = clientX - rect.left;
    var y = clientY - rect.top;
    var c = Math.floor((x - boardRect.x) / boardRect.cell);
    var r = Math.floor((y - boardRect.y) / boardRect.cell);
    var lvl = VL.LEVELS[currentLevelIndex];
    if (r < 0 || r >= lvl.rows || c < 0 || c >= lvl.cols) return -1;
    return r * lvl.cols + c;
  }

  // ---- Drawing helpers ----
  function drawRoundRect(x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawScrew(x, y, r) {
    var g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, '#f2d08c');
    g.addColorStop(0.55, '#b8863d');
    g.addColorStop(1, '#5d4119');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(42, 28, 10, 0.72)';
    ctx.lineWidth = Math.max(1, r * 0.22);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.52, y - r * 0.32);
    ctx.lineTo(x + r * 0.52, y + r * 0.32);
    ctx.stroke();
  }

  function drawTraceArm(halfLen, traceW, isPowered, baseColor, angleRad) {
    ctx.save();
    ctx.rotate(angleRad);
    if (isPowered) {
      ctx.strokeStyle = 'rgba(56, 242, 216, 0.32)';
      ctx.lineWidth = traceW * 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -halfLen);
      ctx.stroke();

      ctx.strokeStyle = baseColor || '#38f2d8';
      ctx.lineWidth = traceW;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -halfLen);
      ctx.stroke();

      ctx.strokeStyle = '#dcfff8';
      ctx.lineWidth = traceW * 0.36;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -halfLen);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#243c38';
      ctx.lineWidth = traceW * 1.32;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -halfLen);
      ctx.stroke();

      ctx.strokeStyle = '#6b8f87';
      ctx.lineWidth = traceW;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -halfLen);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(180, 218, 210, 0.28)';
      ctx.lineWidth = traceW * 0.28;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -halfLen);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBoltIcon(radius) {
    ctx.fillStyle = '#07221d';
    ctx.beginPath();
    ctx.moveTo(radius * 0.12, -radius * 0.56);
    ctx.lineTo(-radius * 0.32, radius * 0.04);
    ctx.lineTo(radius * 0.02, radius * 0.04);
    ctx.lineTo(-radius * 0.14, radius * 0.56);
    ctx.lineTo(radius * 0.34, -radius * 0.08);
    ctx.lineTo(0, -radius * 0.08);
    ctx.closePath();
    ctx.fill();
  }

  function renderFrame() {
    var side = boardRect.side;
    if (!side) return;
    var lvl = VL.LEVELS[currentLevelIndex];
    var cell = boardRect.cell;

    ctx.clearRect(0, 0, side, side);

    // PCB Base Plate
    drawRoundRect(0, 0, side, side, 18);
    var bgGrad = ctx.createLinearGradient(0, 0, side, side);
    bgGrad.addColorStop(0, '#0f2d28');
    bgGrad.addColorStop(0.5, '#0b221e');
    bgGrad.addColorStop(1, '#081815');
    ctx.fillStyle = bgGrad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(116, 198, 182, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Subtle PCB silkscreen etching grid
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 242, 216, 0.05)';
    ctx.lineWidth = 1;
    var step = Math.max(14, cell * 0.25);
    for (var gx = boardRect.pad * 0.6; gx < side - boardRect.pad * 0.4; gx += step) {
      ctx.beginPath();
      ctx.moveTo(gx, 6);
      ctx.lineTo(gx, side - 6);
      ctx.stroke();
    }
    for (var gy = boardRect.pad * 0.6; gy < side - boardRect.pad * 0.4; gy += step) {
      ctx.beginPath();
      ctx.moveTo(6, gy);
      ctx.lineTo(side - 6, gy);
      ctx.stroke();
    }
    ctx.restore();

    // Corner Brass Mounting Screws
    var sr = Math.max(4.5, side * 0.015);
    var sp = Math.max(10, boardRect.pad * 0.56);
    drawScrew(sp, sp, sr);
    drawScrew(side - sp, sp, sr);
    drawScrew(sp, side - sp, sr);
    drawScrew(side - sp, side - sp, sr);

    // Draw tile wells & components
    var gap = Math.max(2, cell * 0.04);
    var halfLen = cell * 0.5 + 1;
    var traceW = Math.max(6, cell * 0.145);

    for (var i = 0; i < lvl.tiles.length; i += 1) {
      var tile = lvl.tiles[i];
      var r = Math.floor(i / lvl.cols);
      var c = i % lvl.cols;
      var x = boardRect.x + c * cell;
      var y = boardRect.y + r * cell;
      var cx = x + cell * 0.5;
      var cy = y + cell * 0.5;

      // Subtle empty cell recess
      drawRoundRect(x + gap, y + gap, cell - gap * 2, cell - gap * 2, Math.max(6, cell * 0.12));
      if (tile.type === 'empty') {
        ctx.fillStyle = 'rgba(4, 13, 11, 0.32)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 242, 216, 0.05)';
        ctx.lineWidth = 1;
        ctx.stroke();
        continue;
      }

      var isPowered = circuit.powered[i];
      var isHover = i === hoverIndex && !tile.locked && mode === 'playing';
      var isHint = i === hintIndex && mode === 'playing';

      // Tile pad surface
      ctx.fillStyle = tile.locked
        ? 'rgba(19, 44, 39, 0.88)'
        : (isHover ? 'rgba(28, 70, 62, 0.94)' : 'rgba(14, 37, 33, 0.9)');
      ctx.fill();
      ctx.strokeStyle = isPowered
        ? 'rgba(56, 242, 216, 0.34)'
        : (tile.locked ? 'rgba(212, 166, 94, 0.28)' : 'rgba(120, 178, 166, 0.18)');
      ctx.lineWidth = isPowered ? 1.6 : 1;
      ctx.stroke();

      // Hint highlight halo
      if (isHint) {
        var pulse = 0.55 + 0.45 * Math.sin(animClock * 5.6);
        drawRoundRect(x + gap + 2, y + gap + 2, cell - gap * 2 - 4, cell - gap * 2 - 4, Math.max(6, cell * 0.11));
        ctx.strokeStyle = 'rgba(71, 240, 154, ' + (0.45 + pulse * 0.5) + ')';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // Keyboard focus ring
      if (showFocusRing && i === focusIndex && mode === 'playing') {
        drawRoundRect(x + gap + 1, y + gap + 1, cell - gap * 2 - 2, cell - gap * 2 - 2, Math.max(6, cell * 0.11));
        ctx.strokeStyle = 'rgba(255, 190, 79, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Shake offset for locked tile taps
      var shakeX = 0;
      if (lockShake[i] > 0.01) {
        shakeX = Math.sin(lockShake[i] * Math.PI * 5) * 3.5 * lockShake[i];
      }

      ctx.save();
      ctx.translate(cx + shakeX, cy);

      // Clip traces neatly inside tile well so rotating arms look mechanical & tidy
      ctx.save();
      drawRoundRect(-cell * 0.5 + 1, -cell * 0.5 + 1, cell - 2, cell - 2, Math.max(6, cell * 0.12));
      ctx.clip();

      ctx.save();
      ctx.rotate(visualAngles[i]);

      // Draw arms according to baseMask
      var bm = tile.baseMask;
      var armAngles = [
        { bit: VL.N, angle: 0 },
        { bit: VL.E, angle: Math.PI / 2 },
        { bit: VL.S, angle: Math.PI },
        { bit: VL.W, angle: -Math.PI / 2 }
      ];

      if (tile.type === 'cross') {
        // Cross junction drawn with solder pad & jumper via ring
        for (var ca = 0; ca < armAngles.length; ca += 1) {
          drawTraceArm(halfLen, traceW, isPowered, '#38f2d8', armAngles[ca].angle);
        }
        ctx.fillStyle = isPowered ? '#38f2d8' : '#6b8f87';
        ctx.beginPath();
        ctx.arc(0, 0, traceW * 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0c2420';
        ctx.beginPath();
        ctx.arc(0, 0, traceW * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else {
        for (var a = 0; a < armAngles.length; a += 1) {
          if (bm & armAngles[a].bit) {
            drawTraceArm(halfLen, traceW, isPowered, '#38f2d8', armAngles[a].angle);
          }
        }
        // Center solder joint node
        if (tile.type === 'elbow' || tile.type === 'tee' || tile.type === 'straight') {
          ctx.fillStyle = isPowered ? '#dcfff8' : '#85aaa2';
          ctx.beginPath();
          ctx.arc(0, 0, traceW * (tile.type === 'straight' ? 0.34 : 0.62), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Animated energy pulse moving along powered traces
      if (isPowered && tile.type !== 'empty') {
        var phase = (animClock * 2.2 - (circuit.dist[i] || 0) * 0.35) % 1;
        if (phase < 0) phase += 1;
        var pulseR = (0.5 - Math.abs(phase - 0.5)) * 2 * (traceW * 0.52);
        if (pulseR > 0.6) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.beginPath();
          ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore(); // undo rotation
      ctx.restore(); // undo clip

      // Draw Power Source chip (non-rotating upright icon)
      if (tile.type === 'source') {
        var chip = cell * 0.28;
        var glowGrad = ctx.createRadialGradient(0, 0, chip * 0.3, 0, 0, cell * 0.44);
        glowGrad.addColorStop(0, 'rgba(56, 242, 216, 0.55)');
        glowGrad.addColorStop(1, 'rgba(56, 242, 216, 0)');
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(0, 0, cell * 0.44, 0, Math.PI * 2);
        ctx.fill();

        drawRoundRect(-chip, -chip, chip * 2, chip * 2, chip * 0.34);
        var cGrad = ctx.createLinearGradient(-chip, -chip, chip, chip);
        cGrad.addColorStop(0, '#4efae2');
        cGrad.addColorStop(1, '#1fb29d');
        ctx.fillStyle = cGrad;
        ctx.fill();
        ctx.strokeStyle = '#dffffa';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        drawBoltIcon(chip * 0.85);
      }

      // Draw LED dome
      if (tile.type === 'led') {
        var pal = LED_PALETTE[tile.color] || LED_PALETTE.amber;
        var ledR = cell * 0.255;

        if (isPowered) {
          var lGlow = ctx.createRadialGradient(0, 0, ledR * 0.2, 0, 0, cell * 0.48);
          lGlow.addColorStop(0, pal.glow);
          lGlow.addColorStop(0.5, pal.glow + '66');
          lGlow.addColorStop(1, pal.glow + '00');
          ctx.fillStyle = lGlow;
          ctx.beginPath();
          ctx.arc(0, 0, cell * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }

        // Metal bezel
        ctx.fillStyle = isPowered ? pal.ring : '#3a4f4c';
        ctx.beginPath();
        ctx.arc(0, 0, ledR * 1.15, 0, Math.PI * 2);
        ctx.fill();

        // Dome lens
        var domeGrad = ctx.createRadialGradient(-ledR * 0.28, -ledR * 0.3, ledR * 0.1, 0, 0, ledR);
        if (isPowered) {
          domeGrad.addColorStop(0, '#ffffff');
          domeGrad.addColorStop(0.38, pal.core);
          domeGrad.addColorStop(0.75, pal.glow);
          domeGrad.addColorStop(1, pal.ring);
        } else {
          domeGrad.addColorStop(0, '#5a6e6a');
          domeGrad.addColorStop(0.45, pal.dark);
          domeGrad.addColorStop(1, '#1b2725');
        }
        ctx.fillStyle = domeGrad;
        ctx.beginPath();
        ctx.arc(0, 0, ledR, 0, Math.PI * 2);
        ctx.fill();

        // Specular highlight
        ctx.fillStyle = isPowered ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.ellipse(-ledR * 0.3, -ledR * 0.32, ledR * 0.28, ledR * 0.16, -0.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Locked anchor corner brass pins (subtle & unmistakable)
      if (tile.locked && tile.type !== 'empty') {
        var pinOff = cell * 0.35;
        var pinR = Math.max(2.1, cell * 0.042);
        var pinCoords = [
          [-pinOff, -pinOff],
          [pinOff, -pinOff],
          [-pinOff, pinOff],
          [pinOff, pinOff]
        ];
        for (var pk = 0; pk < pinCoords.length; pk += 1) {
          ctx.fillStyle = '#d4a65e';
          ctx.beginPath();
          ctx.arc(pinCoords[pk][0], pinCoords[pk][1], pinR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 240, 200, 0.55)';
          ctx.beginPath();
          ctx.arc(pinCoords[pk][0] - pinR * 0.25, pinCoords[pk][1] - pinR * 0.25, pinR * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    // Particles
    for (var p = 0; p < particles.length; p += 1) {
      var pt = particles[p];
      var alpha = Math.max(0, 1 - pt.age / pt.life);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function stepAnimation(ts) {
    if (paused) {
      rafId = null;
      return;
    }
    if (!lastTime) lastTime = ts;
    var dt = Math.min(0.05, (ts - lastTime) / 1000);
    lastTime = ts;
    animClock += dt;

    // Smooth exponential ease-out rotation interpolation
    var lerpFactor = 1 - Math.exp(-22 * dt);
    for (var i = 0; i < visualAngles.length; i += 1) {
      var diff = targetAngles[i] - visualAngles[i];
      if (Math.abs(diff) > 0.002) {
        visualAngles[i] += diff * lerpFactor;
      } else {
        visualAngles[i] = targetAngles[i];
      }
      if (lockShake[i] > 0) {
        lockShake[i] = Math.max(0, lockShake[i] - dt * 4.5);
      }
    }

    // Update particles
    for (var p = particles.length - 1; p >= 0; p -= 1) {
      var pt = particles[p];
      pt.age += dt;
      if (pt.age >= pt.life) {
        particles.splice(p, 1);
      } else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
      }
    }

    renderFrame();
    rafId = window.requestAnimationFrame(stepAnimation);
  }

  function startLoop() {
    if (paused || rafId !== null) return;
    lastTime = 0;
    rafId = window.requestAnimationFrame(stepAnimation);
  }

  function stopLoop() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function setupDialogFallbacks() {
    // Invoker Commands fallback when commandForElement is unavailable
    if (!('commandForElement' in HTMLButtonElement.prototype)) {
      document.querySelectorAll('button[command="show-modal"]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var targetId = btn.getAttribute('commandfor');
          var dlg = targetId ? document.getElementById(targetId) : null;
          if (dlg && typeof dlg.showModal === 'function' && !dlg.open) {
            dlg.showModal();
          }
        });
      });
    }

    // Light dismiss fallback when <dialog closedby> is unavailable
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      var isOutside = function (e, dlg) {
        var r = dlg.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      document.querySelectorAll('dialog[closedby="any"]').forEach(function (dlg) {
        var pressedOutside = false;
        dlg.addEventListener('pointerdown', function (e) {
          pressedOutside = isOutside(e, dlg);
        });
        dlg.addEventListener('pointerup', function (e) {
          if (pressedOutside && isOutside(e, dlg)) {
            dlg.close();
          }
        });
      });
    }

    // Reset returnValue on close per dialog best practices
    [levelsDialog, helpDialog].forEach(function (dlg) {
      dlg.addEventListener('close', function () {
        dlg.returnValue = '';
      });
    });
  }

  function bindEvents() {
    window.addEventListener('resize', function () {
      resizeCanvas();
      renderFrame();
    });

    canvas.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      showFocusRing = false;
      var idx = hitTestCell(e.clientX, e.clientY);
      if (idx >= 0) {
        focusIndex = idx;
        rotateTile(idx);
      }
    });

    canvas.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      hoverIndex = hitTestCell(e.clientX, e.clientY);
    });

    canvas.addEventListener('pointerleave', function () {
      hoverIndex = -1;
    });

    // Keyboard controls (never call preventDefault on Escape!)
    window.addEventListener('keydown', function (e) {
      if (levelsDialog.open || helpDialog.open || paused) return;
      if (mode !== 'playing') return;

      var lvl = VL.LEVELS[currentLevelIndex];
      var r = Math.floor(focusIndex / lvl.cols);
      var c = focusIndex % lvl.cols;

      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        r = (r - 1 + lvl.rows) % lvl.rows;
        focusIndex = r * lvl.cols + c;
        showFocusRing = true;
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        r = (r + 1) % lvl.rows;
        focusIndex = r * lvl.cols + c;
        showFocusRing = true;
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        c = (c - 1 + lvl.cols) % lvl.cols;
        focusIndex = r * lvl.cols + c;
        showFocusRing = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        c = (c + 1) % lvl.cols;
        focusIndex = r * lvl.cols + c;
        showFocusRing = true;
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
        e.preventDefault();
        showFocusRing = true;
        rotateTile(focusIndex);
      } else if (e.key === 'h' || e.key === 'H') {
        triggerHint();
      } else if (e.key === 'r' || e.key === 'R') {
        triggerReset();
      }
    });

    document.getElementById('btn-play').addEventListener('click', function () {
      Audio.unlock();
      Audio.playUiClick();
      mode = 'playing';
      titleOverlay.classList.add('hidden');
      winOverlay.classList.add('hidden');
      canvas.focus({ preventScroll: true });
    });

    document.getElementById('btn-hint').addEventListener('click', triggerHint);
    document.getElementById('btn-reset').addEventListener('click', triggerReset);

    document.getElementById('btn-levels').addEventListener('click', function () {
      Audio.unlock();
      Audio.playUiClick();
      buildLevelsDialog();
    });
    document.getElementById('btn-title-levels').addEventListener('click', function () {
      Audio.unlock();
      Audio.playUiClick();
      buildLevelsDialog();
    });
    document.getElementById('btn-win-levels').addEventListener('click', function () {
      Audio.unlock();
      Audio.playUiClick();
      buildLevelsDialog();
    });

    document.getElementById('btn-help').addEventListener('click', function () {
      Audio.unlock();
      Audio.playUiClick();
      updateSfxButton();
    });

    document.getElementById('btn-sfx-toggle').addEventListener('click', function () {
      var next = !Audio.isSfxEnabled();
      Audio.setSfxEnabled(next);
      updateSfxButton();
      if (next) {
        Audio.unlock();
        Audio.playUiClick();
      }
    });

    document.getElementById('btn-next').addEventListener('click', function () {
      Audio.unlock();
      Audio.playUiClick();
      var lvl = VL.LEVELS[currentLevelIndex];
      var nextIdx = lvl.id === VL.LEVELS.length ? 0 : currentLevelIndex + 1;
      loadLevel(nextIdx, false);
      mode = 'playing';
    });

    document.getElementById('btn-replay').addEventListener('click', function () {
      Audio.unlock();
      Audio.playUiClick();
      loadLevel(currentLevelIndex, false);
      mode = 'playing';
    });
  }

  async function init() {
    setupDialogFallbacks();
    bindEvents();

    // Render initial board immediately & notify YouTube firstFrameReady
    loadLevel(0, false);
    renderFrame();
    SDK.firstFrameReady();

    // Bind Playables system callbacks
    Audio.setYouTubeAudioEnabled(SDK.isAudioEnabled());
    SDK.onAudioEnabledChange(function (enabled) {
      Audio.setYouTubeAudioEnabled(enabled);
    });

    SDK.onPause(function () {
      paused = true;
      stopLoop();
      Audio.setPaused(true);
      pauseOverlay.classList.remove('hidden');
      SDK.saveData(saveState);
    });

    SDK.onResume(function () {
      paused = false;
      pauseOverlay.classList.add('hidden');
      Audio.setPaused(false);
      startLoop();
    });

    // Load cloud progress & language before signalling gameReady
    var results = await Promise.all([SDK.loadData(), SDK.getLanguage()]);
    saveState = results[0];
    lang = results[1];
    saveState.bestScore = computeBestScore(saveState);

    applyLocalization();
    var startIdx = Math.max(0, Math.min(VL.LEVELS.length - 1, saveState.highestUnlocked - 1));
    loadLevel(startIdx, false);
    renderFrame();
    startLoop();

    SDK.gameReady();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
