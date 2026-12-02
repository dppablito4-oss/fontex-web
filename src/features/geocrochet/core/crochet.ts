import { cross, distance, dot, minus, unit, type Face, type Mesh, type Vec2 } from './geometry'

export type Stitch = 'pb' | 'pma' | 'pa'
export type StitchOperation = 'slip-knot' | 'chain' | 'stitch' | 'increase' | 'decrease' | 'slip-stitch' | 'magic-ring' | 'turn' | 'repeat' | 'color-change' | 'join' | 'mark' | 'back-loop' | 'stuff' | 'finish' | 'close'

export interface CrochetInstruction {
  operation: StitchOperation
  count: number
}

export interface CrochetGauge {
  stitchesPer10cm: number
  rowsPer10cm: number
  yarn: 'Algodón' | 'Lana' | 'Acrílico'
  thicknessMm: number
  hookMm: number
  stitch: Stitch
  seamAllowanceCm: number
}

export interface GaugeSample {
  stitches: number
  rows: number
  widthCm: number
  heightCm: number
}

export interface CrochetRow {
  index: number
  instructions: CrochetInstruction[]
  expectedStitchCount: number
  notation: string
}

interface Dimensions {
  width: number
  height: number
}

export interface CrochetPattern {
  id: string
  label: string
  faceIds: string[]
  rows: CrochetRow[]
  estimatedDimensions: Dimensions
  targetDimensions: Dimensions
  error: Dimensions
  totalStitches: number
  status: 'Generado automáticamente' | 'Experimental'
  stitch: Stitch
  notes: string[]
  circular: boolean
  finish: CrochetInstruction[]
}

interface Seam {
  edgeId: string
  faces: [string, string]
  vertices: [number, number]
  counts: [number, number]
  warning: boolean
}

interface Step {
  title: string
  description: string
  edgeIds: string[]
  faceIds: string[]
}

export interface AssemblyPlan {
  pieces: { label: string; quantity: number; faceIds: string[] }[]
  seams: Seam[]
  steps: Step[]
}

export interface CrochetProject {
  strategy: 'faces' | 'rounds'
  patterns: CrochetPattern[]
  assembly: AssemblyPlan
  feasibility: {
    status: 'Viable preliminarmente' | 'Requiere ajustes' | 'Experimental' | 'No recomendado con la configuración actual'
    reasons: string[]
    suggestions: string[]
  }
}

export const defaultGauge: CrochetGauge = {
  stitchesPer10cm: 20,
  rowsPer10cm: 22,
  yarn: 'Algodón',
  thicknessMm: 2,
  hookMm: 3.5,
  stitch: 'pb',
  seamAllowanceCm: 0,
}

export const stitchNames: Record<Stitch, string> = { pb: 'punto bajo', pma: 'punto medio alto', pa: 'punto alto' }
const liftingChains: Record<Stitch, number> = { pb: 1, pma: 2, pa: 3 }

export function calibrateGauge(sample: GaugeSample): Pick<CrochetGauge, 'stitchesPer10cm' | 'rowsPer10cm'> {
  if (Object.values(sample).some(value => !Number.isFinite(value) || value <= 0)
      || !Number.isSafeInteger(sample.stitches) || !Number.isSafeInteger(sample.rows)) {
    throw new Error('Introduce conteos enteros positivos y medidas mayores que cero.')
  }
  return {
    stitchesPer10cm: 10 * sample.stitches / sample.widthCm,
    rowsPer10cm: 10 * sample.rows / sample.heightCm,
  }
}

export function formatInstruction({ operation, count }: CrochetInstruction, stitch: Stitch = 'pb'): string {
  const labels: Record<StitchOperation, string> = {
    'slip-knot': 'nudo corredizo',
    chain: `${count} cad`,
    stitch: `${count} ${stitch}`,
    increase: `${count} aum`,
    decrease: `${count} dism`,
    'slip-stitch': `${count} pd`,
    'magic-ring': 'anillo mágico',
    turn: 'girar',
    repeat: `repetir ×${count}`,
    'color-change': 'cambiar color',
    join: 'unir',
    mark: 'marcar inicio de vuelta',
    'back-loop': 'tejer por la hebra de atrás',
    stuff: 'introducir el relleno',
    finish: 'rematar y esconder la hebra',
    close: 'pasar la hebra por los bucles delanteros y cerrar',
  }
  return labels[operation]
}

const instruction = (operation: StitchOperation, count = 1): CrochetInstruction => ({ operation, count })

function row(index: number, expectedStitchCount: number, instructions: CrochetInstruction[], stitch: Stitch): CrochetRow {
  return { index, expectedStitchCount, instructions, notation: instructions.map(item => formatInstruction(item, stitch)).join(' · ') }
}

function mergeInstruction(result: CrochetInstruction[], operation: StitchOperation) {
  const previous = result[result.length - 1]!
  if (previous?.operation === operation) previous.count += 1
  else result.push(instruction(operation))
}

