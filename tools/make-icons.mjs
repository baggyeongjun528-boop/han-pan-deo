// 외부 도구 없이 앱 아이콘(PNG, SVG)을 만든다: npm run icons
import { deflateSync } from 'node:zlib';
import { writeFile, mkdir } from 'node:fs/promises';

const BG = [10, 71, 194];
// [x, y, 너비, 높이, 모서리, 색] 100×100 기준. 마스크로 잘려도 되도록 가운데 80% 안에 둔다
const SHAPES = [
  [12, 47, 76, 6, 2, [255, 255, 255]],
  [22, 36, 7, 28, 2.5, [255, 255, 255]], [71, 36, 7, 28, 2.5, [255, 255, 255]],
  [30.5, 24, 10, 52, 3.5, [226, 38, 44]], [59.5, 24, 10, 52, 3.5, [226, 38, 44]],
];
const inside = (x, y, [sx, sy, w, h, r]) => {
  const dx = Math.max(sx + r - x, 0, x - (sx + w - r)), dy = Math.max(sy + r - y, 0, y - (sy + h - r));
  return x >= sx && x <= sx + w && y >= sy && y <= sy + h && dx * dx + dy * dy <= r * r;
};
const crcTable = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const v of b) c = crcTable[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4);
  return out;
};
function png(size) {
  const raw = Buffer.alloc(size * (size * 3 + 1)), N = 4;
  for (let y = 0, o = 0; y < size; y++) {
    raw[o++] = 0;
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      for (let i = 0; i < N * N; i++) {
        const px = ((x + ((i % N) + 0.5) / N) / size) * 100, py = ((y + (Math.floor(i / N) + 0.5) / N) / size) * 100;
        const c = SHAPES.findLast(s => inside(px, py, s))?.[5] ?? BG;
        for (let k = 0; k < 3; k++) sum[k] += c[k];
      }
      for (let k = 0; k < 3; k++) raw[o++] = Math.round(sum[k] / (N * N));
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const dir = new URL('../icons/', import.meta.url);
await mkdir(dir, { recursive: true });
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) await writeFile(new URL(name, dir), png(size));
await writeFile(new URL('icon.svg', dir), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="rgb(${BG})"/>${SHAPES.map(([x, y, w, h, r, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="rgb(${c})"/>`).join('')}</svg>\n`);
