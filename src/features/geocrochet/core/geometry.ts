// World coordinates in centimeters. Mesh indices are zero-based and IDs are stable on regeneration.
export type Vec2 = [number, number];
export type Vec3 = [number, number, number];
export type Point2 = Vec2;
export type Point3 = Vec3;
export interface Segment<T> { start: T; end: T }
export interface Polygon<T> { points: T[] }
export interface Plane { origin: Vec3; normal: Vec3 }
export type Surface = (u: number, v: number) => Vec3;
export type Transform = (point: Vec3) => Vec3;
export interface Face {
  id: string;
  vertices: number[];
  normal: Vec3;
  center: Vec3;
  area: number;
  perimeter: number;
  angles: number[];
  material: string;
}
export interface Edge {
  id: string;
  vertices: [number, number];
  faces: [string, string];
  length: number;
  dihedral: number;
}
export interface Curved {
  kind: 'sphere' | 'cylinder' | 'cone' | 'frustum';
  radius: number;
  topRadius: number;
  height: number;
}
export interface Mesh {
  id: string;
  name: string;
  vertices: Vec3[];
  vertexIds: string[];
  faces: Face[];
  edges: Edge[];
  center: Vec3;
  dimensions: Vec3;
  curved?: Curved;
}
export interface SolidParameters { size?: number; height?: number; sides?: number; depth?: number; topRatio?: number }
export const plus = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const minus = (a: Vec3, b: Vec3): Vec3 => plus(a, times(b, -1));
export const times = (a: Vec3, n: number): Vec3 => [a[0] * n, a[1] * n, a[2] * n];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const magnitude = (a: Vec3) => Math.hypot(...a);
export const unit = (a: Vec3): Vec3 => times(a, 1 / magnitude(a));
export const distance = (a: Vec3, b: Vec3) => magnitude(minus(a, b));
export const mean = (points: Vec3[]): Vec3 => times(points.reduce(plus, [0, 0, 0]), 1 / points.length);
const radiansToDegrees = (value: number) => value * 180 / Math.PI;
const angle = (a: Vec3, b: Vec3) => radiansToDegrees(Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))));
const edgeKey = (a: number, b: number) => a < b ? a + ':' + b : b + ':' + a;
const close = (a: number, b: number) => Math.abs(a - b) <= 1e-7 * Math.max(Math.abs(a), Math.abs(b), 1e-12);
const axes = [0, 1, 2] as const;

