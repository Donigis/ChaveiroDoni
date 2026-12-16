// Monta a pasta www: junta o código em js/app.js e abre as fotos.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { unzipSync } from 'fflate';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WWW = path.join(RAIZ, 'www');
const { version } = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));

await build({
  entryPoints: [path.join(RAIZ, 'src', 'principal.js')],
  outfile: path.join(WWW, 'js', 'app.js'),
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['chrome80'],
  charset: 'utf8',
  define: { __VERSAO__: JSON.stringify(version), global: 'globalThis' },
  external: ['fs', 'crypto', 'stream', 'path'],
  legalComments: 'none',
  logLevel: 'warning'
});

// Cada foto vai com uma "impressão digital": o celular só baixa do PC as que forem diferentes.
const pasta = path.join(WWW, 'fotos');
fs.rmSync(pasta, { recursive: true, force: true });
fs.mkdirSync(pasta, { recursive: true });
const lista = {};
for (const [rel, bytes] of Object.entries(unzipSync(new Uint8Array(fs.readFileSync(path.join(RAIZ, 'fotos.zip')))))) {
  if (rel.endsWith('/')) continue;
  const destino = path.resolve(pasta, rel);
  if (!destino.startsWith(pasta + path.sep)) throw new Error(`Caminho estranho dentro do fotos.zip: ${rel}`);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, bytes);
  lista[rel] = createHash('sha1').update(bytes).digest('hex').slice(0, 12);
}
fs.writeFileSync(path.join(pasta, 'lista.json'), JSON.stringify(lista));
console.log(`www pronta: versão ${version}, ${Object.keys(lista).length} fotos.`);
