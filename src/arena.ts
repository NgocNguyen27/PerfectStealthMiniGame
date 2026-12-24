import type { ReplayFrame } from "./replay";
// Register standard GLSL sources before the first material compiles.
import "@babylonjs/core/Shaders/default.vertex.js";
import "@babylonjs/core/Shaders/default.fragment.js";
import { weather, arrival } from "./weather";
import { guardians } from "./guardians";
import { fracture, feedback, pitch, distance, lean } from "./fracture";
import { createImpacts } from "./impacts";
import { barrage } from "./barrage";
import { stormcall } from "./stormcall";
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";

import { Matrix, Vector3 as V } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { CreateIcoSphere } from "@babylonjs/core/Meshes/Builders/icoSphereBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { Battle, bosses } from "./battle";

export function createArena(canvas: HTMLCanvasElement) {
  const engine = new Engine(canvas, true, { alpha: true, stencil: true });
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0, 0, 0, 0);
  const cam = new FreeCamera(
    "arena",
    new V(0, distance * Math.sin(pitch), -distance * Math.cos(pitch)),
    scene,
  );
  cam.setTarget(V.Zero());
  let quality = 100;
  // Match high-density screens, but cap the pixel work of a 4K booth display.
  function resize() {
    const density = Math.max(
      1,
      Math.min(devicePixelRatio, 2, 2560 / (canvas.clientWidth || 2560)),
    );
    engine.setHardwareScalingLevel(100 / quality / density);
    engine.resize();
  }
  resize();
  new ResizeObserver(resize).observe(canvas);
  const ambient = new HemisphericLight("sky", new V(0, 1, -0.4), scene);
  ambient.intensity = 0.86;
  ambient.groundColor = new Color3(0.34, 0.51, 0.62);
  const sun = new DirectionalLight("sun", new V(0.83, -1, 0.48), scene);
  sun.intensity = 1.12;
  sun.diffuse = new Color3(1, 0.92, 0.8);
  // Cool highlights on the upper silhouette separate the creature from the forest.
  const rim = new DirectionalLight("skylight", new V(-0.6, -0.45, -1), scene);
  rim.diffuse = new Color3(0.42, 0.8, 1);
  rim.intensity = 0.71;
  const mats = new Map<string, StandardMaterial>();
  function mat(hex: string) {
    if (!mats.has(hex)) {
      const m = new StandardMaterial(hex, scene);
      const c = Color3.FromHexString("#" + hex.slice(-6));
      m.specularColor = Color3.Black();
      if (hex.startsWith("+")) {
        m.disableLighting = true;
        m.emissiveColor = c;
      } else {
        m.diffuseColor = c;
        if (["c39045", "eab459", "299f92", "b7eeff", "26a8a1"].includes(hex)) {
          m.specularColor = new Color3(0.31, 0.29, 0.18);
          m.specularPower = 24;
        }
      }
      mats.set(hex, m);
    }
    return mats.get(hex)!;
  }
  const root = new TransformNode("grove");
  function group(parent: TransformNode, x = 0, y = 0, z = 0) {
    const node = new TransformNode("group");
    node.parent = parent;
    node.position.set(x, y, z);
    return node;
  }
  function shape(
    parent: TransformNode,
    kind: string,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
  ) {
    const m =
      kind === "rock"
        ? CreateIcoSphere(
            "stone",
            { radius: 0.5, subdivisions: 2, flat: true },
            scene,
          )
        : kind === "box"
          ? CreateBox("plate", {}, scene)
          : kind === "ring"
            ? CreateTorus(
                "ring",
                { diameter: 1, thickness: 0.016, tessellation: 64 },
                scene,
              )
            : CreateCylinder(
                "metal",
                {
                  height: 1,
                  diameterTop: kind === "spike" ? 0 : 1,
                  diameterBottom: kind === "base" ? 0.65 : 1,
                  tessellation: kind === "gem" ? 4 : 10,
                },
                scene,
              );
    m.parent = parent;
    m.position.set(x, y, z);
    m.scaling.set(w, h, d);
    m.rotation.z = rz;
    m.material = mat(c);
    return m;
  }
  let seed = 8;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const dark = "172a32",
    stone = "445756",
    pale = "889786",
    gold = "c39045",
    ice = "+66f7ca",
    white = "+fffde1";
  function moss(
    n: TransformNode,
    x: number,
    y: number,
    z: number,
    scale: number,
  ) {
    for (let j = 0; j < 9; j++) {
      const d = (j - 4) / 5;
      shape(
        n,
        "rock",
        ["345729", "537536", "829537"][j % 3],
        x + d * scale,
        y + (0.12 * rand() - 0.25 * d * d) * scale,
        z + rand() * 0.15,
        scale * (0.36 + rand() * 0.35),
        scale * (0.28 + rand() * 0.22),
        scale * 0.65,
        d * 0.5,
      );
    }
  }
  function crystal(
    n: TransformNode,
    x: number,
    y: number,
    z: number,
    h: number,
    angle: number,
    c: string,
  ) {
    const shard = group(n, x, y, z);
    shard.rotation.z = angle;
    shape(shard, "spike", c, 0, h * 0.28, 0, h * 0.34, h * 0.76, h * 0.34);
    shape(
      shard,
      "spike",
      c,
      0,
      -h * 0.23,
      0,
      h * 0.34,
      h * 0.34,
      h * 0.34,
      Math.PI,
    );
  }
  const rig = group(root);
  const boss = group(rig);
  const arms: TransformNode[] = [];
  const torso = shape(boss, "rock", dark, 0, 0.08, 0, 3.16, 2.65, 1.92);
  for (let i = -2; i <= 2; i++) {
    shape(
      boss,
      "rock",
      stone,
      i * 0.33,
      -0.9 + Math.abs(i) * 0.14,
      -0.29,
      0.64,
      1.34 - Math.abs(i) * 0.18,
      0.94,
      i * 0.13,
    );
  }
  for (const s of [-1, 1]) {
    const arm = group(boss, s * 1.65, 0.77, 0);
    arms.push(arm);
    shape(arm, "rock", dark, 0, -0.1, 0, 1.92, 1.58, 1.7);
    shape(arm, "rock", stone, 0.05 * s, 0.15, 0, 1.96, 1.43, 1.78, s * 0.36);
    shape(arm, "rock", pale, 0.07 * s, 0.3, -0.16, 1.9, 1.18, 1.46, s * 0.29);
    for (let i = 0; i < 3; i++)
      crystal(
        arm,
        s * (0.25 + i * 0.29),
        0.88 - i * 0.15,
        -0.03,
        1.2 - i * 0.18,
        -s * (0.38 + i * 0.32),
        i === 0 ? "299f92" : "347777",
      );
    moss(arm, 0, 0.66, -0.53, 0.88);
    // Bronze bezels inset directly into the moving stone and gauntlet.
    for (const [x, y, z, w] of [
      [0.09, 0.18, -0.9, 0.66],
      [0.36, -1.48, -1.19, 0.44],
    ]) {
      [gold, dark, ice, dark].forEach((color, j) => {
        const r = w * (1 - j * 0.25);
        shape(
          arm,
          "box",
          color,
          s * x,
          y,
          z - j * 0.035,
          r,
          r,
          0.09,
          Math.PI / 4,
        );
      });
      for (const d of [-1, 1])
        shape(
          arm,
          "box",
          gold,
          s * x + d * w * 0.76,
          y,
          z + 0.02,
          w * 0.33,
          0.055,
          0.08,
        );
    }
    for (let j = 0; j < 3; j++) {
      shape(
        arm,
        "rock",
        gold,
        s * (j * 0.38 - 0.04),
        -1.84,
        -1.25,
        0.27,
        0.18,
        0.14,
      );
      shape(
        arm,
        "box",
        ice,
        s * (j * 0.38 - 0.04),
        -1.98,
        -1.27,
        0.045,
        0.16,
        0.04,
      );
    }
    shape(arm, "rock", ice, 0.34 * s, -0.88, 0, 0.82, 0.82, 0.74);
    shape(
      arm,
      "rock",
      stone,
      0.33 * s,
      -1.45,
      -0.31,
      1.45,
      1.75,
      1.52,
      -s * 0.14,
    );
    shape(arm, "cyl", gold, 0.33 * s, -1.08, -0.31, 1.33, 0.13, 1.33);
    shape(arm, "rock", pale, 0.38 * s, -1.44, -0.72, 1.36, 0.88, 0.91);
    for (let i = 0; i < 3; i++)
      shape(
        arm,
        "rock",
        stone,
        s * (i * 0.38 - 0.04),
        -1.91,
        -0.93,
        0.53,
        0.82,
        0.67,
        -s * 0.18,
      );
    for (let i = 0; i < 3; i++) {
      shape(
        boss,
        "rock",
        i === 0 ? pale : stone,
        s * (0.78 - i * 0.1),
        0.62 - i * 0.38,
        -0.69,
        1.35,
        0.61,
        0.68,
        s * 0.51,
      );
    }
    shape(boss, "box", gold, s * 0.76, 0.39, -0.99, 1.03, 0.09, 0.1, s * 0.54);
  }
  const head = group(boss, 0, 1.33, -0.36);
  shape(head, "rock", dark, 0, 0, 0, 1.85, 1.69, 1.62);
  for (const s of [-1, 1]) {
    // Forked bronze antlers and a stone mask
    const branch = group(head, s * 0.71, 0.24, 0);
    shape(
      branch,
      "spike",
      gold,
      s * 0.29,
      0.36,
      0,
      0.41,
      1.55,
      0.42,
      -s * 0.85,
    );
    shape(
      branch,
      "spike",
      gold,
      s * 0.72,
      0.91,
      0,
      0.23,
      0.93,
      0.23,
      -s * 0.27,
    );
    shape(branch, "spike", gold, s * 0.39, 0.78, 0, 0.17, 0.73, 0.18, s * 0.12);
    shape(
      head,
      "rock",
      stone,
      s * 0.49,
      -0.26,
      -0.59,
      0.48,
      1.07,
      0.5,
      -s * 0.32,
    );
    shape(head, "rock", ice, s * 0.33, 0.02, -0.8, 0.53, 0.16, 0.1, s * 0.34);
    shape(
      head,
      "rock",
      pale,
      s * 0.38,
      0.29,
      -0.72,
      1.15,
      0.43,
      0.48,
      s * 0.35,
    );
    shape(
      head,
      "rock",
      gold,
      s * 0.23,
      -0.38,
      -0.74,
      0.09,
      0.53,
      0.12,
      -s * 0.31,
    );
  }
  for (const s of [-1, 1]) {
    shape(
      head,
      "box",
      gold,
      s * 0.45,
      0.35,
      -0.92,
      0.59,
      0.064,
      0.085,
      s * 0.37,
    );
    shape(
      head,
      "spike",
      ice,
      s * 0.58,
      -0.23,
      -0.77,
      0.13,
      0.53,
      0.09,
      Math.PI - s * 0.27,
    );
    for (let j = 0; j < 3; j++)
      shape(
        boss,
        "box",
        j === 1 ? ice : gold,
        s * (0.76 + 0.08 * j),
        0.02 - 0.24 * j,
        -1.035,
        0.5 - j * 0.07,
        0.054,
        0.07,
        s * 0.51,
      );
  }
  moss(head, 0, 0.62, -0.36, 0.65);
  const crest = shape(
    head,
    "box",
    gold,
    0,
    0.43,
    -0.94,
    0.32,
    0.32,
    0.16,
    0.785,
  );
  shape(head, "box", ice, 0, 0.43, -1.04, 0.16, 0.16, 0.05, 0.785);
  let core!: Mesh;
  for (const [i, c] of [dark, gold, dark, ice, white].entries()) {
    const r = [1.12, 0.96, 0.81, 0.58, 0.27][i];
    const m = shape(boss, "gem", c, 0, -0.04, -1.01 - i * 0.098, r, 0.14, r);
    m.rotation.x = Math.PI / 2;
    core = m;
  }
  const atmosphere = weather(canvas);
  const drawBarrage = barrage(canvas);
  const drawStorm = stormcall(canvas.parentElement!);
  // Batch stationary geometry once, keeping moving parts separate.
  const batches = new Map<StandardMaterial, Mesh[]>();
  for (const m of [...scene.meshes]) {
    if (!m.isDescendantOf(boss)) {
      const key = m.material as StandardMaterial;
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key)!.push(m as Mesh);
    }
  }
  for (const meshes of batches.values())
    Mesh.MergeMeshes(meshes, true, true)?.freezeWorldMatrix();
  const impacts = createImpacts(scene);
  const breakApart = fracture(boss, arms, head, [torso, crest, core]);
  const move = guardians(shape, canvas, rig);
  const restored = new Battle(0, []);
  const climates = [
    ["8adcff", "74e4fc"],
    ["ff9664", "ff762b"],
    ["9cdcff", "d9f9ff"],
    ["d19bff", "cd93ff"],
    ["7ce5df", "ffe594"],
    ["88cbff", "fbffff"],
  ].map(([light, dust]) => ({
    light: Color3.FromHexString("#" + light),
    dust: mat("+" + dust),
  }));
  let climate = -1;
  const motes = Array.from({ length: 32 }, (_, i) => {
    const x = (i % 2 ? 1 : -1) * (3 + rand() * 6.6),
      y = rand() * 6 - 3;
    return {
      mesh: shape(root, "rock", "+ffea7e", x, y, 0, 0.05, 0.05, 0.05),
      x,
      y,
      speed: rand() + 0.5,
    };
  });
  let lastZoom = 1;
  function render(
    b: Battle,
    t: number,
    clock: number,
    replay: ReplayFrame | null,
    after: number,
    intro = Infinity,
  ) {
    const still = canvas.parentElement!.classList.contains("reduced");
    if (climate !== b.boss) {
      climate = b.boss;
      rim.diffuse.copyFrom(climates[climate].light);
      for (const { mesh } of motes) mesh.material = climates[climate].dust;
    }
    const last = b.events[b.cursor - 1];
    const age =
      last && !last.cleared && !last.skill && !b.blocked(last.at)
        ? t - last.at
        : 9999;
    const kick =
      Math.max(0, 1 - (age + after) / 190) * (last?.kind === "gun" ? 0.12 : 1);
    if (t >= 0) clock = (t + after) / 1000;
    if (Number.isFinite(intro)) clock = (intro - 3000) / 1000;
    arrival(rig, climate, still ? Infinity : intro);
    atmosphere(b, clock, after, intro, quality, still);
    boss.position.y = 0.19 + Math.sin(clock * 2.3) * 0.095;
    const recoil = impacts(b, t, after);
    boss.rotation.x = lean + kick * 0.09 + recoil;
    boss.rotation.y = still ? 0 : Math.sin(clock * 1.25) * 0.075;
    boss.position.z = recoil * 1.2;
    arms.forEach(
      (a, i) => (a.position.y = 0.77 + 0.13 * Math.sin(clock * 2 + i * 2)),
    );
    const flash = feedback(b, t + after, still).flash;
    if (b.boss === 0) {
      if (!boss.isEnabled()) boss.setEnabled(true);
      breakApart(b, t + after, flash);
    } else if (boss.isEnabled()) {
      breakApart(restored, -1, 0);
      boss.setEnabled(false);
    }
    move(b, t, clock, after, flash, recoil);
    // One fixed pool. Motion is derived from the replay clock, including reverse seeks.
    for (let i = 0; i < motes.length; i++) {
      const { mesh, x, y, speed } = motes[i];
      const visible =
        !still && i < (quality === 70 ? 12 : quality === 85 ? 22 : 32);
      if (mesh.isEnabled() !== visible) mesh.setEnabled(visible);
      if (!visible) continue;
      const phase = clock * speed + x;
      const u = ((y + clock * speed) * 0.18 + 2) % 1;
      const drift = Math.sin(phase * 1.6);
      let px = x + 0.22 * drift,
        py = y + 0.22 * Math.sin(phase);
      let size = 0.048 * (1 + Math.sin(phase * 2.1)),
        stretch = 1,
        angle = 0;
      if (climate === 1 || climate === 2) {
        py = (u - 0.5) * (climate === 1 ? 9 : -9);
        size = (climate === 1 ? 0.08 : 0.095) * Math.sin(u * Math.PI);
        stretch = climate === 1 ? 2.1 : 1;
        angle = climate === 1 ? drift * 0.42 : phase;
      } else if (climate === 3) {
        px = x + 0.58 * Math.cos(phase * 1.7);
        py = y + 0.72 * Math.sin(phase * 1.7);
        angle = phase;
        stretch = 1.6;
      } else if (climate === 5) {
        px = (u - 0.5) * 18;
        py = y + 0.36 * drift;
        size = 0.045 * Math.sin(Math.PI * u);
        stretch = 4;
        angle = 1.36;
      } else if (climate === 0) {
        angle = -0.45;
        stretch = 2.5;
        size *= Math.max(0, Math.sin(phase * 4));
      } else {
        py = y + 0.55 * drift;
        angle = 0.8;
        stretch = 1.65;
      }
      mesh.position.x = px;
      mesh.position.y = py;
      mesh.rotation.z = angle;
      mesh.scaling.set(size, size * stretch, size);
    }

    const zoom = replay?.zoom ?? 1;
    if (zoom !== lastZoom) {
      lastZoom = zoom;
      canvas.parentElement!.style.setProperty("--zoom", String(zoom));
    }
    const h =
      Math.max(5.6, (9 * canvas.clientHeight) / canvas.clientWidth) / zoom;

    cam.fov = 2 * Math.atan(h / distance);
    scene.render();
    const center = b.boss ? new V(0, 0.46, -0.8) : core.getAbsolutePosition();

    const w = canvas.clientWidth,
      height = canvas.clientHeight;
    const projected = V.Project(
      center,
      Matrix.IdentityReadOnly,
      scene.getTransformMatrix(),
      cam.viewport.toGlobal(w, height),
    );
    const vertical = (0.5 - projected.y / height) * 2 * h;
    const offset = projected.x - w / 2;
    drawBarrage(b, t, h, -vertical, after, offset);
    drawStorm(b, t, h, vertical, after, offset);
  }
  render(restored, -1, 0, null, 0);
  // A hidden effect may never become ready on some GPUs. Only wait for
  // the visible emissive, stone and metallic shader variants.
  const ready = new Promise<void>((resolve, reject) => {
    let attempts = 0;
    function check() {
      try {
        if (core.isReady(true) && torso.isReady(true) && crest.isReady(true)) {
          render(restored, -1, 0, null, 0);
          resolve();
        } else if (++attempts >= 220)
          reject(
            new Error(
              "Boss graphics failed to initialize. Check hardware acceleration.",
            ),
          );
        else window.setTimeout(check, 50);
      } catch (error) {
        reject(error);
      }
    }
    check();
  });
  // Exercise first-use GPU pipelines behind the boot screen. Never wait for
  // optional shader readiness or feed these events to a real match.
  async function warmEffects(
    preview: Battle,
    paintHud: (sample: Battle, time: number) => void,
  ) {
    const sample = new Battle(0, [
      { kind: "bomb", at: 500 },
      { kind: "gun", at: 600 },
      { kind: "ability", skill: "fire", at: 850 },
      { kind: "arrow", at: 1040 },
      { kind: "gun", at: 1080 },
      { kind: "plasma", at: 1250 },
      { kind: "meteor", at: 1490 },
      { kind: "rocket", at: 1630 },
      { kind: "bomb", at: 1870 },
    ]);
    sample.fire(0, 400);
    // Two consecutive cast frames let Chrome composite the skill icon and
    // the thin first lightning stroke before the heavier hit and explosion.
    for (const ms of [402, 640, 920, 1100, 1260]) {
      sample.advance(ms);
      paintHud(sample, ms);
      render(sample, ms, ms / 1000, null, 0);
      // Yield for canvas compositing before the next clear. Background tabs
      // can suspend animation frames, so keep the boot path bounded.
      await new Promise<void>((done) => {
        const fallback = window.setTimeout(done, 100);
        requestAnimationFrame(() => {
          clearTimeout(fallback);
          done();
        });
      });
    }
    // Build every boss now. The first build stalls a countdown by up to 100 ms.
    for (let id = 1; id < bosses.length; id++) {
      render(new Battle(0, [], id), -1, 0, null, 0);
      await new Promise((done) => setTimeout(done));
    }
    render(preview, -1, 0, null, 0);
  }
  return {
    ready,
    warmEffects,
    setQuality(percent: number) {
      if (quality === percent) return;
      quality = percent;
      resize();
    },
    render,
    run: (fn: () => void) => engine.runRenderLoop(fn),
  };
}
