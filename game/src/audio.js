// Senja Ridge Rally — audio.js
// One clear job: all sound, synthesized live with WebAudio — no audio files.
// Engine hum that follows speed, tyre skid, countdown beeps, a checkpoint
// chime and a finish jingle. Silent until the first key or click, per the
// browser's autoplay rules.

export class SoundEngine {
  constructor() {
    this.context = null;
    this.engineOscillator = null;
    this.engineGain = null;
    this.skidSource = null;
    this.skidGain = null;
    this.muted = false;
    this.started = false;
  }

  // Call from any user gesture. Safe to call twice.
  unlock() {
    if (this.started) {
      if (this.context && this.context.state === 'suspended') this.context.resume();
      return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
      this.started = true;
      this.buildEngineVoice();
      this.buildSkidVoice();
    } catch {
      this.started = false;
    }
  }

  buildEngineVoice() {
    this.engineOscillator = this.context.createOscillator();
    this.engineOscillator.type = 'sawtooth';
    this.engineOscillator.frequency.value = 55;
    this.engineGain = this.context.createGain();
    this.engineGain.gain.value = 0;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    this.engineOscillator.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.context.destination);
    this.engineOscillator.start();
  }

  buildSkidVoice() {
    const length = this.context.sampleRate * 1;
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.skidSource = this.context.createBufferSource();
    this.skidSource.buffer = buffer;
    this.skidSource.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 1.4;
    this.skidGain = this.context.createGain();
    this.skidGain.gain.value = 0;
    this.skidSource.connect(filter);
    filter.connect(this.skidGain);
    this.skidGain.connect(this.context.destination);
    this.skidSource.start();
  }

  // Called every frame while racing: engine pitch follows speed, skid noise
  // follows how hard the tyres are sliding.
  update(speedRatio, skidAmount, racing) {
    if (!this.started || !this.context || !this.engineGain || !this.skidGain) return;
    const now = this.context.currentTime;
    const engineLevel = this.muted ? 0 : racing ? 0.045 + speedRatio * 0.05 : 0;
    this.engineGain.gain.setTargetAtTime(engineLevel, now, 0.08);
    this.engineOscillator.frequency.setTargetAtTime(52 + speedRatio * 165, now, 0.06);
    const skidLevel = this.muted ? 0 : Math.min(0.12, skidAmount * 0.12);
    this.skidGain.gain.setTargetAtTime(skidLevel, now, 0.05);
  }

  beep(frequency, duration, volume) {
    if (!this.started || !this.context || this.muted) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.context.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  countdownBeep(isGo) {
    this.beep(isGo ? 880 : 440, isGo ? 0.45 : 0.16, 0.16);
  }

  checkpointChime() {
    this.beep(660, 0.12, 0.14);
    setTimeout(() => this.beep(990, 0.18, 0.14), 90);
  }

  finishJingle() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((note, i) => {
      setTimeout(() => this.beep(note, 0.28, 0.16), i * 130);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
