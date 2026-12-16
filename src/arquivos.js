// Escolher, tirar foto, salvar, compartilhar e imprimir no Android.
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { nativo, blobParaBase64 } from './armazem.js';
import { Aparelho } from './ligacao.js';

/** Abre a câmera ou o seletor de arquivos. Devolve [] se a pessoa desistir. */
export function escolherArquivos({ tipo = '', varios = false, camera = false } = {}) {
  return new Promise((resolve) => {
    const i = document.createElement('input');
    i.type = 'file';
    if (tipo) i.accept = tipo;
    if (varios) i.multiple = true;
    if (camera) i.setAttribute('capture', 'environment');
    i.style.display = 'none';
    const fim = (lista) => { i.remove(); resolve(lista); };
    i.onchange = () => fim(Array.from(i.files || []));
    i.addEventListener('cancel', () => fim([]));
    document.body.appendChild(i);
    i.click();
  });
}

export function lerComoDataUrl(arquivo) {
  return new Promise((resolve, reject) => {
    const l = new FileReader();
    l.onerror = () => reject(new Error('Não consegui ler o arquivo.'));
    l.onload = () => resolve(String(l.result));
    l.readAsDataURL(arquivo);
  });
}

export const lerComoTexto = (arquivo) => arquivo.text();

/** Foto de celular tem 5 MB ou mais: reduz para um tamanho bom sem perder nitidez. */
export async function reduzirFoto(arquivo, lado = 1600, formato = 'image/webp') {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('Esse arquivo não é uma imagem válida.'));
      im.src = url;
    });
    const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL(formato, 0.9);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const tipoPorNome = (nome) => ({
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  json: 'application/json', csv: 'text/csv', webp: 'image/webp', png: 'image/png'
}[String(nome).split('.').pop().toLowerCase()] || 'application/octet-stream');

/** Salva em Documentos/Chaveiro Pro e abre a janela de compartilhar (WhatsApp, Drive, e-mail...). */
export async function entregarArquivo(nome, base64) {
  if (!nativo) {
    const a = document.createElement('a');
    a.href = `data:${tipoPorNome(nome)};base64,${base64}`;
    a.download = nome;
    cliqueOriginal.call(a);
    return { salvo: true };
  }
  let salvo = false;
  try {
    await Filesystem.writeFile({ path: `Chaveiro Pro/${nome}`, directory: Directory.Documents, data: base64, recursive: true });
    salvo = true;
  } catch (e) {
    console.warn('[Arquivos] Não salvou em Documentos:', e && e.message);
  }
  const { uri } = await Filesystem.writeFile({ path: nome, directory: Directory.Cache, data: base64 });
  try {
    await Share.share({ title: nome, files: [uri], dialogTitle: 'Enviar ou salvar em...' });
  } catch (_) { /* a pessoa fechou a janela de compartilhar */ }
  return { salvo };
}

const cliqueOriginal = HTMLAnchorElement.prototype.click;

/** O index.html baixa arquivos com <a download> e imprime com window.print(): no Android isso precisa de ajuda. */
export function adaptarTela({ avisar }) {
  const blobs = new Map();
  const criar = URL.createObjectURL.bind(URL);
  const soltar = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (b) => { const u = criar(b); if (b instanceof Blob) blobs.set(u, b); return u; };
  URL.revokeObjectURL = (u) => { setTimeout(() => { blobs.delete(u); soltar(u); }, 4000); };

  HTMLAnchorElement.prototype.click = function () {
    const nome = this.download;
    const href = this.href || '';
    if (!nativo || !nome || !/^(blob|data):/.test(href)) return cliqueOriginal.call(this);
    (async () => {
      const base64 = href.startsWith('data:') ? href.replace(/^data:[^,]*,/, '') : await blobParaBase64(blobs.get(href));
      const r = await entregarArquivo(nome, base64);
      if (r.salvo) avisar(`Arquivo salvo em Documentos/Chaveiro Pro: ${nome}`);
    })().catch((e) => avisar(`Não consegui salvar o arquivo: ${e.message}`, 'error'));
  };

  if (nativo) {
    window.print = () => { Aparelho.imprimir({ nome: 'Chaveiro Pro' }).catch((e) => avisar(`Não consegui imprimir: ${e.message}`, 'error')); };
  }
}
