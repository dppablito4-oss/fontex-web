export type Fiber = 'wool' | 'cotton' | 'acrylic';

export const tileSize = 240;
const cellWidth = 80;
const cellHeight = 60;
export const fiberProfiles = {
  wool: { width: 19, twist: 15, sheen: 0.12, roughness: 230 },
  cotton: { width: 15, twist: 22, sheen: 0.21, roughness: 210 },
  acrylic: { width: 17, twist: 19, sheen: 0.17, roughness: 176 },
} satisfies Record<Fiber, { width: number; twist: number; sheen: number; roughness: number }>;

export function tileCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = tileSize;
  canvas.height = tileSize;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('El navegador no admite texturas 2D.');
  return { canvas, context };
}

// The two legs meet at the lower end, and the head of the next row crosses them.
const loops = [
  [-8, 12, 3, -4, 24, -2, 32, 12],
  [14, 10, 20, 23, 26, 48, 40, 50],
  [40, 50, 56, 49, 60, 27, 67, 10],
  [24, 13, 36, -3, 58, -2, 74, 10],
] as const;

export function paintYarnTile(fiber: Fiber, heightMap = false) {
  const { canvas, context: draw } = tileCanvas();
  const profile = fiberProfiles[fiber];
  draw.fillStyle = heightMap ? '#191919' : '#969696';
  draw.fillRect(0, 0, tileSize, tileSize);
  draw.lineCap = 'round';

  for (let row = -1; row <= 4; row++) {
    for (let column = -1; column <= 3; column++) {
      const x = column * cellWidth + (Math.abs(row) % 2) * cellWidth / 2;
      const y = row * cellHeight;
      for (const [ax, ay, bx, by, cx, cy, dx, dy] of loops) {
        const colors = heightMap ? ['#393939', '#747474', '#aaaaaa', '#d2d2d2'] : ['#636363', '#ababab', '#d8d8d8', '#efefef'];
        for (const [layer, shade] of colors.entries()) {
          const offset = heightMap ? 0 : -layer * 0.8;
          draw.beginPath();
          draw.moveTo(x + ax + offset, y + ay);
          draw.bezierCurveTo(x + bx + offset, y + by, x + cx + offset, y + cy, x + dx + offset, y + dy);
          draw.lineWidth = profile.width - layer * 3;
          draw.strokeStyle = shade;
          draw.stroke();
        }

        // Fine diagonal lines along the strand give the impression of twisted plies.
        for (let step = 1; step < profile.twist; step++) {
          const t = step / profile.twist;
          const u = 1 - t;
          const px = u ** 3 * ax + 3 * u * u * t * bx + 3 * u * t * t * cx + t ** 3 * dx;
          const py = u ** 3 * ay + 3 * u * u * t * by + 3 * u * t * t * cy + t ** 3 * dy;
          const tx = u * u * (bx - ax) + 2 * u * t * (cx - bx) + t * t * (dx - cx);
          const ty = u * u * (by - ay) + 2 * u * t * (cy - by) + t * t * (dy - cy);
          const length = Math.hypot(tx, ty);
          if (length < 1e-6) continue;
          const half = profile.width * 0.31;
          const rx = (ty + tx * 0.48) * half / length;
          const ry = (-tx + ty * 0.48) * half / length;
          draw.beginPath();
          draw.moveTo(x + px - rx, y + py - ry);
          draw.lineTo(x + px + rx, y + py + ry);
          draw.strokeStyle = step % 2 ? '#282828' : '#ffffff';
          draw.globalAlpha = heightMap ? 0.06 : profile.sheen;
          draw.lineWidth = fiber === 'wool' ? 1.35 : 0.9;
          draw.stroke();
          draw.globalAlpha = 1;
        }
      }
    }
  }
  return { canvas, context: draw };
}

export function makeYarnSwatch(fiber: Fiber) {
  return paintYarnTile(fiber).canvas;
}
