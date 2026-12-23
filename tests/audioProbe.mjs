// Runs inside Chrome before the game creates its Web Audio nodes.
export function audioProbe() {
  window.tones = [];
  window.samples = 0;
  window.calls = [];
  const rewards = new WeakMap();
  const read = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function () {
    const data = await read.call(this);
    const name = this.url.match(
      /\/(incredible|perfect-steal|excellent|great|secured|perfect-fanfare)\.wav$/,
    );
    if (name) rewards.set(data, name[1]);
    return data;
  };
  const decode = AudioContext.prototype.decodeAudioData;
  AudioContext.prototype.decodeAudioData = async function (data) {
    const clip = await decode.call(this, data);
    if (rewards.has(data)) rewards.set(clip, rewards.get(data));
    return clip;
  };
  const startTone = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (...args) {
    window.tones.push([
      document.querySelector("#countdown")?.dataset.beat,
      this.frequency.value,
    ]);
    return startTone.apply(this, args);
  };
  const startSample = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (this.loop) {
      window.track = this;
      window.musicStart = args[1];
    } else window.samples++;
    if (rewards.has(this.buffer)) window.calls.push(rewards.get(this.buffer));
    return startSample.apply(this, args);
  };
}
