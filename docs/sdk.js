(function (global) {
  'use strict';

  var DEFAULT_SAVE = {
    v: 1,
    highestUnlocked: 1,
    stars: {},
    bestMoves: {},
    bestScore: 0
  };

  var firstFrameSent = false;
  var gameReadySent = false;
  var loadSucceeded = false;
  var lastSerialized = '';

  function getYTGame() {
    return typeof global.ytgame !== 'undefined' ? global.ytgame : null;
  }

  function inPlayablesEnv() {
    var yt = getYTGame();
    return Boolean(yt && yt.IN_PLAYABLES_ENV);
  }

  function safeLogWarning() {
    try {
      var yt = getYTGame();
      if (yt && yt.health && typeof yt.health.logWarning === 'function') {
        yt.health.logWarning();
      }
    } catch (_) {
      // Ignore health log errors.
    }
  }

  function safeLogError() {
    try {
      var yt = getYTGame();
      if (yt && yt.health && typeof yt.health.logError === 'function') {
        yt.health.logError();
      }
    } catch (_) {
      // Ignore health log errors.
    }
  }

  function cloneDefaultSave() {
    return {
      v: DEFAULT_SAVE.v,
      highestUnlocked: DEFAULT_SAVE.highestUnlocked,
      stars: {},
      bestMoves: {},
      bestScore: 0
    };
  }

  function sanitizeSave(raw) {
    var clean = cloneDefaultSave();
    if (!raw || typeof raw !== 'object') {
      return clean;
    }

    var unlocked = Number(raw.highestUnlocked);
    if (Number.isFinite(unlocked) && unlocked >= 1) {
      clean.highestUnlocked = Math.min(30, Math.floor(unlocked));
    }

    if (raw.stars && typeof raw.stars === 'object') {
      Object.keys(raw.stars).forEach(function (k) {
        var lvl = parseInt(k, 10);
        var val = Number(raw.stars[k]);
        if (lvl >= 1 && lvl <= 30 && Number.isFinite(val) && val >= 1) {
          clean.stars[String(lvl)] = Math.min(3, Math.floor(val));
        }
      });
    }

    if (raw.bestMoves && typeof raw.bestMoves === 'object') {
      Object.keys(raw.bestMoves).forEach(function (k) {
        var lvl = parseInt(k, 10);
        var val = Number(raw.bestMoves[k]);
        if (lvl >= 1 && lvl <= 30 && Number.isFinite(val) && val >= 1) {
          clean.bestMoves[String(lvl)] = Math.floor(val);
        }
      });
    }

    // Recompute deterministic best score so save data and sendScore always match.
    var score = 0;
    Object.keys(clean.stars).forEach(function (k) {
      var lvl = parseInt(k, 10);
      var st = clean.stars[k];
      if (lvl >= 1 && lvl <= 30 && st >= 1) {
        score += st * 100 + lvl * 10;
      }
    });
    clean.bestScore = score;

    return clean;
  }

  function withTimeout(promise, ms, fallbackValue) {
    return new Promise(function (resolve) {
      var settled = false;
      var timer = setTimeout(function () {
        if (!settled) {
          settled = true;
          resolve({ timedOut: true, value: fallbackValue });
        }
      }, ms);

      Promise.resolve(promise).then(
        function (val) {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve({ timedOut: false, ok: true, value: val });
          }
        },
        function () {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve({ timedOut: false, ok: false, value: fallbackValue });
          }
        }
      );
    });
  }

  function firstFrameReady() {
    if (firstFrameSent) return;
    firstFrameSent = true;
    try {
      var yt = getYTGame();
      if (yt && yt.game && typeof yt.game.firstFrameReady === 'function') {
        yt.game.firstFrameReady();
      }
    } catch (_) {
      safeLogWarning();
    }
  }

  function gameReady() {
    if (gameReadySent) return;
    gameReadySent = true;
    try {
      var yt = getYTGame();
      if (yt && yt.game && typeof yt.game.gameReady === 'function') {
        yt.game.gameReady();
      }
    } catch (_) {
      safeLogWarning();
    }
  }

  async function loadData() {
    var yt = getYTGame();
    if (!yt || !yt.game || typeof yt.game.loadData !== 'function') {
      loadSucceeded = false;
      return cloneDefaultSave();
    }

    var result = await withTimeout(yt.game.loadData(), 1500, '');
    if (result.timedOut || !result.ok) {
      loadSucceeded = false;
      if (!result.timedOut) {
        safeLogWarning();
      }
      return cloneDefaultSave();
    }

    loadSucceeded = true;
    var text = typeof result.value === 'string' ? result.value.trim() : '';
    if (!text) {
      return cloneDefaultSave();
    }

    try {
      var parsed = JSON.parse(text);
      var clean = sanitizeSave(parsed);
      lastSerialized = JSON.stringify(clean);
      return clean;
    } catch (_) {
      safeLogWarning();
      return cloneDefaultSave();
    }
  }

  async function saveData(state) {
    var clean = sanitizeSave(state);
    var serialized = JSON.stringify(clean);
    if (serialized === lastSerialized) {
      return true;
    }
    if (typeof serialized.isWellFormed === 'function' && !serialized.isWellFormed()) {
      safeLogWarning();
      return false;
    }

    var yt = getYTGame();
    if (!loadSucceeded || !yt || !yt.game || typeof yt.game.saveData !== 'function') {
      lastSerialized = serialized;
      return false;
    }

    try {
      await yt.game.saveData(serialized);
      lastSerialized = serialized;
      return true;
    } catch (_) {
      safeLogWarning();
      return false;
    }
  }

  async function sendScore(intValue) {
    var score = Math.floor(Number(intValue));
    if (!Number.isSafeInteger(score) || score < 0) {
      return false;
    }
    var yt = getYTGame();
    if (!yt || !yt.engagement || typeof yt.engagement.sendScore !== 'function') {
      return false;
    }
    try {
      await yt.engagement.sendScore({ value: score });
      return true;
    } catch (_) {
      safeLogWarning();
      return false;
    }
  }

  async function getLanguage() {
    var yt = getYTGame();
    if (!yt || !yt.system || typeof yt.system.getLanguage !== 'function') {
      return 'en';
    }
    var result = await withTimeout(yt.system.getLanguage(), 1000, 'en');
    if (result.timedOut || !result.ok || typeof result.value !== 'string') {
      return 'en';
    }
    var tag = result.value.toLowerCase();
    return tag.indexOf('ko') === 0 ? 'ko' : 'en';
  }

  function isAudioEnabled() {
    try {
      var yt = getYTGame();
      if (yt && yt.system && typeof yt.system.isAudioEnabled === 'function') {
        return Boolean(yt.system.isAudioEnabled());
      }
    } catch (_) {
      safeLogWarning();
    }
    return true;
  }

  function onAudioEnabledChange(cb) {
    if (typeof cb !== 'function') return function () {};
    try {
      var yt = getYTGame();
      if (yt && yt.system && typeof yt.system.onAudioEnabledChange === 'function') {
        return yt.system.onAudioEnabledChange(function (enabled) {
          cb(Boolean(enabled));
        });
      }
    } catch (_) {
      safeLogWarning();
    }
    return function () {};
  }

  function onPause(cb) {
    if (typeof cb !== 'function') return function () {};
    try {
      var yt = getYTGame();
      if (yt && yt.system && typeof yt.system.onPause === 'function') {
        return yt.system.onPause(cb);
      }
    } catch (_) {
      safeLogWarning();
    }
    return function () {};
  }

  function onResume(cb) {
    if (typeof cb !== 'function') return function () {};
    try {
      var yt = getYTGame();
      if (yt && yt.system && typeof yt.system.onResume === 'function') {
        return yt.system.onResume(cb);
      }
    } catch (_) {
      safeLogWarning();
    }
    return function () {};
  }

  global.VoltSDK = {
    inPlayablesEnv: inPlayablesEnv,
    firstFrameReady: firstFrameReady,
    gameReady: gameReady,
    loadData: loadData,
    saveData: saveData,
    sendScore: sendScore,
    getLanguage: getLanguage,
    isAudioEnabled: isAudioEnabled,
    onAudioEnabledChange: onAudioEnabledChange,
    onPause: onPause,
    onResume: onResume,
    sanitizeSave: sanitizeSave,
    logWarning: safeLogWarning,
    logError: safeLogError
  };
})(typeof window !== 'undefined' ? window : globalThis);
