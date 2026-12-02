import type { Mesh } from '../core/geometry'
import { patternSvg, type CrochetGauge, type CrochetPattern, type CrochetProject } from '../core/crochet'
import type { Unfolding } from '../core/unfolding'
import { buildGlb } from './modelExport'
import { buildNetSvg } from './netExport'
import type { ProjectDocument } from './projects'

export { deleteProject, listProjects, loadProject, parseProject, saveProject } from './projects'
export type { ProjectDocument, ProjectInput, SavedProject } from './projects'

export type ExportFormat = 'pdf' | 'net-svg' | 'pattern-svg' | 'json' | 'glb' | 'png'

export interface ExportData<Settings extends object = object> {
  mesh: Mesh
  net?: Unfolding | null
  crochet: CrochetProject
  gauge: CrochetGauge
  settings: Settings
  name?: string
  selectedPattern?: CrochetPattern | null
  canvas?: HTMLCanvasElement | null
  color?: string
}

function captureCanvas(data: ExportData): HTMLCanvasElement | undefined {
  if (data.canvas) return data.canvas
  if (typeof document === 'undefined') return undefined
  return document.querySelector<HTMLCanvasElement>('[data-geocrochet-viewer] canvas') ?? undefined
}

function pngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob)
      else reject(new Error('No se pudo capturar el visor en PNG.'))
    }, 'image/png')
  })
}

function fileName(name: string): string {
  return name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'geocrochet'
}

export async function buildExport(format: ExportFormat, data: ExportData): Promise<{ blob: Blob; filename: string }> {
  const name = data.name ?? data.mesh.name
  const prefix = fileName(name)
  switch (format) {
    case 'json': {
      const project: ProjectDocument = { format: 'fontex-geocrochet', version: 1, name, settings: data.settings }
      return { blob: new Blob([JSON.stringify({ ...project, geometry: data.mesh, development: data.net, crochet: data.crochet, gauge: data.gauge }, null, 2)], { type: 'application/json' }), filename: `${prefix}.json` }
    }
    case 'net-svg': {
      if (!data.net) throw new Error('El desarrollo plano aún no está disponible.')
      return { blob: new Blob([buildNetSvg(data.mesh, data.net)], { type: 'image/svg+xml' }), filename: `${prefix}-plantilla.svg` }
    }
    case 'pattern-svg': {
      const pattern = data.selectedPattern ?? data.crochet.patterns[0]!
      if (!pattern) throw new Error('No hay un patrón disponible para exportar.')
      return { blob: new Blob([patternSvg(pattern)], { type: 'image/svg+xml' }), filename: `${prefix}-${fileName(pattern.label)}.svg` }
    }
    case 'glb':
      return { blob: new Blob([buildGlb(data.mesh, data.color)], { type: 'model/gltf-binary' }), filename: `${prefix}.glb` }
    case 'png': {
      const canvas = captureCanvas(data)
      if (!canvas) throw new Error('Abre el visor 3D antes de capturar una imagen.')
      return { blob: await pngBlob(canvas), filename: `${prefix}.png` }
    }
    case 'pdf': {
      const { buildPdf } = await import('./pdfExport')
      const pdf = await buildPdf(data, captureCanvas(data))
      return { blob: new Blob([pdf], { type: 'application/pdf' }), filename: `${prefix}.pdf` }
    }
  }
}

export async function exportProject(format: ExportFormat, data: ExportData): Promise<void> {
  const { blob, filename } = await buildExport(format, data)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.download = filename
  link.href = url
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