function compileTransition(previous: number, next: number, side: 'center' | 'spread'): CrochetInstruction[] {
  if (next > 2 * previous || 2 * next < previous || next <= 0) throw new Error('Transición de puntos incompatible.')
  const delta = Math.abs(next - previous)
  const reduction = next < previous
  const totalActions = reduction ? next : previous
  const shaping = reduction ? 'decrease' : 'increase'
  const result: CrochetInstruction[] = []
  for (let index = 0; index < totalActions; index += 1) {
    const atEdge = index < Math.floor(delta / 2) || index >= totalActions - Math.ceil(delta / 2)
    const spaced = Math.floor((index + 1) * delta / totalActions + 0.5) > Math.floor(index * delta / totalActions + 0.5)
    mergeInstruction(result, (side === 'center' ? atEdge : spaced) ? shaping : 'stitch')
  }
  return result
}

export function validatePattern(pattern: CrochetPattern): string[] {
  const errors: string[] = []
  if (!pattern.rows.length) errors.push('El patrón necesita al menos una fila o ronda.')
  let previous = 0
  for (const [index, item] of pattern.rows.entries()) {
    if (item.index !== index + 1) errors.push('La numeración de las filas o rondas debe ser consecutiva.')
    let used = 0
    let produced = 0
    for (const op of item.instructions) {
      if (!Number.isSafeInteger(op.count) || op.count <= 0) errors.push(`Fila ${item.index}: conteo inválido.`)
      if (op.operation === 'stitch') { used += op.count; produced += op.count }
      if (op.operation === 'increase') { used += op.count; produced += 2 * op.count }
      if (op.operation === 'decrease') { used += 2 * op.count; produced += op.count }
    }
    if (previous > 0 && used !== previous) errors.push(`Fila ${item.index}: consume ${used} puntos de ${previous} disponibles.`)
    if (produced !== item.expectedStitchCount || produced < 1) errors.push(`Fila ${item.index}: producción de puntos inconsistente.`)
    const chain = item.instructions.find(op => op.operation === 'chain')?.count
    if (pattern.circular) {
      if (index === 0 && !item.instructions.some(op => op.operation === 'magic-ring')) errors.push('Falta el anillo mágico.')
      if (chain !== undefined || item.instructions.some(op => op.operation === 'turn')) errors.push(`Vuelta ${item.index}: una espiral no lleva cadeneta de giro.`)
    } else {
      const expectedChain = liftingChains[pattern.stitch] + (index === 0 ? produced : 0)
      if (chain !== expectedChain) errors.push(`Fila ${item.index}: se esperaban ${expectedChain} cadenetas.`)
      if (index > 0 && !item.instructions.some(op => op.operation === 'turn')) errors.push(`Fila ${item.index}: falta el giro.`)
    }
    if (index === 0 && item.instructions.some(op => op.operation === 'increase' || op.operation === 'decrease')) {
      errors.push('La base debe establecerse con puntos simples.')
    }
    previous = produced
  }
  return errors
}

function facePlane(mesh: Mesh, face: Face): Vec2[] {
  const lengths = face.vertices.map((vertex, index) => distance(mesh.vertices[face.vertices[(index + 1) % face.vertices.length]!]!, mesh.vertices[vertex]!))
  const baseline = lengths.reduce((longest, length, index) => length > lengths[longest]! + 1e-8 ? index : longest, 0)
  const origin = mesh.vertices[face.vertices[baseline]!]!
  const u = unit(minus(mesh.vertices[face.vertices[(baseline + 1) % face.vertices.length]!]!, origin))
  const v = cross(face.normal, u)
  return face.vertices.map(index => {
    const delta = minus(mesh.vertices[index]!, origin)
    return [dot(delta, u), dot(delta, v)]
  })
}

function section(points: Vec2[], y: number): Vec2 {
  const xs: number[] = []
  for (let i = 0; i < points.length; i += 1) {
    const [x1, y1] = points[i]!
    const [x2, y2] = points[(i + 1) % points.length]!
    if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + (x2 - x1) * (y - y1) / (y2 - y1))
  }
  if (xs.length !== 2) throw new Error('El patrón por filas necesita un contorno convexo con dos cruces por fila.')
  return [Math.min(...xs), Math.max(...xs)]
}

function polygonKey(mesh: Mesh, face: Face): string {
  const lengths = face.vertices.map((vertex, index) => distance(mesh.vertices[face.vertices[(index + 1) % face.vertices.length]!]!, mesh.vertices[vertex]!))
  const signatures = [1, -1].flatMap(direction => lengths.map((_, start) => lengths.map((_, offset) => {
    const index = (start + direction * offset + lengths.length) % lengths.length
    const edgeIndex = (index + (direction === -1 ? -1 : 0) + lengths.length) % lengths.length
    return `${lengths[edgeIndex]!.toFixed(5)}:${face.angles[index]!.toFixed(5)}`
  }).join('|')))
  return signatures.sort()[0]!
}