export function createMesh(id: string, name: string, vertices: Vec3[], loops: number[][], curved?: Curved): Mesh {
  if (vertices.length < 4 || loops.length < 4 || vertices.some(vertex => vertex.some(x => !Number.isFinite(x)))) {
    throw new Error('La malla necesita al menos cuatro vértices y caras con coordenadas finitas.');
  }
  const center = mean(vertices);
  const dimensions = axes.map(axis => Math.max(...vertices.map(v => v[axis])) - Math.min(...vertices.map(v => v[axis]))) as Vec3;
  const epsilon = Math.max(...dimensions) * 1e-8;
  const usage = new Map<string, { vertices: [number, number]; faces: Face[]; directions: boolean[] }>();
  const incident = vertices.map(() => new Set<string>());
  const faces = loops.map((loop, index): Face => {
    if (loop.length < 3 || new Set(loop).size !== loop.length || loop.some(i => !Number.isInteger(i) || !vertices[i])) {
      throw new Error('Una cara contiene índices inválidos o repetidos.');
    }
    const indices = [...loop];
    const coords = indices.map(i => vertices[i]!);
    const faceCenter = mean(coords);
    const areaVector = coords.reduce((sum, p, i) => plus(sum, cross(minus(p, faceCenter), minus(coords[(i + 1) % coords.length]!, faceCenter))), [0, 0, 0] as Vec3);
    const area = magnitude(areaVector) / 2;
    if (area <= epsilon ** 2) throw new Error('La malla contiene una cara degenerada.');
    let normal = unit(areaVector);
    if (coords.some(p => Math.abs(dot(normal, minus(p, faceCenter))) > epsilon)) throw new Error('La cara debe ser plana.');
    if (dot(normal, minus(faceCenter, center)) < 0) {
      indices.reverse();
      normal = times(normal, -1);
    }
    if (vertices.some(vertex => dot(normal, minus(vertex, faceCenter)) > epsilon)) {
      throw new Error('El motor requiere caras exteriores de un sólido convexo.');
    }
    const angles: number[] = [];
    let perimeter = 0;
    for (let j = 0; j < indices.length; j++) {
      const vertex = vertices[indices[j]!]!;
      const incoming = minus(vertex, vertices[indices[(j + indices.length - 1) % indices.length]!]!);
      const outgoing = minus(vertices[indices[(j + 1) % indices.length]!]!, vertex);
      if (magnitude(outgoing) <= epsilon || dot(cross(incoming, outgoing), normal) <= epsilon ** 2) {
        throw new Error('La cara debe ser un polígono simple y estrictamente convexo.');
      }
      angles.push(angle(times(incoming, -1), outgoing));
      perimeter += magnitude(outgoing);
    }
    if (Math.abs(angles.reduce((sum, value) => sum + value, 0) - (indices.length - 2) * 180) > 1e-5) {
      throw new Error('El contorno de la cara se cruza.');
    }
    const face: Face = { id: 'F' + (index + 1), vertices: indices, normal, center: faceCenter, area, perimeter, angles, material: 'textile' };
    indices.forEach((a, j) => {
      incident[a]!.add(face.id);
      const b = indices[(j + 1) % indices.length]!;
      const key = edgeKey(a, b);
      const record = usage.get(key) ?? { vertices: a < b ? [a, b] : [b, a], faces: [], directions: [] };
      record.faces.push(face);
      record.directions.push(a < b);
      usage.set(key, record);
    });
    return face;
  });
  const orderedEdges = [...usage.values()].sort((a,b) => a.vertices[0] - b.vertices[0] || a.vertices[1] - b.vertices[1]);
  const edges = orderedEdges.map((edge, index): Edge => {
    if (edge.faces.length !== 2 || edge.directions[0] === edge.directions[1]!) {
      throw new Error('Cada arista debe tener dos caras con orientaciones opuestas.');
    }
    const [a, b] = edge.vertices;
    return { id: 'E' + (index + 1), vertices: edge.vertices, faces: [edge.faces[0]!.id, edge.faces[1]!.id], length: distance(vertices[a]!, vertices[b]!), dihedral: 180 - angle(edge.faces[0]!.normal, edge.faces[1]!.normal) };
  });
  if (vertices.length - edges.length + faces.length !== 2 || incident.some(neighbors => neighbors.size < 3)) {
    throw new Error('La superficie debe ser cerrada y tener característica de Euler 2.');
  }
  const adjacency = new Map(faces.map(({id}) => [id, [] as string[]]));
  edges.forEach(({faces: [a,b]}) => {
    adjacency.get(a)?.push(b);
    adjacency.get(b)?.push(a);
  });
  const connected = new Set([faces[0]!.id]);
  for (const current of connected) {
    for (const neighbor of adjacency.get(current) ?? []) connected.add(neighbor);
  }
  if (connected.size !== faces.length) throw new Error('Las caras deben formar una superficie conexa.');
  return { id, name, vertices, vertexIds: vertices.map((_,i) => 'V' + (i + 1)), faces, edges, center, dimensions, curved };
}

type Seed = { vertices: Vec3[]; loops: number[][] };

function ring(n: number, radius: number, y: number, phase = 0): Vec3[] {
  return Array.from({ length: n }, (_, i) => {
    const theta = 2 * Math.PI * i / n + phase;
    return [radius * Math.cos(theta), y, radius * Math.sin(theta)];
  });
}

function ringPrism(n: number, radius: number, height: number, topRadius = radius, phase = 0): Seed {
  const vertices = [...ring(n, radius, -height / 2, phase)];
  const loops = [Array.from({ length: n }, (_, i) => i)];
  if (topRadius === 0) {
    vertices.push([0, height / 2, 0]);
    for (let i = 0; i < n; i++) loops.push([i, (i + 1) % n, n]);
  } else {
    vertices.push(...ring(n, topRadius, height / 2, phase));
    loops.push(Array.from({ length: n }, (_, i) => i + n));
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      loops.push([i, next, next + n, i + n]);
    }
  }
  return { vertices, loops };
}

function box(width: number, height: number, depth: number): Seed {
  const corners: Vec3[] = [[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]];
  return {
    vertices: corners.map(([x,y,z]) => [x * width / 2, y * height / 2, z * depth / 2]),
    loops: [[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]],
  };
}

