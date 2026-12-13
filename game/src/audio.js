/**
 * Zero-asset procedural Web Audio synthesizer for THE LAST SIGNAL.
 */
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration = 0.09, type = 'triangle', volume = 0.08, endFreq = null) {
    const ac = ensureContext();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq != null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    } catch {
      // Ignore audio failures in restricted browsers
    }
  }

  return {
    playClick() {
      tone(520, 0.045, 'sine', 0.05, 680);
    },
    playCard(archetype, chainLevel = 1) {
      const base = archetype === 'amp' ? 420 : archetype === 'ins' ? 300 : 560;
      const step = 1 + (chainLevel - 1) * 0.22;
      tone(base * step, 0.11, archetype === 'sta' ? 'sawtooth' : 'triangle', 0.07, base * step * 1.25);
    },
    playHit(heavy = false) {
      tone(heavy ? 140 : 210, heavy ? 0.18 : 0.1, 'sawtooth', heavy ? 0.1 : 0.07, 55);
    },
    playBlock() {
      tone(340, 0.09, 'sine', 0.06, 480);
    },
    playWeak() {
      tone(460, 0.14, 'square', 0.05, 190);
    },
    playEndTurn() {
      tone(280, 0.12, 'triangle', 0.06, 180);
    },
    playBossPhase2() {
      tone(160, 0.26, 'sawtooth', 0.1, 440);
      setTimeout(() => tone(240, 0.28, 'sawtooth', 0.1, 110), 120);
    },
    playVictory() {
      [440, 554, 659, 880].forEach((f, idx) => {
        setTimeout(() => tone(f, 0.18, 'triangle', 0.08), idx * 90);
      });
    },
    playDefeat() {
      [320, 260, 190, 120].forEach((f, idx) => {
        setTimeout(() => tone(f, 0.2, 'sawtooth', 0.07), idx * 100);
      });
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
