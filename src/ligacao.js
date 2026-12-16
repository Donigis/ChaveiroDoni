// Ligação com o programa do PC pelo Wi-Fi: parear, sincronizar e achar o PC na rede.
import { CapacitorHttp, registerPlugin } from '@capacitor/core';
import Comum from './sincronia-comum.js';
import {
  dados, gravar, nativo, sorteio, pastaDeFotos, fotosQueFaltam, guardarFoto, lerFoto, limparFotos
} from './armazem.js';
import { ligarFotos } from './nucleo.js';

// Funções do Android feitas para este aplicativo (recursos/java/AparelhoPlugin.java)
export const Aparelho = registerPlugin('Aparelho');

const PORTA = 3456;
const MARCA = 'gi_chaves_marca_sincronia';
const ESPERA = 4000;

// tipo: 'sem-pc' | 'ligado' | 'sincronizando' | 'fora' | 'recusado' | 'pausado'
export const situacao = { tipo: 'sem-pc', texto: '', ultima: 0, fotos: null };
const ouvintes = new Set();
export const aoMudarSituacao = (f) => { ouvintes.add(f); f(situacao); };

function mudar(tipo, texto = '') {
  if (situacao.tipo === tipo && situacao.texto === texto) return;
  situacao.tipo = tipo;
  situacao.texto = texto;
  avisar();
}
const avisar = () => ouvintes.forEach((f) => f(situacao));

// Pergunta com botões; a tela.js coloca aqui a função que desenha
let perguntar = async () => null;
export const definirPergunta = (f) => { perguntar = f; };

const tela = () => window.SincroniaTela;
const atual = () => ({ chaves: dados.chaves, aux: tela().lerAux() });

// ---------------- CONVERSA COM O PC ----------------
async function pedir(metodo, caminho, { corpo, host, token, tempo = 8000, conexao = 3000, binario = false } = {}) {
  const pc = dados.pc || {};
  let r;
  try {
    r = await CapacitorHttp.request({
      method: metodo,
      url: `http://${host || pc.host}${caminho}`,
      headers: {
        'Content-Type': 'application/json',
        'X-Chaveiro-Token': token === undefined ? (pc.token || '') : token,
        'X-Chaveiro-Aparelho': dados.aparelho.id
      },
      ...(corpo ? { data: corpo } : {}),
      connectTimeout: conexao,
      readTimeout: tempo,
      responseType: binario ? 'arraybuffer' : 'text'
    });
  } catch (e) {
    throw Object.assign(new Error('Não encontrei o PC na rede.'), { semRede: true, motivo: e && e.message });
  }
  let d = r.data;
  if (!binario && typeof d === 'string') { try { d = JSON.parse(d); } catch (_) { d = {}; } }
  if (r.status < 200 || r.status >= 300) {
    throw Object.assign(new Error((d && d.erro) || `O PC respondeu com erro (${r.status}).`), { status: r.status });
  }
  return d;
}

// ---------------- TELA ----------------
export function fotosNaTela() {
  const { photosMap, report } = ligarFotos(pastaDeFotos(), dados.chaves);
  return { photosMap, photoReport: report, fotosDir: 'celular' };
}

function mostrarNaTela(aux) {
  tela().aplicar({ chaves: dados.chaves, aux, ...fotosNaTela(), photoReport: null });
}

// O número da sincronização fica no arquivo e no localStorage. Se não baterem, o aplicativo
// foi fechado bem no meio de uma sincronização: volta o pedido/notas/giro para o ponto seguro.
export function conferirMarca() {
  if (!dados.base || (localStorage.getItem(MARCA) || '') === dados.marca) return;
  const aux = dados.pendente ? Comum.aplicarOpsAux(dados.base.aux, dados.pendente.ops.aux) : dados.base.aux;
  tela().aplicarAux(aux);
  localStorage.setItem(MARCA, dados.marca);
}

function adotar(remoto, local) {
  // Tudo sem "await" no meio: assim nenhum toque na tela se perde
  dados.base = { chaves: remoto.chaves, aux: Comum.normalizarAux(remoto.aux) };
  dados.chaves = Comum.copiar(local.chaves);
  dados.pendente = null;
  dados.rev = remoto.rev;
  dados.fotosPc = Object.fromEntries((remoto.fotos || []).map(([rel, h]) => [rel, h]));
  dados.marca = sorteio(6);
  mostrarNaTela(local.aux);
  localStorage.setItem(MARCA, dados.marca);
}