function icoSeed(): Seed {
  const golden = (1 + Math.sqrt(5)) / 2;
  const vertices: Vec3[] = [];
  for (const a of [-1, 1]) for (const b of [-golden, golden]) {
    vertices.push([0, a, b], [b, 0, a], [a, b, 0]);
  }
  const loops: number[][] = [];
  for (let i = 0; i < vertices.length; i++) for (let j = i + 1; j < vertices.length; j++) for (let k = j + 1; k < vertices.length; k++) {
    if (close(distance(vertices[i]!, vertices[j]!), 2) && close(distance(vertices[i]!, vertices[k]!), 2) && close(distance(vertices[j]!, vertices[k]!), 2)) loops.push([i,j,k]);
  }
  return { vertices, loops };
}

export function sphereSurface(radius: number): Surface {
  return (longitude, latitude) => [
    radius * Math.cos(latitude) * Math.cos(longitude),
    radius * Math.sin(latitude),
    radius * Math.cos(latitude) * Math.sin(longitude),
  ];
}

function sphereSeed(radius: number, segments = 32, parallels = 16): Seed {
  const vertices: Vec3[] = [[0, -radius, 0]];
  const loops: number[][] = [];
  for (let j = 1; j < parallels; j++) {
    const phi = j * Math.PI / parallels;
    vertices.push(...ring(segments, radius * Math.sin(phi), -radius * Math.cos(phi)));
  }
  vertices.push([0, radius, 0]);
  for (let i = 0; i < segments; i++) {
    const next = (i + 1) % segments;
    loops.push([0, 1 + i, 1 + next]);
    for (let j = 1; j < parallels - 1; j++) {
      const offset = 1 + (j - 1) * segments;
      loops.push([offset + i, offset + next, offset + next + segments, offset + i + segments]);
    }
    const last = 1 + (parallels - 2) * segments;
    loops.push([vertices.length - 1, last + next, last + i]);
  }
  return { vertices, loops };
}

const platonic = 'Platónicos';
const prisms = 'Prismas';
const pyramids = 'Pirámides';
const derived = 'Derivados';
const revolution = 'Revolución';
const definitions: [id: string, name: string, category: string][] = [
  ['tetrahedron', 'Tetraedro', platonic], ['cube', 'Cubo', platonic], ['octahedron', 'Octaedro', platonic], ['dodecahedron', 'Dodecaedro', platonic], ['icosahedron', 'Icosaedro', platonic],
  ['triangular-prism', 'Prisma triangular', prisms], ['rectangular-prism', 'Prisma rectangular', prisms], ['pentagonal-prism', 'Prisma pentagonal', prisms], ['hexagonal-prism', 'Prisma hexagonal', prisms], ['prism', 'Prisma regular', prisms],
  ['triangular-pyramid', 'Pirámide triangular', pyramids], ['square-pyramid', 'Pirámide cuadrangular', pyramids], ['pentagonal-pyramid', 'Pirámide pentagonal', pyramids], ['hexagonal-pyramid', 'Pirámide hexagonal', pyramids], ['pyramid', 'Pirámide regular', pyramids],
  ['cuboctahedron', 'Cuboctaedro', derived], ['truncated-icosahedron', 'Icosaedro truncado', derived], ['truncated-cube', 'Cubo truncado', derived], ['truncated-tetrahedron', 'Tetraedro truncado', derived], ['truncated-octahedron', 'Octaedro truncado', derived], ['bipyramid', 'Bipirámide', derived], ['antiprism', 'Antiprisma', derived],
  ['sphere', 'Esfera', revolution], ['cylinder', 'Cilindro', revolution], ['cone', 'Cono', revolution], ['frustum', 'Tronco de cono', revolution],
];
export const catalog = definitions.map(([id, name, category]) => ({ id, name, category }));

function fitEdge(seed: Seed, size: number): Seed {
  const edge = seed.loops[0]!;
  const factor = size / distance(seed.vertices[edge[0]!]!, seed.vertices[edge[1]!]!);
  return { ...seed, vertices: seed.vertices.map(v => times(v, factor)) };
}

function sortAround(indices: number[], vertices: Vec3[], axis: Vec3): number[] {
  const center = mean(indices.map(i => vertices[i]!));
  const normal = unit(axis);
  const u = unit(minus(vertices[indices[0]!]!, center));
  const v = cross(normal, u);
  const theta = (i: number) => Math.atan2(dot(minus(vertices[i]!, center), v), dot(minus(vertices[i]!, center), u));
  return [...indices].sort((a, b) => theta(a) - theta(b));
}

