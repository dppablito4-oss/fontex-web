import { assert, describe, expect, it } from 'vitest'
import { catalog, generateSolid } from './geometry'
import {
  calibrateGauge, defaultGauge, generateCirclePattern, generateCrochet, generatePolygonPattern,
  generateSectorPattern, patternSvg, validatePattern,
} from './crochet'

describe('calibración y compilación de crochet', () => {
  it('conserva densidades diferentes para filas y puntos', () => {
    expect(calibrateGauge({ stitches: 18, rows: 24, widthCm: 9, heightCm: 12 })).toEqual({
      stitchesPer10cm: 20, rowsPer10cm: 20,
    })
    expect(() => calibrateGauge({ stitches: 20, rows: 22, widthCm: 0, heightCm: 10 })).toThrow()
  })

  it('compila el cubo de aceptación con 20 puntos, 22 filas y 12 costuras', () => {
    const mesh = generateSolid('cube', { size: 10 })
    const project = generateCrochet(mesh, defaultGauge)
    const pattern = project.patterns[0]
    assert(pattern)
    expect(project.strategy).toBe('faces')
    expect(project.patterns).toHaveLength(1)
    expect(pattern.label).toBe('Cuadrado')
    expect(pattern.faceIds).toHaveLength(6)
    expect(pattern.rows).toHaveLength(22)
    expect(pattern.rows.every(item => item.expectedStitchCount === 20)).toBe(true)
    expect(pattern.rows[0]!.instructions).toEqual([
      { operation: 'slip-knot', count: 1 }, { operation: 'chain', count: 21 }, { operation: 'stitch', count: 20 },
    ])
    expect(pattern.rows[1]!.instructions).toEqual([
      { operation: 'turn', count: 1 }, { operation: 'chain', count: 1 }, { operation: 'stitch', count: 20 },
    ])
    expect(pattern.finish).toEqual([{ operation: 'finish', count: 1 }])
    expect(pattern.error).toEqual({ width: 0, height: 0 })
    expect(pattern.totalStitches).toBe(440)
    expect(project.assembly.seams).toHaveLength(12)
    const opening = project.assembly.steps.findIndex(step => step.title.startsWith('Rellenar'))
    expect(opening).toBeGreaterThan(0)
    expect(project.assembly.steps[opening + 1]!.edgeIds).toEqual(project.assembly.steps[opening]!.edgeIds)
    const sewing = project.assembly.steps.filter(step => step.edgeIds.length > 0 && !step.title.startsWith('Rellenar'))
    expect(new Set(sewing.flatMap(step => step.edgeIds)).size).toBe(12)
    expect(project.feasibility.status).toBe('Viable preliminarmente')
    expect(patternSvg(pattern)).toContain('F22</text>')
  })

  it('regenera dimensiones y revela costuras incompatibles al variar la densidad', () => {
    const project = generateCrochet(generateSolid('cube'), {
      ...defaultGauge, rowsPer10cm: 40, seamAllowanceCm: 0.5, stitch: 'pma',
    })
    expect(project.patterns[0]!.rows).toHaveLength(44)
    expect(project.patterns[0]!.rows[0]!.instructions[1]!.count).toBe(24)
    expect(project.assembly.seams.some(seam => seam.warning)).toBe(true)
    expect(project.feasibility.status).toBe('Requiere ajustes')
  })

  it('detecta insuficiencia de puntos en una escala pequeña', () => {
    expect(generateCrochet(generateSolid('cube', { size: 0.5 }), defaultGauge).feasibility.status)
      .toBe('No recomendado con la configuración actual')
  })

  it('genera patrones conectados para todo el catálogo en su configuración inicial', () => {
    for (const { id } of catalog) {
      const mesh = generateSolid(id)
      const project = generateCrochet(mesh, defaultGauge)
      expect(project.patterns.length, id).toBeGreaterThan(0)
      expect(project.patterns.flatMap(validatePattern), id).toEqual([])
      if (mesh.curved) {
        expect(project.strategy).toBe('rounds')
        expect(project.patterns[0]!.circular).toBe(true)
        expect(project.patterns[0]!.rows[0]!.instructions[0]!.operation).toBe('magic-ring')
        expect(project.patterns[0]!.rows.at(-1)!.expectedStitchCount).toBeLessThanOrEqual(6)
        expect(project.patterns[0]!.finish.some(op => op.operation === 'close')).toBe(true)
      } else {
        expect(project.patterns.flatMap(pattern => pattern.faceIds).sort(), id).toEqual(mesh.faces.map(face => face.id).sort())
        expect(project.assembly.seams.map(seam => seam.edgeId).sort(), id).toEqual(mesh.edges.map(edge => edge.id).sort())
      }
    }
  })

  it('modela polígonos, círculos y sectores con operaciones discretas', () => {
    const triangle = generatePolygonPattern('tri', 'Triángulo', [[0, 0], [10, 0], [5, 8]], defaultGauge)
    const circle = generateCirclePattern('ci', 5, defaultGauge)
    const sector = generateSectorPattern('se', 5, 90, defaultGauge)
    expect(triangle.rows.some(item => item.instructions.some(op => op.operation === 'decrease'))).toBe(true)
    expect(circle.rows.some(item => item.instructions.some(op => op.operation === 'increase'))).toBe(true)
    expect([triangle, circle, sector].flatMap(validatePattern)).toEqual([])
    triangle.rows[1]!.instructions.find(op => op.operation === 'stitch')!.count += 1
    expect(validatePattern(triangle)).toContain('Fila 2: producción de puntos inconsistente.')
  })
})
