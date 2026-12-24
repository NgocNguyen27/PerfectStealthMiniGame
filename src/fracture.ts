import type { Battle } from "./battle";
import { mergePieces } from "./merge";
import { Vector3 as V } from "@babylonjs/core/Maths/math.vector";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { CreateIcoSphere } from "@babylonjs/core/Meshes/Builders/icoSphereBuilder";

// Rebuild the response from impact timestamps, including during slow-motion replay.
export function feedback(b: Battle, time: number, still: boolean) {
  let flash = 0,
    ghost = b.hp,
    shake = 0;
  for (let i = b.damage.length - 1; i >= 0; i--) {
    const d = b.damage[i],
      age = time - d.at;
    if (age > 750) break;
    const strength = d.loss <= 10 ? 0.09 : d.loss < 500 ? 0.52 : 1;
    const decay = Math.max(0, 1 - age / 175);
    flash = Math.max(flash, decay * decay * strength);
    const f = Math.min(1, Math.max(0, (age - 195) / 475));
    ghost += d.loss * (1 - f * f * (3 - 2 * f));
    if (!still) shake += Math.sin(age * 0.14) * decay * strength;
  }
  return {
    flash: flash * (still ? 0.33 : 1),
    ghost,
    shake: Math.max(-1, Math.min(1, shake)),
  };
}

import { Quaternion, Matrix } from "@babylonjs/core/Maths/math.vector";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";

export const floorY = -1.8;
export const pitch = 0.49;
export const distance = 20;
export const lean = pitch - Math.atan(0.2);

// Soft contact decals share one texture on the horizontal XZ surface.
// The painted stonework remains visible through this depth-only ground plane.
const grounds = new WeakMap<Scene, ReturnType<typeof createGroundShadows>>();
export function ground(scene: Scene) {
  if (!grounds.has(scene)) grounds.set(scene, createGroundShadows(scene));
  return grounds.get(scene)!;
}
function createGroundShadows(scene: Scene) {
  const plane = CreateGround("Arena floor", { width: 22, height: 16 }, scene);
  plane.position.y = floorY;
  const depth = new StandardMaterial("Ground depth", scene);
  depth.disableColorWrite = true;
  plane.material = depth;
  const map = new Uint8Array(64 * 64 * 4);
  for (let j = 0; j < 64; j++)
    for (let i = 0; i < 64; i++) {
      const r = ((i - 31.5) ** 2 + (j - 31.5) ** 2) / 1024;
      map.set(
        [10, 17, 14, Math.round(235 * Math.max(0, 1 - r) ** 2)],
        (i + j * 64) * 4,
      );
    }
  const tex = RawTexture.CreateRGBATexture(
    map,
    64,
    64,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  );
  tex.hasAlpha = true;
  const shade = new StandardMaterial("Contact", scene);
  shade.disableLighting = true;
  shade.emissiveColor = Color3.White();
  shade.diffuseTexture = tex;
  shade.useAlphaFromDiffuseTexture = true;
  shade.disableDepthWrite = true;
  return () => {
    const mesh = CreateGround("Contact patch", { width: 2, height: 2 }, scene);
    mesh.material = shade;
    mesh.isPickable = false;
    return (x: number, z: number, w: number, d: number, opacity: number) => {
      mesh.setEnabled(opacity > 0.01);
      mesh.position.set(x, floorY + 0.018, z);
      mesh.scaling.set(w, 1, d);
      mesh.visibility = opacity;
    };
  };
}