function rectified(mesh: Mesh, fraction: number): Seed {
  const vertices: Vec3[] = [];
  const directed = new Map<string, number>();
  for (const { vertices: [a, b] } of mesh.edges) {
    directed.set(a + ':' + b, vertices.length);
    vertices.push(plus(times(mesh.vertices[a]!, 1 - fraction), times(mesh.vertices[b]!, fraction)));
    if (fraction !== 0.5) vertices.push(plus(times(mesh.vertices[b]!, 1 - fraction), times(mesh.vertices[a]!, fraction)));
    directed.set(b + ':' + a, vertices.length - 1);
  }
  function index(a: number, b: number): number {
    const value = directed.get(a + ':' + b);
    if (value === undefined) throw new Error('Arista no registrada.');
    return value;
  }
  const loops = mesh.faces.map(({ vertices: loop }) => loop.flatMap((a, i) => {
    const b = loop[(i + 1) % loop.length]!;
    return fraction === 0.5 ? [index(a,b)] : [index(a,b), index(b,a)];
  }));
  mesh.vertices.forEach((vertex, i) => {
    const neighbors = mesh.edges.flatMap(({ vertices: [a,b] }) => a === i ? [index(a,b)] : b === i ? [index(b,a)] : []);
    loops.push(sortAround(neighbors, vertices, minus(vertex, mesh.center)));
  });
  return { vertices, loops };
}

function dualSeed(mesh: Mesh): Seed {
  const vertices = mesh.faces.map(face => {
    const support = dot(face.normal, minus(face.center, mesh.center));
    if (support <= 0) throw new Error('La dualidad polar requiere un origen interior.');
    return plus(mesh.center, times(face.normal, 1 / support));
  });
  const loops = mesh.vertices.map((vertex, i) => sortAround(mesh.faces.flatMap((face, index) => face.vertices.includes(i) ? [index] : []), vertices, minus(vertex, mesh.center)));
  return { vertices, loops };
}

export function generateSolid(id: string, parameters: SolidParameters = {}): Mesh {
  const { size = 10, height = size, sides = 5, depth = size * 0.7, topRatio = 0.55 } = parameters;
  if (![size, height, depth].every(value => Number.isFinite(value) && value > 0)) throw new Error('Las medidas deben ser positivas.');
  const definition = catalog.find(item => item.id === id);
  if (!definition) throw new Error('Sólido desconocido.');
  let seed: Seed;
  let curved: Curved | undefined;
  if (id === 'cube') seed = box(size, size, size);
  else if (id === 'rectangular-prism') seed = box(size, height, depth);
  else if (id === 'tetrahedron') seed = ringPrism(3, size / Math.sqrt(3), size * Math.sqrt(2 / 3), 0);
  else if (id === 'octahedron') {
    const a = size / Math.sqrt(2);
    seed = { vertices: [[a,0,0],[0,0,a],[-a,0,0],[0,0,-a],[0,a,0],[0,-a,0]], loops: Array.from({ length: 4 }, (_, i) => [[i,(i + 1) % 4,4],[i,(i + 1) % 4,5]]).flat() };
  } else if (id === 'icosahedron') seed = fitEdge(icoSeed(), size);
  else if (id === 'dodecahedron') seed = fitEdge(dualSeed(generateSolid('icosahedron')), size);
  else if (id === 'cuboctahedron') seed = fitEdge(rectified(generateSolid('cube'), 0.5), size);
  else if (id.startsWith('truncated-')) {
    const base = id.slice('truncated-'.length);
    const fraction = base === 'cube' ? 1 / (2 + Math.sqrt(2)) : 1 / 3;
    seed = fitEdge(rectified(generateSolid(base), fraction), size);
  } else if (definition.category === revolution) {
    const radius = size / 2;
    const kind = id as Curved['kind'];
    if (kind === 'frustum' && !(topRatio > 0 && topRatio < 1)) throw new Error('El radio menor debe estar entre cero y el radio mayor.');
    const topRadius = kind === 'cone' ? 0 : kind === 'frustum' ? topRatio * radius : radius;
    curved = { kind, radius, topRadius, height: kind === 'sphere' ? size : height };
    seed = kind === 'sphere' ? sphereSeed(radius) : ringPrism(48, radius, height, topRadius);
  } else {
    const preset = id.startsWith('triangular-') ? 3 : id.startsWith('square-') ? 4 : id.startsWith('pentagonal-') ? 5 : id.startsWith('hexagonal-') ? 6 : sides;
    if (!Number.isInteger(preset) || preset < 3 || preset > 24) throw new Error('El número de lados debe ser un entero entre 3 y 24.');
    const radius = size / (2 * Math.sin(Math.PI / preset));
    if (id === 'bipyramid') {
      seed = ringPrism(preset, radius, height / 2, 0);
      seed.loops.shift();
      seed.vertices.push([0, -3 * height / 4, 0]);
      for (let i = 0; i < preset; i++) seed.loops.push([i, (i + 1) % preset, preset + 1]);
      seed.vertices = seed.vertices.map(([x,y,z]) => [x,y + height / 4,z]);
    } else if (id === 'antiprism') {
      const vertices = [...ring(preset, radius, -height / 2), ...ring(preset, radius, height / 2, Math.PI / preset)];
      const loops = [Array.from({ length: preset }, (_, i) => i), Array.from({ length: preset }, (_, i) => i + preset)];
      for (let i = 0; i < preset; i++) {
        const next = (i + 1) % preset;
        loops.push([i, next, i + preset], [next, next + preset, i + preset]);
      }
      seed = { vertices, loops };
    } else seed = ringPrism(preset, radius, height, definition.category === pyramids ? 0 : radius, definition.category === pyramids && preset === 4 ? Math.PI / 4 : 0);
  }
  const shifted = mean(seed.vertices);
  // Keep the center of a curved object's axis at the origin, including a cone's asymmetric vertex sample.
  const vertices = curved ? seed.vertices : seed.vertices.map(v => minus(v, shifted));
  const mesh = createMesh(id, definition.name, vertices, seed.loops, curved);
  if (curved) mesh.center = [0, 0, 0];
  return mesh;
}

