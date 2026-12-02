import { jsPDF } from 'jspdf'
import { meshMetrics, type Mesh, type Vec2, type Vec3 } from '../core/geometry'
import { formatInstruction, patternSvg, stitchNames, type CrochetPattern } from '../core/crochet'
import type { ExportData } from './files'
import { templateHinges, templateLabels, templateTiles } from './netExport'

const ink = '#0f172a'
const accent = '#15803d'
const line = '#86d3a4'
const margin = 12
const pageWidth = 210
const bottom = 281

const format = (value: number) => value.toLocaleString('es', { maximumFractionDigits: 2 })

function polygon(document: jsPDF, points: Vec2[], style: 'S' | 'FD') {
  if (points.length < 3) return
  const [x, y] = points[0]!
  document.lines(points.slice(1).map((point, index) => [point[0] - points[index]![0], point[1] - points[index]![1]]),
    x, y, [1, 1], style, true)
}

function modelDiagram(document: jsPDF, mesh: Mesh, left: number, top: number, width: number, height: number) {
  const horizontal: Vec3 = [Math.SQRT1_2, 0, -Math.SQRT1_2]
  const vertical: Vec3 = [Math.sqrt(1 / 6), -Math.sqrt(2 / 3), Math.sqrt(1 / 6)]
  const forward: Vec3 = [1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3)]
  const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const projected = mesh.vertices.map(point => [dot(point, horizontal), dot(point, vertical)] as Vec2)
  const minX = Math.min(...projected.map(point => point[0]))
  const minY = Math.min(...projected.map(point => point[1]))
  const maxX = Math.max(...projected.map(point => point[0]))
  const maxY = Math.max(...projected.map(point => point[1]))
  const scale = Math.min(width / (maxX - minX), height / (maxY - minY))
  const xPadding = (width - (maxX - minX) * scale) / 2
  const yPadding = (height - (maxY - minY) * scale) / 2
  document.setDrawColor('#166534')
  document.setLineWidth(0.25)
  for (const face of mesh.faces.filter(face => dot(face.normal, forward) > 1e-7)
    .sort((a, b) => dot(a.center, forward) - dot(b.center, forward))) {
    const brightness = 0.43 + dot(face.normal, forward) * 0.5
    document.setFillColor(180 + brightness * 69, 89 + brightness * 148, 70 + brightness * 152)
    polygon(document, face.vertices.map(index => [
      left + xPadding + (projected[index]![0] - minX) * scale,
      top + yPadding + (projected[index]![1] - minY) * scale,
    ]), 'FD')
  }
}

async function rasterPattern(pattern: CrochetPattern) {
  if (typeof document === 'undefined') return undefined
  const svg = new Blob([patternSvg(pattern)], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(svg)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    if (!image.naturalWidth || !image.naturalHeight) return undefined

    const canvas = document.createElement('canvas')
    const scale = Math.min(2, 1400 / Math.max(image.naturalWidth, image.naturalHeight))
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) return undefined
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return { url: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height }
  } catch {
    return undefined
  } finally {
    URL.revokeObjectURL(url)
  }
}

function fallbackPattern(document: jsPDF, pattern: CrochetPattern, x: number, y: number) {
  const rows = pattern.rows
  if (!rows.length) return
  const maxCount = Math.max(1, ...rows.map(row => row.expectedStitchCount))
  const stepX = Math.min(3.5, 170 / maxCount)
  const stepY = Math.min(2, 47 / rows.length)
  document.setDrawColor(accent)
  document.setLineWidth(0.16)
  for (const [index, row] of rows.entries()) {
    const span = row.expectedStitchCount * stepX
    document.line(x - span / 2, y + (rows.length - index) * stepY, x + span / 2, y + (rows.length - index) * stepY)
  }
}

