/* Circuit Commons — Audio Manager v1.0
   Loops a background theme, plays an optional short victory sting on mission
   completion, and persists mute state. Safe if audio files are missing
   (games plays silently, no console errors) and safe against browser
   autoplay restrictions (starts on first user interaction, per spec).
*/
window.CCAudio = (() => {
  const KEY = "CC_AUDIO_MUTED";
  let muted = localStorage.getItem(KEY) === "1";
  let started = false;

  const theme = new Audio("assets/audio/theme.mp3");
  theme.loop = true;
  theme.volume = 0.35;
  theme.preload = "auto";
  theme.addEventListener("error", () => {
    // No theme.mp3 present yet — fail silently, game is unaffected.
  });

  const victory = new Audio("assets/audio/victory.mp3");
  victory.volume = 0.5;
  victory.addEventListener("error", () => {});

  let ctx = null;
  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { try { ctx = new AC(); } catch (e) {} }
    }
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(freq, startOffset, dur, type, gain) {
    const c = ensureCtx();
    if (!c) return;
    try {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      osc.connect(g); g.connect(c.destination);
      const t0 = c.currentTime + startOffset;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (e) {}
  }

  function playClick() {
    if (muted) return;
    tone(740, 0, 0.045, "square", 0.07);
  }
  function playError() {
    if (muted) return;
    tone(160, 0, 0.16, "sawtooth", 0.11);
    tone(120, 0.05, 0.16, "sawtooth", 0.09);
  }
  function playLevelUp() {
    if (muted) return;
    tone(660, 0, 0.09, "triangle", 0.11);
  }
  function playComplete() {
    if (muted) return;
    tone(523.25, 0, 0.12, "triangle", 0.12);
    tone(659.25, 0.1, 0.12, "triangle", 0.12);
    tone(783.99, 0.2, 0.22, "triangle", 0.14);
    try {
      victory.currentTime = 0;
      const p = victory.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (e) {}
  }

  function applyMute() {
    theme.muted = muted;
    victory.muted = muted;
  }
  applyMute();

  function start() {
    if (started) return;
    started = true;
    try {
      const p = theme.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => { started = false; });
      }
    } catch (e) {
      started = false;
    }
  }

  function toggle() {
    muted = !muted;
    localStorage.setItem(KEY, muted ? "1" : "0");
    applyMute();
    if (!muted) start();
    return muted;
  }

  return { start, toggle, playClick, playError, playLevelUp, playVictory: playComplete, get muted() { return muted; } };
})();
