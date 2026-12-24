import {
  Matrix,
  Quaternion,
  Vector3 as V,
} from "@babylonjs/core/Maths/math.vector";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Material } from "@babylonjs/core/Materials/material";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";

// Pieces that share a parent and a material never move apart, so draw them in
// one call. Mesh.MergeMeshes skews the normals of unevenly scaled pieces.
export function mergePieces(parent: TransformNode, keep: Mesh[] = []) {
  const groups = new Map<Material, Mesh[]>();
  for (const node of parent.getChildMeshes(true)) {
    const mesh = node as Mesh;
    if (!mesh.material || keep.includes(mesh) || mesh.getChildren().length)
      continue;
    const group = groups.get(mesh.material);
    if (group) group.push(mesh);
    else groups.set(mesh.material, [mesh]);
  }
  const local = new Matrix(),
    normalMatrix = new Matrix(),
    v = new V();
  for (const [material, meshes] of groups) {
    if (meshes.length < 2) continue;
    const positions: number[] = [],
      normals: number[] = [],
      indices: number[] = [];
    for (const mesh of meshes) {
      const first = positions.length / 3;
      Matrix.ComposeToRef(
        mesh.scaling,
        mesh.rotationQuaternion ?? Quaternion.FromEulerVector(mesh.rotation),
        mesh.position,
        local,
      );
      local.invertToRef(normalMatrix);
      normalMatrix.transposeToRef(normalMatrix);
      const points = mesh.getVerticesData(VertexBuffer.PositionKind)!;
      const directions = mesh.getVerticesData(VertexBuffer.NormalKind)!;
      for (let i = 0; i < points.length; i += 3) {
        V.TransformCoordinatesFromFloatsToRef(
          points[i],
          points[i + 1],
          points[i + 2],
          local,
          v,
        );
        positions.push(v.x, v.y, v.z);
        V.TransformNormalFromFloatsToRef(
          directions[i],
          directions[i + 1],
          directions[i + 2],
          normalMatrix,
          v,
        );
        v.normalize();
        normals.push(v.x, v.y, v.z);
      }
      for (const index of mesh.getIndices()!) indices.push(first + index);
      mesh.dispose();
    }
    const merged = new Mesh("pieces", parent.getScene());
    const data = new VertexData();
    data.positions = positions;
    data.normals = normals;
    data.indices = indices;
    data.applyToMesh(merged);
    merged.material = material;
    merged.parent = parent;
  }
}
