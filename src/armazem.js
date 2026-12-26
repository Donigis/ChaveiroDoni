// Guarda os dados e as fotos dentro do celular.
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { extensao } from './nucleo.js';

export const nativo = Capacitor.isNativePlatform();
const PASTA = Directory.Data;

/** Tudo que o aplicativo sabe. */
export const dados = {
  chaves: {},
  base: null,        // como o PC estava na última sincronização: { chaves, aux }
  marca: '',         // número da última sincronização (tem que bater com o do localStorage)
  pendente: null,    // envio que saiu e ainda não teve resposta
  rev: '',
  fotosPc: null,     // { arquivo: hash } das fotos do PC (null = nunca ligou)
  fotosMinhas: {},   // { arquivo: hash } fotos feitas aqui (ligado ao PC: as que faltam enviar)
  guardadas: {},     // { hash: nome do arquivo } fotos guardadas na memória do celular
  pc: null,          // { host, token, pcId, nome }
  aparelho: null,    // { id, nome }
  apagadas: {},      // { id: quando } chaves apagadas aqui: a foto não pode trazer de volta
  catalogo: 0        // versão do catálogo da internet que já foi aplicada
};

// ---------------- GRAVAÇÃO SEGURA ----------------
// Alterna entre dois arquivos. Se o celular desligar no meio da gravação, o outro continua bom.
const ARQUIVOS = ['dados-a.json', 'dados-b.json'];
let serie = 0;
let gravando = null;
let denovo = false;

async function lerArquivo(nome) {
  try {
    const r = await Filesystem.readFile({ path: nome, directory: PASTA, encoding: Encoding.UTF8 });
    const d = JSON.parse(r.data);
    return d && d.fim === 'ok' ? d : null;
  } catch (_) {
    return null;
  }
}

/** Lê o que está guardado. Devolve false na primeira vez que o aplicativo abre. */
export async function carregar() {
  const achados = (await Promise.all(ARQUIVOS.map(lerArquivo))).filter(Boolean);
  achados.sort((a, b) => b.serie - a.serie);
  const d = achados[0];
  if (d) {
    serie = d.serie;
    Object.keys(dados).forEach((k) => { if (d[k] !== undefined) dados[k] = d[k]; });
  }
  if (!dados.aparelho) dados.aparelho = { id: sorteio(12), nome: nomeDoAparelho() };
  return Boolean(d);
}

async function gravarAgora() {
  serie++;
  await Filesystem.writeFile({
    path: ARQUIVOS[serie % 2], directory: PASTA, encoding: Encoding.UTF8,
    data: JSON.stringify({ serie, ...dados, fim: 'ok' })
  });
}

/** Grava tudo. Pedidos seguidos viram uma gravação só. */
export function gravar() {
  if (gravando) { denovo = true; return gravando; }
  gravando = (async () => {
    try {
      do { denovo = false; await gravarAgora(); } while (denovo);
    } finally {
      gravando = null;
    }
  })();
  return gravando;
}

// ---------------- BACKUP DE CADA DIA ----------------
const PASTA_BACKUPS = 'backups';
const DIAS_GUARDADOS = 10;
export const NOME_DE_BACKUP = /^(diario|antes)_[\w-]+\.json$/;

export async function listarBackups() {
  try {
    const r = await Filesystem.readdir({ path: PASTA_BACKUPS, directory: PASTA });
    return r.files.filter((f) => NOME_DE_BACKUP.test(f.name))
      .map((f) => ({ nome: f.name, quando: f.mtime || 0, tamanho: f.size || 0, completo: true }))
      .sort((a, b) => b.quando - a.quando);
  } catch (_) { return []; }
}
export async function lerBackup(nome) {
  const r = await Filesystem.readFile({ path: `${PASTA_BACKUPS}/${nome}`, directory: PASTA, encoding: Encoding.UTF8 });
  return JSON.parse(r.data);
}
/** Guarda uma cópia dentro do aplicativo. tipo 'diario' = só uma por dia. */
export async function guardarBackup(tipo, conteudo) {
  const agora = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString();
  const quando = tipo === 'diario' ? agora.slice(0, 10) : agora.slice(0, 19).replace(/:/g, '');
  const nome = `${tipo}_${quando}.json`;
  const lista = await listarBackups();
  if (tipo === 'diario' && lista.some((b) => b.nome === nome)) return;
  await Filesystem.writeFile({ path: `${PASTA_BACKUPS}/${nome}`, directory: PASTA, encoding: Encoding.UTF8, data: JSON.stringify(conteudo), recursive: true });
  const velhos = [...lista.map((b) => b.nome), nome].filter((n) => n.startsWith(`${tipo}_`)).sort().slice(0, -DIAS_GUARDADOS);
  for (const v of velhos) await Filesystem.deleteFile({ path: `${PASTA_BACKUPS}/${v}`, directory: PASTA }).catch(() => {});
}

