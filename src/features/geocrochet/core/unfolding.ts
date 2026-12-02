import { cross, dot, minus, unit, type Edge, type Face, type Mesh, type Vec2, type Vec3 } from './geometry';

export interface NetFace { id: string; points: Vec2[]; vertexIds: number[]; label?: string }
export interface Hinge { edgeId: string; parent: string; child: string }
export interface Unfolding {
  faces: NetFace[];
  hinges: Hinge[];
  valid: boolean;
  connected: boolean;
  bounds: [number, number, number, number];
  message?: string;
}
export interface UnfoldOptions { root?: string; variant?: number; seed?: number; individual?: boolean; budget?: number }

const sub2 = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const dot2 = (a: Vec2, b: Vec2) => a[0] * b[0] + a[1] * b[1];

export function boundsOf(points: Vec2[]): Unfolding['bounds'] {
  if (!points.length) return [0,0,0,0];
  return points.reduce<Unfolding['bounds']>(([x1,y1,x2,y2], [x,y]) => [Math.min(x1,x),Math.min(y1,y),Math.max(x2,x),Math.max(y2,y)], [...points[0]!, ...points[0]!]);
}

// Separating axis theorem for convex polygons. Shared boundary contact never counts as overlap.
export function overlaps(a: Vec2[], b: Vec2[], epsilon = 1e-8): boolean {
  const [ax1,ay1,ax2,ay2] = boundsOf(a);
  const [bx1,by1,bx2,by2] = boundsOf(b);
  if (Math.min(ax2,bx2) - Math.max(ax1,bx1) <= epsilon || Math.min(ay2,by2) - Math.max(ay1,by1) <= epsilon) return false;
  for (const polygon of [a,b]) {
    for (let i = 0; i < polygon.length; i++) {
      const [x,y] = sub2(polygon[(i + 1) % polygon.length]!, polygon[i]!);
      const length = Math.hypot(x,y);
      const axis: Vec2 = [-y / length, x / length];
      const p = a.map(vertex => dot2(axis,vertex));
      const q = b.map(vertex => dot2(axis,vertex));
      if (Math.min(Math.max(...p),Math.max(...q)) - Math.max(Math.min(...p),Math.min(...q)) <= epsilon) return false;
    }
  }
  return true;
}

function project(mesh: Mesh, face: Face, from: number, to: number, a: Vec2, b: Vec2): NetFace {
  const origin = mesh.vertices[from]!;
  const u = unit(minus(mesh.vertices[to]!, origin));
  const v = cross(face.normal, u);
  const planar = sub2(b,a);
  const length = Math.hypot(...planar);
  const c = planar[0] / length;
  const s = planar[1] / length;
  return {
    id: face.id,
    vertexIds: face.vertices,
    points: face.vertices.map(index => {
      if (index === from) return a;
      if (index === to) return b;
      const relative = minus(mesh.vertices[index]!,origin);
      const x = dot(relative,u);
      const y = dot(relative,v);
      return [a[0] + c * x - s * y, a[1] + s * x + c * y];
    }),
  };
}

function flat(mesh: Mesh, face: Face): NetFace {
  const a = face.vertices[0]!;
  const b = face.vertices[1]!;
  const vector: Vec3 = minus(mesh.vertices[b]!,mesh.vertices[a]!);
  return project(mesh, face, a, b, [0,0], [Math.hypot(...vector),0]);
}

function makeResult(faces: NetFace[], hinges: Hinge[], valid: boolean, connected: boolean, message?: string): Unfolding {
  return { faces, hinges, valid, connected, bounds: boundsOf(faces.flatMap(face => face.points)), message };
}

function individual(faces: NetFace[], gap: number, message?: string): Unfolding {
  let x = 0, y = 0, rowHeight = 0;
  const totalArea = faces.reduce((sum, face) => {
    const [x1,y1,x2,y2] = boundsOf(face.points);
    return sum + (x2 - x1 + gap) * (y2 - y1 + gap);
  },0);
  const width = Math.sqrt(totalArea) * 1.5;
  const pieces = faces.map(face => {
    const [x1,y1,x2,y2] = boundsOf(face.points);
    if (x && x + x2 - x1 > width) {
      x = 0;
      y += rowHeight + gap;
      rowHeight = 0;
    }
    const points = face.points.map(([px,py]): Vec2 => [px - x1 + x,py - y1 + y]);
    x += x2 - x1 + gap;
    rowHeight = Math.max(rowHeight, y2 - y1);
    return { ...face, points };
  });
  return makeResult(pieces, [], true, false, message);
}

export function faceOutline(mesh: Mesh, face: Face): Vec2[] {
  return flat(mesh, face).points;
}

function circle(radius: number, phase = 0) {
  return Array.from({ length: 96 }, (_, i): Vec2 => {
    const theta = 2 * Math.PI * i / 96 + phase;
    return [radius * Math.cos(theta), radius * Math.sin(theta)];
  });
}

