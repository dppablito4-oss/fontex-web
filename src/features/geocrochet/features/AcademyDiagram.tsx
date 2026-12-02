import { useId, type ReactNode } from 'react'
import type { Diagram } from './academyLessons'

type Point = readonly [number, number]

const solidDrawings: Partial<Record<Diagram, { points: Point[]; faces: number[][] }>> = {
  tetra: { points: [[180, 36], [72, 169], [201, 205], [308, 141]], faces: [[0, 1, 2], [0, 2, 3], [1, 2, 3]] },
  cube: {
    points: [[91, 88], [215, 110], [215, 205], [91, 180], [173, 42], [296, 67], [296, 161]],
    faces: [[0, 1, 2, 3], [0, 4, 5, 1], [1, 5, 6, 2]],
  },
  octa: { points: [[190, 31], [80, 113], [184, 144], [299, 106], [190, 212]], faces: [[0, 1, 2], [0, 2, 3], [4, 1, 2], [4, 2, 3]] },
  prism: { points: [[91, 144], [162, 53], [223, 174], [183, 113], [254, 22], [315, 143]], faces: [[0, 1, 2], [0, 1, 4, 3], [1, 4, 5, 2]] },
}

const planarOutlines: Partial<Record<Diagram, string>> = {
  triangle: '77,196 194,39 311,196',
  square: '106,40 274,40 274,195 106,195',
  pentagon: '117,195 75,101 190,32 305,101 263,195',
  hexagon: '115,42 265,42 319,118 265,196 115,196 61,118',
}

function Hook({ x = 116, y = 114, rotation = 0 }: { x?: number; y?: number; rotation?: number }) {
  return <g transform={`translate(${x} ${y}) rotate(${rotation})`}>
    <path d="M4 0h171" className="academy-diagram__metal" />
    <path d="M173 0c25 0 22-18 12-18-5 0-7 4-6 7" className="academy-diagram__metal" />
    <path d="M1 0h67" className="academy-diagram__handle" />
  </g>
}

function Stitch({ x, y, active = false }: { x: number; y: number; active?: boolean }) {
  return <path d={`M${x - 9} ${y}l9 8 9-8m-9 8v13`} className={active ? 'academy-diagram__active' : 'academy-diagram__base'} />
}

function Chain({ count, y = 154 }: { count: number; y?: number }) {
  return <g>{Array.from({ length: count }, (_, index) => <ellipse key={index} cx={76 + index * 29} cy={y} rx="17" ry="8" transform={`rotate(-15 ${76 + index * 29} ${y})`} className={index === count - 1 ? 'academy-diagram__active' : 'academy-diagram__base'} />)}</g>
}