function revolutionSeed(profile: Vec2[], segments: number): Seed {
  if (!Number.isInteger(segments) || segments < 3 || segments > 64) throw new Error('La revolución requiere entre 3 y 64 segmentos.');
  if (profile.length < 2 || profile.some(([r,y],i) => !Number.isFinite(r) || !Number.isFinite(y) || r < 0 || (i && y <= profile[i - 1]![1]))) {
    throw new Error('El perfil requiere radios no negativos y alturas estrictamente crecientes.');
  }
  const vertices: Vec3[] = [];
  const loops: number[][] = [];
  const rings = profile.map(([radius,y]) => {
    const offset = vertices.length;
    if (!radius) vertices.push([0,y,0]);
    else vertices.push(...ring(segments,radius,y));
    return Array.from({length: radius ? segments : 1}, (_,i) => offset + i);
  });
  if (rings[0]!.length > 1) loops.push(rings[0]!);
  if (rings.at(-1)!.length > 1) loops.push(rings.at(-1)!);
  for (let j = 1; j < rings.length; j++) {
    const lower = rings[j - 1]!, upper = rings[j]!;
    for (let i = 0; i < segments; i++) {
      const next = (i + 1) % segments;
      if (lower.length === 1) loops.push([lower[0]!,upper[next]!,upper[i]!]);
      else if (upper.length === 1) loops.push([lower[i]!,lower[next]!,upper[0]!]);
      else loops.push([lower[i]!,lower[next]!,upper[next]!,upper[i]!]);
    }
  }
  return { vertices,loops };
}

/** Lathe of a convex meridian polyline, using [radial distance, Y coordinate] samples. */
export function revolveProfile(profile: Vec2[], segments = 24): Mesh {
  const { vertices, loops } = revolutionSeed(profile,segments);
  const [radius, low] = profile[0]!;
  const [topRadius, high] = profile.at(-1)!;
  const curved: Curved | undefined = profile.length === 2 && radius >= topRadius && radius > 0
    ? { kind: radius === topRadius ? 'cylinder' : topRadius ? 'frustum' : 'cone', radius, topRadius, height: high - low }
    : undefined;
  const mesh = createMesh('revolved-profile','Sólido de revolución',vertices,loops,curved);
  if (curved) mesh.center = [0,(low + high) / 2,0];
  return mesh;
}

function radialEnvelope(mesh: Mesh): Vec2[] {
  const epsilon = Math.max(...mesh.dimensions) * 1e-8;
  const samples = mesh.vertices.map(point => {
    const [x,y,z] = minus(point,mesh.center);
    const radius = Math.hypot(x,z);
    return [radius < epsilon ? 0 : radius, y] as Vec2;
  }).sort((a,b) => a[1] - b[1]);
  const levels: Vec2[] = [];
  for (const [radius,y] of samples) {
    const last = levels.at(-1);
    if (last && y - last[1] < epsilon) last[0] = Math.max(last[0],radius);
    else levels.push([radius,y]);
  }
  const hull: Vec2[] = [];
  for (const candidate of levels) {
    while (hull.length >= 2) {
      const [r1,y1] = hull.at(-2)!;
      const [r2,y2] = hull.at(-1)!;
      const [r3,y3] = candidate;
      if ((r2-r1)/(y2-y1) - (r3-r2)/(y3-y2) > 1e-8) break;
      hull.pop();
    }
    hull.push(candidate);
  }
  return hull;
}