function analytic(mesh: Mesh): Unfolding {
  if (!mesh.curved) throw new Error('Se necesita una superficie de revolución.');
  const { kind, radius: base, topRadius: top, height } = mesh.curved;
  if (kind === 'sphere') return makeResult([], [], false, false, 'La esfera tiene curvatura positiva y no admite un desarrollo isométrico. Consulta el patrón continuo por rondas.');
  let lateral: Vec2[];
  let label: string;
  const circumference = 2 * Math.PI * base;
  if (kind === 'cylinder') {
    lateral = [[0,0],[circumference,0],[circumference,height],[0,height]];
    label = 'Manto · ancho 2πr, alto h';
  } else {
    const slant = Math.hypot(height, base - top);
    const outer = slant * base / (base - top);
    const inner = slant * top / (base - top);
    const angular = circumference / outer;
    const arc = (r: number) => Array.from({ length: 97 }, (_, i): Vec2 => {
      const theta = angular * (i / 96 - 0.5);
      return [r * Math.cos(theta), r * Math.sin(theta)];
    });
    lateral = [...arc(outer), ...(inner > 0 ? arc(inner).reverse() : [[0,0] as Vec2])];
    label = inner > 0 ? 'Manto · sector anular' : 'Manto · sector circular';
  }
  const faces: NetFace[] = [
    { id: 'lateral', label, points: lateral, vertexIds: [] },
    { id: 'base', label: 'Base circular', points: circle(base), vertexIds: [] },
  ];
  if (top) faces.push({ id: 'top', label: 'Tapa circular', points: circle(top), vertexIds: [] });
  return individual(faces, base * 0.17, 'Plantilla geométrica de la superficie ideal. El patrón de crochet utiliza tejido continuo.');
}

function orderedChoices(length: number, seed: number): number[] {
  let state = (seed + 1) >>> 0 || 1;
  const indices = Array.from({ length }, (_, i) => i);
  for (let i = length - 1; i > 0; i--) {
    state = (Math.imul(state,1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [indices[i],indices[j]] = [indices[j]!,indices[i]!];
  }
  return indices;
}

export function unfold(mesh: Mesh, options: UnfoldOptions | number = {}): Unfolding {
  if (mesh.curved) return analytic(mesh);
  const { root, variant, seed: requestedSeed, individual: separate, budget = 3500 } = typeof options === 'number' ? { variant: options } : options;
  const alternative = Math.trunc(variant ?? requestedSeed ?? 0) || 0;
  const gap = Math.max(...mesh.dimensions) * 0.12;
  if (separate) return individual(mesh.faces.map(face => flat(mesh, face)), gap, 'Caras individuales a escala en centímetros.');
  const byId = new Map(mesh.faces.map(face => [face.id, face]));
  const epsilon = Math.max(...mesh.dimensions) * 1e-8;
  const incident = new Map(mesh.faces.map(face => [face.id, [] as Edge[]]));
  mesh.edges.forEach(edge => edge.faces.forEach(id => incident.get(id)?.push(edge)));
  function adjacent(parent: NetFace, edge: Edge): NetFace {
    const ids = edge.vertices;
    const i = parent.vertexIds.indexOf(ids[0]);
    const j = parent.vertexIds.indexOf(ids[1]);
    const childId = edge.faces[+(edge.faces[0] === parent.id)]!;
    const child = byId.get(childId)!;
    return project(mesh, child, ids[0], ids[1], parent.points[i]!, parent.points[j]!);
  }
  let remaining = Math.max(24,budget);
  const attempts = Math.min(18, mesh.faces.length + 4);
  for (let attempt = 0; attempt < attempts && remaining > 0; attempt++) {
    const start = (byId.get(root ?? '') ?? mesh.faces[(Math.abs(alternative) + attempt) % mesh.faces.length]!);
    const placed = new Map<string,NetFace>([[start.id,flat(mesh,start)]]);
    const hinges: Hinge[] = [];
    let roundBudget = Math.ceil(remaining / (attempts - attempt)) + mesh.faces.length;
    const find = (): boolean => {
      if (placed.size === mesh.faces.length) return true;
      if (remaining <= 0 || roundBudget <= 0) return false;
      const candidates: { parent: NetFace; edge: Edge }[] = [];
      for (const parent of placed.values()) {
        for (const edge of incident.get(parent.id) ?? []) {
          if (edge.faces.some(id => !placed.has(id))) candidates.push({ parent, edge });
        }
      }
      const seed = alternative * 2029 + attempt * 313 + placed.size * 17;
      for (const index of orderedChoices(candidates.length,seed)) {
        if (remaining <= 0 || roundBudget <= 0) break;
        remaining--;
        roundBudget--;
        const { parent, edge } = candidates[index]!;
        const child = adjacent(parent,edge);
        if ([...placed.values()].some(face => overlaps(face.points,child.points,epsilon))) continue;
        placed.set(child.id,child);
        hinges.push({ edgeId: edge.id, parent: parent.id, child: child.id });
        if (find()) return true;
        placed.delete(child.id);
        hinges.pop();
      }
      return false;
    };
    if (find()) return makeResult([...placed.values()], hinges, true, true);
  }
  return individual(mesh.faces.map(face => flat(mesh, face)), gap, 'La búsqueda acotada no encontró un desarrollo conectado sin solapamientos. Puedes imprimir las piezas por separado.');
}
