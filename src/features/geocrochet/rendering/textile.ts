import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

export type Fiber = 'wool' | 'cotton' | 'acrylic';

function surface() {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 192;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('El navegador no admite texturas 2D.');
  return { canvas, context };
}

export function textileTextures(fiber: Fiber) {
  const color = surface();
  const height = surface();
  color.context.fillStyle = '#716a72';
  color.context.fillRect(0, 0, 192, 192);
  height.context.fillStyle = '#212121';
  height.context.fillRect(0, 0, 192, 192);
  const width = fiber === 'cotton' ? 20 : 24;

  for (let row = -1; row <= 5; row++) {
    for (let column = -1; column <= 3; column++) {
      const x = column * 64 + (row % 2) * 32;
      const y = row * 48;
      const draw = (context: CanvasRenderingContext2D, offset: number) => {
        context.beginPath();
        context.moveTo(x + 6, y + 10 + offset);
        context.bezierCurveTo(x + 16, y + 6 + offset, x + 24, y + 45 + offset, x + 38, y + 34 + offset);
        context.bezierCurveTo(x + 52, y + 23 + offset, x + 58, y + 1 + offset, x + 65, y + 12 + offset);
      };
      for (const [context, tones] of [
        [color.context, ['#6c626b', '#a9a1a9', '#ddd6d8', '#f2edef']],
        [height.context, ['#454545', '#828282', '#b0b0b0', '#d9d9d9']],
      ] as const) {
        context.lineCap = 'round';
        for (let layer = 0; layer < tones.length; layer++) {
          draw(context, -layer);
          context.lineWidth = width - layer * 4;
          context.strokeStyle = tones[layer]!;
          context.stroke();
        }
        for (let strand = 0; strand < 4; strand++) {
          draw(context, strand * 3 - 8);
          context.globalAlpha = 0.18;
          context.strokeStyle = strand % 2 ? '#454045' : '#ffffff';
          context.lineWidth = 1;
          context.stroke();
          context.globalAlpha = 1;
        }
      }
    }
  }

  const roughness = surface();
  const normal = surface();
  const image = height.context.getImageData(0, 0, 192, 192);
  const data = roughness.context.createImageData(192, 192);
  const normalData = normal.context.createImageData(192, 192);
  const sample = (x: number, y: number) => image.data[((y + 192) % 192 * 192 + (x + 192) % 192) * 4]! / 255;
  for (let index = 0; index < image.data.length; index += 4) {
    const value = Math.round((fiber === 'acrylic' ? 155 : 211) + image.data[index]! * 0.14);
    data.data.set([value, value, value, 255], index);
    const x = (index / 4) % 192;
    const y = Math.floor(index / (4 * 192));
    const nx = (sample(x - 1, y) - sample(x + 1, y)) * 3.5;
    const ny = (sample(x, y + 1) - sample(x, y - 1)) * 3.5;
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
  const map = makeTexture(color.canvas);
  map.colorSpace = SRGBColorSpace;
  return { map, normalMap: makeTexture(normal.canvas), roughnessMap: makeTexture(roughness.canvas) };
}
