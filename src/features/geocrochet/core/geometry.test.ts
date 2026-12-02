import { describe, expect, it } from 'vitest';
import { applyOperator, catalog, createMesh, distance, generateSolid, meshMetrics, operators, revolveProfile, type Vec2 } from './geometry';
import { overlaps, unfold } from './unfolding';

const platonic = [
  ['tetrahedron', 4, 6, 4, 24, Math.sqrt(3), 1 / (6 * Math.sqrt(2))],
  ['cube', 8, 12, 6, 48, 6, 1],
  ['octahedron', 6, 12, 8, 48, 2 * Math.sqrt(3), Math.sqrt(2) / 3],
  ['dodecahedron', 20, 30, 12, 120, 3 * Math.sqrt(25 + 10 * Math.sqrt(5)), (15 + 7 * Math.sqrt(5)) / 4],
  ['icosahedron', 12, 30, 20, 120, 5 * Math.sqrt(3), 5 * (3 + Math.sqrt(5)) / 12],
] as const;

describe('Poliedros', () => {
  it.each(platonic)('%s cumple las fórmulas y la topología platónica', (id, v, e, f, symmetry, area, volume) => {
    const mesh = generateSolid(id, { size: 1 });
    const stats = meshMetrics(mesh);
    expect([stats.vertexCount, stats.edgeCount, stats.faceCount, stats.euler, stats.symmetry]).toEqual([v,e,f,2,symmetry]);
    expect(stats.area).toBeCloseTo(area, 8);
    expect(stats.volume).toBeCloseTo(volume, 8);
    expect(stats.inradius).toBeGreaterThan(0);
    expect(stats.circumradius).toBeGreaterThan(stats.inradius!);
    for (const edge of mesh.edges) {
      expect(edge.length).toBeCloseTo(1, 8);
      for (const faceId of edge.faces) expect(mesh.faces.find(face => face.id === faceId)?.vertices).toEqual(expect.arrayContaining(edge.vertices));
      expect(edge.faces[0]).not.toBe(edge.faces[1]);
    }
  });

  it('reproduce el cubo de aceptación y conserva los ID de arista al reflejar', () => {
    const cube = generateSolid('cube');
    const metrics = meshMetrics(cube);
    expect(metrics.area).toBe(600);
    expect(metrics.volume).toBeCloseTo(1000, 8);
    expect(metrics.dimensions).toEqual([10,10,10]);
    expect(metrics.faceTypes).toEqual({4:6});
    expect(cube.edges.every(edge => edge.dihedral === 90)).toBe(true);
    const reflected = applyOperator(cube, 'reflect');
    expect(reflected.edges.map(edge => [edge.id,edge.vertices])).toEqual(cube.edges.map(edge => [edge.id,edge.vertices]));
  });

  it('genera mallas cerradas válidas para las 26 entradas y rechaza medidas incoherentes', () => {
    expect(catalog).toHaveLength(26);
    for (const { id } of catalog) {
      const mesh = generateSolid(id);
      expect(mesh.vertices.length - mesh.edges.length + mesh.faces.length).toBe(2);
    }
    expect(() => generateSolid('prism', { sides: 2 })).toThrow();
    expect(() => generateSolid('sphere', {size: 0})).toThrow();
    const tetra = generateSolid('tetrahedron');
    expect(() => createMesh('invalid','Inválido',tetra.vertices,tetra.faces.map(() => [0,1,2]))).toThrow();
  });

  it('compone operadores, verifica el resultado y rechaza un truncamiento degenerado', () => {
    const cube = generateSolid('cube');
    for (const operator of operators) expect(meshMetrics(applyOperator(cube,operator.id)).euler).toBe(2);
    const dual = applyOperator(cube,'dual');
    expect([dual.vertices.length,dual.faces.length]).toEqual([6,8]);
    const truncated = applyOperator(cube,'truncate');
    expect(meshMetrics(truncated).faceTypes).toEqual({3:8,8:6});
    for (const edge of truncated.edges) expect(edge.length).toBeCloseTo(truncated.edges[0]!.length, 8);
    expect(meshMetrics(applyOperator(applyOperator(cube,'scale',2),'translate',[5,3,8])).volume).toBeCloseTo(8000);
    expect(() => applyOperator(cube,'truncate',0.5)).toThrow();
  });
});

