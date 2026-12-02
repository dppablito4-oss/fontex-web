import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

import { fiberProfiles, makeYarnSwatch, paintYarnTile, tileCanvas, tileSize, type Fiber } from './yarnTile';
export type { Fiber } from './yarnTile';

export function textileTextures(fiber: Fiber) {
  const color = makeYarnSwatch(fiber);
  const height = paintYarnTile(fiber, true);
  const roughness = tileCanvas();
  const normal = tileCanvas();
  const image = height.context.getImageData(0, 0, tileSize, tileSize);
  const data = roughness.context.createImageData(tileSize, tileSize);
  const normalData = normal.context.createImageData(tileSize, tileSize);
  const sample = (x: number, y: number) => image.data[((y + tileSize) % tileSize * tileSize + (x + tileSize) % tileSize) * 4]! / 255;
  for (let index = 0; index < image.data.length; index += 4) {
    const value = fiberProfiles[fiber].roughness + Math.round((255 - image.data[index]!) * 0.075);
    data.data.set([value, value, value, 255], index);
    const x = (index / 4) % tileSize;
    const y = Math.floor(index / (4 * tileSize));
    const nx = (sample(x - 1, y) - sample(x + 1, y)) * 2.7;
    const ny = (sample(x, y + 1) - sample(x, y - 1)) * 2.7;
    const magnitude = Math.hypot(nx, ny, 1);
    const encode = (coordinate: number) => Math.round((coordinate / magnitude * 0.5 + 0.5) * 255);
    normalData.data.set([encode(nx), encode(ny), encode(1), 255], index);
  }
  roughness.context.putImageData(data, 0, 0);
  normal.context.putImageData(normalData, 0, 0);
  const makeTexture = (canvas: HTMLCanvasElement) => {
    const texture = new CanvasTexture(canvas);
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.anisotropy = 8;
    return texture;
  };
  const map = makeTexture(color);
  map.colorSpace = SRGBColorSpace;
  return { map, normalMap: makeTexture(normal.canvas), roughnessMap: makeTexture(roughness.canvas) };
}