function expanded(mesh: Mesh, amount: number): Seed {
  if (amount <= 0) throw new Error('La ampliación de caras requiere una distancia positiva.');
  const vertices: Vec3[] = [];
  const ids = new Map<string,number>();
  const loops = mesh.faces.map(face => face.vertices.map(i => {
    const id = vertices.length;
    ids.set(face.id + ':' + i, id);
    vertices.push(plus(mesh.vertices[i]!,times(face.normal,amount)));
    return id;
  }));
  for (const { vertices: [a,b], faces: [f,g] } of mesh.edges) {
    loops.push([ids.get(f + ':' + a)!,ids.get(f + ':' + b)!,ids.get(g + ':' + b)!,ids.get(g + ':' + a)!]);
  }
  mesh.vertices.forEach((vertex,i) => {
    const neighbors = mesh.faces.flatMap(face => face.vertices.includes(i) ? [ids.get(face.id + ':' + i)!] : []);
    loops.push(sortAround(neighbors,vertices,minus(vertex,mesh.center)));
  });
  return { vertices,loops };
}

export type Operator = 'scale' | 'rotate' | 'translate' | 'reflect' | 'extrude' | 'revolve' | 'truncate' | 'dual' | 'rectify' | 'subdivide' | 'cantellate';
export const operators: { id: Operator; name: string; symbol?: string }[] = [
  {id:'scale', name:'Escalado'}, {id:'rotate', name:'Rotación'}, {id:'translate', name:'Traslación'}, {id:'reflect', name:'Reflexión', symbol:'r'},
  {id:'extrude', name:'Extrusión de una cara'}, {id:'revolve', name:'Revolución del perfil envolvente'}, {id:'truncate', name:'Truncamiento',symbol:'t'},
  {id:'dual',name:'Dualidad',symbol:'d'}, {id:'rectify',name:'Rectificación',symbol:'a'}, {id:'subdivide',name:'Subdivisión triangular'},
  {id:'cantellate', name:'Ampliación de caras', symbol:'e'},
];
export type OperatorValue = number | Vec3 | { distance: number; faceId?: string };

