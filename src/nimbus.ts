import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Shape } from "./guardians";
import type { Plate } from "./plates";

// Nimbus Sovereign, an armored sky raptor. All moving parts use the same
// simulation clock as the combat replay and fall separately on defeat.
export function nimbus(
  shape: Shape,
  part: (x: number, y: number, z: number) => TransformNode,
  plate: Plate,
  body: TransformNode,
  head: TransformNode,
) {
  const ink = "0a2255",
    blue = "147fd9",
    snow = "e7f6ff";
  const gold = "eab459",
    light = "+55edff",
    pearl = "+f9ffff";
  const wings: TransformNode[] = [];
  const tail = part(0, -1.05, 0.42);
  const halo = part(0, 0.52, 1.08);
  for (const [width, color] of [
    [4.45, gold],
    [4.23, light],
  ] as const) {
    const ring = shape(halo, "ring", color, 0, 0, 0, width, width, width);
    ring.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 9; i++) {
    const a = (2 * Math.PI * i) / 9;
    shape(
      halo,
      "box",
      gold,
      2.22 * Math.sin(a),
      2.22 * Math.cos(a),
      0,
      0.2,
      0.2,
      0.12,
      0.785 - a,
    );
  }
  shape(body, "rock", ink, 0, -0.08, 0, 2.8, 3.2, 1.95);
  shape(body, "rock", blue, 0, -0.16, -0.22, 2.53, 2.73, 1.78);
  shape(body, "spike", ink, 0, -1.28, -0.44, 1.6, 1.82, 1.18, Math.PI);
  shape(head, "rock", snow, 0, 0.08, 0, 2.55, 1.94, 1.78);
  shape(head, "rock", ink, 0, -0.07, -0.43, 2.28, 1.5, 1.34);
  for (const s of [-1, 1]) {
    const wing = part(s * 1.06, 0.56, 0.38);
    wings.push(wing);
    // Long primary feathers taper outwards. Short coverts overlap their roots.
    for (let j = 0; j < 6; j++) {
      const angle = -s * (0.88 + j * 0.25);
      const length = 3.45 - j * 0.22;
      const x = s * (0.18 + Math.abs(Math.sin(angle)) * length * 0.48);
      const y = Math.cos(angle) * length * 0.48;
      shape(
        wing,
        "spike",
        ink,
        x,
        y,
        -j * 0.048,
        0.96,
        length + 0.26,
        0.49,
        angle,
      );
      shape(
        wing,
        "spike",
        j % 2 ? "90cefc" : snow,
        x,
        y,
        -0.15 - j * 0.048,
        0.8,
        length,
        0.42,
        angle,
      );
      shape(
        wing,
        "spike",
        blue,
        x * 0.76,
        y * 0.76,
        -0.33 - j * 0.048,
        0.68,
        length * 0.76,
        0.32,
        angle,
      );
      shape(
        wing,
        "spike",
        light,
        x * 0.91,
        y * 0.91,
        -0.45 - j * 0.048,
        0.085,
        length * 0.76,
        0.14,
        angle,
      );
    }
    const shoulder = plate(wing, 0.5, s);
    shape(shoulder, "rock", gold, s * 0.39, 0, -0.48, 1.64, 1.62, 0.93);
    shape(shoulder, "rock", snow, s * 0.4, 0.07, -0.62, 1.53, 1.42, 0.97);
    shape(shoulder, "box", ink, s * 0.53, 0.04, -1.07, 0.64, 0.64, 0.15, 0.785);
    shape(
      shoulder,
      "box",
      light,
      s * 0.53,
      0.04,
      -1.16,
      0.39,
      0.39,
      0.16,
      0.785,
    );
    for (let j = 0; j < 3; j++) {
      const host = j === 0 ? plate(body, 0.75, s) : body;
      shape(
        host,
        "spike",
        j === 0 ? snow : blue,
        s * (0.77 - 0.13 * j),
        -0.31 - j * 0.44,
        -0.79,
        1.07,
        1.85,
        0.77,
        s * 2.65,
      );
      shape(
        host,
        "box",
        gold,
        s * (0.8 - 0.12 * j),
        -0.37 - j * 0.44,
        -1.12,
        1.08,
        0.14,
        0.13,
        s * 0.54,
      );
    }
    const crest = plate(head, 0.25, s);
    shape(crest, "spike", gold, s * 1.08, 0.47, -0.1, 0.74, 2, 0.85, -s * 0.73);
    shape(
      crest,
      "spike",
      snow,
      s * 1.03,
      0.49,
      -0.39,
      0.64,
      1.86,
      0.63,
      -s * 0.73,
    );
    shape(
      head,
      "spike",
      snow,
      s * 0.91,
      -0.36,
      -0.45,
      0.65,
      1.36,
      0.67,
      s * 2.72,
    );
    shape(
      head,
      "rock",
      light,
      s * 0.47,
      -0.05,
      -1.035,
      0.72,
      0.29,
      0.2,
      s * 0.35,
    );
    shape(
      head,
      "rock",
      pearl,
      s * 0.4,
      -0.06,
      -1.13,
      0.23,
      0.16,
      0.09,
      s * 0.35,
    );
    shape(head, "box", gold, s * 0.55, 0.24, -1.03, 1.24, 0.22, 0.23, s * 0.36);
    shape(head, "box", blue, s * 0.56, 0.42, -0.96, 1.35, 0.23, 0.24, s * 0.36);
    for (let j = 0; j < 2; j++)
      shape(
        tail,
        "spike",
        j ? snow : blue,
        s * (0.4 + j * 0.37),
        -0.66,
        0.1,
        0.56,
        1.95 - j * 0.32,
        0.54,
        s * (2.88 - j * 0.33),
      );
  }
  shape(head, "spike", gold, 0, -0.32, -1.13, 0.61, 0.88, 0.64, Math.PI);
  shape(head, "box", ink, 0, 0.52, -0.96, 0.65, 0.65, 0.25, 0.785);
  shape(head, "box", light, 0, 0.52, -1.14, 0.4, 0.4, 0.18, 0.785);
  [ink, gold, blue, light, pearl].forEach((c, i) => {
    const size = [1.23, 1.09, 0.9, 0.67, 0.34][i];
    shape(body, "box", c, 0, -0.35, -1.17 - i * 0.09, size, size, 0.2, 0.785);
  });
  return (t: number, after: number, retreat: number) => {
    halo.rotation.z += 0.14 * t;
    halo.scaling.setAll(Math.max(0.001, 1 - after / 480));
    wings.forEach((w, i) => {
      const side = i ? 1 : -1;
      w.rotation.z += side * (0.12 * Math.sin(t * 2.35) + 0.06);
      w.rotation.y += side * (0.14 * Math.cos(t * 2.35) + 0.1);
      w.rotation.y -= side * 0.96 * retreat;
      w.rotation.z +=
        side * (0.18 * Math.sin(retreat * Math.PI) - 0.36 * retreat);
    });
    tail.rotation.z += 0.13 * Math.sin(t * 2.35 - 0.62);
    head.rotation.x += 0.05 * Math.sin(t * 2.35 + 0.7);
  };
}