function summarizePattern(pattern: Omit<CrochetPattern, 'error' | 'totalStitches'>): CrochetPattern {
  const { targetDimensions, estimatedDimensions } = pattern
  const result = {
    ...pattern,
    totalStitches: pattern.rows.reduce((sum, item) => sum + item.expectedStitchCount, 0),
    error: { width: estimatedDimensions.width - targetDimensions.width, height: estimatedDimensions.height - targetDimensions.height },
  }
  const errors = validatePattern(result)
  if (errors.length) throw new Error(errors.join(' '))
  return result
}

export function generatePolygonPattern(id: string, label: string, points: Vec2[], gauge: CrochetGauge, faceIds: string[] = []): CrochetPattern {
  assertGauge(gauge)
  if (points.length < 3 || points.some(point => point.some(value => !Number.isFinite(value)))) {
    throw new Error('El contorno necesita al menos tres coordenadas finitas.')
  }
  const columns = gauge.stitchesPer10cm / 10
  const density = gauge.rowsPer10cm / 10
  const minY = Math.min(...points.map(point => point[1]))
  const width = Math.max(...points.map(point => point[0])) - Math.min(...points.map(point => point[0]))
  const height = Math.max(...points.map(point => point[1])) - minY
  if (!(width > 0 && height > 0)) throw new Error('El contorno tiene dimensiones nulas.')
  const tolerance = Math.max(width, height) ** 2 * 1e-10
  const turns = points.map(([x, y], index) => {
    const [ax, ay] = points[(index + 1) % points.length]!
    const [bx, by] = points[(index + 2) % points.length]!
    return (ax - x) * (by - ay) - (ay - y) * (bx - ax)
  })
  const validTurns = turns.some(value => value > tolerance) !== turns.some(value => value < -tolerance)
  if (!validTurns || new Set(points.map(point => point.join(','))).size !== points.length) {
    throw new Error('El patrón por filas requiere un contorno convexo con vértices únicos.')
  }
  const margin = gauge.seamAllowanceCm
  const targetDimensions = { width: width + margin * 2, height: height + margin * 2 }
  const numRows = Math.max(1, Math.round(targetDimensions.height * density))
  if (numRows > 2000 || targetDimensions.width * columns > 2000) throw new Error('El patrón supera 2000 filas o puntos por fila. Reduce el tamaño o la densidad.')
  const turn = liftingChains[gauge.stitch]
  const rows: CrochetRow[] = []
  let clamped = 0
  let biased = false
  for (let index = 0; index < numRows; index += 1) {
    const y = minY + (index + 0.5) * height / numRows
    const [left, right] = section(points, y)
    if (index > 0) {
      const [priorLeft, priorRight] = section(points, y - height / numRows)
      biased ||= Math.abs((priorLeft + priorRight - left - right) * columns / 2) > 0.45
    }
    const desired = Math.max(1, Math.round((right - left + margin * 2) * columns))
    const previous = rows[index - 1]?.expectedStitchCount
    const count = previous === undefined ? desired : Math.min(2 * previous, Math.max(Math.ceil(previous / 2), desired))
    clamped += Number(count !== desired)
    const steps = previous === undefined
      ? [instruction('slip-knot'), instruction('chain', count + turn), instruction('stitch', count)]
      : [instruction('turn'), instruction('chain', turn), ...compileTransition(previous, count, 'center')]
    rows.push(row(index + 1, count, steps, gauge.stitch))
  }
  const rectangle = points.length === 4 && points.every((point, index) => {
    const next = points[(index + 1) % points.length]!
    return Math.abs(point[0] - next[0]) < 1e-7 || Math.abs(point[1] - next[1]) < 1e-7
  })
  const notes = [`La cadeneta de giro (${turn}) no cuenta como punto. En la primera fila, inserta el ganchillo en la cadeneta ${turn + 1} desde el ganchillo.`, 'Prueba la muestra con el punto y la tensión que usarás en todas las piezas.']
  if (!rectangle) notes.push('La forma se aproxima por el ancho de cada fila y distribuye el modelado entre los extremos.')
  if (biased) notes.push('El contorno cambia de centro al subir. La distribución simétrica no reproduce con precisión la inclinación lateral.')
  if (clamped) notes.push(`${clamped} filas se ajustaron para que un aumento o disminución simple consuma exactamente la fila anterior.`)
  if (margin) notes.push('El margen se añade al ancho de las filas y a la altura objetivo. En piezas inclinadas es una aproximación.')
  return summarizePattern({
    id, label, faceIds, rows, targetDimensions, notes, circular: false, stitch: gauge.stitch,
    estimatedDimensions: { width: Math.max(...rows.map(item => item.expectedStitchCount)) / columns, height: numRows / density },
    status: rectangle && gauge.stitch === 'pb' ? 'Generado automáticamente' : 'Experimental',
    finish: [instruction('finish')],
  })
}

function assertGauge(gauge: CrochetGauge) {
  const values = [gauge.stitchesPer10cm, gauge.rowsPer10cm, gauge.thicknessMm, gauge.hookMm]
  if (values.some(value => !Number.isFinite(value) || value <= 0)
      || !Number.isFinite(gauge.seamAllowanceCm) || gauge.seamAllowanceCm < 0) {
    throw new Error('Usa una densidad y grosores positivos y un margen de costura mayor o igual a cero.')
  }
}

