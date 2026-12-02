import { useEffect, useMemo, useRef } from 'react'
import { makeYarnSwatch, type Fiber } from './yarnTile'

export default function TextileSwatch({
  fiber,
  color,
}: {
  fiber: Fiber
  color: string
}) {
  const tile = useMemo(() => makeYarnSwatch(fiber), [fiber])
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const sample = canvas.current
    const context = sample?.getContext('2d')
    if (!sample || !context) return
    const { width, height } = sample
    context.globalCompositeOperation = 'source-over'
    context.fillStyle = context.createPattern(tile, 'repeat') ?? '#ccc'
    context.fillRect(0, 0, width, height)
    context.globalCompositeOperation = 'multiply'
    context.fillStyle = color
    context.fillRect(0, 0, width, height)
  }, [tile, color])
  return (
    <canvas
      className="material-swatch"
      ref={canvas}
      width={370}
      height={145}
      role="img"
      aria-label="Vista previa ampliada de los puntos"
    />
  )
}