function ToolScene({ diagram, stage }: { diagram: Diagram; stage: number }) {
  if (diagram === 'materials') {
    return <>
      <circle className={stage === 0 ? 'academy-diagram__active' : 'academy-diagram__base'} cx="110" cy="95" r="52" />
      <path className="academy-diagram__base" d="M62 79q70-27 98 15M62 95q65-25 98 16M65 113q51-22 91 9M79 135q43-18 68 2M131 141q28 19 61 5" />
      <Hook x={178} y={149} rotation={-34} />
      {stage === 1 && <circle cx="247" cy="101" r="14" className="academy-diagram__active" />}
      {stage === 2 && <g className="academy-diagram__active"><rect x="46" y="170" width="285" height="28" rx="4" />{Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${60 + 21 * i} 171v${i % 2 ? 7 : 13}`} />)}</g>}
    </>
  }
  return <>
    <path className="academy-diagram__guide" d="M115 213q-15-29-7-54l17-45q7-14 19-8 11 5 7 18l-8 21 12 2 22-69q4-14 16-11 13 3 10 19l-8 43q11-11 24-5l40 24q22 15 15 57" />
    <Hook x={82 + 7 * stage} y={164 - 3 * stage} rotation={-24 + 9 * stage} />
    <path className="academy-diagram__active" d={`M43 ${104 + 9 * stage}q98-63 146-21t142-7`} />
  </>
}

function LoopScene({ diagram, stage }: { diagram: Diagram; stage: number }) {
  if (diagram === 'chain') return <>
    <Chain count={3 + 3 * stage} />
    <g transform={`translate(${(stage - 1) * 26} 0)`}><Hook x={62} y={120} rotation={-7} />
      <path className="academy-diagram__active" d="M202 153q15-71 44-55 20 18-11 21l-22-3q-50-22-79-5" /></g>
  </>
  const isRing = diagram === 'ring'
  return <>
    <path className="academy-diagram__active" d={stage === 0 ? 'M67 180q163-60 174-104 4-41-55-42-60 2-63 47-2 42 123 73l60 20' : stage === 1 ? 'M61 173q113-54 171-80 28-54-42-62-65 5-62 65 2 47 109 61 51 4 82 30' : isRing ? 'M74 170q77-15 93-44 21-29 44-8 13 24-22 36-37 6-37-12 13-13 61-2l84 32' : 'M74 165q43-2 98-23 44-49 33-71-12-17-27 0-18 21 6 52 10 17 105 43'} />
    {stage > 0 && <Hook x={67} y={94} rotation={stage === 1 ? -2 : 10} />}
    {stage === 1 && isRing && <Chain count={5} y={129} />}
  </>
}

function StitchScene({ diagram, stage, marker }: { diagram: Diagram; stage: number; marker: string }) {
  const active = 2 + stage
  if (diagram === 'count' || diagram === 'turn') return <>
    {[0, 1, 2].map(row => Array.from({ length: 10 }, (_, i) => <Stitch key={`${row}-${i}`} x={55 + i * 30} y={153 - 30 * row} active={row === 2 && (diagram === 'count' ? i <= [0, 4, 9][stage]! : i === (stage ? 9 : 0))} />))}
    <path className="academy-diagram__active" markerEnd={marker} d={diagram === 'turn' && stage ? 'M327 114q35-36 2-60H61' : 'M52 58h274'} />
    {diagram === 'count' && <text x="190" y="199" textAnchor="middle" className="academy-diagram__numeral">{[1, 5, 10][stage]!} puntos</text>}
  </>
  if (diagram === 'increase' || diagram === 'decrease') {
    const narrowing = diagram === 'decrease'
    return <>
      {Array.from({ length: 7 }, (_, i) => <Stitch key={i} x={70 + i * 39} y={163} active={i === 3 || (narrowing && i === 4)} />)}
      {stage >= 1 && <path className="academy-diagram__active" d={narrowing ? 'M187 170l20-68m19 68-19-68' : 'M187 170l-17-68'} />}
      {stage >= 2 && (narrowing ? <Stitch x={207} y={91} active /> : <><path className="academy-diagram__active" d="M187 170l17-68" /><Stitch x={170} y={91} active /><Stitch x={204} y={91} active /></>)}
      <path className="academy-diagram__guide" d="M70 110h235" />
    </>
  }
  return <>
    {Array.from({ length: 8 }, (_, i) => <Stitch key={i} x={61 + i * 37} y={171} active={i === active} />)}
    <Hook x={90} y={103 - stage * 9} rotation={stage * 8 - 17} />
    <path className="academy-diagram__active" d={`M51 177q62-23 ${61 + active * 37 - 51} 0q-9-29 19-48t45-15`} />
    {Array.from({ length: diagram === 'double' ? [3, 2, 1][stage]! : diagram === 'half' ? [2, 3, 1][stage]! : stage === 1 ? 2 : 1 }, (_, i) => <path key={i} className="academy-diagram__active" d={`M${187 + i * 21} ${85 + stage * 3}q0-15 9-15 13 0 4 29l-9 13`} />)}
  </>
}

function FormScene({ diagram, stage, clip, marker }: { diagram: Diagram; stage: number; clip: string; marker: string }) {
  const outline = planarOutlines[diagram]
  if (outline) return <>
    <clipPath id={clip}><polygon points={outline} /></clipPath>
    <polygon points={outline} className="academy-diagram__shape" />
    <g clipPath={`url(#${clip})`}>
      {Array.from({ length: [4, 9, 15][stage]! }, (_, i) => <path key={i} className="academy-diagram__base" d={`M54 ${188 - i * 10}h270`} />)}
    </g>
    <path className="academy-diagram__active" markerEnd={marker} d={`M344 193v-${33 + stage * 46}`} />
  </>
  return <>
    <circle cx="190" cy="121" r="83" className="academy-diagram__guide" />
    <circle cx="190" cy="121" r="49" className="academy-diagram__guide" />
    <path className="academy-diagram__active" markerEnd={marker} d={[
      'M198 122q3-19-16-12-18 10-8 24 19 22 40 2',
      'M198 122q3-19-16-12-18 10-8 24 19 22 40 2 16-24-8-37-32-18-57 6-18 34 28 51 55 22 62-29',
      'M198 122q3-19-16-12-18 10-8 24 19 22 40 2 16-24-8-37-32-18-57 6-18 34 28 51 55 22 62-29 9-43-41-59-55-16-78 22-38 68 38 100 80 26 110-41',
    ][stage]} />
  </>
}

function AssemblyScene({ diagram, stage, marker }: { diagram: Diagram; stage: number; marker: string }) {
  const solid = solidDrawings[diagram]
  if (solid) return <>
    {[...solid.faces].reverse().map((face, i) => <polygon key={i} points={face.map(index => solid.points[index]!.join(',')).join(' ')} className={i === stage % solid.faces.length ? 'academy-diagram__accent-face' : 'academy-diagram__shape'} transform={stage === 0 ? `translate(${(i - 1) * 14} ${(1 - i) * 10})` : undefined} />)}
    {stage === 2 && <path d="M330 121q-35-25-67 8" markerEnd={marker} className="academy-diagram__active" />}
  </>
  if (diagram === 'sphere' || diagram === 'cylinder') {
    const sphere = diagram === 'sphere'
    return <>
      <path className="academy-diagram__shape" d={sphere ? 'M190 29a92 92 0 1 0 0 184 92 92 0 0 0 0-184z' : 'M112 57a78 30 0 0 1 156 0v112a78 30 0 0 1-156 0z'} />
      {Array.from({ length: stage * 2 + 3 }, (_, i) => {
        const y = 181 - i * 19
        const width = sphere ? Math.sqrt(92 ** 2 - (y - 121) ** 2) : 78
        return <ellipse key={i} cx="190" cy={y} rx={width} ry={sphere ? width / 4 : 30} className={i === stage * 2 + 2 ? 'academy-diagram__active' : 'academy-diagram__base'} />
      })}
    </>
  }
  const gap = 29 - stage * 11
  return <>
    <path d={`M61 68h${129 - gap}v113H61zM${190 + gap} 68h${129 - gap}v113H${190 + gap}z`} className="academy-diagram__shape" />
    {diagram === 'fill' && stage < 2 && <path className="academy-diagram__active" d="M144 106q-22-22 12-29-12-26 25-22 9-25 23-8 26-6 28 18 23 5 12 27 20 21-5 34-2 22-32 11-31 17-43-6-23 0-20-25z" />}
    {diagram !== 'fill' && Array.from({ length: [2, 4, 7][stage]! }, (_, i) => <path key={i} className="academy-diagram__active" d={`M${182 - gap} ${78 + i * 13}q${gap + 8} 11 ${2 * gap + 16} 0`} />)}
    <path className="academy-diagram__active" d={diagram === 'finish' ? 'M203 174q55 34 90-16' : 'M185 198q17 17 37 0'} markerEnd={marker} />
  </>
}

export function AcademyDiagram({ diagram, stage, title }: { diagram: Diagram; stage: number; title: string }) {
  const uid = useId()
  const marker = `url(#${uid}-arrow)`
  let content: ReactNode
  if (diagram === 'materials' || diagram === 'grip') {
    content = <ToolScene diagram={diagram} stage={stage} />
  } else if (diagram === 'chain' || diagram === 'knot' || diagram === 'ring') {
    content = <LoopScene diagram={diagram} stage={stage} />
  } else if (diagram === 'round' || diagram in planarOutlines) {
    content = <FormScene diagram={diagram} stage={stage} clip={`${uid}-face`} marker={marker} />
  } else if (['stitch', 'slip', 'half', 'double', 'increase', 'decrease', 'count', 'turn'].includes(diagram)) {
    content = <StitchScene diagram={diagram} stage={stage} marker={marker} />
  } else {
    content = <AssemblyScene diagram={diagram} stage={stage} marker={marker} />
  }

  return <svg role="img" aria-label={`${title}, paso ${stage + 1}`} viewBox="0 0 380 240" className="academy-diagram">
    <defs>
      <pattern id={`${uid}-dots`} width="16" height="16" patternUnits="userSpaceOnUse">
        <circle cx="4" cy="4" r="1" className="academy-diagram__dot" />
      </pattern>
      <marker id={`${uid}-arrow`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto">
        <path d="m0 0 8 4-8 4z" className="academy-diagram__arrow" />
      </marker>
    </defs>
    <rect width="380" height="240" rx="16" fill={`url(#${uid}-dots)`} />
    <g key={`${diagram}-${stage}`} className="academy-diagram__frame">{content}</g>
  </svg>
}