export function applyOperator(mesh: Mesh, operator: Operator, value?: OperatorValue): Mesh {
  const number = typeof value === 'number' ? value : undefined;
  const loops = mesh.faces.map(face => face.vertices);
  const label = operators.find(item => item.id === operator);
  let seed: Seed = { vertices: mesh.vertices, loops };
  let curved = mesh.curved;
  let transformedCenter = mesh.center;
  if (value !== undefined && (typeof value === 'number' ? !Number.isFinite(value) : Array.isArray(value) ? value.some(x => !Number.isFinite(x)) : !Number.isFinite(value.distance))) {
    throw new Error('Los parámetros de la operación deben ser finitos.');
  }
  if (operator === 'scale') {
    const factor = number ?? 1.2;
    if (factor <= 0) throw new Error('El factor de escala debe ser positivo.');
    seed.vertices = seed.vertices.map(v => plus(mesh.center, times(minus(v, mesh.center), factor)));
    if (curved) curved = { ...curved, height: curved.height * factor, radius: curved.radius * factor, topRadius: curved.topRadius * factor };
  } else if (operator === 'rotate') {
    const theta = (number ?? 30) * Math.PI / 180;
    const c = Math.cos(theta), s = Math.sin(theta);
    seed.vertices = seed.vertices.map(point => {
      const [x, y, z] = minus(point, mesh.center);
      return plus([x * c - z * s, y, x * s + z * c], mesh.center);
    });
  } else if (operator === 'translate') {
    const offset: Vec3 = Array.isArray(value) ? value : [number ?? 2, 0, 0];
    transformedCenter = plus(mesh.center, offset);
    seed.vertices = seed.vertices.map(v => plus(v, offset));
  } else if (operator === 'reflect') {
    seed.vertices = seed.vertices.map(([x,y,z]) => [2 * mesh.center[0] - x,y,z]);
  } else if (operator === 'revolve') {
    if (!curved) {
      const model = revolveProfile(radialEnvelope(mesh), 24);
      const vertices = model.vertices.map(v => plus(v, mesh.center));
      seed = { vertices, loops: model.faces.map(face => face.vertices) };
      curved = model.curved;
      transformedCenter = plus(mesh.center, model.center);
    }
  } else {
    if (curved) throw new Error('Este operador se aplica a caras planas de poliedros.');
    if (operator === 'dual') {
      seed = dualSeed(mesh);
      // Preserve a comparable physical diameter while applying the polar correspondence.
      const original = Math.max(...mesh.vertices.map(v => distance(v, mesh.center)));
      const next = Math.max(...seed.vertices.map(v => distance(v, mesh.center)));
      seed.vertices = seed.vertices.map(v => plus(mesh.center, times(minus(v, mesh.center), original / next)));
    } else if (operator === 'rectify' || operator === 'truncate') {
      const preferred = mesh.id === 'cube' && mesh.faces.length === 6 && mesh.edges.every(edge => close(edge.length, mesh.edges[0]!.length)) ? 1 / (2 + Math.sqrt(2)) : 1 / 3;
      const fraction = operator === 'rectify' ? 0.5 : number ?? preferred;
      if (operator === 'truncate' && !(fraction > 0 && fraction < 0.5)) throw new Error('El truncamiento requiere una fracción mayor que cero y menor que 0,5.');
      seed = rectified(mesh, fraction);
    } else if (operator === 'subdivide') {
      seed = { vertices: [...mesh.vertices], loops: [] };
      for (const face of mesh.faces) {
        const middle = seed.vertices.length;
        seed.vertices.push(face.center);
        face.vertices.forEach((vertex, i) => seed.loops.push([vertex, face.vertices[(i + 1) % face.vertices.length]!, middle]));
      }
    } else if (operator === 'extrude') {
      const options = value && !Array.isArray(value) && typeof value === 'object' ? value : undefined;
      const face = (options?.faceId ? mesh.faces.find(candidate => candidate.id === options.faceId) : mesh.faces[0]!);
      const extrusion = options?.distance ?? number ?? Math.max(...mesh.dimensions) / 2;
      if (!face || extrusion <= 0) throw new Error('Selecciona una cara y una distancia positiva.');
      const n = face.vertices.length;
      const base = face.vertices.map(i => mesh.vertices[i]!);
      const top = base.map(v => plus(v, times(face.normal, extrusion)));
      seed = { vertices: [...base, ...top], loops: [base.map((_,i) => i), top.map((_,i) => i+n), ...base.map((_,i) => [i,(i+1)%n,(i+1)%n+n,i+n])] };
    } else if (operator === 'cantellate') {
      seed = expanded(mesh, number ?? mesh.edges[0]!.length / Math.sqrt(2));
    } else throw new Error('Operador desconocido.');
  }
  if (seed.loops.length > 4000) throw new Error('La operación supera las 4000 caras admitidas por este taller.');
  const result = createMesh(mesh.id, mesh.name + ' · ' + (label?.name ?? operator), seed.vertices, seed.loops, curved);
  if (curved) result.center = transformedCenter;
  return result;
}

function symmetryCount(mesh: Mesh): number | null {
  if (mesh.vertices.length > 120) return null;
  const positions = mesh.vertices.map(v => minus(v, mesh.center));
  const root = mesh.faces[0]!;
  const x = unit(minus(mesh.vertices[root.vertices[1]!]!, mesh.vertices[root.vertices[0]!]!));
  const y = cross(root.normal, x);
  const sample = positions.map(p => [dot(p,x),dot(p,y),dot(p,root.normal)] as Vec3);
  const tolerance = Math.max(...mesh.dimensions) * 1e-6;
  let count = 0;
  for (const face of mesh.faces) {
    if (face.vertices.length !== root.vertices.length) continue;
    for (let i = 0; i < face.vertices.length; i++) {
      for (const sign of [1,-1]) {
        const a = mesh.vertices[face.vertices[i]!]!;
        const b = mesh.vertices[face.vertices[(i + sign + face.vertices.length) % face.vertices.length]!]!;
        const a0 = mesh.vertices[root.vertices[0]!]!;
        const b0 = mesh.vertices[root.vertices[1]!]!;
        if (!close(distance(a,b),distance(a0,b0))) continue;
        const u = unit(minus(b,a));
        const v = times(cross(face.normal,u),sign);
        const transform = ([px,py,pz]: Vec3) => plus(plus(times(u,px),times(v,py)),times(face.normal,pz));
        if (distance(plus(mesh.center,transform(sample[root.vertices[0]!]!)),a) > tolerance) continue;
        if (sample.every(p => {
          const target = transform(p);
          return positions.some(candidate => distance(target,candidate) <= tolerance);
        })) count++;
      }
    }
  }
  return count;
}

type Equation = [number, number, number, number, number];

