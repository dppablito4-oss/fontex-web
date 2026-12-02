import { Canvas, useThree } from '@react-three/fiber';
import { Html, Line, OrbitControls } from '@react-three/drei';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Face, Mesh } from '../core/geometry';
import type { Unfolding } from '../core/unfolding';
import { foldedFaces } from './folding';
import { textileTextures } from './textile';
import type { Fiber } from './textile';

export type { Fiber } from './textile';
export type ViewerMode = 'math' | 'crochet' | 'exploded' | 'fold' | 'assembly' | 'transparent';

export interface ViewerProps {
  mesh: Mesh;
  net?: Unfolding;
  selectedFace?: string | null;
  onSelectFace?: (id: string) => void;
  selectedEdge?: string | null;
  onSelectEdge?: (id: string) => void;
  mode?: ViewerMode;
  progress?: number;
  fiber?: Fiber;
  color?: string;
  faceColors?: Record<string, string>;
  faceOrder?: string[];
  assemblySteps?: { faceIds: string[]; edgeIds: string[] }[];
  showEdges?: boolean;
  showVertices?: boolean;
  showGrid?: boolean;
  showAxes?: boolean;
  showDimensions?: boolean;
  light?: number;
  resetKey?: number;
  stitchScale?: number;
  rowScale?: number;
  zoom?: { factor: number };
  relief?: number;
}

const palette = ['#4ade80', '#86efac', '#bbf7d0', '#22c55e', '#6ee7b7', '#a7f3d0'];
const formatCm = (n: number) => n.toLocaleString('es', { maximumFractionDigits: 2 }) + ' cm';