// ---------------- SINCRONIZAÇÃO ----------------
let rodando = null;
let repetir = false;
let parado = false; // esperando a pessoa decidir alguma coisa

export function sincronizar() {
  if (rodando) { repetir = true; return rodando; }
  rodando = (async () => {
    try {
      do { repetir = false; await umaVez(); } while (repetir);
    } finally {
      rodando = null;
    }
  })();
  return rodando;
}

async function umaVez() {
  if (!dados.pc || !dados.base || parado) return;
  try {
    let esperado = dados.base;
    let r;
    if (!dados.pendente) {
      const ops = Comum.calcularOps(dados.base, atual());
      if (Comum.contarOps(ops)) dados.pendente = { envio: sorteio(8), ops: Comum.copiar(ops) };
    }
    if (dados.pendente) {
      mudar('sincronizando');
      await gravar(); // se a resposta se perder, o mesmo envio é repetido (o PC não soma duas vezes)
      const { envio, ops } = dados.pendente;
      r = await pedir('POST', '/api/sincronizar', { corpo: { envio, ops }, tempo: 25000 });
      esperado = Comum.aplicarOps(dados.base, ops);
    } else {
      r = await pedir('GET', `/api/estado?rev=${encodeURIComponent(dados.rev)}`, { tempo: 25000 });
    }

    if (!r.igual) {
      const tinha = Object.keys(dados.base.chaves).length;
      if (tinha > 20 && Object.keys(r.chaves || {}).length === 0 && !(await podeEsvaziar(tinha))) return;
      const depois = Comum.calcularOps(esperado, atual()); // o que mudou aqui enquanto esperava a resposta
      adotar(r, Comum.aplicarOps({ chaves: r.chaves, aux: r.aux }, depois));
      await gravar();
    }
    situacao.ultima = Date.now();
    falhas = 0;
    await enviarFotos();
    mudar('ligado');
    baixarFotos();
  } catch (e) {
    falhas++;
    if (e.status === 401) mudar('recusado', e.message);
    else if (e.semRede || e.status === 503) mudar('fora', e.semRede ? '' : e.message);
    else { mudar('fora', e.message); console.error('[Sincronia]', e); }
  }
}

// O banco do PC ficou vazio (zerado ou trocado). Não apaga o do celular sem perguntar.
async function podeEsvaziar(tinha) {
  parado = true;
  mudar('pausado', 'O PC está sem nenhuma chave cadastrada.');
  const r = await perguntar({
    titulo: 'O PC está com o banco vazio',
    texto: `Este celular tem ${tinha} chaves, mas o programa do PC está sem nenhuma. O que você quer fazer?`,
    opcoes: [
      { valor: 'enviar', texto: 'Mandar as chaves do celular para o PC', tipo: 'primary' },
      { valor: 'apagar', texto: 'Apagar também no celular', tipo: 'danger' },
      { valor: null, texto: 'Decidir depois' }
    ]
  });
  if (!r) return false; // continua pausado até abrir a ligação de novo
  parado = false;
  if (r === 'enviar') {
    dados.base = { chaves: {}, aux: dados.base.aux };
    dados.pendente = null;
    repetir = true;
    return false;
  }
  return true;
}

export const continuar = () => { parado = false; falhas = 0; return sincronizar(); };

// ---------------- FOTOS ----------------
async function enviarFotos() {
  for (const [rel, h] of Object.entries(dados.fotosMinhas)) {
    const base64 = await lerFoto(h);
    let aceita = Boolean(base64);
    if (base64) {
      await pedir('POST', '/api/foto', { corpo: { nome: rel, dados: base64 }, tempo: 60000 })
        .catch((e) => { if (e.status !== 400) throw e; aceita = false; }); // nome que o PC não aceita: não fica tentando para sempre
    }
    if (dados.fotosMinhas[rel] === h) {
      delete dados.fotosMinhas[rel];
      if (aceita) dados.fotosPc[rel] = h;
      await gravar();
    }
  }
}

