import { Vector3 as V, Quaternion } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { TransformNode as Node } from "@babylonjs/core/Meshes/transformNode";
import type { Shape } from "./guardians";
import type { Plate } from "./plates";

type Point = [number, number, number];
export function celestial(
  shape: Shape,
  part: (x: number, y: number, z: number) => Node,
  plate: Plate,
  body: Node,
  head: Node,
  limbs: Node[],
) {
  const gold = "eab459",
    cream = "ffe2a1",
    deep = "0c2943",
    jade = "147d83",
    scale = "26a8a1",
    fire = "+7affeb",
    ivory = "+fff6d2";
  const rock = (
    n: Node,
    c: string,
    [x, y, z]: Point,
    w: number,
    h: number,
    d: number,
    r = 0,
  ) => shape(n, "rock", c, x, y, z, w, h, d, r);
  // Tapered struts follow a three-dimensional skeleton.
  function bone(
    n: Node,
    c: string,
    a: Point,
    b: Point,
    w: number,
    tip = false,
  ) {
    const start = new V(...a),
      end = new V(...b),
      mid = V.Center(start, end),
      dir = end.subtract(start);
    const m = shape(
      n,
      tip ? "spike" : "base",
      c,
      mid.x,
      mid.y,
      mid.z,
      w,
      dir.length(),
      w,
    );
    m.rotationQuaternion = Quaternion.Identity();
    Quaternion.FromUnitVectorsToRef(
      V.Up(),
      dir.normalize(),
      m.rotationQuaternion,
    );
    return m;
  }
  rock(body, deep, [0.37, -0.33, 0.28], 2.14, 1.94, 2.45);
  rock(body, jade, [0.34, -0.14, 0.22], 1.97, 1.81, 2.25);
  // Tail curves out behind the haunch and back toward the camera.
  const tail: Node[] = [];
  for (let j = 0; j < 17; j++) {
    const a = j / 16,
      r = 0.95 - 0.76 * a;
    const n = part(
      0.79 + 2.24 * Math.sin(a * 2.44),
      -0.59 - 0.75 * Math.sin(a * 2.7) + 0.18 * Math.sin(a * 7),
      1.24 - 2.61 * a,
    );
    tail.push(n);
    rock(n, j % 2 ? jade : deep, [0, 0, 0], r + 0.17, r, r + 0.12);
    bone(n, gold, [0, r * 0.28, 0], [0.18, r * 0.94, 0.16], 0.25 * r, true);
    if (j === 16) bone(n, cream, [0, 0, 0], [-0.69, 0.43, -0.22], 0.36, true);
  }
  // S-curved neck with overlapping ventral scutes.
  for (let i = 0; i < 9; i++) {
    const f = i / 8,
      x = 0.24 - 0.98 * f + 0.31 * Math.sin(f * 4.15),
      y = -0.42 + 1.95 * f,
      z = -0.42 + 0.34 * Math.sin(f * 4.9),
      w = 1.26 - 0.39 * f;
    rock(body, i % 2 ? jade : deep, [x, y, z], w, 0.89, w);
    rock(
      body,
      cream,
      [x - 0.11, y - 0.14, z - w * 0.37],
      w * 0.79,
      0.38,
      0.44,
      -0.24,
    );
    if (i > 1)
      bone(
        body,
        gold,
        [x + 0.31, y, z + 0.12],
        [x + 0.99, y + 0.42, z + 0.45],
        0.32,
        true,
      );
  }
  for (const s of [-1, 1]) {
    const shoulder = plate(body, 0.5, s);
    for (let j = 0; j < 3; j++) {
      const x = 0.27 + s * (0.72 + j * 0.12);
      rock(
        shoulder,
        j === 1 ? gold : scale,
        [x, 0.16 - j * 0.23, -0.44],
        0.93,
        0.55,
        0.81,
        s * 0.53,
      );
      bone(
        shoulder,
        cream,
        [x, 0.28 - j * 0.24, -0.65],
        [x + s * 0.62, 0.63 - j * 0.25, -0.37],
        0.24,
        true,
      );
    }
    const leg = part(0.19 + s * 0.84, -0.72, -0.15);
    bone(leg, deep, [0, 0.28, 0], [s * 0.42, -0.26, -0.43], 0.56);
    bone(leg, jade, [s * 0.42, -0.26, -0.43], [s * 0.21, -0.45, -1.05], 0.45);
    rock(leg, gold, [s * 0.21, -0.44, -1.05], 0.64, 0.39, 0.61);
    for (let j = -1; j <= 1; j++)
      bone(
        leg,
        ivory,
        [s * 0.21 + 0.18 * j, -0.46, -1.12],
        [s * 0.18 + 0.26 * j, -0.84, -1.46],
        0.18,
        true,
      );
    // Spread, scalloped flight membranes in faceted triangles.
    const wing = part(0.29 + s * 0.76, 0.25, 0.67);
    limbs.push(wing);
    const elbow: Point = [s * 1.52, 1.93, 0.05];
    const fingers: Point[] = [
      [0, 0, 0],
      [s * 0.87, -0.58, 0.23],
      [s * 1.94, -0.66, 0.47],
      [s * 2.83, -0.19, 0.62],
      [s * 3.57, 0.61, 0.8],
      [s * 3.94, 1.45, 1.01],
    ];
    const materials = [deep, "155672", "1c8190"].map((c) => {
      const tmp = rock(wing, c, [0, 0, 0], 1, 1, 1);
      const mat = tmp.material;
      tmp.dispose();
      return mat;
    });
    function triangle(a: Point, b: Point, c: Point, color: number) {
      const mesh = new Mesh("wing sail", wing.getScene());
      const data = new VertexData();
      data.positions = [...a, ...b, ...c];
      data.indices = s > 0 ? [0, 1, 2, 2, 1, 0] : [2, 1, 0, 0, 1, 2];
      const normals: number[] = [];
      VertexData.ComputeNormals(
        data.positions,
        data.indices.slice(0, 3),
        normals,
      );
      data.normals = normals;
      data.applyToMesh(mesh);
      mesh.material = materials[color];
      mesh.parent = wing;
    }
    for (let j = 0; j < fingers.length; j++) {
      const end = fingers[j];
      bone(wing, j === 0 ? jade : gold, elbow, end, j === 0 ? 0.42 : 0.125);
      if (!j) continue;
      const prev = fingers[j - 1];
      const scallop: Point = [
        (prev[0] + end[0]) * 0.5,
        (prev[1] + end[1]) * 0.5 + 0.31,
        (prev[2] + end[2]) * 0.5 + 0.08,
      ];
      triangle(elbow, prev, scallop, (j % 2) + 1);
      triangle(elbow, scallop, end, j % 2);
      // Inlaid chevrons and gilded tips bend together with the wing.
      const along = (to: Point, f: number): Point => [
        elbow[0] + (to[0] - elbow[0]) * f,
        elbow[1] + (to[1] - elbow[1]) * f,
        elbow[2] + (to[2] - elbow[2]) * f - 0.055,
      ];
      triangle(along(prev, 0.68), along(scallop, 0.61), along(prev, 0.87), 2);
      triangle(along(end, 0.68), along(scallop, 0.61), along(end, 0.87), 2);
      bone(
        wing,
        cream,
        end,
        [end[0] + s * 0.13, end[1] - 0.23, end[2]],
        0.11,
        true,
      );
      bone(wing, scale, prev, scallop, 0.052);
      bone(wing, scale, scallop, end, 0.052);
    }
    const mantle = plate(wing, 0.75, s);
    bone(mantle, gold, [0, 0, -0.19], elbow, 0.27);
    bone(mantle, cream, elbow, [s * 1.88, 2.64, -0.09], 0.35, true);
    bone(mantle, gold, elbow, fingers[5], 0.28);
    for (let j = 0; j < 4; j++)
      bone(
        mantle,
        cream,
        [s * (1.6 + j * 0.49), 1.92 - j * 0.09, j * 0.18],
        [s * (2.05 + j * 0.49), 2.34 - j * 0.15, j * 0.18],
        0.23,
        true,
      );
  }
  head.position.set(-1.04, 1.48, -0.82);
  rock(head, deep, [0, 0, 0], 1.52, 1.27, 1.53);
  rock(head, jade, [0, 0.15, -0.44], 1.25, 1.15, 1.44);
  rock(head, deep, [0, -0.33, -1.16], 0.93, 0.4, 1.63);
  rock(head, "842b33", [0, -0.23, -1.28], 0.78, 0.19, 1.52);
  rock(head, scale, [0, 0.045, -1.23], 0.86, 0.45, 1.76);
  rock(head, jade, [0, 0.11, -1.96], 0.92, 0.52, 0.62);
  const crown = plate(head, 0.25, -1);
  for (const s of [-1, 1]) {
    const whisker: Point = [s * 0.46, -0.03, -1.93];
    const bend: Point = [s * 0.94, -0.18, -1.39];
    bone(head, gold, whisker, bend, 0.076);
    bone(head, cream, bend, [s * 1.19, 0.12, -0.65], 0.08, true);
    for (let j = 0; j < 3; j++)
      bone(
        head,
        j === 1 ? cream : gold,
        [s * 0.61, -0.17 + j * 0.19, -0.4],
        [s * (1.02 + 0.09 * j), -0.3 + j * 0.34, 0.22],
        0.19,
        true,
      );
    rock(head, deep, [s * 0.21, 0.28, -2.12], 0.16, 0.12, 0.21);
    rock(head, deep, [s * 0.51, 0.14, -0.79], 0.39, 0.39, 0.58);
    rock(head, fire, [s * 0.56, 0.15, -0.88], 0.34, 0.18, 0.39, 0.39 * s);
    rock(head, deep, [s * 0.7, 0.16, -0.91], 0.044, 0.2, 0.07);
    bone(head, gold, [s * 0.3, 0.2, -1.15], [s * 0.77, 0.52, -0.35], 0.22);
    for (let i = 0; i < 5; i++)
      bone(
        head,
        ivory,
        [s * 0.35, 0, -1.99 + i * 0.24],
        [s * 0.4, i === 0 ? -0.46 : -0.26, -2 + i * 0.24],
        0.14,
        true,
      );
    for (let j = 0; j < 3; j++)
      bone(
        head,
        j % 2 ? jade : gold,
        [s * 0.54, 0.08 - j * 0.18, -0.3],
        [s * (1.22 - j * 0.1), 0.51 - j * 0.31, 0.48],
        0.37,
        true,
      );
    bone(crown, gold, [s * 0.39, 0.36, 0.06], [s * 0.9, 0.84, 0.84], 0.42);
    bone(
      crown,
      cream,
      [s * 0.9, 0.84, 0.84],
      [s * 1.09, 1.29, 1.57],
      0.36,
      true,
    );
  }
  bone(crown, gold, [0, 0.51, -0.93], [0, 0.94, 0.72], 0.39, true);
  rock(crown, fire, [0, 0.6, -0.65], 0.21, 0.21, 0.28);
  return (clock: number) => {
    head.rotation.y = 0.92 + 0.12 * Math.sin(clock * 1.8);
    head.rotation.x = -0.14 + 0.06 * Math.sin(clock * 2.3);
    tail.forEach((n, j) => {
      n.position.y += (Math.sin(clock * 2 - j * 0.36) * 0.23 * j) / 16;
      n.position.x += (Math.sin(clock * 1.9 - j * 0.26) * 0.21 * j) / 16;
    });
  };
}