function sectionRadii(length: number, density: number, radiusAt: (t: number) => number): number[] {
  if (length < 1e-9) return []
  const count = Math.max(1, Math.round(length * density))
  if (count > 2000) throw new Error('Una sección curva supera 2000 rondas. Reduce el tamaño o la densidad.')
  return Array.from({ length: count }, (_, index) => radiusAt((index + 0.5) / count))
}

function continuousPattern(mesh: Mesh, gauge: CrochetGauge): { pattern: CrochetPattern; fillRound: number } {
  const curved = mesh.curved
  if (!curved) throw new Error('Se necesita un perfil de revolución.')
  const { kind, radius, topRadius, height } = curved
  const columns = gauge.stitchesPer10cm / 10
  const density = gauge.rowsPer10cm / 10
  const rimRounds: number[] = []
  const pathSections: { length: number; radii: number[] }[] = []
  function add(length: number, profile: (t: number) => number, rim = false) {
    if (rim) rimRounds.push(pathSections.reduce((count, section) => count + section.radii.length, 0) + 1)
    pathSections.push({ length, radii: sectionRadii(length, density, profile) })
  }
  if (kind === 'sphere') {
    add(Math.PI * radius, t => radius * Math.sin(Math.PI * t))
  } else {
    // Start at the smaller end to keep the closure along the larger base accessible.
    const near = Math.min(radius, topRadius)
    const far = Math.max(radius, topRadius)
    add(near, t => near * t)
    add(Math.hypot(height, far - near), t => near + (far - near) * t, near > 0)
    add(far, t => far * (1 - t), true)
  }
  const circumferenceFactor = 2 * Math.PI * columns
  const desired = pathSections.flatMap(section => section.radii.map(r => Math.max(4, Math.round(circumferenceFactor * r))))
  if (desired.length > 2000 || Math.max(...desired) > 2000) throw new Error('El patrón supera 2000 rondas o puntos por ronda. Reduce tamaño o densidad.')
  if (kind === 'sphere' && desired.length > 2) {
    desired[0] = Math.min(8, desired[0]!)
    desired[desired.length - 1] = Math.min(6, desired[desired.length - 1]!)
  }
  const rows: CrochetRow[] = []
  let clamped = 0
  let added = 0
  for (const [index, target] of desired.entries()) {
    const previous = rows[index - 1]?.expectedStitchCount
    // Interpolate any transitions that exceed six changes in the equatorial/broad region.
    const permittedIncrease = previous === undefined ? target : Math.min(previous * 2, previous + 8)
    const permittedDecrease = previous === undefined ? target : Math.max(Math.ceil(previous / 2), previous - 8)
    const count = Math.min(permittedIncrease, Math.max(permittedDecrease, target))
    clamped += Number(count !== target)
    const steps = previous === undefined
      ? [instruction('magic-ring'), instruction('stitch', count), instruction('mark')]
      : [...(rimRounds.includes(index + 1) ? [instruction('back-loop')] : []), ...compileTransition(previous, count, 'spread')]
    rows.push(row(index + 1, count, steps, 'pb'))
  }
  while (rows.at(-1)!.expectedStitchCount > 6) {
    const previous = rows.at(-1)!.expectedStitchCount
    const next = Math.max(6, Math.ceil(previous / 2), previous - 8)
    rows.push(row(rows.length + 1, next, compileTransition(previous, next, 'spread'), 'pb'))
    added += 1
  }
  const peak = Math.max(...rows.map(item => item.expectedStitchCount))
  const peakRound = rows.findIndex(item => item.expectedStitchCount === peak)
  const fillIndex = rows.findIndex((item, index) => index > peakRound && item.expectedStitchCount <= Math.max(10, peak * 0.6))
  const fillRound = Math.max(1, fillIndex === -1 ? rows.length - 1 : fillIndex)
  const radialWidth = 2 * Math.max(radius, topRadius)
  const meridian = pathSections.reduce((sum, section) => sum + section.length, 0)
  const notes = [
    'Trabaja en espiral con punto bajo y marca el primer punto de cada vuelta. No cierres cada vuelta con punto deslizado.',
    fillRound < rows.length
      ? `Añade relleno antes de trabajar la vuelta ${fillRound + 1}. Distribúyelo en pequeñas porciones.`
      : 'Añade relleno inmediatamente antes de fruncir la abertura final.',
    'El ancho estimado se obtiene de la circunferencia más grande. La altura del diagrama es longitud de recorrido por la superficie.',
  ]
  if (rimRounds.length) notes.push('En cada cambio de sección, la vuelta por hebra trasera define el borde aproximado entre base y pared.')
  if (gauge.stitch !== 'pb') notes.push('El tejido continuo emplea punto bajo. Repite la muestra con punto bajo para calibrar sus dimensiones.')
  if (gauge.seamAllowanceCm > 0) notes.push('El margen de costura se usa solo en construcciones con piezas.')
  if (clamped || added) notes.push(`Se ajustaron ${clamped} rondas del perfil y se añadieron ${added} rondas de cierre para controlar el ritmo de cambios.`)
  return {
    fillRound,
    pattern: summarizePattern({
      id: 'continuo',
      label: `${mesh.name} en espiral`,
      faceIds: [],
      rows,
      circular: true,
      stitch: 'pb',
      targetDimensions: { width: radialWidth, height: meridian },
      estimatedDimensions: { width: peak / columns / Math.PI, height: rows.length / density },
      status: 'Experimental',
      notes,
      finish: [instruction('close'), instruction('finish')],
    }),
  }
}

