// Faz no celular o papel do main.js/preload.js: o index.html chama window.api e nem percebe a diferença.
import { dados, carregar, gravar, prepararFotos, guardarFoto } from './armazem.js';
import {
  criarChavesDasFotos, exportarPlanilha, extensao, getSafePhotoFilename, importarPlanilha, montarChave, parsePhotoFilename
} from './nucleo.js';
import { conferirMarca, fotosNaTela, mudouAqui } from './ligacao.js';
import { entregarArquivo, escolherArquivos, lerComoTexto, reduzirFoto } from './arquivos.js';

const VERSAO = __VERSAO__; // trocado pelo número do package.json na hora de montar
const LIGADO = 'Este celular está ligado ao PC. Faça isso no programa do PC, que o celular recebe sozinho.';

let perguntar = async () => null;
let avisar = () => {};
let aoCadastrar = () => {};
export function ligarTela(f) {
  perguntar = f.perguntar;
  avisar = f.avisar;
  aoCadastrar = f.aoCadastrar;
}

const arquivosEscolhidos = new Map(); // "caminho" de mentira -> File
const erro = (e) => ({ ok: false, error: (e && e.message) || String(e) });

function resposta(extra = {}) {
  const f = fotosNaTela();
  return { ok: true, chaves: dados.chaves, photosMap: f.photosMap, fotosDir: 'celular', photoReport: f.photoReport, ...extra };
}

async function concluir() {
  mudouAqui();
  await gravar();
}

async function salvarFotoDaChave(id, dataUrl) {
  const m = String(dataUrl || '').match(/^data:image\/(webp|png|jpeg|jpg);base64,(.+)$/i);
  if (!m) throw new Error('Formato de imagem inválido para salvar.');
  const ext = /jpe?g/i.test(m[1]) ? '.jpg' : `.${m[1].toLowerCase()}`;
  const nome = getSafePhotoFilename(id, ext);
  dados.fotosMinhas[nome] = await guardarFoto(nome, m[2]);
  return nome;
}

async function pedirFoto() {
  const de = await perguntar({
    titulo: 'Foto da chave',
    opcoes: [
      { valor: 'camera', texto: '📷 Tirar foto agora', tipo: 'primary' },
      { valor: 'galeria', texto: '🖼️ Escolher da galeria' },
      { valor: null, texto: 'Cancelar' }
    ]
  });
  if (!de) return null;
  const [f] = await escolherArquivos({ tipo: 'image/*', camera: de === 'camera' });
  return f || null;
}

