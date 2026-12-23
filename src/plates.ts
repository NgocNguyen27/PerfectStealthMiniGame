import { TransformNode as Node } from "@babylonjs/core/Meshes/transformNode";
import { Quaternion, Vector3 as V } from "@babylonjs/core/Maths/math.vector";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { Battle } from "./battle";
import { floorY, ground, lean } from "./fracture";
import type { Shape } from "./guardians";

export type Plate = (parent: Node, threshold: number, side: number) => Node;
export function plating(
  root: Node,
  shape: Shape,
  id: number,
  glow: string,
  rim: string,
) {
  const scene = root.getScene();
  const detached = new Node("debris", scene);
  const tags: { host: Node; node: Node; threshold: number; side: number }[] =
    [];
  const plate: Plate = (host, threshold, side) => {
    const node = new Node("armor", scene);
    node.parent = host;
    tags.push({ host, node, threshold, side });
    return node;
  };
  function build() {
    const falls = tags.map(({ host, node, threshold, side }, i) => {
      const shadow = ground(scene)();
      const pivot = new Node("fallen plate", scene);
      pivot.parent = detached;
      const { min, max } = node.getHierarchyBoundingVectors();
      const center = V.Center(min, max);
      const offset = center.subtract(node.getAbsolutePosition());
      const start = center.clone();
      const base = Quaternion.FromEulerAngles(lean, 0, 0);
      center.rotateByQuaternionToRef(base, start);
      start.y += 0.11;
      const turn = Quaternion.FromEulerAngles(
        id === 4 ? 1.52 : 1.25 + Math.cos(i) * 0.4,
        side * (1 + i * 0.34),
        id === 4 ? 0 : side * (1.1 + i * 0.31),
      );
      const size = max.subtract(min).length();
      // Find the lowest rotated vertex to keep the intact plate on the floor.
      let bottom = Infinity;
      const v = new V();
      for (const m of node.getChildMeshes()) {
        const matrix = m.computeWorldMatrix();
        const vertices = m.getVerticesData(VertexBuffer.PositionKind)!;
        for (let k = 0; k < vertices.length; k += 3) {
          V.TransformCoordinatesFromFloatsToRef(
            vertices[k],
            vertices[k + 1],
            vertices[k + 2],
            matrix,
            v,
          );
          v.subtractInPlace(center);
          v.rotateByQuaternionToRef(turn, v);
          bottom = Math.min(bottom, v.y);
        }
      }
      const end = new V(
        side * (1.04 + ((i * 1.387) % 2.49)),
        floorY - bottom + 0.025,
        id === 4 && threshold === 0.75 ? -0.57 : -1.92 + ((i * 1.017) % 3.18),
      );
      pivot.rotationQuaternion = base.clone();
      const chips = Array.from(
        { length: id === 3 ? 3 : id === 2 ? 4 : 6 },
        (_, j) =>
          shape(
            detached,
            id === 2 || id === 4 ? "spike" : "rock",
            j % 2 ? glow : rim,
            0,
            0,
            0,
            0.11,
            0.15,
            0.11,
          ),
      );
      return (at: number | undefined, t: number) => {
        if (at === undefined) {
          if (node.parent !== host) {
            node.parent = host;
            node.position.setAll(0);
          }
          shadow(0, 0, 0, 0, 0);
          chips.forEach((m) => m.setEnabled(false));
          return;
        }
        if (node.parent !== pivot) {
          node.parent = pivot;
          node.position.copyFrom(offset).negateInPlace();
        }
        const age = Math.max(0, (t - at) / 1000);
        const lift = id === 1 ? 3.8 : id === 2 ? 4.6 : 2.5;
        const flight =
          (lift +
            Math.sqrt(lift * lift + 44 * Math.max(0.01, start.y - end.y))) /
          22;
        const f = Math.min(1, age / flight),
          land = Math.max(0, age - flight);
        V.LerpToRef(start, end, f, pivot.position);
        pivot.position.y =
          Math.max(end.y, start.y + lift * age - 11 * age * age) +
          0.18 * Math.abs(Math.sin(land * 16)) * Math.exp(-6 * land);
        Quaternion.SlerpToRef(base, turn, f, pivot.rotationQuaternion!);
        shadow(
          pivot.position.x,
          pivot.position.z,
          Math.min(1.54, size * 0.46),
          Math.min(0.8, size * 0.31),
          (id === 2 || id === 3 ? 0.37 : 0.56) /
            (1 + 2 * (pivot.position.y - end.y)),
        );
        chips.forEach((m, j) => {
          const a = j * 2.4 + i * 1.14 + (id === 3 ? age * 5 : 0);
          const air = Math.min(1, age);
          const spread = air * (2 + j * 0.36) * (id === 3 ? 1 - air : 1);
          const rising = id === 3 || id === 4;
          const fade = rising
            ? Math.max(0, 1 - age)
            : id === 2
              ? Math.max(0.35, 1 - age * 0.48)
              : 1;
          m.setEnabled(fade > 0);
          m.position.set(
            start.x + Math.cos(a) * spread,
            Math.max(
              floorY + 0.08,
              start.y +
                (rising
                  ? age * (2 + j * 0.4)
                  : age * (2 + j * 0.7) - 12 * age * age),
            ),
            start.z + Math.sin(a) * spread * 0.63,
          );
          m.rotation.set(air * 6, a + air * 4, air * 9);
          if (id === 4) m.rotation.z += Math.sin(age * 12) * 0.6;
          m.scaling.set(
            0.1 * fade,
            (id === 2 ? 0.42 : id === 4 ? 0.29 : 0.15) * fade,
            0.1 * fade,
          );
        });
      };
    });
    return (b?: Battle, t = 0) => {
      const hits = new Map<number, number | undefined>();
      for (const h of [0.75, 0.5, 0.25])
        hits.set(h, b?.damage.find((d) => d.hp <= b.max * h)?.at);
      falls.forEach((fn, i) => fn(hits.get(tags[i].threshold), t));
    };
  }
  return { plate, build, detached };
}