describe('Desarrollo plano', () => {
  it.each(platonic)('conserva cada longitud y evita solapamientos en %s', id => {
    const mesh = generateSolid(id);
    const net = unfold(mesh);
    expect(net.valid && net.connected).toBe(true);
    expect(net.hinges.length).toBe(mesh.faces.length - 1);
    for (const [index, face] of net.faces.entries()) {
      for (const [i, a] of face.vertexIds.entries()) {
        const j = (i + 1) % face.vertexIds.length;
        const b = face.vertexIds[j]!;
        const [px,py] = face.points[i]!;
        const [qx,qy] = face.points[j]!;
        expect(Math.hypot(px - qx,py - qy)).toBeCloseTo(distance(mesh.vertices[a]!,mesh.vertices[b]!), 8);
      }
      for (const other of net.faces.slice(index + 1)) expect(overlaps(face.points,other.points)).toBe(false);
    }
    for (const hinge of net.hinges) {
      const edge = mesh.edges.find(edge => edge.id === hinge.edgeId)!;
      const parent = net.faces.find(face => face.id === hinge.parent)!;
      const child = net.faces.find(face => face.id === hinge.child)!;
      for (const vertexId of edge.vertices) expect(parent.points[parent.vertexIds.indexOf(vertexId)]!).toEqual(child.points[child.vertexIds.indexOf(vertexId)]!);
    }
  });

  it('distingue el contacto de frontera del solapamiento', () => {
    const square: Vec2[] = [[0,0],[2,0],[2,2],[0,2]];
    expect(overlaps(square,[[2,0],[3,0],[3,1],[2,1]])).toBe(false);
    expect(overlaps(square,[[1,0],[3,0],[3,1],[1,1]])).toBe(true);
  });

  it('produce variantes deterministas y piezas independientes del cubo', () => {
    const cube = generateSolid('cube');
    const alternative = unfold(cube, {seed: 1});
    expect(alternative).toEqual(unfold(cube, {seed: 1}));
    expect(alternative.hinges).not.toEqual(unfold(cube).hinges);
    const individual = unfold(cube,{individual:true});
    expect(individual.hinges).toEqual([]);
    expect(individual.faces).toHaveLength(6);
    expect(individual.valid && !individual.connected).toBe(true);
  });
});

describe('Cuerpos de revolución', () => {
  it('usa las propiedades analíticas y rechaza el desarrollo isométrico de la esfera', () => {
    const mesh = generateSolid('sphere', {size: 10});
    const stats = meshMetrics(mesh);
    expect(stats.volume).toBeCloseTo(4 / 3 * Math.PI * 125,8);
    expect(stats.area).toBeCloseTo(100 * Math.PI,8);
    expect(unfold(mesh).faces).toEqual([]);
    expect(unfold(mesh).message).toMatch(/isométrico/);
  });

  it('desarrolla un cilindro en dos discos y un rectángulo de perímetro por altura', () => {
    const mesh = generateSolid('cylinder', {size: 10,height: 12});
    expect(meshMetrics(mesh).volume).toBeCloseTo(300 * Math.PI,8);
    const net = unfold(mesh);
    expect(net.faces).toHaveLength(3);
    const mantle = net.faces.find(face => face.id === 'lateral')!;
    expect(mantle.points[1]![0] - mantle.points[0]![0]).toBeCloseTo(10 * Math.PI,8);
    expect(mantle.points[2]![1] - mantle.points[1]![1]).toBe(12);
  });

  it('revuelve el perfil meridional de un cono y conserva su generatriz en la plantilla', () => {
    const cone = revolveProfile([[5,-6],[0,6]]);
    expect(meshMetrics(cone).volume).toBeCloseTo(100 * Math.PI,8);
    expect(cone.curved?.kind).toBe('cone');
    const sector = unfold(cone).faces[0]!.points;
    expect(Math.hypot(sector[0]![0] - sector.at(-1)![0], sector[0]![1] - sector.at(-1)![1])).toBeCloseTo(13,8);
    expect(applyOperator(generateSolid('square-pyramid'),'revolve').curved?.kind).toBe('cone');
  });
});
