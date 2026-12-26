// Faz no celular o papel do main.js/preload.js: o index.html chama window.api e nem percebe a diferença.
import {
  dados, carregar, gravar, prepararFotos, guardarFoto, guardarBackup, lerBackup, listarBackups, nativo, NOME_DE_BACKUP
} from './armazem.js';
import { Share } from '@capacitor/share';
import Catalogo from './catalogo-chaves.js';
import {
  arrumarChaves, criarChavesDasFotos, exportarPlanilha, extensao, getSafePhotoFilename, importarPlanilha, montarChave, parsePhotoFilename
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

const montarBackup = () => ({
  programa: 'chaveiro-pro', versao: VERSAO, criadoEm: new Date().toISOString(),
  chaves: dados.chaves, apagadas: dados.apagadas, extras: window.SincroniaTela.lerAux()
});

async function restaurar(lido) {
  const chaves = lido && arrumarChaves(lido.chaves);
  if (!chaves || !Object.keys(chaves).length) return { ok: false, error: 'Esse arquivo não é um backup do Chaveiro Pro (ou está vazio).' };
  if (Object.keys(dados.chaves).length) await guardarBackup('antes', montarBackup()).catch(() => {});
  dados.chaves = chaves;
  dados.apagadas = lido.apagadas && typeof lido.apagadas === 'object' ? lido.apagadas : {};
  dados.catalogo = 0;
  const extras = Boolean(lido.extras && typeof lido.extras === 'object');
  if (extras) window.SincroniaTela.aplicarAux(lido.extras);
  await concluir();
  return resposta({ total: Object.keys(chaves).length, extras });
}

// Ligado ao PC, quem aplica o catálogo é o PC (o celular recebe pronto)
async function catalogoNaPrimeiraVez() {
  if (dados.pc || dados.catalogo >= Catalogo.VERSAO || !Object.keys(dados.chaves).length) return null;
  const r = Catalogo.aplicar(dados.chaves, { apagadas: dados.apagadas });
  dados.catalogo = Catalogo.VERSAO;
  await gravar();
  return r;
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
      const novas = dados.fotosPc ? 0 : criarChavesDasFotos(dados.chaves, r.photosMap, r.photoReport, null, dados.apagadas);
      if (novas || !jaTinha) await gravar();
      r.catalogo = await catalogoNaPrimeiraVez();
      setTimeout(() => {
        if (Object.keys(dados.chaves).length) guardarBackup('diario', montarBackup()).catch((e) => console.warn('[Backup]', e && e.message));
      }, 4000);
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
      delete dados.apagadas[rec.id];
      arquivosEscolhidos.clear();
      await concluir();
      if (keyObj.isNew) setTimeout(() => aoCadastrar(rec.id), 0);
      return resposta({ key: rec, savedPhotoFilename, recommendedPhotoName: getSafePhotoFilename(rec.id, '.webp') });
    } catch (e) { return erro(e); }
  },

  async deleteKey(id) {
    try {
      if (dados.chaves[id]) {
        delete dados.chaves[id];
        dados.apagadas[id] = Date.now();
        // Ninguém pode continuar apontando para uma chave que não existe mais
        for (const c of Object.values(dados.chaves)) {
          if ((c.substituicoes || []).some((s) => s.id === id)) c.substituicoes = c.substituicoes.filter((s) => s.id !== id);
        }
        await concluir();
      }
      return { ok: true, chaves: dados.chaves };
    } catch (e) { return erro(e); }
  },

  async updateStock(id, estoque) {
    if (!dados.chaves[id]) return { ok: false, error: 'Chave não encontrada.' };
    try {
      const novo = Math.max(0, parseInt(estoque, 10) || 0);
      dados.chaves[id].estoque = novo;
      await concluir();
      return { ok: true, estoque: novo };
    } catch (e) { return erro(e); }
  },

  async renameMarca(de, para) {
    const origem = String(de || '').trim();
    if (!origem) return { ok: false, error: 'Marca de origem vazia.' };
    let alteradas = 0;
    for (const c of Object.values(dados.chaves)) {
      if (String(c.marca || '').trim() === origem) { c.marca = String(para || '').trim(); alteradas++; }
    }
    try { if (alteradas) await concluir(); } catch (e) { return erro(e); }
    return { ok: true, alteradas, chaves: dados.chaves };
  },

  // ---------------- CATÁLOGO, PREÇO, LOCAL E BACKUPS ----------------
  async atualizarCatalogo() {
    try {
      if (dados.pc) return { ok: false, error: LIGADO };
      if (!Object.keys(dados.chaves).length) return { ok: false, error: 'Cadastre ou receba as chaves primeiro.' };
      await guardarBackup('antes', montarBackup()).catch(() => {});
      const resultado = Catalogo.aplicar(dados.chaves);
      resultado.novas.forEach((id) => delete dados.apagadas[id]);
      dados.catalogo = Catalogo.VERSAO;
      await concluir();
      return { ok: true, resultado, chaves: dados.chaves };
    } catch (e) { return erro(e); }
  },

  async salvarCampos(mudancas) {
    try {
      const alteradas = Catalogo.salvarCampos(dados.chaves, mudancas);
      if (alteradas) await concluir();
      return { ok: true, alteradas, chaves: dados.chaves };
    } catch (e) { return erro(e); }
  },

  async listarBackups() { return { ok: true, pasta: '', lista: await listarBackups() }; },

  async restaurarBackup(nome) {
    try {
      if (dados.pc) return { ok: false, error: LIGADO };
      if (!NOME_DE_BACKUP.test(String(nome || ''))) return { ok: false, error: 'Backup não encontrado.' };
      return await restaurar(await lerBackup(nome));
    } catch (e) { return erro(e); }
  },

  async mandarWhatsapp(texto) {
    try {
      if (!nativo) { window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank'); return { ok: true }; }
      await Share.share({ text: texto, dialogTitle: 'Mandar orçamento' }).catch(() => {}); // a pessoa pode desistir
      return { ok: true };
    } catch (e) { return erro(e); }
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
      Object.keys(dados.apagadas).forEach((id) => { if (dados.chaves[id]) delete dados.apagadas[id]; });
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
      const copia = JSON.parse(JSON.stringify(dados.chaves));
      const r = importarPlanilha(new Uint8Array(await f.arrayBuffer()), copia);
      if (!r.abasLidas.length) return { ok: false, error: 'Não achei nenhuma linha com código Land ou ID nessa planilha.' };
      await guardarBackup('antes', montarBackup()).catch(() => {});
      dados.chaves = copia; // só troca se a planilha inteira foi lida sem erro
      Object.keys(dados.apagadas).forEach((id) => { if (copia[id]) delete dados.apagadas[id]; });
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
      const texto = JSON.stringify(montarBackup(), null, 2);
      const bytes = new TextEncoder().encode(texto);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
      await entregarArquivo(`backup_chaveiro_pro_${new Date().toLocaleDateString('sv-SE')}.json`, btoa(bin));
      return { ok: true, completo: true };
    } catch (e) { return erro(e); }
  },

  async restoreJson() {
    try {
      if (dados.pc) return { ok: false, error: LIGADO };
      const [f] = await escolherArquivos();
      if (!f) return { ok: false, canceled: true };
      let lido = null;
      try { lido = JSON.parse(await lerComoTexto(f)); } catch (_) {}
      return await restaurar(lido);
    } catch (e) { return erro(e); }
  },

  async clearDatabase() {
    if (dados.pc) return { ok: false, error: LIGADO };
    try {
      if (Object.keys(dados.chaves).length) await guardarBackup('antes', montarBackup()).catch(() => {});
      dados.chaves = {};
      dados.apagadas = {};
      dados.catalogo = 0;
      await concluir();
      return { ok: true, chaves: {} };
    } catch (e) { return erro(e); }
  },

  async getAppInfo() {
    return { ok: true, version: VERSAO, apiLevel: 7, isExternalIndex: false, indexOrigem: 'aplicativo do celular', indexPath: '' };
  }
};
