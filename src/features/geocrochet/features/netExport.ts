import type { Mesh, Vec2 } from '../core/geometry'
import type { Unfolding } from '../core/unfolding'

const xml = (text: string) => text.replace(/[<>&"']/g, character => ({
  '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
})[character] ?? '')

export function templateLabels(mesh: Mesh, net: Unfolding) {
  const edgeIds = new Map(mesh.edges.map(edge => [edge.vertices.slice().sort((a, b) => a - b).join(), edge.id]))
  return net.faces.map(face => {
    const center = face.points.reduce<Vec2>((sum, point) => [sum[0] + point[0], sum[1] + point[1]], [0, 0])
      .map(value => value / face.points.length) as Vec2
    const edges = face.vertexIds.flatMap((vertex, index) => {
      const next = (index + 1) % face.vertexIds.length
      const id = edgeIds.get([vertex, face.vertexIds[next]!].sort((a, b) => a - b).join())
      const first = face.points[index]!
      const second = face.points[next]!
      if (!id || !first || !second) return []
      const x = (first[0] + second[0]) / 2
      const y = (first[1] + second[1]) / 2
      return [{ id, first, second, x: x * 0.88 + center[0] * 0.12, y: y * 0.88 + center[1] * 0.12 }]
    })
    return { face, center, edges }
  })
}

export function templateHinges(mesh: Mesh, net: Unfolding) {
  const layouts = new Map(templateLabels(mesh, net).map(piece => [piece.face.id, piece]))
  return net.hinges.flatMap(hinge => {
    const linkedEdge = layouts.get(hinge.parent)?.edges.find(edge => edge.id === hinge.edgeId)
    return linkedEdge ? [linkedEdge] : []
  })
}

/** One coordinate unit equals one centimeter on the paper. */
export function buildNetSvg(mesh: Mesh, net: Unfolding): string {
  if (!net.faces.length) throw new Error(net.message || 'La superficie no tiene plantillas planas disponibles.')
  const [minX, minY, maxX, maxY] = net.bounds
  const margin = 1
  const width = maxX - minX + 2 * margin
  const height = maxY - minY + 2 * margin
  const pieces = templateLabels(mesh, net).map(({ face, center, edges }) => `
  <g>
    <polygon points="${face.points.map(point => point.join(',')).join(' ')}" fill="#f0fdf4" stroke="#14532d" stroke-width=".035" />
    <text x="${center[0]}" y="${center[1]}" font-size=".32">${xml(face.label ?? face.id)}</text>
    ${edges.map(({ id, x, y }) => `<text x="${x}" y="${y}" font-size=".21">${xml(id)}</text>`).join('')}
  </g>`).join('')
  const foldLines = templateHinges(mesh, net).map(({ first, second }) => {
    const path = `M ${first.join(' ')} L ${second.join(' ')}`
    return `<path d="${path}" stroke="#f0fdf4" stroke-width=".065"/><path d="${path}" stroke="#15803d" stroke-width=".028" stroke-dasharray=".17 .11"/>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}cm" height="${height}cm" viewBox="${minX - margin} ${minY - margin} ${width} ${height}" role="img">
<title>${xml(mesh.name)} · Plantilla a escala 1:1</title>
<desc>Imprimir al 100 %. La línea de control mide 1 cm. El trazo discontinuo indica pliegues. ${xml(net.message ?? '')}</desc>
<g fill="#14532d" font-family="sans-serif" text-anchor="middle" dominant-baseline="central">
${pieces}
${foldLines}
<path d="M ${minX} ${maxY + 0.47} h 1" stroke="#14532d" stroke-width=".035" />
<text x="${minX + 1.55}" y="${maxY + 0.47}" font-size=".22">1 cm</text>
</g>
</svg>`
}

export function templateTiles(net: Unfolding, tileWidth = 18.6, tileHeight = 24.5, overlap = 1) {
  if (!net.faces.length) return []
  const [minX, minY, maxX, maxY] = net.bounds
  const columns = Math.max(1, Math.ceil((maxX - minX - overlap) / (tileWidth - overlap)))
  const rows = Math.max(1, Math.ceil((maxY - minY - overlap) / (tileHeight - overlap)))
  if (columns * rows > 150) throw new Error('La plantilla excede 150 páginas. Exporta el SVG para imprimirla por secciones.')
  return Array.from({ length: columns * rows }, (_, index) => ({
    index,
    route: `${Math.floor(index / columns) + 1}/${rows} · ${index % columns + 1}/${columns}`,
    left: minX + (index % columns) * (tileWidth - overlap),
    top: minY + Math.floor(index / columns) * (tileHeight - overlap),
    width: tileWidth, height: tileHeight,
  }))
}