export function generateCirclePattern(id: string, radius: number, gauge: CrochetGauge): CrochetPattern {
  assertGauge(gauge)
  if (gauge.stitch !== 'pb') throw new Error('Calibra la muestra con punto bajo para el círculo.')
  if (!Number.isFinite(radius) || radius <= 0) throw new Error('El radio debe ser positivo.')
  const density = gauge.rowsPer10cm / 10
  const columns = gauge.stitchesPer10cm / 10
  const radii = sectionRadii(radius, density, t => radius * t)
  if (2 * Math.PI * radius * columns > 2000) throw new Error('El círculo supera 2000 puntos por ronda.')
  const rows: CrochetRow[] = []
  let clamped = 0
  radii.forEach((r, index) => {
    const previous = rows[index - 1]?.expectedStitchCount
    const desired = Math.max(3, Math.round(2 * Math.PI * r * columns))
    const count = previous === undefined ? desired : Math.min(2 * previous, desired)
    clamped += Number(count !== desired)
    const steps = previous === undefined
      ? [instruction('magic-ring'), instruction('stitch', count), instruction('mark')]
      : compileTransition(previous, count, 'spread')
    rows.push(row(index + 1, count, steps, 'pb'))
  })
  const diameter = 2 * radius
  const actualDiameter = rows.at(-1)!.expectedStitchCount / (columns * Math.PI)
  return summarizePattern({
    id, label: 'Círculo', faceIds: [], rows, circular: true, status: 'Experimental', stitch: 'pb',
    targetDimensions: { width: diameter, height: diameter },
    estimatedDimensions: { width: actualDiameter, height: 2 * rows.length / density },
    notes: ['Teje en espiral desde el centro con un marcador de vueltas.', 'Comprueba que la muestra se mantenga plana. La tensión puede curvar el disco.', ...(clamped ? [`${clamped} vueltas ajustadas para mantener aumentos realizables.`] : [])],
    finish: [instruction('finish')],
  })
}

function buildAssembly(mesh: Mesh, patterns: CrochetPattern[], gauge: CrochetGauge): AssemblyPlan {
  const coordinates = new Map(mesh.faces.map(face => {
    const outline = facePlane(mesh, face)
    return [face.id, new Map(face.vertices.map((vertex, index) => [vertex, outline[index]!]))]
  }))
  function estimateEdge(faceId: string, [start, finish]: [number, number]): number {
    const points = coordinates.get(faceId)!
    const [ax, ay] = points.get(start)!
    const [bx, by] = points.get(finish)!
    return Math.max(1, Math.round(Math.hypot(
      (ax - bx) * gauge.stitchesPer10cm / 10,
      (ay - by) * gauge.rowsPer10cm / 10,
    )))
  }
  const seams: Seam[] = mesh.edges.map(edge => {
    const counts: [number, number] = [estimateEdge(edge.faces[0], edge.vertices), estimateEdge(edge.faces[1], edge.vertices)]
    const variation = Math.abs(counts[0] - counts[1])
    const allowable = Math.max(feasibilityThresholds.minSeamDifference, Math.min(...counts) * feasibilityThresholds.relativeSeamDifference)
    return { edgeId: edge.id, faces: edge.faces, vertices: edge.vertices, counts, warning: variation > allowable }
  })
  const firstFace = mesh.faces[0]!.id
  const seen = new Set<string>([firstFace])
  const tree = new Set<string>()
  const queue = [firstFace]
  const steps: Step[] = [{
    title: 'Preparar las piezas',
    description: 'Teje las cantidades indicadas. Deja una hebra larga y marca ambos extremos de cada arista con su código.',
    edgeIds: [],
    faceIds: [firstFace],
  }]
  function sew(seam: Seam, title: string): Step {
    const endpoints = seam.vertices.map(index => 'V' + (index + 1)).join(' y ')
    return {
      title,
      description: seam.warning
        ? `Alinea las esquinas de ${seam.faces.join(' y ')}. La estimación de apoyos es ${seam.counts.join(' frente a ')}. Mide ambas piezas y ajusta la tensión o la densidad antes de coser si los bordes no se alinean.`
        : `Enfrenta ${seam.faces.join(' y ')} por ${seam.edgeId}. Alinea los extremos ${endpoints} con marcadores y cose con aguja lanera tomando apoyos uniformes.`,
      edgeIds: [seam.edgeId],
      faceIds: seam.faces,
    }
  }
  for (const face of queue) {
    for (const seam of seams) {
      if (!seam.faces.includes(face)) continue
      const other = seam.faces[seam.faces[0] === face ? 1 : 0]
      if (seen.has(other)) continue
      queue.push(other)
      seen.add(other)
      tree.add(seam.edgeId)
      steps.push(sew(seam, `Incorporar ${other} por ${seam.edgeId}`))
    }
  }
  const remaining = seams.filter(seam => !tree.has(seam.edgeId))
  const opening = remaining.reduce((chosen, seam) => !chosen || Math.min(...seam.counts) > Math.min(...chosen.counts) ? seam : chosen, undefined as Seam | undefined)
  for (const seam of remaining) {
    if (seam !== opening) steps.push(sew(seam, `Cerrar la costura ${seam.edgeId}`))
  }
  if (opening) {
    steps.push({
      title: `Rellenar por ${opening.edgeId}`,
      description: 'Deja esta arista abierta. Introduce el relleno en porciones pequeñas, primero en los vértices. Comprueba que los bordes pueden encontrarse sin tensar las caras.',
      edgeIds: [opening.edgeId],
      faceIds: opening.faces,
    }, sew(opening, `Cerrar la abertura ${opening.edgeId}`), {
      title: 'Rematar',
      description: 'Asegura la costura con dos pasadas, esconde la hebra dentro de la pieza y revisa los vértices.',
      edgeIds: [],
      faceIds: opening.faces,
    })
  }
  return {
    pieces: patterns.map(pattern => ({ label: pattern.label, quantity: pattern.faceIds.length, faceIds: pattern.faceIds })),
    seams,
    steps,
  }
}

