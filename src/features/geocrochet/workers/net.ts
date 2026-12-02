import { unfold, type Unfolding } from '../core/unfolding'
import type { Mesh } from '../core/geometry'

export type NetResponse = { net: Unfolding } | { error: string }
type NetRequest = { mesh: Mesh; alternative: number; individual: boolean }

self.onmessage = ({ data: { mesh, alternative, individual } }: MessageEvent<NetRequest>) => {
  let response: NetResponse
  try {
    response = { net: unfold(mesh, { variant: alternative, individual }) }
  } catch (error) {
    response = { error: String(error) }
  }
  self.postMessage(response)
}
