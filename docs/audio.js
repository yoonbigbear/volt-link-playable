(function (global) {
  'use strict';

  var ctx = null;
  var masterGain = null;
  var ytAudioEnabled = true;
  var sfxEnabled = true;
  var isPaused = false;

  function canOutput() {
    return ytAudioEnabled && sfxEnabled && !isPaused;
  }

  function syncMasterState() {
    if (!ctx || !masterGain) return;
    var active = canOutput();
    try {
      masterGain.gain.setValueAtTime(active ? 0.55 : 0, ctx.currentTime);
      if (!active && ctx.state === 'running') {
        ctx.suspend().catch(function () {});
      } else if (active && ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
    } catch (_) {
      // Ignore WebAudio state transition errors on restricted webviews.
    }
  }

  function ensureContext() {
    if (!canOutput()) return null;
    if (!ctx) {
      var AudioCtor = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtor) return null;
      try {
        ctx = new AudioCtor();
        masterGain = ctx.createGain();
        masterGain.gain.value = canOutput() ? 0.55 : 0;
        masterGain.connect(ctx.destination);
      } catch (_) {
        ctx = null;
        masterGain = null;
        return null;
      }
    }
    if (ctx.state === 'suspended' && canOutput()) {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function unlock() {
    if (!canOutput()) return;
    ensureContext();
  }

  function setYouTubeAudioEnabled(enabled) {
    ytAudioEnabled = Boolean(enabled);
    syncMasterState();
  }

  function setSfxEnabled(enabled) {
    sfxEnabled = Boolean(enabled);
    syncMasterState();
  }

  function isSfxEnabled() {
    return sfxEnabled;
  }

  function setPaused(paused) {
    isPaused = Boolean(paused);
    syncMasterState();
  }

  function playTone(freqStart, freqEnd, duration, type, peakGain, delaySec) {
    var audio = ensureContext();
    if (!audio || !masterGain || !canOutput()) return;
    var t0 = audio.currentTime + (delaySec || 0);
    var t1 = t0 + duration;

    var osc = audio.createOscillator();
    var gain = audio.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t1);
    }

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain || 0.16, t0 + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);

    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(t0);
    osc.stop(t1 + 0.02);
  }

  function playRotate() {
    // Tactile mechanical switch click.
    playTone(230, 420, 0.055, 'triangle', 0.18, 0);
    playTone(620, 310, 0.032, 'sine', 0.07, 0.012);
  }

  function playUiClick() {
    playTone(520, 410, 0.038, 'sine', 0.09, 0);
  }

  function playLedLit(index) {
    var scale = [523.25, 659.25, 783.99, 987.77, 1046.5];
    var base = scale[(index || 0) % scale.length];
    playTone(base, base * 1.01, 0.22, 'sine', 0.15, 0);
    playTone(base * 2, base * 2, 0.16, 'triangle', 0.055, 0.02);
  }

  function playHint() {
    playTone(740, 740, 0.09, 'sine', 0.11, 0);
    playTone(987.77, 987.77, 0.14, 'sine', 0.12, 0.11);
  }

  function playWin() {
    // Warm C-major-9 ascending arpeggio + subtle shimmer.
    var notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    for (var i = 0; i < notes.length; i += 1) {
      playTone(notes[i], notes[i], 0.34, 'triangle', 0.13, i * 0.068);
      playTone(notes[i] * 2, notes[i] * 2, 0.28, 'sine', 0.04, i * 0.068 + 0.015);
    }
  }

  function playLockedTap() {
    playTone(165, 130, 0.06, 'square', 0.06, 0);
  }

  global.VoltAudio = {
    unlock: unlock,
    setYouTubeAudioEnabled: setYouTubeAudioEnabled,
    setSfxEnabled: setSfxEnabled,
    isSfxEnabled: isSfxEnabled,
    setPaused: setPaused,
    playRotate: playRotate,
    playUiClick: playUiClick,
    playLedLit: playLedLit,
    playHint: playHint,
    playWin: playWin,
    playLockedTap: playLockedTap
  };
})(typeof window !== 'undefined' ? window : globalThis);
