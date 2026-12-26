// Use quando mudar o programa do PC: traz as telas e as fotos novas para o aplicativo do celular.
// Rodar dentro da pasta "celular":  node scripts/copiar-do-pc.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CELULAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PC = path.resolve(CELULAR, '..');
const ler = (p) => fs.readFileSync(p, 'utf8');

function trocar(texto, de, para) {
  const partes = texto.split(de);
  if (partes.length !== 2) throw new Error(`Esperava achar uma vez no index.html: ${de}`);
  return partes.join(para);
}

if (!fs.existsSync(path.join(PC, 'index.html')) || !fs.existsSync(path.join(PC, 'sincronia-comum.js'))) {
  console.error('Não achei o programa do PC na pasta de cima.');
  process.exit(1);
}

// 1) Telas
let html = ler(path.join(PC, 'index.html'));
html = trocar(html, '</head>', '<link rel="stylesheet" href="./celular.css" />\n</head>');
html = trocar(html, '<!-- Watchdog anti-travamento -->', '<!-- Parte do celular: tem que carregar antes do programa -->\n<script src="./js/app.js"></script>\n\n<!-- Watchdog anti-travamento -->');
fs.writeFileSync(path.join(CELULAR, 'www', 'index.html'), html);
for (const f of ['giro-reposicao.js', 'catalogo-chaves.js', 'funcoes-novas.js']) fs.copyFileSync(path.join(PC, f), path.join(CELULAR, 'www', f));

// 2) Regras da sincronização (as mesmas nos dois)
for (const f of ['sincronia-comum.js', 'sincronia-tela.js', 'catalogo-chaves.js']) fs.copyFileSync(path.join(PC, f), path.join(CELULAR, 'src', f));

// 3) Fotos que já vão dentro do aplicativo
const pastaFotos = path.join(PC, 'fotos');
const fotos = {};
(function andar(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) andar(p);
    else if (/\.(webp|png|jpe?g|gif|bmp)$/i.test(e.name)) {
      fotos[path.relative(pastaFotos, p).split(path.sep).join('/')] = [new Uint8Array(fs.readFileSync(p)), { level: 0, mtime: new Date(2025, 0, 1) }];
    }
  }
})(pastaFotos);

let fflate;
try { fflate = await import('fflate'); } catch (_) {
  console.error('Telas copiadas. Para atualizar também as fotos, rode antes: npm install');
  process.exit(1);
}
fs.writeFileSync(path.join(CELULAR, 'fotos.zip'), fflate.zipSync(fotos));
console.log(`Pronto: telas, sincronização e ${Object.keys(fotos).length} fotos copiadas.`);