// ---------------- FOTOS ----------------
let fotosApk = {};       // { arquivo: hash } que vieram dentro do aplicativo
let apkPorHash = {};
let baseLocal = '';
const urlsNavegador = {}; // só no navegador (teste no PC)

export async function prepararFotos() {
  try {
    const r = await fetch('fotos/lista.json');
    if (r.ok) fotosApk = await r.json();
  } catch (_) {}
  apkPorHash = {};
  for (const [rel, h] of Object.entries(fotosApk)) apkPorHash[h] = rel;

  if (nativo) {
    try { await Filesystem.mkdir({ path: 'fotos', directory: PASTA, recursive: true }); } catch (_) {}
    const { uri } = await Filesystem.getUri({ path: 'fotos', directory: PASTA });
    baseLocal = Capacitor.convertFileSrc(uri);
  } else {
    for (const h of Object.keys(dados.guardadas)) await urlNoNavegador(h);
  }
}

async function urlNoNavegador(h) {
  try {
    const r = await Filesystem.readFile({ path: `fotos/${dados.guardadas[h]}`, directory: PASTA });
    urlsNavegador[h] = `data:image/webp;base64,${r.data}`;
  } catch (_) { delete dados.guardadas[h]; }
}

const caminhoUrl = (rel) => rel.split('/').map(encodeURIComponent).join('/');

function urlDoHash(h) {
  if (!h) return '';
  if (apkPorHash[h]) return `fotos/${caminhoUrl(apkPorHash[h])}`;
  if (dados.guardadas[h]) return nativo ? `${baseLocal}/${encodeURIComponent(dados.guardadas[h])}` : (urlsNavegador[h] || '');
  return '';
}

/** Fotos que valem agora: as do PC (ou as do aplicativo, se nunca ligou) + as feitas aqui. */
export function pastaDeFotos() {
  const junto = { ...(dados.fotosPc || fotosApk), ...dados.fotosMinhas };
  return Object.entries(junto)
    .map(([rel, h]) => ({ rel, url: urlDoHash(h) || urlDoHash(fotosApk[rel]) }))
    .filter((f) => f.url);
}

export const fotosQueFaltam = () => {
  const faltam = [];
  const vistos = new Set();
  for (const [rel, h] of Object.entries(dados.fotosPc || {})) {
    if (!apkPorHash[h] && !dados.guardadas[h] && !vistos.has(h)) { vistos.add(h); faltam.push({ rel, h }); }
  }
  return faltam;
};

export async function hashDe(base64) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const d = new Uint8Array(await crypto.subtle.digest('SHA-1', bytes));
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 12);
}

/** Guarda o conteúdo da foto na memória do celular e devolve o hash. */
export async function guardarFoto(rel, conteudo) {
  const base64 = conteudo.replace(/\s/g, ''); // o Android devolve o texto quebrado em linhas
  const h = await hashDe(base64);
  if (!apkPorHash[h] && !dados.guardadas[h]) {
    const arquivo = `${h}${extensao(rel) || '.webp'}`;
    await Filesystem.writeFile({ path: `fotos/${arquivo}`, directory: PASTA, data: base64, recursive: true });
    dados.guardadas[h] = arquivo;
    if (!nativo) urlsNavegador[h] = `data:image/webp;base64,${base64}`;
  }
  return h;
}

export async function lerFoto(h) {
  if (dados.guardadas[h]) {
    const r = await Filesystem.readFile({ path: `fotos/${dados.guardadas[h]}`, directory: PASTA });
    return r.data;
  }
  if (apkPorHash[h]) {
    const b = await (await fetch(`fotos/${caminhoUrl(apkPorHash[h])}`)).blob();
    return (await blobParaBase64(b));
  }
  return '';
}

/** Apaga da memória as fotos que ninguém usa mais. */
export async function limparFotos() {
  const uso = new Set([...Object.values(dados.fotosPc || {}), ...Object.values(dados.fotosMinhas)]);
  for (const [h, arquivo] of Object.entries(dados.guardadas)) {
    if (uso.has(h)) continue;
    delete dados.guardadas[h];
    try { await Filesystem.deleteFile({ path: `fotos/${arquivo}`, directory: PASTA }); } catch (_) {}
  }
}

// ---------------- AJUDANTES ----------------
export function blobParaBase64(blob) {
  return new Promise((resolve, reject) => {
    const l = new FileReader();
    l.onerror = () => reject(new Error('Não consegui ler o arquivo.'));
    l.onload = () => resolve(String(l.result).replace(/^data:[^,]*,/, ''));
    l.readAsDataURL(blob);
  });
}

export function sorteio(n) {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

function nomeDoAparelho() {
  const m = navigator.userAgent.match(/Android [\d.]+; ([^;)]+?)(?: Build|\)|;)/);
  return m ? `Celular ${m[1].trim()}` : 'Celular';
}
