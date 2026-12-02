// @vitest-environment node
import 'fake-indexeddb/auto'
import { afterEach, describe, expect, test } from 'vitest'
import { defaultGauge, generateCrochet } from '../core/crochet'
import { generateSolid } from '../core/geometry'
import { unfold } from '../core/unfolding'
import { buildExport, deleteProject, listProjects, loadProject, parseProject, saveProject } from '../features/files'
import { templateTiles } from '../features/netExport'

const mesh = generateSolid('cube', { size: 10 })
const net = unfold(mesh)
const data = {
  mesh, net, crochet: generateCrochet(mesh, defaultGauge), gauge: defaultGauge,
  settings: { solidId: 'cube', size: 10 },
}

describe('exportaciones', () => {
  test('exporta la plantilla del cubo en centímetros y divide el PDF en mosaicos con solape', async () => {
    const { blob, filename } = await buildExport('net-svg', data)
    const svg = await blob.text()
    expect(filename).toBe('cubo-plantilla.svg')
    expect(svg).toMatch(/width="[\d.]+cm" height="[\d.]+cm"/)
    expect(svg.match(/<polygon /g)).toHaveLength(6)
    for (const edge of mesh.edges) expect(svg).toContain(`>${edge.id}</text>`)
    const tiles = templateTiles(net)
    expect(tiles.length).toBeGreaterThan(1)
    for (const face of net.faces) {
      for (const [x, y] of face.points) {
        expect(tiles.some(tile => x >= tile.left - 1e-7 && x <= tile.left + tile.width + 1e-7 &&
          y >= tile.top - 1e-7 && y <= tile.top + tile.height + 1e-7)).toBe(true)
      }
    }
  })

  test('el PDF del cubo contiene páginas para patrones, montaje y plantillas', async () => {
    const { blob, filename } = await buildExport('pdf', data)
    const pdfStructure = new TextDecoder().decode(await blob.arrayBuffer())
    expect(filename).toBe('cubo.pdf')
    expect(pdfStructure).toMatch(/^%PDF-1\./)
    expect(pdfStructure.match(/\/Type \/Page\b/g)?.length).toBeGreaterThanOrEqual(3 + templateTiles(net).length)
  })

  test('GLB 2.0 contiene triángulos y convierte centímetros en metros', async () => {
    const { blob } = await buildExport('glb', data)
    const buffer = await blob.arrayBuffer()
    const header = new DataView(buffer)
    expect(header.getUint32(0, true)).toBe(0x46546c67)
    expect(header.getUint32(4, true)).toBe(2)
    expect(header.getUint32(8, true)).toBe(buffer.byteLength)
    const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, header.getUint32(12, true)))) as {
      accessors: [{ count: number; min: number[]; max: number[] }, { count: number }]
    }
    const [positions, normals] = gltf.accessors
    expect(positions.count).toBe(36)
    expect(normals.count).toBe(36)
    for (let axis = 0; axis < 3; axis++) expect(positions.max[axis]! - positions.min[axis]!).toBeCloseTo(0.1, 6)
  })

  test('JSON recupera parámetros y conserva geometría, tejido y calibre', async () => {
    const { blob } = await buildExport('json', data)
    const source = await blob.text()
    expect(parseProject(source)).toMatchObject({
      name: 'Cubo', version: 1, settings: { solidId: 'cube', size: 10 },
    })
    expect(JSON.parse(source)).toMatchObject({ geometry: { id: 'cube' }, crochet: { strategy: 'faces' }, gauge: defaultGauge })
    expect(() => parseProject('{"format":"fontex-geocrochet","version":2}')).toThrow(/compatible/)
  })

  test('exporta el diagrama de crochet como SVG y distingue las superficies esféricas', async () => {
    const { blob } = await buildExport('pattern-svg', data)
    expect(await blob.text()).toContain('<svg')
    const sphere = generateSolid('sphere', { size: 10 })
    await expect(buildExport('net-svg', { ...data, mesh: sphere, net: unfold(sphere) })).rejects.toThrow()
  })
})

describe('proyectos en IndexedDB', () => {
  afterEach(async () => {
    for (const project of await listProjects()) await deleteProject(project.id)
  })

  test('guarda, lista, actualiza y elimina el mismo proyecto', async () => {
    const saved = await saveProject({ name: '  Mi cubo  ', settings: data.settings })
    expect(saved.name).toBe('Mi cubo')
    expect((await listProjects())[0]!).toEqual(saved)
    expect(await loadProject(saved.id)).toEqual(saved)
    await saveProject({ id: saved.id, name: 'Mi cubo ampliado', settings: { ...data.settings, size: 15 } })
    const projects = await listProjects()
    expect(projects).toHaveLength(1)
    expect(projects[0]!).toMatchObject({ id: saved.id, name: 'Mi cubo ampliado', settings: { size: 15 } })
    await deleteProject(saved.id)
    expect(await loadProject(saved.id)).toBeUndefined()
  })
})
