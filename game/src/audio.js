// audio.js — WebAudio synthesized sound, no audio files. One AudioContext,
// created lazily on the first user gesture (autoplay policy); every sound is
// an oscillator or filtered noise built in code. If AudioContext is missing
// the whole module is a safe no-op and the game plays fully muted.
import { AUDIO_TEMPO } from './config.js';

export function musicTempoFor(farmerState) {
  return AUDIO_TEMPO[farmerState] || AUDIO_TEMPO.PATROL;
}

export function createAudio() {
  const api = {
    available: false,
    muted: false,
    ctx: null,
    master: null,
    musicTimer: 0,
  };

  function ensureContext() {
    if (api.ctx) return api.ctx;
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      api.ctx = new AC();
      api.master = api.ctx.createGain();
      api.master.gain.value = 0.5;
      api.master.connect(api.ctx.destination);
      api.available = true;
    } catch (err) {
      api.ctx = null;
      api.available = false;
    }
    return api.ctx;
  }

  function tone(freq, durationSec, type, volume, slideTo) {
    if (api.muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + durationSec);
      gain.gain.setValueAtTime(volume || 0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);
      osc.connect(gain);
      gain.connect(api.master);
      osc.start();
      osc.stop(ctx.currentTime + durationSec);
    } catch (err) { /* sound must never break the game */ }
  }

  function noiseBurst(durationSec, filterFreq, volume) {
    if (api.muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    try {
      const len = Math.floor(ctx.sampleRate * durationSec);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq || 1200;
      const gain = ctx.createGain();
      gain.gain.value = volume || 0.25;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(api.master);
      source.start();
    } catch (err) { /* sound must never break the game */ }
  }

  api.resume = function resume() {
    if (api.ctx && api.ctx.state === 'suspended') {
      try { api.ctx.resume(); } catch (err) { /* ignore */ }
    }
  };

  api.setMuted = function setMuted(muted) {
    api.muted = !!muted;
    if (api.master) {
      try { api.master.gain.value = api.muted ? 0 : 0.5; } catch (err) { /* ignore */ }
    }
  };

  api.playJump = () => tone(320, 0.14, 'sine', 0.22, 640);
  api.playLand = () => noiseBurst(0.08, 300, 0.18);
  api.playCorn = () => { tone(880, 0.09, 'sine', 0.2); setTimeout(() => tone(1320, 0.12, 'sine', 0.2), 70); };
  api.playNearMiss = () => noiseBurst(0.18, 2400, 0.2);
  api.playHit = () => { tone(180, 0.25, 'sawtooth', 0.25, 60); noiseBurst(0.12, 500, 0.2); };
  api.playSpotted = () => { tone(220, 0.16, 'square', 0.18); tone(233, 0.22, 'square', 0.18); };
  api.playOven = () => tone(70, 0.5, 'sine', 0.25, 55);
  api.playKnife = () => noiseBurst(0.22, 3500, 0.28);
  api.playHide = () => noiseBurst(0.15, 900, 0.15);
  api.playClick = () => tone(660, 0.06, 'sine', 0.15);
  api.playStageClear = () => { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.22), i * 90)); };
  api.playEscape = () => { [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.24), i * 110)); };
  api.playCaught = () => { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.22), i * 160)); };

  // Light music-box arpeggio; the caller passes the farmer state so the
  // tempo quickens in CHASE. One note per call; main.js calls it on a beat.
  api.playMusicNote = function playMusicNote(farmerState, stepIndex) {
    if (api.muted) return;
    const scale = [523, 587, 659, 784, 880, 1047];
    tone(scale[stepIndex % scale.length], 0.18, 'triangle', 0.07);
  };

  return api;
}