export const feasibilityThresholds = {
  minEdgeSupports: 3,
  minSeamDifference: 1,
  relativeSeamDifference: 0.12,
  minFaceRows: 3,
  minFaceAreaInStitches: 6,
  minAngleDegrees: 30,
  significantRelativeError: 0.15,
  lotsOfSeams: 30,
  lotsOfFaces: 18,
  visibleYarnThicknessCmRatio: 0.22,
}

function assess(mesh: Mesh, patterns: CrochetPattern[], assembly: AssemblyPlan, gauge: CrochetGauge): CrochetProject['feasibility'] {
  const t = feasibilityThresholds
  const reasons: string[] = []
  const suggestions = new Set<string>()
  const short = assembly.seams.filter(seam => Math.min(...seam.counts) < t.minEdgeSupports).length
  const thin = patterns.some(pattern => pattern.rows.length < t.minFaceRows)
  const minArea = mesh.curved ? Infinity : Math.min(...mesh.faces.map(face => face.area))
  const small = minArea * gauge.stitchesPer10cm * gauge.rowsPer10cm / 100 < t.minFaceAreaInStitches
  const mismatch = assembly.seams.filter(seam => seam.warning).length
  const deviation = patterns.some(pattern => Math.max(
    Math.abs(pattern.error.width) / pattern.targetDimensions.width,
    Math.abs(pattern.error.height) / pattern.targetDimensions.height,
  ) > t.significantRelativeError)
  const minAngle = mesh.curved ? Infinity : Math.min(...mesh.faces.flatMap(face => face.angles))
  const relevantWidth = mesh.curved ? mesh.curved.radius * 2 : Math.min(...mesh.edges.map(edge => edge.length))
  const thick = gauge.thicknessMm / 10 > relevantWidth * t.visibleYarnThicknessCmRatio
  if (short || thin || small) {
    reasons.push('Hay piezas pequeñas o aristas con pocos apoyos de costura para esta densidad.')
    suggestions.add('Aumenta las dimensiones o usa hilo más fino y vuelve a medir la muestra.')
  }
  if (mismatch) {
    reasons.push(`${mismatch} costuras pueden tener conteos distintos en sus dos bordes.`)
    suggestions.add('Comprueba la longitud real de los bordes sobre la mesa y reparte las puntadas de unión.')
  }
  if (deviation) {
    reasons.push('La discretización supera el 15 % de desviación en al menos una dimensión del patrón.')
    suggestions.add('Ajusta el tamaño o la densidad hasta que las dimensiones estimadas se acerquen a las deseadas.')
  }
  if (minAngle < t.minAngleDegrees) {
    reasons.push('Los ángulos menores de 30° pueden redondearse durante el tejido.')
    suggestions.add('Usa una muestra más fina o prueba una geometría con ángulos más abiertos.')
  }
  if (thick) {
    reasons.push('El grosor del hilo es considerable respecto a la menor dimensión relevante.')
    suggestions.add('Prueba un hilo más fino y calibra de nuevo la muestra.')
  }
  const complex = assembly.seams.length > t.lotsOfSeams || mesh.faces.length > t.lotsOfFaces && !mesh.curved
  if (complex) reasons.push('El número de piezas o costuras eleva la dificultad del ensamblaje.')
  const continuousGaugeMismatch = Boolean(mesh.curved && gauge.stitch !== 'pb')
  if (continuousGaugeMismatch) {
    reasons.push('La densidad corresponde a un punto distinto del punto bajo usado en las vueltas.')
    suggestions.add('Calibra la muestra de nuevo con punto bajo antes de empezar.')
  }
  if (mesh.curved) reasons.push('Las vueltas aproximan la curvatura. La tensión y el relleno cambian el perfil final.')
  else reasons.push('El relleno puede abombar las caras y redondear los vértices.')
  const experimental = patterns.some(pattern => pattern.status === 'Experimental')
  if (experimental) suggestions.add('Teje y mide una pieza antes de preparar el proyecto completo.')
  return {
    status: short || thin || small ? 'No recomendado con la configuración actual'
      : mismatch || deviation || thick || continuousGaugeMismatch || minAngle < t.minAngleDegrees ? 'Requiere ajustes'
      : experimental || complex ? 'Experimental' : 'Viable preliminarmente',
    reasons,
    suggestions: [...suggestions],
  }
}

