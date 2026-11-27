// The run's music: a quiet plucked folk loop, synthesized with WebAudio, no
// audio files. A short C-major pentatonic walk, one pluck every beat, looping
// forever once the run starts; it stops on the end screens and comes back on
// the next run. It shares the mute with the sound effects: M silences both.
// The loop is driven by the game's own clock (the caller calls tick with the
// frame's time), so it needs no timer of its own and never drifts from the game.

const MELODY = [
  523, 587, 659, 784, 659, 587, 523, 392,
  440, 523, 587, 659, 587, 523, 440, 392,
];
const BEAT = 0.24;

export function createMusic(sound) {
  let context = null;
  let playing = false;
  let nextBeat = 0;
  let noteIndex = 0;

  function ensure() {
    if (context === null) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  function pluck(freq, when) {
    const audio = ensure();
    if (audio === null) return;
    const oscillator = audio.createOscillator();
    const volume = audio.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(freq, when);
    volume.gain.setValueAtTime(0.05, when);
    volume.gain.exponentialRampToValueAtTime(0.001, when + BEAT * 0.9);
    oscillator.connect(volume).connect(audio.destination);
    oscillator.start(when);
    oscillator.stop(when + BEAT);
  }

  return {
    /** Start the loop (called when a run starts). */
    start() {
      const audio = ensure();
      if (audio === null) return;
      playing = true;
      nextBeat = audio.currentTime + 0.05;
      noteIndex = 0;
    },
    /** Stop the loop (called on the end screens and on pause). */
    stop() {
      playing = false;
    },
    /** Play whatever notes fall due by `now` (the audio clock). */
    tick() {
      if (!playing || sound.isMuted()) return;
      const audio = ensure();
      if (audio === null) return;
      while (nextBeat < audio.currentTime + 0.15) {
        pluck(MELODY[noteIndex % MELODY.length], nextBeat);
        noteIndex += 1;
        nextBeat += BEAT;
      }
    },
  };
}
