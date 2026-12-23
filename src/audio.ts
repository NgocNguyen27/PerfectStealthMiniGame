import { powers, weapons, warnings, type Battle } from "./battle";

const files = [
  "incredible.wav",
  "perfect-steal.wav",
  "gun.wav",
  "arrow.wav",
  "plasma.ogg",
  "alarm.ogg",
  "alert.ogg",
  "rocket.wav",
  "rumble.wav",
  "launch.ogg",
  "cannon-fire.ogg",
  "cannon-hit.ogg",
  "cannon-hit-wall.ogg",
  "explosion-somewhere-far.mp3",
  "dull-explosion.flac",
  "shock.ogg",
  "magic.ogg",
  "nimbus-wind.wav",
] as const;
type Clip = (typeof files)[number];
export class SoundBank {
  private ctx?: AudioContext;
  private output?: DynamicsCompressorNode;
  private master?: GainNode;
  private effects?: GainNode;
  private combat?: GainNode;
  private music?: GainNode;
  private musicLevel = 0.2;
  private effectsLevel = 1;
  private mix = 1;
  private clips = new Map<Clip, AudioBuffer>();
  private sources = new Map<AudioBufferSourceNode, GainNode>();
  private last = -1;
  private lastGun = -999;
  private windAt = -1;
  private duckUntil = -1;
  private downloads = files.map(async (file) => {
    try {
      const r = await fetch("/fx/" + file);
      if (!r.ok) throw Error(file);
      return await r.arrayBuffer();
    } catch (err) {
      console.warn("Missing clip", file, err);
    }
  });
  readonly ready = Promise.all(this.downloads);
  onAutoplayBlocked?: (blocked: boolean) => void;
  unlock() {
    if (!window.AudioContext) return;
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext());
      this.output = ctx.createDynamicsCompressor();
      this.master = ctx.createGain();
      this.output.threshold.value = -12;
      this.output.knee.value = 10;
      this.output.ratio.value = 5;
      this.output.attack.value = 0.004;
      this.output.release.value = 0.16;
      this.master.gain.value = 0.83;
      this.effects = ctx.createGain();
      this.effects.gain.value = this.effectsLevel;
      this.combat = ctx.createGain();
      this.output
        .connect(this.combat)
        .connect(this.effects)
        .connect(this.master)
        .connect(ctx.destination);
      // The music survives round resets and never blocks loading the arena.
      this.music = ctx.createGain();
      this.music.gain.value = 0;
      this.music.connect(this.master);
      ctx.onstatechange = () =>
        this.onAutoplayBlocked?.(ctx.state !== "running");
      void this.startMusic(ctx, this.music).catch((err) =>
        console.warn("Music unavailable", err),
      );
      this.fadeMusic();
      this.downloads.forEach(async (file, i) => {
        const data = await file;
        if (!data) return;
        try {
          const clip = await ctx.decodeAudioData(data);
          this.clips.set(files[i], clip);
        } catch (err) {
          console.warn("Decode error", files[i], err);
        }
      });
    }
    if (this.ctx.state !== "running") {
      this.onAutoplayBlocked?.(true);
      void this.ctx.resume().catch(() => this.onAutoplayBlocked?.(true));
    }
  }
  private async startMusic(ctx: AudioContext, output: GainNode) {
    const response = await fetch("/fx/space-fighter-loop.mp3");
    if (!response.ok) throw Error(String(response.status));
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
    const start = 40;
    // 23 bars at 95 BPM. Blend the remaining ~3 seconds with the start
    // once, then loop past the part already heard during the crossfade.
    const period = Math.round((23 * 4 * 60 * buffer.sampleRate) / 95);
    const first = start * buffer.sampleRate;
    const overlap = buffer.length - first - period;
    if (overlap < 2 || overlap > period)
      throw Error("Unexpected music duration");
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const samples = buffer.getChannelData(channel);
      for (let i = 0; i < overlap; i++) {
        const angle = ((i / (overlap - 1)) * Math.PI) / 2;
        const tail = first + period + i;
        samples[tail] =
          samples[tail] * Math.cos(angle) +
          samples[first + i] * Math.sin(angle);
      }
    }
    const track = ctx.createBufferSource();
    track.buffer = buffer;
    track.loop = true;
    track.loopStart = (first + overlap) / buffer.sampleRate;
    track.loopEnd = buffer.duration;
    const intro = ctx.createGain();
    intro.gain.setValueAtTime(0, ctx.currentTime);
    intro.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.25);
    track.connect(intro).connect(output);
    track.start(0, start);
  }
  private fadeMusic() {
    if (this.music && this.ctx)
      this.music.gain.setTargetAtTime(
        this.musicLevel * this.mix,
        this.ctx.currentTime,
        0.16,
      );
  }
  setVolumes(music: number, effects: number) {
    this.musicLevel = music;
    this.effectsLevel = effects;
    this.fadeMusic();
    if (this.effects && this.ctx)
      this.effects.gain.setTargetAtTime(effects, this.ctx.currentTime, 0.02);
  }
  setMusicMix(mix: number) {
    if (mix === this.mix) return;
    this.mix = mix;
    this.fadeMusic();
  }
  mute(on: boolean) {
    if (this.master && this.ctx)
      this.master.gain.setTargetAtTime(
        on ? 0 : 0.83,
        this.ctx.currentTime,
        0.012,
      );
  }
  reset() {
    this.last = -1;
    this.lastGun = -999;
    this.duckUntil = -1;
    this.resetVoices();
  }
  resetVoices() {
    this.windAt = -1;
    if (this.combat && this.ctx) {
      this.combat.gain.cancelScheduledValues(this.ctx.currentTime);
      this.combat.gain.setValueAtTime(1, this.ctx.currentTime);
    }
    for (const voice of this.chimes) voice.stop();
    this.chimes.clear();
    for (const [source, gain] of this.sources) this.fadeOut(source, gain);
    this.sources.clear();
  }
  private fadeOut(source: AudioBufferSourceNode, gain: GainNode) {
    const t = source.context.currentTime;
    gain.gain.cancelAndHoldAtTime(t);
    gain.gain.linearRampToValueAtTime(0, t + 0.022);
    source.stop(t + 0.025);
  }
  private chimes = new Set<OscillatorNode>();
  private tone(frequency: number, duration: number, delay = 0, hold = 0) {
    const ctx = this.ctx;
    if (!ctx || !this.output) return;
    const voice = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime + delay;
    voice.type = "sine";
    voice.frequency.value = frequency;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.085, t + 0.014);
    if (hold) gain.gain.setValueAtTime(0.085, t + 0.014 + hold);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    voice.connect(gain).connect(this.output);
    voice.onended = () => this.chimes.delete(voice);
    this.chimes.add(voice);
    voice.start(t);
    voice.stop(t + duration + 0.01);
  }
  countdown(go: boolean) {
    this.tone(go ? 1046 : 523, go ? 0.28 : 0.16, 0, 0.045);
  }
  announce(grade: "Incredible" | "Perfect Steal") {
    const clip = this.clips.get(
      grade === "Incredible" ? "incredible.wav" : "perfect-steal.wav",
    );
    if (!clip || !this.ctx || !this.combat || !this.effects) return;
    const t = this.ctx.currentTime;
    const mix = this.combat.gain;
    mix.cancelAndHoldAtTime(t);
    mix.linearRampToValueAtTime(0.32, t + 0.06);
    mix.setValueAtTime(0.32, t + clip.duration);
    mix.linearRampToValueAtTime(1, t + clip.duration + 0.24);
    const speech = this.ctx.createBufferSource();
    speech.buffer = clip;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.87;
    speech.connect(gain).connect(this.effects);
    this.sources.set(speech, gain);
    speech.onended = () => this.sources.delete(speech);
    speech.start(t + 0.06);
  }
  play(
    file: Clip,
    volume: number,
    rate = 1,
    pan = 0,
    length = 3,
    offset = 0,
    cutoff = 14500,
  ) {
    const ctx = this.ctx,
      buffer = this.clips.get(file);
    if (!ctx || !buffer || !this.output) return;
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    stereo.pan.value = pan;
    const start = ctx.currentTime,
      end = start + Math.min(length, (buffer.duration - offset) / rate);
    if (end <= start) return;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = -3;
    filter.frequency.value = Math.min(cutoff, ctx.sampleRate * 0.47);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.003);
    gain.gain.setValueAtTime(
      volume,
      Math.max(start, end - Math.min(0.12, length * 0.45)),
    );
    gain.gain.linearRampToValueAtTime(0, end);
    source.connect(filter).connect(gain).connect(stereo).connect(this.output);
    this.sources.set(source, gain);
    source.onended = () => this.sources.delete(source);
    source.start(start, offset);
    source.stop(end);
  }
  tick(b: Battle, time: number) {
    const now = Math.min(time, b.result?.at ?? time);
    // A lethal hit can interrupt the retreat before the dodge begins.
    if (b.result && this.windAt !== -1) {
      for (const [source, gain] of this.sources)
        if (source.buffer === this.clips.get("nimbus-wind.wav"))
          this.fadeOut(source, gain);
      this.windAt = -1;
    }
    const crossed = (at: number) =>
      this.last < at && at <= now && now - at < 200;
    for (const hit of b.events) {
      if (
        !hit.cleared &&
        crossed(hit.at) &&
        !b.blocked(hit.at) &&
        (warnings[hit.kind] || hit.kind === "player")
      )
        this.duckUntil = now + 510;
    }
    const bed = now < this.duckUntil ? 0.16 : 1;
    let fired = false;
    for (const hit of b.events) {
      const { kind: k, at } = hit,
        pan = (hit.direction ?? 0) * 0.5;
      if (hit.cleared && hit.cleared <= now) continue;
      if (hit.skill) {
        if (hit.skill === "cloud") {
          // One stereo sweep spans the retreat, dodge and return. After a
          // pause, rejoin the sweep at the current battle time.
          const elapsed = now - at + 600;
          if (
            this.windAt !== at &&
            !b.result &&
            elapsed >= 0 &&
            elapsed < 600 + powers.cloud.duration + 430 &&
            this.clips.has("nimbus-wind.wav")
          ) {
            this.windAt = at;
            this.play("nimbus-wind.wav", 0.52, 1, 0, 3, elapsed / 1000);
          }
          continue;
        }
        if (crossed(at - 700)) this.play("alert.ogg", 0.12, 0.75, 0, 0.44);
        if (crossed(at)) {
          if (hit.skill === "fire")
            this.play("cannon-fire.ogg", 0.64, 0.68, 0, 1.25);
          else
            this.play(
              "magic.ogg",
              0.55,
              hit.skill === "void" ? 0.64 : hit.skill === "ice" ? 1.55 : 1.15,
              0,
              0.85,
            );
        }
        continue;
      }
      const launch = at - weapons[k][1],
        warning = warnings[k];
      if (warning && crossed(launch - warning)) {
        if (k === "bomb")
          this.play("alarm.ogg", 0.17, 0.94, pan, 0.73, 0.19, 3400);
        if (k === "rocket")
          this.play("alert.ogg", 0.32, 0.9, pan, 0.5, 0, 3500);
        if (k === "meteor") this.play("rumble.wav", 0.7, 1.35, pan, 1.85);
      }
      if (crossed(launch)) {
        // Accents on the first and third tracers of each volley. Avoid
        // stacking missed impulses when the renderer catches up.
        if (k === "gun" && !fired && at - this.lastGun > 185) {
          fired = true;
          const accent = at - this.lastGun > 380;
          this.lastGun = at;
          this.play(
            "gun.wav",
            bed * (accent ? 0.13 : 0.075),
            accent ? 0.79 : 0.93,
            pan * 0.5,
            0.28,
            0.138,
            3200,
          );
          this.play(
            "dull-explosion.flac",
            bed * 0.067,
            1.33,
            pan * 0.5,
            0.2,
            0,
            2500,
          );
        }
        if (k === "arrow")
          this.play("arrow.wav", bed * 0.13, 0.94, pan, 0.6, 0, 5900);
        if (k === "plasma")
          this.play("plasma.ogg", bed * 0.16, 1.09, pan, 0.63);
        if (k === "rocket")
          this.play("rocket.wav", 0.26, 1.45, pan, 1.4, 0.17, 1550);
        if (k === "bomb") this.play("launch.ogg", 0.16, 0.78, pan, 1.4);
        if (k === "meteor") this.play("launch.ogg", 0.23, 0.8, pan, 1.95);
      }
      if (!crossed(at)) continue;
      if (b.blocked(at)) {
        if (warning || k === "player")
          this.play("magic.ogg", 0.22, 1.75, pan, 0.41);
        continue;
      }
      if (k === "bomb") {
        this.play("cannon-fire.ogg", 0.97, 0.81, 0, 2.25, 0, 8800);
        this.play("explosion-somewhere-far.mp3", 0.52, 1.12, 0, 2.3);
      }
      if (k === "rocket") {
        this.play("cannon-hit.ogg", 0.52, 1.23, pan * 0.3, 1.16, 0, 7200);
        this.play("cannon-fire.ogg", 0.57, 1.18, 0, 1.3);
      }
      if (k === "meteor") {
        this.play("cannon-hit-wall.ogg", 0.42, 0.91, 0, 1.25, 0, 5400);
        this.play("cannon-fire.ogg", 0.82, 0.73, 0, 1.72);
        this.play("rumble.wav", 0.52, 1.1, 0, 1.65);
      }
      if (k === "player" || k === "pulse") {
        this.play("shock.ogg", 0.84, 1.32, 0, 0.94, 0.05, 7200);
        this.play("cannon-fire.ogg", 0.77, 1.44, 0, 1);
      }
    }
    this.last = now;
  }
}
