import { describe, expect, it } from 'vitest';
import { generateSolid } from '../core/geometry';
import { unfold } from '../core/unfolding';
import { foldedFaces } from './folding';

describe('plegado mediante bisagras', () => {
  it.each(['tetrahedron', 'cube', 'octahedron', 'dodecahedron', 'icosahedron'])(
    'respeta las longitudes y junta todos los vértices de %s',
    (id) => {
      const mesh = generateSolid(id, { size: 10 });
      const net = unfold(mesh);
      expect(net.valid && net.connected).toBe(true);
      const flat = foldedFaces(mesh, net, 0);
      const halfway = foldedFaces(mesh, net, 0.42);
      const closed = foldedFaces(mesh, net, 1);
      const joined = new Map<number, [string, number]>();
      for (const face of net.faces) {
        const flatVertices = flat.get(face.id)!;
        const midwayVertices = halfway.get(face.id)!;
        const closedVertices = closed.get(face.id)!;
        face.vertexIds.forEach((id, index) => {
          const next = (index + 1) % face.vertexIds.length;
          expect(flatVertices[index]!.z).toBeCloseTo(0);
          expect(midwayVertices[index]!.distanceTo(midwayVertices[next]!)).toBeCloseTo(flatVertices[index]!.distanceTo(flatVertices[next]!), 6);
          const origin = joined.get(id);
          if (origin) {
            const [faceId, faceIndex] = origin;
            expect(closedVertices[index]!.distanceTo(closed.get(faceId)![faceIndex]!)).toBeCloseTo(0, 6);
          } else {
            joined.set(id, [face.id, index]);
          }
        });
      }
    },
  );
});
