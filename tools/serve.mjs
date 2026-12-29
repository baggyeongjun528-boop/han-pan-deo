// 개발용 정적 서버: npm start
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stamp } from './stamp.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = Number(process.env.PORT) || 5173;
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
};

createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    if (path === '/sw.js') await stamp(); // 파일을 고치면 캐시 버전도 바뀌도록
    const file = normalize(join(root, path));
    if (!file.startsWith(root) || file.split(sep).some(p => p.startsWith('.') && p.length > 1)) throw new Error('outside');
    const body = await readFile(file);
    const type = types[extname(file)] ?? 'application/octet-stream';
    res.writeHead(200, { 'content-type': type.startsWith('image/png') ? type : `${type}; charset=utf-8`, 'cache-control': 'no-cache' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('없는 파일입니다');
  }
}).listen(port, () => {
  console.log(`http://localhost:${port}`);
  for (const a of Object.values(networkInterfaces()).flat()) {
    if (a.family === 'IPv4' && !a.internal) console.log(`같은 와이파이의 휴대폰: http://${a.address}:${port} (화면 확인용. 설치·오프라인은 HTTPS 필요)`);
  }
});