export const api = {
  async getInitialData() {
    try {
      const jaTinha = await carregar();
      await prepararFotos();
      conferirMarca();
      const r = resposta();
      // Ligado ao PC, quem cria chave a partir de foto é o PC
      const novas = dados.fotosPc ? 0 : criarChavesDasFotos(dados.chaves, r.photosMap, r.photoReport);
      if (novas || !jaTinha) await gravar();
      return r;
    } catch (e) {
      console.error(e);
      return { ...erro(e), chaves: {}, photosMap: {}, fotosDir: 'celular', photoReport: null };
    }
  },

  async saveKey(keyObj) {
    try {
      const rec = montarChave(keyObj, dados.chaves);
      let savedPhotoFilename = '';
      if (String(keyObj.photoDataUrl || '').startsWith('data:image/')) {
        savedPhotoFilename = await salvarFotoDaChave(rec.id, keyObj.photoDataUrl);
      } else if (arquivosEscolhidos.has(keyObj.photoSourcePath)) {
        savedPhotoFilename = await salvarFotoDaChave(rec.id, await reduzirFoto(arquivosEscolhidos.get(keyObj.photoSourcePath)));
      }
      if (savedPhotoFilename) rec.fotoCustom = savedPhotoFilename;
      dados.chaves[rec.id] = rec;
      arquivosEscolhidos.clear();
      await concluir();
      if (keyObj.isNew) setTimeout(() => aoCadastrar(rec.id), 0);
      return resposta({ key: rec, savedPhotoFilename, recommendedPhotoName: getSafePhotoFilename(rec.id, '.webp') });
    } catch (e) { return erro(e); }
  },

  async deleteKey(id) {
    delete dados.chaves[id];
    await concluir();
    return { ok: true, chaves: dados.chaves };
  },

  async updateStock(id, estoque) {
    if (!dados.chaves[id]) return { ok: false, error: 'Chave não encontrada.' };
    const novo = Math.max(0, parseInt(estoque, 10) || 0);
    dados.chaves[id].estoque = novo;
    await concluir();
    return { ok: true, estoque: novo };
  },

  async renameMarca(de, para) {
    const origem = String(de || '').trim();
    if (!origem) return { ok: false, error: 'Marca de origem vazia.' };
    let alteradas = 0;
    for (const c of Object.values(dados.chaves)) {
      if (String(c.marca || '').trim() === origem) { c.marca = String(para || '').trim(); alteradas++; }
    }
    if (alteradas) await concluir();
    return { ok: true, alteradas, chaves: dados.chaves };
  },

  // ---------------- FOTOS ----------------
  async reloadFotos() { return resposta({ novas: 0 }); },

  async importPhotoFiles() {
    try {
      const lista = await escolherArquivos({ tipo: 'image/*', varios: true });
      if (!lista.length) return { ok: false, canceled: true };
      const nomes = new Set();
      const recusadas = [];
      for (const f of lista) {
        const ext = extensao(f.name);
        const p = parsePhotoFilename(f.name, false);
        // Foto tirada no celular costuma se chamar "1000012345.jpg": isso não é código de chave
        if (!p || /^\d{6,}/.test(p.landDisplay) || /^(IMG|PXL|WhatsApp|Screenshot)/i.test(f.name)) { recusadas.push(f.name); continue; }
        const url = await reduzirFoto(f);
        const nome = `${f.name.slice(0, -ext.length).replace(/[^\p{L}\p{N} ._()\-]/gu, '_')}.webp`;
        dados.fotosMinhas[nome] = await guardarFoto(nome, url.split(',')[1]);
        nomes.add(nome);
      }
      if (!nomes.size) {
        return { ok: false, error: `O nome da foto precisa ter o código da chave (ex.: LAND_150.jpg). Para foto nova, abra a chave e use "2 Fotos". (${recusadas[0]})` };
      }
      const r = resposta();
      const novas = criarChavesDasFotos(dados.chaves, r.photosMap, r.photoReport, nomes);
      await concluir();
      return { ...r, copiadas: nomes.size, novas };
    } catch (e) { return erro(e); }
  },
  async selectFotosDir() { return this.importPhotoFiles(); },

  async pickPhotoPath() {
    try {
      const f = await pedirFoto();
      if (!f) return { ok: false, canceled: true };
      const caminho = `celular:${Date.now()}`;
      arquivosEscolhidos.clear();
      arquivosEscolhidos.set(caminho, f);
      return { ok: true, filePath: caminho, fileName: f.name || 'foto' };
    } catch (e) { return erro(e); }
  },

  async setKeyPhoto(id) {
    try {
      if (!dados.chaves[id]) return { ok: false, error: 'Chave não encontrada.' };
      const f = await pedirFoto();
      if (!f) return { ok: false, canceled: true };
      return await this.saveKeyPhotoData(id, await reduzirFoto(f));
    } catch (e) { return erro(e); }
  },

  async saveKeyPhotoData(id, dataUrl) {
    try {
      if (!dados.chaves[id]) return { ok: false, error: 'Chave não encontrada.' };
      const nome = await salvarFotoDaChave(id, dataUrl);
      dados.chaves[id].fotoCustom = nome;
      await concluir();
      return resposta({ savedFilename: nome });
    } catch (e) { return erro(e); }
  },

  // ---------------- PLANILHA E BACKUP ----------------
  async importSpreadsheet() {
    try {
      const [f] = await escolherArquivos();
      if (!f) return { ok: false, canceled: true };
      if (!/\.(xlsx|xls|csv)$/i.test(f.name)) return { ok: false, error: 'Escolha uma planilha .xlsx, .xls ou .csv.' };
      const r = importarPlanilha(new Uint8Array(await f.arrayBuffer()), dados.chaves);
      await concluir();
      return resposta(r);
    } catch (e) { return { ok: false, error: `Falha ao ler planilha: ${e.message}` }; }
  },

  async exportExcel() {
    try {
      const { base64, count } = exportarPlanilha(dados.chaves);
      await entregarArquivo('chaveiro_pro_6_empresas.xlsx', base64);
      return { ok: true, count };
    } catch (e) { return erro(e); }
  },

  async backupJson() {
    try {
      const texto = JSON.stringify({ chaves: dados.chaves }, null, 2);
      const bytes = new TextEncoder().encode(texto);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
      await entregarArquivo('backup_chaveiro_pro.json', btoa(bin));
      return { ok: true };
    } catch (e) { avisar(e.message, 'error'); return erro(e); }
  },

  async restoreJson() {
    try {
      if (dados.pc) return { ok: false, error: LIGADO };
      const [f] = await escolherArquivos();
      if (!f) return { ok: false, canceled: true };
      let lido = null;
      try { lido = JSON.parse(await lerComoTexto(f)); } catch (_) {}
      if (!lido || !lido.chaves || typeof lido.chaves !== 'object') return { ok: false, error: 'Arquivo de backup inválido.' };
      dados.chaves = lido.chaves;
      await concluir();
      return resposta();
    } catch (e) { return erro(e); }
  },

  async clearDatabase() {
    if (dados.pc) { avisar(LIGADO, 'error'); return { ok: false, error: LIGADO }; }
    dados.chaves = {};
    await concluir();
    return { ok: true, chaves: {} };
  },

  async getAppInfo() {
    return { ok: true, version: VERSAO, apiLevel: 6, isExternalIndex: false, indexOrigem: 'aplicativo do celular', indexPath: '' };
  }
};