export function generateCrochet(mesh: Mesh, gauge: CrochetGauge): CrochetProject {
  assertGauge(gauge)
  if (mesh.curved) {
    const { pattern, fillRound } = continuousPattern(mesh, gauge)
    const patterns = [pattern]
    const assembly: AssemblyPlan = {
      pieces: [{ label: pattern.label, quantity: 1, faceIds: [] }],
      seams: [],
      steps: [
        { title: 'Empezar en el extremo estrecho', description: 'Haz un anillo mágico y coloca un marcador en el primer punto. Sigue las vueltas del patrón.', edgeIds: [], faceIds: [] },
        { title: `Rellenar después de la vuelta ${fillRound}`, description: 'Inserta relleno en pequeñas porciones mientras la abertura permite trabajar. Mantén los bucles libres para completar las vueltas.', edgeIds: [], faceIds: [] },
        { title: 'Cerrar y rematar', description: 'Corta dejando una hebra larga. Pásala por los bucles delanteros de la última vuelta, frunce y esconde el extremo.', edgeIds: [], faceIds: [] },
      ],
    }
    return { strategy: 'rounds', patterns, assembly, feasibility: assess(mesh, patterns, assembly, gauge) }
  }
  const groups = new Map<string, Face[]>()
  for (const face of mesh.faces) {
    const key = polygonKey(mesh, face)
    const group = groups.get(key)
    if (group) group.push(face)
    else groups.set(key, [face])
  }
  const sideNames: Record<number, string> = { 3: 'Triángulo', 4: 'Cuadrilátero', 5: 'Pentágono', 6: 'Hexágono', 8: 'Octágono', 10: 'Decágono' }
  const patterns = [...groups.values()].map((faces, index) => {
    const points = facePlane(mesh, faces[0]!)
    const sides = points.length
    const regularQuad = sides === 4 && faces[0]!.angles.every(angle => Math.abs(angle - 90) < 1e-6)
    const allEqual = faces[0]!.vertices.every((vertex, i) => {
      const asLength = distance(mesh.vertices[vertex]!, mesh.vertices[faces[0]!.vertices[(i + 1) % sides]!]!)
      return Math.abs(asLength - faces[0]!.perimeter / sides) < 1e-7
    })
    const name = regularQuad ? (allEqual ? 'Cuadrado' : 'Rectángulo') : (sideNames[sides] ?? `Polígono de ${sides} lados`)
    return generatePolygonPattern(`pieza-${index + 1}`, name, points, gauge, faces.map(face => face.id))
  })
  const assembly = buildAssembly(mesh, patterns, gauge)
  return { strategy: 'faces', patterns, assembly, feasibility: assess(mesh, patterns, assembly, gauge) }
}

export function generateSectorPattern(id: string, radius: number, angleDegrees: number, gauge: CrochetGauge): CrochetPattern {
  if (!Number.isFinite(radius) || radius <= 0 || !Number.isFinite(angleDegrees) || angleDegrees <= 0 || angleDegrees > 180) {
    throw new Error('Usa un radio positivo y un ángulo mayor que 0° y de hasta 180° para un sector por filas.')
  }
  const halfAngle = angleDegrees * Math.PI / 360
  const subdivisions = Math.max(8, Math.ceil(angleDegrees / 5))
  const points: Vec2[] = [[0, 0]]
  for (let index = 0; index <= subdivisions; index += 1) {
    const angle = -halfAngle + 2 * halfAngle * index / subdivisions
    points.push([radius * Math.sin(angle), radius * Math.cos(angle)])
  }
  const pattern = generatePolygonPattern(id, 'Sector circular', points, gauge)
  return { ...pattern, notes: [...pattern.notes, 'El arco se aproxima con segmentos pequeños antes de calcular el patrón por filas.'] }
}

