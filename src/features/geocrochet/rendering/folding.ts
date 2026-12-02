import { Box3, Matrix4, Vector3 } from 'three';
import type { Mesh } from '../core/geometry';
import type { Unfolding } from '../core/unfolding';

/** A hinge acts in flat coordinates, then inherits the complete parent pose. */
export function foldedFaces(mesh: Mesh, net: Unfolding, progress: number) {
  const flatFaces = new Map(net.faces.map(face => [face.id, face]));
  const sourceFaces = new Map(mesh.faces.map(face => [face.id, face]));
  const edges = new Map(mesh.edges.map(edge => [edge.id, edge]));
  const matrices = new Map<string, Matrix4>();
  const completed = new Set(net.hinges.map(hinge => hinge.child));
  for (const face of net.faces) {
    if (!completed.has(face.id)) matrices.set(face.id, new Matrix4());
  }
  const byParent = new Map<string, typeof net.hinges>();
  for (const hinge of net.hinges) {
    const children = byParent.get(hinge.parent) ?? [];
    children.push(hinge);
    byParent.set(hinge.parent, children);
  }
  for (const [parent, parentTransform] of matrices) {
    for (const hinge of byParent.get(parent) ?? []) {
      const edge = edges.get(hinge.edgeId);
      const flat = flatFaces.get(parent);
      const parentFace = sourceFaces.get(parent);
      const childFace = sourceFaces.get(hinge.child);
      if (!edge || !flat || !parentFace || !childFace) continue;
      const [a, b] = edge.vertices;
      const flatA = flat.points[flat.vertexIds.indexOf(a)]!;
      const flatB = flat.points[flat.vertexIds.indexOf(b)]!;
      if (!flatA || !flatB) continue;
      const point = new Vector3(...flatA, 0);
      const direction = new Vector3(...flatB, 0).sub(point).normalize();
      const sourceDirection = new Vector3(...mesh.vertices[b]!).sub(new Vector3(...mesh.vertices[a]!)).normalize();
      const fromNormal = new Vector3(...parentFace.normal);
      const toNormal = new Vector3(...childFace.normal);
      const angle = Math.atan2(
        sourceDirection.dot(new Vector3().crossVectors(fromNormal, toNormal)),
        fromNormal.dot(toNormal),
      );
      const rotateAboutEdge = new Matrix4().makeTranslation(point)
        .multiply(new Matrix4().makeRotationAxis(direction, angle * progress))
        .multiply(new Matrix4().makeTranslation(point.clone().negate()));
      matrices.set(hinge.child, parentTransform.clone().multiply(rotateAboutEdge));
    }
  }
  const bounds = new Box3();
  const positions = new Map(net.faces.map(face => {
    const transform = matrices.get(face.id);
    const points = face.points.map(point => {
      const position = new Vector3(...point, 0);
      if (transform) position.applyMatrix4(transform);
      bounds.expandByPoint(position);
      return position;
    });
    return [face.id, points] as const;
  }));
  const center = bounds.getCenter(new Vector3());
  for (const points of positions.values()) {
    for (const position of points) position.sub(center);
  }
  return positions;
}