let baixando = false;
const semSorte = {};
async function baixarFotos() {
  if (baixando) return;
  const lista = fotosQueFaltam().filter((f) => (semSorte[f.h] || 0) < 3);
  if (!lista.length) return;
  baixando = true;
  situacao.fotos = { feitas: 0, total: lista.length };
  avisar();
  let i = 0;
  let caiu = false;
  const trabalhar = async () => {
    while (i < lista.length && !caiu) {
      const f = lista[i++];
      try {
        const base64 = await pedir('GET', `/api/foto?n=${encodeURIComponent(f.rel)}`, { binario: true, tempo: 30000 });
        const h = await guardarFoto(f.rel, base64);
        if (h !== f.h) semSorte[f.h] = (semSorte[f.h] || 0) + 1;
      } catch (e) {
        semSorte[f.h] = (semSorte[f.h] || 0) + 1;
        if (e.semRede) caiu = true;
      }
      situacao.fotos.feitas++;
      if (situacao.fotos.feitas % 10 === 0) avisar();
      if (situacao.fotos.feitas % 60 === 0) { tela().aplicar({ ...fotosNaTela(), photoReport: null }); await gravar(); }
    }
  };
  try {
    await Promise.all([trabalhar(), trabalhar(), trabalhar(), trabalhar()]);
    if (!caiu) await limparFotos();
    tela().aplicar({ ...fotosNaTela(), photoReport: null });
    await gravar();
  } finally {
    baixando = false;
    situacao.fotos = null;
    avisar();
  }
}

// ---------------- RITMO ----------------
let falhas = 0;
let relogio = null;
let procurouSozinho = false;

function agendar(ms) {
  clearTimeout(relogio);
  if (!dados.pc || document.hidden) return;
  relogio = setTimeout(async () => {
    await sincronizar();
    if (falhas >= 2 && !procurouSozinho && situacao.tipo === 'fora') {
      procurouSozinho = true; // o roteador pode ter trocado o endereço do PC
      const achados = await procurarPcs({ parar: (p) => p.pcId === dados.pc.pcId }).catch(() => []);
      const meu = dados.pc && achados.find((p) => p.pcId === dados.pc.pcId);
      if (meu && meu.host !== dados.pc.host) { dados.pc.host = meu.host; await gravar(); falhas = 0; await sincronizar(); }
    }
    agendar(falhas ? Math.min(30000, ESPERA * 2 ** Math.min(falhas, 3)) : ESPERA);
  }, ms);
}

let espera = null;
/** Chamar depois de qualquer mudança feita no celular. */
export function mudouAqui() {
  if (!dados.pc) return;
  clearTimeout(espera);
  espera = setTimeout(() => agendar(0), 600);
}

export function iniciar() {
  tela().aoMudar(mudouAqui);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { clearTimeout(relogio); gravar(); return; }
    procurouSozinho = false;
    falhas = 0;
    agendar(0);
  });
  if (dados.pc) { mudar('sincronizando'); agendar(0); }
}

// ---------------- ACHAR E LIGAR ----------------
/** Procura o programa do PC em todos os endereços do Wi-Fi. */
export async function procurarPcs({ aoAndar = () => {}, parar = () => false } = {}) {
  const redes = new Set();
  const daRede = (ip) => String(ip).split('.').slice(0, 3).join('.');
  if (nativo) {
    const info = await Aparelho.info().catch(() => ({ ips: [] }));
    const ips = info.ips || [];
    const wifi = ips.filter((x) => /^(wlan|ap|swlan|softap|eth|rndis|usb)/i.test(x.rede));
    (wifi.length ? wifi : ips).forEach((x) => redes.add(daRede(x.ip)));
  }
  const conhecido = dados.pc && dados.pc.host && dados.pc.host.split(':')[0];
  if (conhecido && /^\d+\.\d+\.\d+\.\d+$/.test(conhecido)) redes.add(daRede(conhecido));

  const enderecos = [];
  redes.forEach((r) => { for (let i = 1; i <= 254; i++) enderecos.push(`${r}.${i}:${PORTA}`); });
  const achados = [];
  let i = 0, fim = false;
  const olhar = async () => {
    while (i < enderecos.length && !fim) {
      const host = enderecos[i++];
      try {
        const r = await pedir('GET', '/ping', { host, token: '', conexao: 900, tempo: 1500 });
        if (r && r.app === 'chaveiro-pro') {
          const p = { host, pcId: r.pcId, nome: r.nome, ligacao: r.ligacao };
          achados.push(p);
          if (parar(p)) fim = true;
        }
      } catch (_) {}
      if (i % 20 === 0) aoAndar(Math.min(1, i / enderecos.length), achados);
    }
  };
  await Promise.all(Array.from({ length: 36 }, olhar));
  return achados;
}

