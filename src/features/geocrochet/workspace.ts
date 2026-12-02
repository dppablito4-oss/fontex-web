import { create } from 'zustand'
import { operators } from './core/geometry'
import { defaultGauge } from './core/crochet'
export const initialSettings = {
  solid: 'cube',
  size: 10,
  height: 10,
  sides: 5,
  depth: 10,
  topRatio: 0.55,
  gauge: { ...defaultGauge, yarn: 'Lana' as typeof defaultGauge.yarn },
  fiber: 'wool' as 'wool' | 'cotton' | 'acrylic',
  color: '#15803d',
  relief: 65,
  faceColors: {} as Record<string, string>,
  operations: [] as { id: string; value: number; faceId?: string }[],
}
export type Settings = typeof initialSettings
export const useStudio = create<{
  settings: Settings
  face?: string
  edge?: string
  update: (patch: Partial<Settings>) => void
  select: (face?: string, edge?: string) => void
}>((set) => ({
  settings: initialSettings,
  update: (patch) =>
    set((state) => ({ settings: { ...state.settings, ...patch } })),
  select: (face, edge) => set({ face, edge }),
}))

export function validateSettings(raw: object): Settings {
  const input = raw as Partial<Settings>
  const valid = (value: unknown, min: number, max: number) =>
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  const positiveDimensions = [input.size, input.height, input.depth].every(
    (value) => value === undefined || valid(value, 0.1, 500),
  )
  if (
    !positiveDimensions ||
    (input.sides !== undefined &&
      (!valid(input.sides, 3, 16) || !Number.isInteger(input.sides))) ||
    (input.topRatio !== undefined && !valid(input.topRatio, 0.01, 0.99))
  )
    throw new Error(
      'Las dimensiones guardadas están fuera del intervalo admitido.',
    )
  const gauge = { ...initialSettings.gauge, ...input.gauge }
  if (
    !valid(gauge.stitchesPer10cm, 1, 100) ||
    !valid(gauge.rowsPer10cm, 1, 100) ||
    !valid(gauge.thicknessMm, 0.1, 20) ||
    !valid(gauge.hookMm, 0.5, 25) ||
    !valid(gauge.seamAllowanceCm, 0, 10) ||
    !['Lana', 'Algodón', 'Acrílico'].includes(gauge.yarn) ||
    !['pb', 'pma', 'pa'].includes(gauge.stitch)
  ) {
    throw new Error(
      'La configuración guardada del tejido contiene valores inválidos.',
    )
  }
  const operations = input.operations ?? []
  if (
    !Array.isArray(operations) ||
    operations.length > 12 ||
    !operations.every(
      (op) =>
        op &&
        operators.some((operator) => operator.id === op.id) &&
        valid(op.value, -360, 360) &&
        (op.faceId === undefined || typeof op.faceId === 'string'),
    )
  )
    throw new Error('La secuencia de operadores no es válida.')
  const hex = (value: unknown) =>
    typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
  const colors = input.faceColors ?? {}
  if (
    typeof colors !== 'object' ||
    Array.isArray(colors) ||
    !Object.values(colors).every(hex) ||
    (input.color !== undefined && !hex(input.color)) ||
    (input.relief !== undefined && !valid(input.relief, 0, 100)) ||
    (input.fiber !== undefined &&
      !['wool', 'cotton', 'acrylic'].includes(input.fiber))
  )
    throw new Error('Los materiales guardados no son válidos.')
  return { ...initialSettings, ...input, gauge, operations }
}
