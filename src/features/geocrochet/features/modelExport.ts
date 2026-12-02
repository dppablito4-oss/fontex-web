import type { Mesh } from '../core/geometry'

/** Writes glTF 2.0 binary with outward flat normals and positions expressed in meters. */
export function buildGlb(mesh: Mesh, color = '#15803d'): ArrayBuffer {
  const positions: number[] = []
  const normals: number[] = []
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  for (const face of mesh.faces) {
    for (let triangle = 1; triangle < face.vertices.length - 1; triangle++) {
      for (const index of [face.vertices[0]!, face.vertices[triangle]!, face.vertices[triangle + 1]!]) {
        const point = mesh.vertices[index]!
        for (const axis of [0, 1, 2] as const) {
          const position = Math.fround(point[axis] / 100)
          positions.push(position)
          min[axis] = Math.min(min[axis]!, position)
          max[axis] = Math.max(max[axis]!, position)
          normals.push(Math.fround(face.normal[axis]))
        }
      }
    }
  }
  if (!positions.length) throw new Error('El modelo no contiene triángulos exportables.')

  const hex = /^#[\da-f]{6}$/i.test(color) ? color.slice(1) : '15803d'
  const baseColorFactor = [0, 2, 4].map(offset => {
    const srgb = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
  })
  baseColorFactor.push(1)

  const positionBytes = positions.length * 4
  const binaryBytes = (positions.length + normals.length) * 4
  const count = positions.length / 3
  const gltf = {
    asset: { version: '2.0', generator: 'Fontex GeoCrochet' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: mesh.name, mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor, metallicFactor: 0, roughnessFactor: 0.85 } }],
    buffers: [{ byteLength: binaryBytes }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: positionBytes, target: 34962 },
      { buffer: 0, byteOffset: positionBytes, byteLength: normals.length * 4, target: 34962 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count, type: 'VEC3', min, max },
      { bufferView: 1, componentType: 5126, count, type: 'VEC3' },
    ],
  }
  const json = new TextEncoder().encode(JSON.stringify(gltf))
  const alignedJsonBytes = Math.ceil(json.length / 4) * 4
  const buffer = new ArrayBuffer(12 + 8 + alignedJsonBytes + 8 + binaryBytes)
  const view = new DataView(buffer)
  view.setUint32(0, 0x46546c67, true)
  view.setUint32(4, 2, true)
  view.setUint32(8, buffer.byteLength, true)
  view.setUint32(12, alignedJsonBytes, true)
  view.setUint32(16, 0x4e4f534a, true)
  const jsonChunk = new Uint8Array(buffer, 20, alignedJsonBytes)
  jsonChunk.fill(0x20)
  jsonChunk.set(json)
  const binaryHeader = 20 + alignedJsonBytes
  view.setUint32(binaryHeader, binaryBytes, true)
  view.setUint32(binaryHeader + 4, 0x004e4942, true)
  let offset = binaryHeader + 8
  for (const values of [positions, normals]) {
    for (const value of values) {
      view.setFloat32(offset, value, true)
      offset += 4
    }
  }
  return buffer
}