export function fracture(
  boss: TransformNode,
  arms: TransformNode[],
  head: TransformNode,
  keep: Mesh[],
) {
  const scene = boss.getScene(),
    shadow = ground(scene);
  const tint = new Color3(1, 0.028, 0.008);
  const random = (i: number) => {
    const x = Math.sin(i * 543.7 + 2) * 43758;
    return x - Math.floor(x);
  };
  const debris = new Map<StandardMaterial, StandardMaterial>();
  const surfaces = new Map<StandardMaterial, Color3>();
  const parts = boss.getChildMeshes().map((child) => {
    const mesh = child as Mesh,
      mat = mesh.material as StandardMaterial;
    if (!surfaces.has(mat)) {
      surfaces.set(mat, mat.emissiveColor.clone());
      const broken = mat.clone("fallen-" + mat.name);
      broken.emissiveColor.scaleInPlace(0.43);
      broken.diffuseColor.scaleInPlace(0.91);
      debris.set(mat, broken);
    }
    return {
      mesh,
      mat,
      broken: debris.get(mat)!,
      pos: mesh.computeWorldMatrix(true).getTranslation(),
    };
  });
  // Reparent once in bind pose. Each pivot retains the complete geometry of
  // the limb, including fingers, trim, antlers and moss, throughout its fall.
  function body(
    name: string,
    threshold: number,
    origin: V,
    end: V,
    rotation: V,
    members: typeof parts,
    host: TransformNode,
    span: number,
    depth: number,
    lift: number,
  ) {
    const pivot = new TransformNode(name, scene);
    pivot.position.copyFrom(origin);
    const side = Math.sign(origin.x);
    const armIndex = arms.indexOf(host);
    const handShadow = name === "Arm" ? shadow() : null;
    const hand = new V(side * 0.16, -0.91, -0.16);
    const projected = new V();
    const points: V[] = [];

    for (const { mesh } of members) {
      const vertices = mesh.getVerticesData(VertexBuffer.PositionKind)!;
      const world = mesh.computeWorldMatrix(true);
      for (let i = 0; i < vertices.length; i += 3) {
        const v = V.TransformCoordinates(
          V.FromArray(vertices, i),
          world,
        ).subtract(origin);
        points.push(v);
      }
      mesh.setParent(pivot);
    }

    // Solve the roll once so the gauntlet and shoulder both rest on the floor.
    function support(angle: number) {
      const q = Quaternion.FromEulerAngles(rotation.x, rotation.y, angle);
      const mat = Matrix.Compose(V.One(), q, V.Zero());
      let fist = Infinity,
        shoulder = Infinity;
      for (const v of points) {
        V.TransformCoordinatesToRef(v, mat, projected);
        if (v.y < -0.38) fist = Math.min(fist, projected.y);
        else shoulder = Math.min(shoulder, projected.y);
      }
      return {
        q,
        bottom: Math.min(fist, shoulder),
        gap: Math.abs(fist - shoulder),
      };
    }
    let contact = support(rotation.z);
    if (handShadow) {
      for (let j = 0; j <= 65; j++) {
        const candidate = support(side * (0.88 + j * 0.012));
        if (candidate.gap < contact.gap) contact = candidate;
      }
    }
    const { bottom, q: turn } = contact;
    points.length = 0;
    mergePieces(pivot, keep);
    const pieces = pivot.getChildMeshes(true).map((mesh) => ({
      mesh,
      mat: mesh.material as StandardMaterial,
      broken: debris.get(mesh.material as StandardMaterial)!,
    }));
    pivot.setParent(host);
    const rest = pivot.position.clone(),
      shade = shadow();
    end.y = floorY - bottom;
    const base = Quaternion.FromEulerAngles(lean, 0, 0);
    const unit = Quaternion.Identity();
    pivot.rotationQuaternion = unit.clone();
    const start = new V(),
      rot = Quaternion.Identity();
    let detached = false;
    return (hits: Map<number, number>, time: number) => {
      const hit = hits.get(threshold);
      if (hit === undefined) {
        handShadow?.(0, 0, 1, 1, 0);
        if (detached) {
          pivot.parent = host;
          pivot.position.copyFrom(rest);
          pivot.rotationQuaternion!.copyFrom(unit);
          for (const p of pieces) p.mesh.material = p.mat;
          detached = false;
        }
        const position = pivot.computeWorldMatrix(true).getTranslation();
        shade(
          position.x,
          position.z,
          span * 1.15,
          depth * 1.22,
          threshold === 0.75 ? 0 : 0.23,
        );
        return;
      }
      if (!detached) {
        detached = true;
        pivot.parent = null;
        for (const p of pieces) p.mesh.material = p.broken;
      }
      // Reconstruct release from the simulation clock, even when replay starts mid-fall.
      const t = Math.max(0, (time - hit) / 1000);
      origin.rotateByQuaternionToRef(base, start);
      start.y += 0.19 + 0.095 * Math.sin(hit * 0.0023);
      if (armIndex >= 0) {
        const bob = 0.13 * Math.sin(hit * 0.002 + armIndex * 2);
        start.y += bob * Math.cos(lean);
        start.z += bob * Math.sin(lean);
      }
      const g = 21;
      const flight =
        (lift + Math.sqrt(lift * lift + 2 * g * Math.max(0, start.y - end.y))) /
        g;
      const air = Math.min(flight, t),
        land = Math.max(0, t - flight),
        f = air / flight;
      const bounce = Math.abs(Math.sin(land * 16)) * Math.exp(-land * 7);
      const slide = 0.94 * f + 0.06 * (1 - Math.exp(-land * 10));
      V.LerpToRef(start, end, slide, pivot.position);
      pivot.position.y =
        Math.max(end.y, start.y + lift * air - (g * air * air) / 2) +
        bounce * 0.21;
      Quaternion.SlerpToRef(base, turn, f * f * (3 - 2 * f), rot);
      pivot.rotationQuaternion!.copyFrom(rot);
      const elevation = pivot.position.y - end.y;
      if (handShadow) {
        hand.rotateByQuaternionToRef(rot, projected);
        handShadow(
          pivot.position.x + projected.x,
          pivot.position.z + projected.z,
          1.26,
          1.13,
          0.85 / (1 + elevation * 2),
        );
      }
      shade(
        pivot.position.x,
        pivot.position.z,
        span + elevation * 0.14,
        depth + elevation * 0.14,
        0.92 / (1 + elevation * 1.75),
      );
    };
  }
  const falls: ReturnType<typeof body>[] = [];
  // Classify before changing the hierarchy.
  const crystals = parts.filter((p) =>
    arms.some((a) => p.mesh.isDescendantOf(a) && p.mesh.parent !== a),
  );
  const plates = parts.filter(
    (p) => p.mesh.parent === boss && Math.abs(p.pos.x) > 0.25 && p.pos.z < -0.5,
  );
  const torso = parts.filter(
    (p) => p.mesh.parent === boss && !plates.includes(p),
  );
  const mask = parts.filter((p) => p.mesh.isDescendantOf(head));
  for (const [i, arm] of arms.entries()) {
    const s = i * 2 - 1;
    const limb = parts.filter((p) => p.mesh.parent === arm);
    const shards = crystals.filter((p) => p.mesh.isDescendantOf(arm));
    for (let j = 0; j < 3; j++) {
      const pair = shards.slice(2 * j, 2 * j + 2);
      falls.push(
        body(
          "Shoulder crystal",
          0.75,
          pair[0].pos,
          new V(s * (2.9 + j * 0.56), 0, 1.55 + random(i + j) * 1.65),
          new V(0.62, s * 0.32, s * (0.7 - j * 0.31)),
          pair,
          arm,
          0.54,
          0.4,
          2.8 + j * 0.4,
        ),
      );
    }
    falls.push(
      body(
        "Arm",
        i === 0 ? 0.5 : 0,
        new V(s * 1.82, 0.14, -0.24),
        new V(s * 3.78, 0, i === 0 ? -0.92 : 0.52),
        new V(0.38, -s * 0.56, s * 1.52),
        limb,
        arm,
        2.22,
        1.45,
        2.05,
      ),
    );
    falls.push(
      body(
        "Breastplate",
        0.25,
        new V(s * 0.75, 0.28, -0.76),
        new V(s < 0 ? -1.86 : 2.69, 0, s < 0 ? -2.22 : -1.67),
        new V(1.39, 0.48 * s, 0.45 * s),
        plates.filter((p) => p.pos.x * s > 0),
        boss,
        1.12,
        0.84,
        2.65,
      ),
    );
  }
  falls.push(
    body(
      "Torso",
      0,
      new V(0, 0, 0),
      new V(-0.55, 0, 1.42),
      new V(0.94, 0.28, -0.36),
      torso,
      boss,
      2.52,
      2.03,
      1.48,
    ),
  );
  falls.push(
    body(
      "Head",
      0,
      head.position.clone(),
      new V(0.6, 0, -2.06),
      new V(0.67, -0.14, -0.46),
      mask,
      head,
      1.56,
      1.18,
      2.86,
    ),
  );

  const chips = Array.from({ length: 52 }, (_, i) => {
    const threshold = [0.75, 0.5, 0.25, 0, 0][i % 5];
    const mesh = CreateIcoSphere(
      "basalt chip",
      { subdivisions: 1, flat: true, radius: 1 },
      scene,
    );
    mesh.material = parts[i % parts.length].broken;
    const x =
      threshold === 0.5
        ? -1.8
        : threshold === 0.75
          ? i % 2
            ? 1.95
            : -1.95
          : 0;
    const size = 0.045 + random(773 + i) * 0.095;
    return {
      threshold,
      mesh,
      x,
      size,
      shade: shadow(),
      vx: (random(i + 453) - 0.5) * 9,
      vz: (random(i + 155) - 0.5) * 9,
      lift: 1 + random(i + 827) * 5,
    };
  });
  return (b: Battle, time: number, flash: number) => {
    const hits = new Map<number, number>();
    for (const threshold of [0.75, 0.5, 0.25, 0]) {
      const hit = b.damage.find((d) => d.hp <= b.max * threshold);
      if (hit) hits.set(threshold, hit.at);
    }
    for (const [mat, original] of surfaces)
      Color3.LerpToRef(original, tint, flash * 0.34, mat.emissiveColor);
    for (const fall of falls) fall(hits, time);
    for (const c of chips) {
      const hit = hits.get(c.threshold);
      c.mesh.setEnabled(hit !== undefined);
      if (hit === undefined) {
        c.shade(0, 0, 1, 1, 0);
        continue;
      }
      const age = Math.max(0, time - hit) / 1000;
      const contact =
        (c.lift + Math.sqrt(c.lift ** 2 + 44 * (0.5 - floorY - c.size))) / 22;
      const air = Math.min(age, contact),
        land = age - air,
        t = air + 0.15 * (1 - Math.exp(-land * 6));
      const y =
        0.5 +
        c.lift * air -
        11 * air * air +
        0.31 * Math.abs(Math.sin(land * 17)) * Math.exp(-land * 6);
      c.mesh.position.set(c.x + c.vx * t, y, c.vz * t - 0.45);
      c.mesh.rotation.set(t * 7, t * 12, c.vx * t);
      c.mesh.scaling.set(c.size, c.size * 1.35, c.size);
      c.shade(
        c.mesh.position.x,
        c.mesh.position.z,
        c.size * 1.9,
        c.size * 1.9,
        0.74 / (1 + 4 * (y - floorY)),
      );
    }
  };
}
