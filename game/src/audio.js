// Every sound is synthesised with WebAudio — no audio files, nothing fetched.
// A soft paper-and-brass palette: footsteps, keys, doors, wisps, victory.

export function createLanternAudio() {
  let context = null;
  let muted = false;

  function ensureContext() {
    if (!context && typeof window !== 'undefined' && window.AudioContext) {
      context = new window.AudioContext();
    }
    if (context && context.state === 'suspended') context.resume();
    return context;
  }

  function tone({ frequency, endFrequency, seconds, type = 'sine', gain = 0.12, delay = 0 }) {
    if (muted) return;
    const audio = ensureContext();
    if (!audio) return;
    const startAt = audio.currentTime + delay;
    const oscillator = audio.createOscillator();
    const envelope = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startAt);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, startAt + seconds);
    envelope.gain.setValueAtTime(gain, startAt);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + seconds);
    oscillator.connect(envelope).connect(audio.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + seconds + 0.02);
  }

  return {
    unlock() {
      ensureContext();
    },
    toggleMuted() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    footstep() {
      tone({ frequency: 150, endFrequency: 90, seconds: 0.07, type: 'triangle', gain: 0.035 });
    },
    chalkMark() {
      tone({ frequency: 900, endFrequency: 1400, seconds: 0.09, type: 'sawtooth', gain: 0.02 });
    },
    keyPickup() {
      tone({ frequency: 1320, seconds: 0.14, gain: 0.09 });
      tone({ frequency: 1760, seconds: 0.22, gain: 0.09, delay: 0.09 });
    },
    doorUnlock() {
      tone({ frequency: 220, endFrequency: 110, seconds: 0.3, type: 'square', gain: 0.05 });
      tone({ frequency: 660, seconds: 0.25, gain: 0.08, delay: 0.16 });
    },
    shardPickup() {
      tone({ frequency: 1568, seconds: 0.18, gain: 0.08 });
      tone({ frequency: 2093, seconds: 0.3, gain: 0.07, delay: 0.07 });
    },
    oilRefill() {
      tone({ frequency: 392, endFrequency: 784, seconds: 0.35, type: 'triangle', gain: 0.09 });
    },
    wispSting() {
      tone({ frequency: 880, endFrequency: 220, seconds: 0.35, type: 'sawtooth', gain: 0.07 });
    },
    wrongTurn() {
      tone({ frequency: 196, endFrequency: 147, seconds: 0.22, type: 'triangle', gain: 0.06 });
    },
    threadHint() {
      tone({ frequency: 1047, endFrequency: 1568, seconds: 0.4, gain: 0.05 });
    },
    levelComplete() {
      [523, 659, 784, 1047].forEach((frequency, index) => {
        tone({ frequency, seconds: 0.35, gain: 0.09, delay: index * 0.13 });
      });
    },
    lanternOut() {
      tone({ frequency: 330, endFrequency: 55, seconds: 0.9, type: 'triangle', gain: 0.1 });
    },
  };
}