function patchGeometry(positions: Vector3[], original: Vector3[], face: Face, mesh: Mesh, stitchScale: number, rowScale: number) {
  const geometry = new BufferGeometry();
  const normal = new Vector3(...face.normal);
  const base = original[0]!;
  const axisX = original[1]!.clone().sub(base).normalize();
  const axisY = new Vector3().crossVectors(normal, axisX).normalize();
  const isLateral = mesh.curved && (mesh.curved.kind === 'sphere' || Math.abs(normal.y) < 1 - 1e-8);
  const positionsData = positions.flatMap(point => [point.x, point.y, point.z]);
  const angles = original.map(point => Math.atan2(point.z - mesh.center[2], point.x - mesh.center[0]));
  // Each patch unwraps across the angular seam before interpolating its UVs.
  const reference = angles[original.findIndex(point => Math.hypot(point.x - mesh.center[0], point.z - mesh.center[2]) > 1e-8)] ?? 0;
  const uvs = original.flatMap((point, index) => {
    if (mesh.curved && isLateral) {
      const centered = point.clone().sub(new Vector3(...mesh.center));
      let angle = Math.hypot(centered.x, centered.z) < 1e-8 ? reference : angles[index]!;
      if (angle - reference > Math.PI) angle -= Math.PI * 2;
      if (reference - angle > Math.PI) angle += Math.PI * 2;
      return [angle * mesh.curved.radius * stitchScale, point.y * rowScale];
    }
    const local = point.clone().sub(base);
    return [local.dot(axisX) * stitchScale, local.dot(axisY) * rowScale];
  });
  geometry.setAttribute('position', new Float32BufferAttribute(positionsData, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(Array.from({ length: positions.length - 2 }, (_, index) => [0, index + 1, index + 2]).flat());
  geometry.computeVertexNormals();
  if (mesh.curved && isLateral) {
    const normals = original.flatMap(point => {
      const x = point.x - mesh.center[0];
      const z = point.z - mesh.center[2];
      const slant = (mesh.curved!.radius - mesh.curved!.topRadius) / mesh.curved!.height;
      const radial = mesh.curved!.kind === 'sphere'
        ? new Vector3(x, point.y - mesh.center[1], z)
        : new Vector3(Math.cos(Math.atan2(z, x)), slant, Math.sin(Math.atan2(z, x)));
      return radial.normalize().toArray();
    });
    geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  }
  return geometry;
}

interface PatchProps {
  props: ViewerProps;
  face: Face;
  positions: Vector3[];
  original: Vector3[];
  color: string;
  edgeIds: string[];
  textures: ReturnType<typeof textileTextures> | null;
}

function Patch({ props, face, positions, original, color, edgeIds, textures }: PatchProps) {
  const { mesh, mode = 'math', selectedFace, selectedEdge, onSelectFace, onSelectEdge, showEdges = true, showDimensions, stitchScale = 0.67, rowScale = 0.55 } = props;
  const geometry = useMemo(() => patchGeometry(positions, original, face, mesh, stitchScale, rowScale), [face, mesh, original, positions, stitchScale, rowScale]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const center = positions.reduce((result, point) => result.add(point), new Vector3()).divideScalar(positions.length);
  const selected = selectedFace === face.id;
  const transparent = mode === 'transparent';
  const label = face.id;
  return <group>
    <mesh
      geometry={geometry}
      onClick={event => { event.stopPropagation(); onSelectFace?.(face.id); }}
      onPointerOver={event => { event.stopPropagation(); (event.nativeEvent.target as HTMLCanvasElement).style.cursor = 'pointer'; }}
      onPointerOut={event => { (event.nativeEvent.target as HTMLCanvasElement).style.cursor = 'grab'; }}
    >
      <meshStandardMaterial
        color={selected && mode !== 'crochet' ? '#86efac' : color}
        roughness={mode === 'crochet' ? 0.98 : 0.72}
        metalness={0}
        emissive={selected ? '#22c55e' : '#000000'}
        emissiveIntensity={selected ? 0.1 : 0}
        side={DoubleSide}
        transparent={transparent}
        opacity={transparent ? 0.4 : 1}
        depthWrite={!transparent}
        {...(mode === 'crochet' && textures ? { ...textures, normalScale: [props.relief ?? 0.65, props.relief ?? 0.65] as [number, number] } : {})}
      />
    </mesh>
    {(showEdges || selectedEdge) && positions.map((start, index) => {
      const end = positions[(index + 1) % positions.length]!;
      const edgeId = edgeIds[index];
      const isEdgeSelected = selectedEdge === edgeId;
      if (!isEdgeSelected && !showEdges) return null;
      return <Line
        key={edgeId ?? index}
        points={[start, end]}
        color={isEdgeSelected ? '#f97316' : mode === 'crochet' ? '#86efac' : '#14532d'}
        lineWidth={isEdgeSelected ? 4 : mesh.curved ? 0.65 : 1.5}
        transparent
        opacity={mesh.curved && !isEdgeSelected ? 0.18 : 0.9}
        onClick={event => { event.stopPropagation(); if (edgeId) onSelectEdge?.(edgeId); }}
      />;
    })}
    {(showDimensions && (selected || !mesh.curved)) && <Html position={center} center style={{ pointerEvents: 'none' }} occlude>
      <span className="viewer-label" style={{ whiteSpace: 'nowrap', color: '#fff', background: '#14532d', fontSize: 10, borderRadius: 4, padding: '3px 6px' }}>{label} · {face.area.toLocaleString('es', { maximumFractionDigits: 2 })} cm²</span>
    </Html>}
  </group>;
}

function CurvedSkin({ props, textures }: Pick<PatchProps, 'props' | 'textures'>) {
  const { mesh, selectedFace, selectedEdge, onSelectFace, faceColors, color, mode, showEdges = true, stitchScale = 0.67, rowScale = 0.55 } = props;
  const centroid = useMemo(() => new Vector3(...mesh.center), [mesh]);
  const { geometry, owners } = useMemo(() => {
    const owners: string[] = [];
    const patches = mesh.faces.map(face => {
      const original = face.vertices.map(id => new Vector3(...mesh.vertices[id]!));
      const positions = original.map(position => position.clone().sub(centroid));
      const flat = patchGeometry(positions, original, face, mesh, stitchScale, rowScale);
      const tint = new Color(faceColors?.[face.id] ?? color ?? (selectedFace === face.id ? '#bbf7d0' : '#4ade80'));
      flat.setAttribute('color', new Float32BufferAttribute(positions.flatMap(() => tint.toArray()), 3));
      for (let index = 0; index < original.length - 2; index++) owners.push(face.id);
      return flat;
    });
    const geometry = mergeGeometries(patches);
    patches.forEach(patch => patch.dispose());
    return { geometry, owners };
  }, [mesh, selectedFace, faceColors, color, centroid, stitchScale, rowScale]);
  const wire = useMemo(() => {
    const vertices = mesh.edges.flatMap(edge => edge.vertices.flatMap(vertex => new Vector3(...mesh.vertices[vertex]!).sub(centroid).toArray()));
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
    return geometry;
  }, [mesh, centroid]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => wire.dispose(), [wire]);
  const marked = mesh.edges.find(edge => edge.id === selectedEdge);
  const transparent = mode === 'transparent';
  return <>
    <mesh geometry={geometry} onClick={event => {
      event.stopPropagation();
      const faceId = event.faceIndex != null ? owners[event.faceIndex] : undefined;
      if (faceId) onSelectFace?.(faceId);
    }}>
      <meshStandardMaterial
        vertexColors
        side={DoubleSide}
        transparent={transparent}
        opacity={transparent ? 0.4 : 1}
        depthWrite={!transparent}
        roughness={0.95}
        {...(mode === 'crochet' && textures ? { ...textures, normalScale: [props.relief ?? 0.65, props.relief ?? 0.65] as [number, number] } : {})}
      />
    </mesh>
    {showEdges && mode !== 'crochet' && <lineSegments geometry={wire}>
      <lineBasicMaterial color="#166534" transparent opacity={0.24} />
    </lineSegments>}
    {marked && <Line points={marked.vertices.map(index => new Vector3(...mesh.vertices[index]!).sub(centroid))} color="#f97316" lineWidth={3} />}
  </>;
}

function Scene(props: ViewerProps) {
  const { mesh, net, mode = 'math', progress = 1, fiber = 'wool', color, faceColors, faceOrder, assemblySteps, showGrid = true, showAxes, showVertices, showDimensions, light = 1, resetKey = 0 } = props;
  const extent = Math.max(...mesh.dimensions, 0.1);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const invalidate = useThree(state => state.invalidate);
  const { zoom } = props;
  useEffect(() => {
    const orbit = controls.current;
    if (!orbit || !zoom) return;
    const direction = orbit.object.position.clone().sub(orbit.target);
    const distance = Math.min(orbit.maxDistance, Math.max(orbit.minDistance, direction.length() * zoom.factor));
    orbit.object.position.copy(orbit.target).add(direction.setLength(distance));
    orbit.update();
    invalidate();
  }, [zoom, invalidate]);

  const folding = mode === 'fold' && net?.connected && net.valid && !mesh.curved;
  const transforms = useMemo(() => folding && net ? foldedFaces(mesh, net, progress) : null, [folding, mesh, net, progress]);
  const textures = useMemo(() => mode === 'crochet' ? textileTextures(fiber) : null, [mode, fiber]);
  useEffect(() => () => { if (textures) Object.values(textures).forEach(texture => texture.dispose()); }, [textures]);
  const centroid = useMemo(() => new Vector3(...mesh.center), [mesh]);
  const edgeInfo = useMemo(() => {
    return new Map(mesh.edges.map(edge => [[...edge.vertices].sort((a, b) => a - b).join(','), edge.id]));
  }, [mesh]);
  const faceGeometry = useMemo(() => mesh.faces.map(face => {
    const original = face.vertices.map(id => new Vector3(...mesh.vertices[id]!));
    const byEdge = face.vertices.map((vertex, index) => {
      return edgeInfo.get([vertex, face.vertices[(index + 1) % face.vertices.length]!].sort((a, b) => a - b).join(',')) ?? '';
    });
    return { face, original, byEdge };
  }), [mesh, edgeInfo]);
  const curvedSkin = mesh.curved && mode !== 'exploded' && mode !== 'assembly';
  const ordered = faceOrder?.length ? faceOrder : net?.hinges.length ? [net.hinges[0]!.parent, ...net.hinges.map(hinge => hinge.child)] : mesh.faces.map(face => face.id);
  const visibleCount = Math.max(1, Math.ceil(ordered.length * progress));
  const currentAssemblySteps = assemblySteps?.length
    ? assemblySteps.slice(0, Math.max(1, Math.ceil(assemblySteps.length * progress)))
    : undefined;
  const assembled = currentAssemblySteps?.flatMap(step => step.faceIds);
  const visible = new Set(assembled?.length ? assembled : ordered.slice(0, visibleCount));
  const activeAssemblyEdge = mode === 'assembly' ? currentAssemblySteps?.at(-1)?.edgeIds[0] : undefined;
  const patchProps = activeAssemblyEdge ? { ...props, selectedEdge: activeAssemblyEdge } : props;
  return <>
    <ambientLight intensity={1.35 * light} />
    <directionalLight position={[4, 8, 7]} intensity={2 * light} color="#ffffff" />
    <directionalLight position={[-5, -1, -4]} intensity={0.8 * light} color="#dcfce7" />
    {showGrid && <gridHelper args={[extent * 4.8, 32, '#71717a', '#52525b']} position={[0, -mesh.dimensions[1] / 2 - extent * 0.24, 0]} />}
    {showAxes && <axesHelper args={[extent * 0.8]} position={centroid.clone().negate()} />}
    {curvedSkin && <CurvedSkin props={props} textures={textures} />}
    {!curvedSkin && faceGeometry.map(({ face, original, byEdge }, index) => {
      if (mode === 'assembly' && !visible.has(face.id)) return null;
      const explosion = new Vector3(...face.normal).multiplyScalar(mode === 'exploded' ? extent * progress * 0.33 : 0);
      const positions = transforms?.get(face.id) ?? original.map(point => point.clone().sub(centroid).add(explosion));
      return <Patch key={face.id} props={patchProps} face={face} positions={positions} original={original} color={faceColors?.[face.id] ?? color ?? palette[index % palette.length]!} edgeIds={byEdge} textures={textures} />;
    })}
    {showVertices && mesh.vertices.map((point, index) => <mesh key={index} position={new Vector3(...point).sub(centroid)}>
      <sphereGeometry args={[extent * 0.015, 8, 5]} /><meshBasicMaterial color="#14532d" />
    </mesh>)}
    {showDimensions && <Html position={[0, -mesh.dimensions[1] / 2 - extent * 0.14, 0]} center style={{ pointerEvents: 'none' }}>
      <span className="viewer-label" style={{ whiteSpace: 'nowrap', color: '#14532d', background: '#ffffffd8', fontSize: 11, borderRadius: 4, padding: '5px 8px' }}>{mesh.dimensions.map(formatCm).join(' × ')}</span>
    </Html>}
    {mode === 'transparent' && <mesh><sphereGeometry args={[Math.min(...mesh.dimensions) * 0.19, 24, 16]} /><meshStandardMaterial color="#dcfce7" roughness={0.95} /></mesh>}
    <OrbitControls ref={controls} key={resetKey} makeDefault enableDamping minDistance={extent * 0.4} maxDistance={extent * 12} />
  </>;
}

export default function Viewer(props: ViewerProps) {
  const [hasWebGL, setHasWebGL] = useState<boolean>();
  const [aspect, setAspect] = useState(1);
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = viewport.current;
    if (!container) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.height > 0) setAspect(entry.contentRect.width / entry.contentRect.height);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);
  // A vertical field of view that also fits the solid horizontally in portrait layouts.
  const fov = 2 * Math.atan(Math.tan(21 * Math.PI / 180) / Math.max(0.3, Math.min(1, aspect))) * 180 / Math.PI;
  useEffect(() => {
    const probe = window.setTimeout(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      setHasWebGL(Boolean(gl));
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    });
    return () => window.clearTimeout(probe);
  }, []);
  const extent = Math.max(...props.mesh.dimensions, 0.1);
  const folding = props.mode === 'fold' && props.net?.valid && props.net.connected;
  const previewProgress = props.progress ?? 1;
  const flatSpan = folding && props.net
    ? Math.max(props.net.bounds[2] - props.net.bounds[0], props.net.bounds[3] - props.net.bounds[1], extent)
    : extent;
  const distance = folding ? extent + (flatSpan - extent) * (1 - previewProgress) : extent;
  const cameraPosition: [number, number, number] = folding
    ? [distance * (0.12 + previewProgress * 1.55), distance * (0.2 + previewProgress * 1.2), distance * 2.02]
    : [distance * 1.75, distance * 1.4, distance * 2.0];
  return <div ref={viewport} data-geocrochet-viewer className="geometry-viewer" style={{ width: '100%', height: '100%', minHeight: 220, position: 'relative' }}>
    {hasWebGL === undefined ? null : hasWebGL ? <Canvas
      key={`${props.mesh.id}-${extent}-${Boolean(folding)}-${props.resetKey ?? 0}`}
      aria-label={`Vista tridimensional de ${props.mesh.name}`}
      gl={{ antialias: true, preserveDrawingBuffer: true, alpha: true }}
      dpr={[1, 1.7]}
      frameloop="demand"
      camera={{ fov, position: cameraPosition, near: extent / 400, far: extent * 60 }}
      style={{ cursor: 'grab' }}
    >
      <Scene {...props} />
    </Canvas> : <div role="status" className="viewer-fallback">WebGL 2 no está disponible. Puedes abrir el desarrollo plano y seleccionar las caras desde allí.</div>}
    {props.mode === 'fold' && !folding && props.net && <div role="status" style={{ position: 'absolute', bottom: 45, left: 15, right: 15, textAlign: 'center', pointerEvents: 'none', fontSize: 12 }}>El plegado requiere un desarrollo conectado de caras planas.</div>}
  </div>;
}