function solveTangency(equations: Equation[]): Vec3 | null {
  // Three Cartesian unknowns and one common radius/support offset.
  const rows = equations.map((row): Equation => [...row]);
  for (const col of [0, 1, 2, 3] as const) {
    let pivot: number = col;
    for (let i = col + 1; i < rows.length; i++) {
      if (Math.abs(rows[i]![col]) > Math.abs(rows[pivot]![col])) pivot = i;
    }
    if (Math.abs(rows[pivot]![col]) < 1e-10) return null;
    [rows[col], rows[pivot]] = [rows[pivot]!, rows[col]!];
    const divisor = rows[col][col];
    const row = rows[col];
    for (const j of [0, 1, 2, 3, 4] as const) row[j] /= divisor;
    for (let i = 0; i < rows.length; i++) {
      if (i === col) continue;
      const target = rows[i]!;
      const multiple = target[col];
      for (const j of [0, 1, 2, 3, 4] as const) target[j] -= multiple * row[j];
    }
  }
  if (rows.slice(4).some(row => Math.abs(row[4]) > 1e-7)) return null;
  return [rows[0]![4],rows[1]![4],rows[2]![4]];
}

export function meshMetrics(mesh: Mesh) {
  let volume = 0;
  let moment: Vec3 = [0,0,0];
  for (const face of mesh.faces) {
    const points = face.vertices.map(i => minus(mesh.vertices[i]!, mesh.center));
    const a = points[0]!;
    const rest = points.slice(1);
    for (let i = 1; i < rest.length; i++) {
      const v = dot(a, cross(rest[i - 1]!, rest[i]!)) / 6;
      volume += v;
      moment = plus(moment, times(plus(plus(a, rest[i - 1]!), rest[i]!), v / 4));
    }
  }
  let area = mesh.faces.reduce((total, face) => total + face.area, 0);
  let centroid = plus(mesh.center, times(moment, 1 / volume));
  let inradius: number | null = null;
  let circumradius: number | null = null;
  const extent = Math.max(...mesh.dimensions);
  if (!mesh.curved) {
    const planes = mesh.faces.map(face => ({
      normal: face.normal,
      support: dot(face.normal, times(minus(face.center, mesh.center), 1 / extent)),
    }));
    const inscribed = solveTangency(planes.map(({ normal, support }) => [...normal, 1, support]));
    if (inscribed) inradius = extent * (planes[0]!.support - dot(planes[0]!.normal, inscribed));
    const positions = mesh.vertices.map(vertex => times(minus(vertex, mesh.center), 1 / extent));
    const circumscribed = solveTangency(positions.map(p => [...p, 1, dot(p,p) / 2]));
    if (circumscribed) circumradius = extent * distance(circumscribed, positions[0]!);
  }
  let dimensions = mesh.dimensions;
  if (mesh.curved) {
    const { radius: r, topRadius: t, height: h, kind } = mesh.curved;
    dimensions = [2 * r, h, 2 * r];
    if (kind === 'sphere') {
      area = 4 * Math.PI * r ** 2;
      volume = 4 / 3 * Math.PI * r ** 3;
      centroid = mesh.center;
      inradius = r;
      circumradius = r;
    } else {
      area = Math.PI * (r ** 2 + t ** 2 + (r + t) * Math.hypot(h, r - t));
      volume = Math.PI * h / 3 * (r ** 2 + r * t + t ** 2);
      const yFromBase = h * (r ** 2 + 2 * r * t + 3 * t ** 2) / (4 * (r ** 2 + r * t + t ** 2));
      centroid = plus(mesh.center,[0,yFromBase - h / 2,0]);
      inradius = kind === 'cone' ? r * h / (r + Math.hypot(h,r))
        : close(h,2 * Math.sqrt(r*t)) ? h / 2 : null;
      circumradius = Math.hypot(r, (h ** 2 + t ** 2 - r ** 2) / (2 * h));
    }
  }
  const faceTypes = mesh.curved ? {} : mesh.faces.reduce<Record<number, number>>((counts, face) => {
    const sides = face.vertices.length;
    counts[sides] = (counts[sides] ?? 0) + 1;
    return counts;
  }, {});
  return {
    vertexCount: mesh.vertices.length, edgeCount: mesh.edges.length, faceCount: mesh.faces.length,
    euler: mesh.vertices.length - mesh.edges.length + mesh.faces.length,
    area, volume, dimensions, center: mesh.center, centroid, inradius, circumradius,
    faceTypes, symmetry: mesh.curved ? null : symmetryCount(mesh), approximate: Boolean(mesh.curved),
  };
}