export async function buildPdf(data: ExportData, canvas?: HTMLCanvasElement): Promise<ArrayBuffer> {
  const { mesh, net, crochet, gauge } = data
  const metrics = meshMetrics(mesh)
  const name = data.name ?? mesh.name
  const document = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  document.setProperties({ title: `${name} · Fontex GeoCrochet`, author: 'Fontex GeoCrochet', subject: 'Geometría y patrón de crochet' })
  let y = 19

  function page() {
    document.addPage()
    y = 19
  }

  function room(height: number) {
    if (y + height > bottom) page()
  }

  function text(value: string, size = 10, color = ink) {
    document.setFont('helvetica', 'normal')
    document.setFontSize(size)
    document.setTextColor(color)
    const lines = document.splitTextToSize(value, pageWidth - 2 * margin) as string[]
    const lineHeight = size * 0.44
    for (const piece of lines) {
      room(lineHeight)
      document.text(piece, margin, y)
      y += lineHeight
    }
  }

  function heading(value: string, size = 17) {
    document.setFont('helvetica', 'bold')
    document.setFontSize(size)
    document.setTextColor(ink)
    const lines = document.splitTextToSize(value, pageWidth - 2 * margin) as string[]
    const lineHeight = size * 0.43
    room(Math.min(70, 10 + lineHeight * lines.length))
    for (const piece of lines) {
      room(lineHeight)
      document.text(piece, margin, y)
      y += lineHeight
    }
    y += 2
  }

  text('FONTEX GEO CROCHET  /  FICHA DE CONSTRUCCIÓN', 10, accent)
  y += 5
  heading(name, 27)
  text(crochet.strategy === 'faces' ? 'Tejido por piezas unidas' : 'Tejido continuo por rondas')
  const diagramWidth = 186
  const diagramHeight = 74
  let captured = false
  if (canvas?.width && canvas?.height) {
    try {
      const scale = Math.min(diagramWidth / canvas.width, diagramHeight / canvas.height)
      const width = canvas.width * scale
      const height = canvas.height * scale
      const png = canvas.toDataURL('image/png')
      if (png.startsWith('data:image/png')) {
        document.addImage(png, 'PNG', margin + (diagramWidth - width) / 2, y + 3 + (diagramHeight - height) / 2, width, height)
        captured = true
      }
    } catch {
      captured = false
    }
  }
  if (!captured) modelDiagram(document, mesh, margin, y + 8, diagramWidth, diagramHeight - 12)
  y += diagramHeight + 10

  heading('Geometría ideal')
  if (!mesh.curved) {
    text(`Vértices ${metrics.vertexCount} · Aristas ${metrics.edgeCount} · Caras ${metrics.faceCount}`)
    text(`Característica de Euler: ${metrics.vertexCount} − ${metrics.edgeCount} + ${metrics.faceCount} = ${metrics.euler}`)
  }
  text(`Dimensiones máximas: ${metrics.dimensions.map(format).join(' × ')} cm`)
  text(`Área superficial: ${format(metrics.area)} cm² · Volumen ideal: ${format(metrics.volume)} cm³`)
  text('El volumen físico depende de la tensión, las costuras y la cantidad de relleno.', 9)
  y += 8

  heading('Materiales y calibración')
  text(`${gauge.yarn} de ${format(gauge.thicknessMm)} mm · Ganchillo de ${format(gauge.hookMm)} mm · ${stitchNames[gauge.stitch]}`)
  text('Aguja lanera, marcador de puntos, tijeras, cinta métrica y relleno.')
  text(`${format(gauge.stitchesPer10cm)} puntos y ${format(gauge.rowsPer10cm)} filas por 10 cm.`)
  text(`Margen de costura: ${format(gauge.seamAllowanceCm)} cm.`)
  y += 8

  heading('Viabilidad y validación')
  text(crochet.feasibility.status, 11, accent)
  for (const reason of crochet.feasibility.reasons) text(`• ${reason}`)
  for (const suggestion of crochet.feasibility.suggestions) text(`• ${suggestion}`)
  text('Patrones generados por cálculo. Validación mediante tejido físico pendiente.', 9)
  y += 8

  heading('Lista de piezas')
  for (const pattern of crochet.patterns) {
    text(`${pattern.label} · Cantidad ${Math.max(1, pattern.faceIds.length)}`)
    if (pattern.faceIds.length) text(`Identificadores: ${pattern.faceIds.join(', ')}`, 8)
  }

  for (const pattern of crochet.patterns) {
    page()
    heading(pattern.label, 21)
    text(`Estado: ${pattern.status} · ${pattern.totalStitches} puntos`)
    text(`Medidas objetivo: ${format(pattern.targetDimensions.width)} × ${format(pattern.targetDimensions.height)} cm`)
    text(`Medidas calculadas: ${format(pattern.estimatedDimensions.width)} × ${format(pattern.estimatedDimensions.height)} cm`)
    text(`Desviación estimada: ${format(pattern.error.width)} × ${format(pattern.error.height)} cm`)
    const diagram = await rasterPattern(pattern)
    if (diagram) {
      const scale = Math.min(186 / diagram.width, 98 / diagram.height)
      const width = diagram.width * scale
      const height = diagram.height * scale
      room(height + 10)
      document.addImage(diagram.url, 'PNG', (pageWidth - width) / 2, y + 1, width, height)
      y += height + 9
    } else {
      fallbackPattern(document, pattern, pageWidth / 2, y)
      y += 51
      text('Diagrama de anchura en puntos por fila o ronda', 9)
    }
    for (const note of pattern.notes) text(note, 9)
    y += 5
    heading(crochet.strategy === 'rounds' ? 'Instrucciones por rondas' : 'Instrucciones por filas', 14)
    for (const row of pattern.rows) {
      text(`${row.index}. ${row.notation}  [${row.expectedStitchCount} puntos]`, 9)
    }
    if (pattern.finish.length) {
      y += 5
      text(`Terminación: ${pattern.finish.map(instruction => formatInstruction(instruction, gauge.stitch)).join(' · ')}.`, 9)
    }
  }

  page()
  heading('Secuencia de construcción', 20)
  for (const [index, step] of crochet.assembly.steps.entries()) {
    room(17)
    text(`${index + 1}. ${step.title}`, 11, accent)
    text(step.description)
    const reference = [...step.faceIds, ...step.edgeIds]
    if (reference.length) text(reference.join(' · '), 8)
    y += 4
  }
  if (crochet.assembly.seams.length) {
    y += 5
    heading('Correspondencias de costura', 14)
    for (const seam of crochet.assembly.seams) {
      text(`${seam.edgeId}: ${seam.faces.join(' / ')} · ${seam.counts.join(' / ')} puntos estimados`)
      if (seam.warning) text('Revisar la compatibilidad antes de unir.', 9, accent)
    }
  }

  if (net?.faces.length) {
    const pieces = templateLabels(mesh, net)
    const hinges = templateHinges(mesh, net)
    const tiles = templateTiles(net)
    for (const tile of tiles) {
      page()
      text(`Plantilla 1:1 · Fila/columna ${tile.route}`, 15, accent)
      text('Imprime al 100 %. Solape de 1 cm. Trazo discontinuo: pliegue.', 9)
      const top = 34
      const left = margin
      const width = tile.width * 10
      const height = tile.height * 10
      const mapPoint = ([x, y]: Vec2): Vec2 => [left + (x - tile.left) * 10, top + (y - tile.top) * 10]
      document.saveGraphicsState()
      document.rect(left, top, width, height, null)
      document.clip()
      document.discardPath()
      document.setDrawColor(ink)
      document.setFillColor('#f0fdf4')
      document.setLineWidth(0.3)
      document.setFont('helvetica', 'normal')
      document.setTextColor(ink)
      for (const { face, center, edges } of pieces) {
        polygon(document, face.points.map(mapPoint), 'FD')
        document.setFontSize(8)
        document.text(face.label ?? face.id, ...mapPoint(center), { align: 'center' })
        document.setFontSize(6)
        for (const edge of edges) document.text(edge.id, ...mapPoint([edge.x, edge.y]), { align: 'center' })
      }
      document.setLineWidth(0.55)
      document.setDrawColor('#f0fdf4')
      for (const hinge of hinges) document.line(...mapPoint(hinge.first), ...mapPoint(hinge.second))
      document.setLineDashPattern([1.7, 1.1], 0)
      document.setLineWidth(0.25)
      document.setDrawColor(accent)
      for (const hinge of hinges) document.line(...mapPoint(hinge.first), ...mapPoint(hinge.second))
      document.setLineDashPattern([], 0)
      document.restoreGraphicsState()
      document.setDrawColor(line)
      document.setLineWidth(0.22)
      document.rect(left, top, width, height)
      document.setDrawColor(ink)
      document.line(12, 284, 22, 284)
      document.setFontSize(7)
      document.text('1 cm', 24, 285)
    }
  } else if (net?.message) {
    y += 5
    text(net.message, 9)
  }

  const totalPages = document.getNumberOfPages()
  for (let index = 1; index <= totalPages; index++) {
    document.setPage(index)
    document.setFontSize(7)
    document.setTextColor('#475569')
    document.text(`Fontex GeoCrochet · ${index}/${totalPages}`, 198, 291, { align: 'right' })
  }
  return document.output('arraybuffer')
}