export function patternSvg(pattern: CrochetPattern, options: { fromRow?: number; toRow?: number } = {}): string {
  const rows = pattern.rows.slice(Math.max(0, (options.fromRow ?? 1) - 1), options.toRow)
  const columns = Math.max(1, ...rows.map(item => item.expectedStitchCount))
  const compact = rows.length * columns > 18000
  const width = compact ? 680 : Math.max(350, 72 + 16 * columns)
  const unit = (width - 72) / columns
  const height = 88 + rows.length * 22
  const prefix = pattern.circular ? 'V' : 'F'
  const strokeLabel = { pb: '× punto bajo', pma: 'T punto medio alto', pa: 'Ŧ punto alto' }[pattern.stitch]
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Diagrama de crochet por ${pattern.circular ? 'vueltas' : 'filas'}">`,
    `<rect width="${width}" height="${height}" fill="#fff" rx="8"/>`,
    `<text x="18" y="25" fill="#25374b" font-family="system-ui, sans-serif" font-size="13">${pattern.circular ? 'Vueltas en espiral · lectura desde abajo' : 'Filas alternadas · primera fila abajo'}</text>`,
    '<g fill="none" stroke="#0e766c" stroke-width="1.4">',
  ]
  function symbol(x: number, y: number, operation: StitchOperation, size: number): string {
    const centeredX = x + size / 2
    const symbolScale = Math.max(0.4, Math.min(1, size / 12))
    if (operation === 'chain') return `<ellipse cx="${centeredX}" cy="${y}" rx="${4 * symbolScale}" ry="2.7"/>`
    if (operation === 'increase' || operation === 'decrease') {
      const sign = operation === 'increase' ? 1 : -1
      return `<path d="M${centeredX - size * 0.36},${y - sign * 5} L${centeredX},${y + sign * 4} L${centeredX + size * 0.36},${y - sign * 5} M${centeredX - size * 0.32},${y} h${size * 0.64}"/>`
    }
    if (pattern.stitch === 'pb') return `<path d="M${centeredX - 3.5 * symbolScale},${y - 4} l${7 * symbolScale},8 m-${7 * symbolScale},0 l${7 * symbolScale},-8"/>`
    const crossbar = pattern.stitch === 'pa' ? ` M${centeredX - 2.5 * symbolScale},${y + 1} l${5 * symbolScale},-2` : ''
    return `<path d="M${centeredX},${y + 5} v-10 m-${3.5 * symbolScale},0 h${7 * symbolScale}${crossbar}"/>`
  }
  rows.forEach((item, index) => {
    const y = 44 + (rows.length - index - 1) * 22
    const reversed = !pattern.circular && item.index % 2 === 1
    const length = item.expectedStitchCount * unit
    const left = 49 + ((width - 72) - length) / 2
    parts.push(`<text x="12" y="${y + 4}" fill="#43566b" stroke="none" font-family="monospace" font-size="10">${prefix}${item.index}</text>`)
    parts.push(`<path stroke="#e4efec" d="M49,${y + 9} H${width - 16}"/>`)
    if (!pattern.circular) {
      const direction = reversed ? `M${width - 10},${y - 3} l-5,3 l5,3` : `M${width - 15},${y - 3} l5,3 l-5,3`
      parts.push(`<path stroke="#8ba5a3" d="${direction}"/>`)
    }
    let offset = 0
    for (const itemInstruction of item.instructions) {
      const { operation, count } = itemInstruction
      if (operation === 'magic-ring') {
        parts.push(`<ellipse cx="${left + length / 2}" cy="${y + 13}" rx="${Math.max(8, length / 3)}" ry="4" stroke-dasharray="2 2"/>`)
      }
      if (operation === 'chain') {
        if (item.index === 1 && !compact) {
          for (let col = 0; col < Math.min(count, item.expectedStitchCount); col += 1) {
            parts.push(symbol(left + col * unit, y + 13, 'chain', unit))
          }
        }
        const lifting = item.index === 1 ? count - item.expectedStitchCount : count
        for (let chain = 0; chain < lifting; chain += 1) {
          parts.push(symbol(reversed ? left + length + 1 : left - 12, y + 8 - chain * 5, 'chain', 10))
        }
      }
      if (operation !== 'stitch' && operation !== 'increase' && operation !== 'decrease') continue
      const size = unit * (operation === 'increase' ? 2 : 1)
      if (compact) {
        const x = left + (reversed ? length - offset - size * count : offset)
        parts.push(`<path opacity="${operation === 'stitch' ? 0.55 : 1}" stroke-width="${operation === 'stitch' ? 2 : 5}" d="M${x},${y} h${size * count}"/>`)
      } else {
        for (let op = 0; op < count; op += 1) {
          const x = left + (reversed ? length - offset - size * (op + 1) : offset + size * op)
          parts.push(symbol(x, y, operation, size))
        }
      }
      offset += count * size
    }
  })
  const label = compact
    ? 'Vista condensada · línea delgada: punto · línea gruesa: modelado'
    : `${strokeLabel}    ○ cadeneta    V aumento    Λ disminución`
  parts.push('</g>', `<text x="18" y="${height - 15}" fill="#43566b" font-family="system-ui, sans-serif" font-size="10">${label}</text>`, '</svg>')
  return parts.join('')
}
