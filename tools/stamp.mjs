// sw.js의 캐시 목록과 버전을 실제 파일 내용에 맞춘다: npm run stamp
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);

export async function stamp({ write = true } = {}) {
  const files = ['index.html', 'manifest.webmanifest'];
  for (const dir of ['css', 'js', 'icons']) {
    for (const f of (await readdir(new URL(dir, root), { recursive: true })).sort()) {
      if (/\.(css|js|png|svg)$/.test(f)) files.push(`${dir}/${f.replaceAll('\\', '/')}`);
    }
  }
  const hash = createHash('sha256');
  for (const f of files) {
    const body = await readFile(new URL(f, root));
    // 줄바꿈 방식(CRLF/LF)이 달라도 같은 버전이 나오게 한다
    hash.update(f).update(/\.png$/.test(f) ? body : body.toString('utf8').replaceAll('\r\n', '\n'));
  }
  const version = hash.digest('hex').slice(0, 10);
  const url = new URL('sw.js', root);
  const old = await readFile(url, 'utf8');
  const next = old
    .replace(/const VERSION = '.*?';/, `const VERSION = '${version}';`)
    .replace(/const FILES = \[[\s\S]*?\];/, `const FILES = [\n${['./', ...files].map(f => `  '${f}',`).join('\n')}\n];`);
  if (write && next !== old) await writeFile(url, next);
  return { version, fresh: next === old };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { version, fresh } = await stamp();
  console.log(fresh ? `이미 최신: ${version}` : `갱신: ${version}`);
}
