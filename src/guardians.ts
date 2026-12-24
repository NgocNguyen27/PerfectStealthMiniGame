import { celestial } from "./dragon";
import { nimbus } from "./nimbus";
import { cloudPhase } from "./cloud";
import { eventBoss } from "./battle";
import { mergePieces } from "./merge";
import { plating } from "./plates";
import { TransformNode as Node } from "@babylonjs/core/Meshes/transformNode";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Battle } from "./battle";
import { lean, floorY } from "./fracture";
export type Shape = (
  parent: Node,
  kind: string,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  angle?: number,
) => Mesh;
export function guardians(shape: Shape, canvas: HTMLCanvasElement, rig: Node) {
  const actors = new Map<number, ReturnType<typeof make>>();
  function make(id: number) {
    const root = new Node("guardian-" + id);
    root.parent = rig;
    const frost = id === 2,
      voided = id === 3,
      dragon = id === 4,
      sky = id === eventBoss,
      lava = id === 1;
    const [dark, armor, rim, glow] = [
      ["291b24", "643337", "c74a21", "+ff8c17"],
      ["153552", "3682ad", "b7eeff", "+53faff"],
      ["271435", "542879", "bf64fb", "+ff46ee"],
      ["143449", "267e85", "ecaa42", "+ffe980"],
      ["0a2255", "147fd9", "eab459", "+55edff"],
    ][id - 1];
    const white = "+fff8cf";
    const parts: Node[] = [];
    function part(x: number, y: number, z: number) {
      const n = new Node("assembly");
      n.parent = root;
      n.position.set(x, y, z);
      parts.push(n);
      return n;
    }
    function shard(
      p: Node,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      r: number,
      c = rim,
    ) {
      shape(p, "spike", c, x, y, z, w, h, w, r);
      shape(
        p,
        "spike",
        armor,
        x + Math.sin(r) * h * 0.66,
        y - Math.cos(r) * h * 0.66,
        z,
        w,
        h * 0.32,
        w,
        r + Math.PI,
      );
    }
    const body = part(0, 0, 0);
    const head = part(0, voided ? 1.35 : 1.16, -0.5);
    const limbs: Node[] = [];
    const { plate, build, detached } = plating(root, shape, id, glow, rim);
    const animateDragon = dragon
      ? celestial(shape, part, plate, body, head, limbs)
      : undefined;
    const animateSky = sky ? nimbus(shape, part, plate, body, head) : undefined;
    if (!dragon && !sky) {
      if (voided) {
        for (let j = 0; j < 24; j++) {
          const a = j * 0.39;
          const n = part(
            Math.sin(a) * 1.85,
            1.1 - j * 0.102,
            Math.cos(a) * 1.05 - 0.12,
          );
          const r = 1.31 - j * 0.031;
          shape(n, "rock", j % 3 === 0 ? armor : dark, 0, 0, 0, r, r, r);
          shape(
            n,
            "rock",
            glow,
            0,
            0.02,
            -0.46 * r,
            0.42 * r,
            0.18 * r,
            0.16 * r,
          );
          // A split iris rides on each large vertebra.
          if (j < 16) {
            shape(
              n,
              "rock",
              dark,
              0,
              0.02,
              -0.54 * r,
              0.125 * r,
              0.19 * r,
              0.06 * r,
            );
            shape(
              n,
              "rock",
              white,
              -0.076 * r,
              0.05 * r,
              -0.54 * r,
              0.044 * r,
              0.061 * r,
              0.05 * r,
            );
          }
          const carapace = plate(
            n,
            j >= 16 ? 0.75 : j >= 8 ? 0.5 : 0.25,
            j % 2 ? -1 : 1,
          );
          shape(
            carapace,
            "rock",
            j % 2 ? armor : rim,
            0,
            r * 0.28,
            -r * 0.22,
            r * 0.93,
            r * 0.42,
            r * 0.62,
            0.26,
          );
          shard(carapace, 0, 0.61 * r, 0.09, 0.38 * r, 0.66 * r, 0.28);
        }
      } else {
        shape(body, "rock", dark, 0, 0, 0, lava ? 3.18 : 2.18, 2.68, 1.83);
        for (let j = 0; j < 4; j++)
          for (const s of [-1, 1]) {
            const shell = plate(body, 0.25, s);
            const y = 0.65 - j * 0.43,
              w = 1.46 - j * 0.12;
            shape(
              shell,
              "rock",
              j % 2 ? armor : rim,
              s * w * 0.49,
              y,
              -0.66,
              w,
              0.72,
              0.8,
              0.36 * s,
            );
            shape(
              shell,
              "box",
              glow,
              s * w * 0.46,
              y - 0.12,
              -1.03,
              w * 0.8,
              0.06,
              0.06,
              0.36 * s,
            );
          }
        for (const [j, c] of [dark, rim, dark, glow, white].entries())
          shape(
            body,
            "box",
            c,
            0,
            0,
            -1.02 - j * 0.067,
            1.08 - j * 0.2,
            1.08 - j * 0.2,
            0.15,
            0.785,
          );
      }
      shape(head, "rock", dark, 0, 0, 0, 1.82, 1.48, 1.59);
      if (voided) {
        shape(head, "rock", rim, 0, -0.31, -1.02, 1.17, 0.52, 1.35);
        shape(head, "rock", dark, 0, -0.53, -0.96, 1.08, 0.42, 1.18);
      }
      for (const s of [-1, 1]) {
        shape(
          head,
          "rock",
          armor,
          0.56 * s,
          0.15,
          -0.32,
          0.98,
          1.08,
          1.16,
          -s * 0.42,
        );
        shape(
          head,
          "rock",
          rim,
          0.44 * s,
          0.33,
          -0.75,
          1.02,
          0.27,
          0.35,
          0.4 * s,
        );
        shape(
          head,
          "rock",
          glow,
          0.39 * s,
          0.1,
          -0.86,
          0.63,
          0.2,
          0.16,
          0.4 * s,
        );
        shape(
          head,
          "rock",
          white,
          0.36 * s,
          0.11,
          -0.94,
          0.29,
          0.115,
          0.1,
          0.4 * s,
        );
        shard(head, 0.91 * s, 0.76, 0.02, 0.56, 1.45, -s * 0.54);
        if (lava || frost) {
          const arm = part(s * 1.76, 0.63, 0);
          limbs.push(arm);
          if (lava) {
            const spikes = plate(arm, 0.75, s);
            const fist = plate(arm, 0.5, s);
            shape(arm, "rock", glow, 0, 0, 0, 1.72, 1.59, 1.58);
            shape(arm, "rock", dark, 0, 0.26, 0, 1.96, 1.39, 1.85);
            shape(arm, "rock", armor, 0, -0.35, 0, 1.86, 0.84, 1.72);
            for (let j = 0; j < 3; j++)
              shard(
                spikes,
                s * (j * 0.43 - 0.2),
                0.96 - j * 0.16,
                0.08,
                0.58,
                1.37,
                -s * (0.22 + j * 0.35),
              );
            // Branching lava seams along the volcanic shell.
            for (const [x, y, z, w, angle] of [
              [-0.38, 0.61, -0.71, 0.48, -0.67],
              [-0.3, 0.31, -0.91, 0.38, 0.56],
              [-0.04, 0.15, -0.95, 0.41, -0.24],
              [0.22, 0.25, -0.89, 0.41, 0.77],
              [0.48, 0.26, -0.78, 0.35, -0.7],
              [0.08, -0.02, -0.92, 0.32, -1.06],
              [0.42, -0.94, -1.32, 0.55, -0.54],
              [0.16, -1.03, -1.33, 0.28, 0.94],
            ]) {
              const host = y < -0.7 ? fist : arm;
              shape(
                host,
                "box",
                "+f54812",
                s * x,
                y,
                z,
                w,
                0.095,
                0.064,
                s * angle,
              );
              shape(
                host,
                "box",
                "+ffdb48",
                s * x,
                y,
                z - 0.036,
                w,
                0.028,
                0.03,
                s * angle,
              );
            }
            shape(fist, "rock", dark, s * 0.34, -1.34, -0.52, 1.66, 1.8, 1.68);
            for (let j = 0; j < 3; j++) {
              shape(
                fist,
                "rock",
                rim,
                s * (j * 0.4 - 0.04),
                -1.82,
                -1.44,
                0.34,
                0.31,
                0.18,
              );
              shape(
                fist,
                "spike",
                dark,
                s * (j * 0.4 - 0.04),
                -2.07,
                -1.27,
                0.33,
                0.47,
                0.39,
                Math.PI,
              );
              shape(
                fist,
                "box",
                armor,
                s * (j * 0.4 - 0.04),
                -1.68,
                -1.14,
                0.36,
                0.87,
                0.57,
                0.12 * s,
              );
              shape(
                fist,
                "box",
                glow,
                s * (j * 0.4 - 0.04),
                -1.45,
                -1.44,
                0.29,
                0.09,
                0.05,
              );
            }
          } else {
            for (let j = 0; j < 5; j++) {
              const a = 0.18 + j * 0.52;
              shard(
                plate(arm, j % 2 ? 0.5 : 0.75, s),
                s * Math.sin(a) * 1.14,
                Math.cos(a) * 1.14,
                0,
                0.64,
                2.12,
                -s * a,
                j % 2 ? glow : rim,
              );
            }
            shape(arm, "rock", armor, 0, 0, -0.42, 1.68, 1.62, 1.2);
            shape(arm, "box", dark, 0, 0, -1, 0.95, 0.95, 0.15, 0.785);
            shape(arm, "box", glow, 0, 0, -1.12, 0.61, 0.61, 0.15, 0.785);
            // Ice rosette over the existing shoulder crystal.
            for (let k = 0; k < 6; k++) {
              const a = (k * Math.PI) / 3;
              shape(
                arm,
                "spike",
                rim,
                0.38 * Math.sin(a),
                0.38 * Math.cos(a),
                -1.19,
                0.2,
                0.57,
                0.13,
                -a,
              );
            }
            shape(arm, "box", armor, 0, 0, -1.26, 0.34, 0.34, 0.08, 0.785);
            shape(arm, "box", white, 0, 0, -1.32, 0.21, 0.21, 0.05, 0.785);
            shard(plate(arm, 0.5, s), 0, -1.5, -0.4, 0.99, 1.57, Math.PI);
          }
        } else {
          for (let j = 0; j < 3; j++)
            shard(
              head,
              s * (0.96 + j * 0.14),
              0.14 - j * 0.33,
              0.03,
              0.43,
              1.36,
              -s * (1.1 + j * 0.34),
            );
          shape(
            head,
            "spike",
            white,
            0.37 * s,
            -0.65,
            -1.41,
            0.22,
            0.58,
            0.22,
            Math.PI,
          );
          shape(head, "rock", dark, 0.24 * s, -0.25, -1.64, 0.22, 0.14, 0.12);
        }
      }
      for (const s of [-1, 1]) {
        if (voided) {
          shape(
            head,
            "spike",
            white,
            0.23 * s,
            -0.65,
            -1.54,
            0.11,
            0.29,
            0.1,
            Math.PI,
          );
          for (let j = 0; j < 3; j++)
            shape(
              head,
              "rock",
              glow,
              s * (0.87 + j * 0.18),
              0.23 - j * 0.32,
              -0.65,
              0.23,
              0.13,
              0.14,
              0.5 * s,
            );
        } else {
          shape(
            head,
            "rock",
            armor,
            s * 0.29,
            -0.3,
            -0.69,
            0.46,
            0.6,
            0.44,
            -0.23 * s,
          );
          shape(
            head,
            "spike",
            frost ? rim : glow,
            s * 0.4,
            -0.44,
            -0.92,
            0.16,
            frost ? 0.78 : 0.36,
            0.15,
            Math.PI - 0.24 * s,
          );
        }
        shape(
          head,
          "box",
          dark,
          s * 0.46,
          0.09,
          -0.972,
          0.05,
          0.175,
          0.05,
          -0.14 * s,
        );
      }
      shape(head, "box", dark, 0, 0.44, -0.87, 0.35, 0.35, 0.12, 0.785);
      shape(head, "box", glow, 0, 0.44, -0.95, 0.23, 0.23, 0.11, 0.785);
      shape(head, "box", white, 0, 0.44, -1.03, 0.1, 0.1, 0.05, 0.785);
      shard(head, 0, 0.72, -0.59, 0.48, 1.04, 0, glow);
    }
    const drop = build();
    for (const node of [root, ...root.getChildTransformNodes()])
      mergePieces(node);
    const rest = parts.map((n) => n.position.clone());
    const skins = new Map<StandardMaterial, Color3>();
    for (const m of root.getChildMeshes()) {
      const old = m.material as StandardMaterial;
      if (!skins.has(old)) skins.set(old, old.emissiveColor.clone());
    }
    const portal = shape(root, "ring", glow, 0, 0, -0.1, 5.74, 5.74, 5.74);
    portal.rotation.x = Math.PI / 2;
    const timer = shape(root, "ring", white, 0, 0, -1.5, 5, 5, 5);
    timer.rotation.x = Math.PI / 2;
    const veil = shape(
      root,
      "rock",
      frost || sky ? "+73dfff" : dragon ? "+ffd457" : "+6e23cc",
      0,
      0,
      0,
      6.1,
      5.7,
      4.6,
    );
    const glass = (veil.material as StandardMaterial).clone("barrier")!;
    glass.alpha = frost ? 0.16 : dragon ? 0.24 : 0.46;
    veil.material = glass;
    const traces = voided
      ? parts.slice(1).map((_, i) => {
          const size = i === 0 ? 1.65 : 1.31 - (i - 1) * 0.031;
          const trace = shape(
            root,
            "ring",
            "+f1a2ff",
            0,
            0,
            0,
            size,
            size,
            size,
          );
          trace.rotation.x = Math.PI / 2;
          return trace;
        })
      : [];
    const red = new Color3(1, 0.035, 0.015);
    return {
      root,
      detached,
      clear: () => {
        drop();
        for (const [mat, color] of skins) mat.emissiveColor.copyFrom(color);
      },
      move(
        b: Battle,
        t: number,
        clock: number,
        after: number,
        flash: number,
        recoil: number,
      ) {
        const left = b.blocked(t);
        const still = canvas.parentElement!.classList.contains("reduced");
        drop(b, t + after);
        let retreat = 0;
        if (sky) {
          if (root.isEnabled() !== !left) root.setEnabled(!left);
          if (left) return;
          const phase = cloudPhase(b, t + after);
          if (phase && !canvas.closest(".reduced")) retreat = phase.depth;
          // Follow the tilted camera away from the viewer, with a little lift.
          root.position.z = 3.8 * retreat;
          root.scaling.setAll(1 - 0.28 * retreat);
        }
        veil.setEnabled(!!left || b.armor > 0);
        portal.setEnabled(!!left || b.armor > 0);
        traces.forEach((ring, i) => {
          ring.setEnabled(!!left);
          if (left) {
            ring.position.copyFrom(rest[i + 1]);
            ring.position.x += 0.26 * Math.sin(clock * 2 + (i + 1) * 0.32);
            ring.position.y += 0.11 * Math.sin(clock * 3 + (i + 1) * 0.46);
          }
        });
        timer.setEnabled(!!left);
        timer.scaling.setAll((5.8 * left) / (dragon ? 1250 : 1850));
        root.rotation.x = lean + recoil + flash * 0.09;
        // Magma leans into its pulse. Frost braces as its armor forms.
        const spell =
          (lava || frost) && !still && b.hp
            ? b.skills.find((p) => t >= p.at - 550 && t < p.at + 600)
            : undefined;
        const windup = spell
          ? Math.sin((Math.PI * (t - spell.at + 550)) / 1150) ** 2
          : 0;
        if (lava) root.rotation.x -= 0.18 * windup;
        root.position.y = 0.11 + 0.09 * Math.sin(clock * 2.4) - 1.62 * retreat;
        for (const [mat, color] of skins)
          Color3.LerpToRef(color, red, flash * 0.34, mat.emissiveColor);
        parts.forEach((n, j) => {
          const pos = rest[j];
          n.position.copyFrom(pos);
          n.rotation.setAll(0);
          if (voided) {
            n.position.x += 0.26 * Math.sin(clock * 2 + j * 0.32);
            n.position.y += 0.11 * Math.sin(clock * 3 + j * 0.46);
          }
          if (n === head) n.rotation.y = 0.15 * Math.sin(clock * 1.85);
          if (lava && n === head) n.rotation.x += windup * 0.22;
          if (limbs.includes(n)) {
            if (lava) n.position.y += windup * 0.65;
            if (frost) {
              n.position.x *= 1 - windup * 0.23;
              n.position.z -= windup * 0.62;
            }
            n.position.y += 0.13 * Math.sin(clock * 2 + j);
            n.rotation.z =
              Math.sign(pos.x) * Math.sin(clock * 3) * (dragon ? 0.22 : 0.09);
          }

          if (voided) {
            const phase = b.skills.find(
              (p) => p.skill === "void" && t >= p.at - 135 && t < p.at + 1850,
            );
            const age = phase ? t - phase.at : -1000;
            const collapse = phase
              ? Math.max(
                  0,
                  Math.min(
                    1,
                    (age + 135 - j * 6) / 370,
                    (1850 - age - j * 6) / 370,
                  ),
                )
              : 0;
            const k = 1 - collapse * collapse * (3 - 2 * collapse);
            n.scaling.setAll(Math.max(0.001, k));
            n.position.x *= k;
            n.position.y *= k;
            n.position.z = n.position.z * k + collapse * 1.72;
            n.rotation.y += collapse * 4.7;
            const visible = k > 0.015;
            if (n.isEnabled() !== visible) n.setEnabled(visible);
          }
          if (!b.hp) {
            const a = Math.max(0, after / 1000 - j * 0.009);
            const f = Math.min(1, a * 1.68);
            n.position.x += f * (j === 1 ? -0.8 : pos.x * 0.52);
            n.position.z -= f * (j === 1 ? 1.66 : 0.62 * Math.cos(j * 3));
            n.position.y = Math.max(
              floorY + 0.57 - n.position.z * 0.3,
              pos.y + 1.8 * a - 12 * a * a,
            );
            n.rotation.z += f * (j % 2 ? 1 : -1) * 1.13;
            n.rotation.x -= f * 0.47;
          }
        });
        animateDragon?.(clock);
        animateSky?.(clock, after, retreat);
      },
    };
  }
  let current: ReturnType<typeof make> | undefined;
  let currentId = 0;
  return (
    b: Battle,
    t: number,
    clock: number,
    after: number,
    flash: number,
    recoil: number,
  ) => {
    if (currentId !== b.boss) {
      currentId = b.boss;
      current?.clear();
      current?.detached.setEnabled(false);
      current?.root.setEnabled(false);
      // Restore shared materials before capturing the next model's base colors.
      if (b.boss && !actors.has(b.boss)) actors.set(b.boss, make(b.boss));
      const next = actors.get(b.boss);
      next?.root.setEnabled(true);
      next?.detached.setEnabled(true);
      current = next;
    }
    current?.move(b, t, clock, after, flash, recoil);
  };
}
