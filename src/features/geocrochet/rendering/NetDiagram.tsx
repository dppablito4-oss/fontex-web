import type { KeyboardEvent } from 'react';
import type { Mesh } from '../core/geometry';
import type { Unfolding } from '../core/unfolding';

export interface NetDiagramProps {
  mesh: Mesh;
  net: Unfolding;
  selectedFace?: string | null;
  onSelectFace?: (id: string) => void;
  selectedEdge?: string | null;
  onSelectEdge?: (id: string) => void;
  showDimensions?: boolean;
  faceColors?: Record<string,string>;
}

const palette = [12, 18, 22, 16, 25, 9].map(amount =>
  `color-mix(in srgb, var(--ui-primary) ${amount}%, var(--ui-surface))`);

function keyboardSelect(event: KeyboardEvent<SVGElement>, handler: () => void) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    handler();
  }
}

export default function NetDiagram({ mesh, net, selectedFace, onSelectFace, selectedEdge, onSelectEdge, showDimensions, faceColors }: NetDiagramProps) {
  if (!net.faces.length) return <p role="status">{net.message ?? 'No hay plantillas planas para esta superficie.'}</p>;
  const edgesByVertices = new Map(mesh.edges.map(edge => [
    [...edge.vertices].sort((a, b) => a - b).join(','), edge,
  ]));
  const hinges = new Set(net.hinges.map(hinge => hinge.edgeId));
  const [minX, minY, maxX, maxY] = net.bounds;
  const padding = Math.max(maxX - minX, maxY - minY) * 0.055 + 0.5;
  const width = maxX - minX + 2 * padding;
  const height = maxY - minY + 2 * padding;
  const viewBox = [minX - padding, -maxY - padding, width, height].join(' ');
  const labelSize = Math.min(padding * 0.75, Math.min(...mesh.dimensions) * 0.2);
  return <div className="net-diagram">
    {net.message && <p role="status">{net.message}</p>}
    <svg
      id="geocrochet-net"
      xmlns="http://www.w3.org/2000/svg"
      className="net-svg"
      role="group"
      aria-label={`Plantillas de ${mesh.name}`}
      width={`${width}cm`}
      height={`${height}cm`}
      viewBox={viewBox}
      style={{ display: 'block', width: '100%', height: 'auto', maxHeight: '100%', fontFamily: 'system-ui, sans-serif' }}
    >
      <title>{`Plantillas de ${mesh.name}`}</title>
      <desc>Las líneas discontinuas son bisagras. Los bordes con el mismo identificador forman una costura.</desc>
      {net.faces.map((face, index) => {
        const cx = face.points.reduce((sum, point) => sum + point[0], 0) / face.points.length;
        const cy = -face.points.reduce((sum, point) => sum + point[1], 0) / face.points.length;
        const active = face.id === selectedFace;
        const label = face.label ?? face.id;
        const interactive = Boolean(onSelectFace);
        return <g key={face.id} data-net-face={face.id}>
          <polygon
            role={interactive ? 'button' : undefined}
            aria-label={`Seleccionar cara ${label}`}
            aria-pressed={interactive ? active : undefined}
            tabIndex={interactive ? 0 : undefined}
            points={face.points.map(([x, y]) => `${x},${-y}`).join(' ')}
            fill={active ? 'var(--ui-math-fill)' : faceColors?.[face.id] ?? palette[index % palette.length]!}
            stroke="var(--ui-math-primary)"
            strokeWidth={0.09}
            style={{ cursor: interactive ? 'pointer' : undefined }}
            onClick={() => onSelectFace?.(face.id)}
            onKeyDown={event => keyboardSelect(event, () => onSelectFace?.(face.id))}
          />
          <text x={cx} y={cy} fill="var(--ui-foreground)" fontSize={labelSize} fontWeight="700" textAnchor="middle" dominantBaseline="central" pointerEvents="none">{label}</text>
        </g>;
      })}
      {net.faces.flatMap(face => face.vertexIds.map((vertex, index) => {
        const nextIndex = (index + 1) % face.vertexIds.length;
        const edge = edgesByVertices.get([vertex, face.vertexIds[nextIndex]!].sort((a, b) => a - b).join(','));
        if (!edge) return null;
        const a = face.points[index]!;
        const b = face.points[nextIndex]!;
        const active = edge.id === selectedEdge;
        const hinge = hinges.has(edge.id);
        const label = `${edge.id} · ${edge.length.toLocaleString('es', { maximumFractionDigits: 2 })} cm`;
        const interactive = Boolean(onSelectEdge);
        return <g key={`${face.id}-${edge.id}`}>
          <line x1={a[0]} y1={-a[1]} x2={b[0]} y2={-b[1]} stroke={active ? 'var(--ui-accent)' : 'var(--ui-math-primary)'} strokeWidth={active ? 0.24 : 0.08} strokeDasharray={hinge && !active ? '0.26 0.18' : undefined} pointerEvents="none" />
          {interactive && <line
            role="button"
            tabIndex={0}
            aria-label={`Arista ${label}, cara ${face.id}`}
            aria-pressed={active}
            stroke="transparent"
            strokeWidth={Math.max(0.2, labelSize * 0.8)}
            x1={a[0]} y1={-a[1]} x2={b[0]} y2={-b[1]}
            style={{ cursor: 'pointer' }}
            onClick={() => onSelectEdge?.(edge.id)}
            onKeyDown={event => keyboardSelect(event, () => onSelectEdge?.(edge.id))}
          ><title>{label}</title></line>}
          {(active || (showDimensions && !hinge)) && <text
            x={(a[0] + b[0]) / 2}
            y={-(a[1] + b[1]) / 2}
            fill={active ? 'var(--ui-warning)' : 'var(--ui-foreground)'}
            stroke="var(--ui-surface)"
            strokeWidth={0.13}
            paintOrder="stroke"
            fontSize={labelSize * 0.66}
            fontWeight={active ? '700' : '500'}
            textAnchor="middle"
            dominantBaseline="central"
            pointerEvents="none"
          >{active ? label : edge.id}</text>}
        </g>;
      }))}
    </svg>
  </div>;
}