/** Entende o texto do QR Code (ou do link). */
export function lerEndereco(texto) {
  const t = String(texto || '').trim();
  try {
    const u = new URL(/^\w+:\/\//.test(t) ? t : `http://${t}`);
    if (u.protocol === 'chaveiropro:') {
      const p = new URLSearchParams(u.search);
      return { host: p.get('h') || '', token: p.get('t') || '', tipo: 'app' };
    }
    const host = u.port ? u.host : `${u.hostname}:${PORTA}`;
    const token = u.searchParams.get('t') || '';
    return { host, token, tipo: u.pathname === '/app' ? 'app' : token ? 'estudio' : 'endereco' };
  } catch (_) {
    return null;
  }
}

function temCoisasMinhas() {
  const a = tela().lerAux();
  return Object.values(dados.chaves).some(Comum.temDadosProprios) || Object.keys(dados.fotosMinhas).length > 0 ||
    [a.restock, a.favs, a.notes, a.ciclos].some((m) => Object.keys(m).length) || a.sales.length > 0;
}

/** Liga este celular a um PC, com o token do QR Code ou com o código de 6 números. */
export async function parear({ host, token = '', codigo = '' }) {
  if (nativo && !dados.aparelho.lido) {
    const info = await Aparelho.info().catch(() => null);
    if (info && info.nome) { dados.aparelho.nome = info.nome; dados.aparelho.lido = true; }
  }
  const p = await pedir('POST', '/api/parear', {
    host, token, corpo: { codigo, aparelho: dados.aparelho.id, nome: dados.aparelho.nome }
  });
  if (rodando) await rodando;

  const pc = { host, token: p.token, pcId: p.pcId, nome: p.pcNome };
  parado = false;
  falhas = 0;
  if (dados.pc && dados.pc.pcId === p.pcId && dados.base) {
    dados.pc = pc; // mesmo PC de antes: só renova o acesso
    await gravar();
    await sincronizar();
    agendar(ESPERA);
    return true;
  }

  const r = await pedir('GET', '/api/estado', { host, token: p.token, tempo: 30000 });
  let modo = 'pc';
  if (temCoisasMinhas()) {
    modo = await perguntar({
      titulo: `Ligar ao ${pc.nome}`,
      texto: `O PC tem ${Object.keys(r.chaves).length} chaves. Este celular também já tem coisas cadastradas. Como você quer começar?`,
      opcoes: [
        { valor: 'pc', texto: 'Usar tudo do PC (apaga o que está no celular)', tipo: 'primary' },
        { valor: 'juntar', texto: 'Juntar: mandar para o PC o que só existe no celular' },
        { valor: null, texto: 'Cancelar' }
      ]
    });
    if (!modo) return false;
  }

  const remoto = { ...r, aux: Comum.normalizarAux(r.aux) };
  const noPc = new Set((r.fotos || []).map(([rel]) => rel));
  const local = modo === 'juntar' ? Comum.juntar(remoto, atual()) : remoto;
  if (modo === 'juntar') {
    Object.keys(dados.fotosMinhas).forEach((rel) => { if (noPc.has(rel)) delete dados.fotosMinhas[rel]; });
  } else {
    dados.fotosMinhas = {};
  }
  dados.pc = pc;
  adotar(remoto, local);
  await gravar();
  mudar('ligado');
  await sincronizar();
  agendar(ESPERA);
  return true;
}

/** Desliga do PC. O celular continua com tudo que já tem. */
export async function desligar() {
  if (rodando) await rodando;
  clearTimeout(relogio);
  // As fotos do PC continuam valendo aqui
  dados.fotosMinhas = { ...(dados.fotosPc || {}), ...dados.fotosMinhas };
  dados.fotosPc = null;
  dados.pc = null;
  dados.base = null;
  dados.pendente = null;
  dados.rev = '';
  parado = false;
  await gravar();
  mudar('sem-pc');
}

/** Manda as 2 fotos para o Estúdio aberto no PC (o mesmo envio que a página do QR Code faz). */
export async function enviarParaEstudio({ flat, front, host, token }) {
  const pc = dados.pc || {};
  const t = token || pc.token;
  if (!t) throw new Error('Este celular ainda não está ligado ao PC.');
  return pedir('POST', `/upload?t=${encodeURIComponent(t)}`, { host, token: t, corpo: { flat, front }, tempo: 60000 });
}
