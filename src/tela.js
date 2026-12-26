// Adapta a tela do programa para o celular, sem mexer no index.html.
import { App } from '@capacitor/app';
import jsQR from 'jsqr';
import { dados, nativo } from './armazem.js';
import { escolherArquivos, reduzirFoto } from './arquivos.js';
import {
  situacao, aoMudarSituacao, continuar, desligar, enviarParaEstudio, lerEndereco, parear, procurarPcs, sincronizar
} from './ligacao.js';

const $ = (id) => document.getElementById(id);
const raiz = document.documentElement;
const aviso = (msg, tipo) => showToast(msg, tipo);
const texto = (s) => esc(s);

function criar(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

// ======================== PERGUNTA COM BOTÕES ========================
let fecharPergunta = null;
export function perguntar({ titulo, texto: corpo = '', opcoes }) {
  if (fecharPergunta) fecharPergunta(null);
  return new Promise((resolve) => {
    const el = criar(`
      <div class="modal-backdrop open pergunta">
        <div class="modal"><h3>${texto(titulo)}</h3>${corpo ? `<p>${texto(corpo)}</p>` : ''}
          <div class="pergunta-botoes">${opcoes.map((o, i) => `<button class="${o.tipo || ''}" data-i="${i}">${texto(o.texto)}</button>`).join('')}</div>
        </div>
      </div>`);
    fecharPergunta = (v) => { fecharPergunta = null; el.remove(); resolve(v); };
    const fim = fecharPergunta;
    el.onclick = (e) => {
      const b = e.target.closest('[data-i]');
      if (b) fim(opcoes[Number(b.dataset.i)].valor);
    };
    document.body.appendChild(el);
  });
}

// ======================== LISTA <-> CHAVE ========================
const vendoDetalhe = () => raiz.classList.contains('vendo-detalhe');

export function abrirDetalhe() {
  if (!state.chaves[state.selectedId]) return;
  if (document.activeElement) document.activeElement.blur();
  raiz.classList.add('vendo-detalhe');
  $('detailPane').scrollTop = 0;
}

function fecharDetalhe() {
  raiz.classList.remove('vendo-detalhe');
  const ativo = $('keyList').querySelector('.key-item.active');
  if (ativo) ativo.scrollIntoView({ block: 'nearest' });
}

function vizinha(passo) {
  const { filtered } = getFilteredList();
  const i = filtered.findIndex((c) => c.id === state.selectedId);
  const prox = filtered[i + passo];
  if (!prox) return;
  state.selectedId = prox.id;
  if (i + passo >= state.displayLimit) state.displayLimit = i + passo + 100;
  renderList();
  renderDetail();
  $('detailPane').scrollTop = 0;
}

function modalAberto() {
  const m = Array.from(document.querySelectorAll('.modal-backdrop.open'));
  return m[m.length - 1] || null;
}

function fecharModal(m) {
  if (m.id === 'modalPhotoStudio') closePhotoStudio();
  else m.classList.remove('open');
}

/** Botão "voltar" do Android: fecha o que estiver por cima, uma coisa de cada vez. */
function voltar() {
  if (fecharLeitor) return fecharLeitor(null);
  if (fecharPergunta) return fecharPergunta(null);
  if ($('folhaMais').classList.contains('aberta')) return mostrarMais(false);
  const m = modalAberto();
  if (m) return fecharModal(m);
  if (vendoDetalhe()) return fecharDetalhe();
  if ($('searchInput').value) return $('btnClearSearch').click();
  return App.minimizeApp();
}

// ======================== BARRA DE BAIXO E MENU "MAIS" ========================
function fecharTudo() {
  mostrarMais(false);
  document.querySelectorAll('.modal-backdrop.open:not(.pergunta)').forEach(fecharModal);
}

const BARRA = [
  { id: 'chaves', icone: '🔑', nome: 'Chaves', acao: () => fecharDetalhe() },
  { id: 'pedido', icone: '🛒', nome: 'Pedido', acao: () => $('btnRestockOpen').click() },
  { id: 'copias', icone: '📈', nome: 'Cópias', acao: () => $('btnSalesStats').click() },
  { id: 'estoque', icone: '📊', nome: 'Estoque', acao: () => window.GiroReposicao.open('catalogar') },
  { id: 'mais', icone: '☰', nome: 'Mais' }
];

const novas = (qual) => window.FuncoesNovas.abrir(qual);
const MAIS = [
  { icone: '💻', nome: 'Ligação com o PC', acao: () => abrirLigacao() },
  { icone: '📤', nome: 'Mandar fotos para o PC', acao: () => abrirEnvioDeFotos() },
  { icone: '🔄', nome: 'Conversor de códigos', acao: () => novas('conversor') },
  { icone: '💬', nome: 'Orçamento', acao: () => novas('orcamento') },
  { icone: '🕘', nome: 'Vistas por último', acao: () => novas('recentes') },
  { icone: '💰', nome: 'Preços e valor', acao: () => novas('valor') },
  { icone: '🏷️', nome: 'Marcas', botao: 'btnMarcasOpen' },
  { icone: '🔒', nome: 'Modo Admin', botao: 'btnAdminToggle', id: 'maisAdmin' },
  { icone: '➕', nome: 'Nova Chave', botao: 'btnNewKey', admin: true },
  { icone: '📷', nome: 'Importar Fotos', botao: 'btnImportPhotoFiles', admin: true },
  { icone: '📥', nome: 'Importar Planilha', botao: 'btnImportExcel', admin: true },
  { icone: '📊', nome: 'Exportar 6 Empresas', botao: 'btnExportExcel', admin: true },
  { icone: '🌐', nome: 'Catálogo da internet', acao: () => novas('catalogo'), admin: true },
  { icone: '🩺', nome: 'Saúde do banco', acao: () => novas('saude'), admin: true },
  { icone: '🖨️', nome: 'Etiquetas', acao: () => novas('etiquetas'), admin: true },
  { icone: '🗂️', nome: 'Backups do celular', acao: () => novas('backups'), admin: true },
  { icone: '💾', nome: 'Backup', botao: 'btnBackupJson', admin: true },
  { icone: '♻️', nome: 'Restaurar Backup', botao: 'btnRestoreJson', admin: true },
  { icone: '🧹', nome: 'Zerar', botao: 'btnClearDb', admin: true, perigo: true }
];

function mostrarMais(sim) {
  $('folhaMais').classList.toggle('aberta', sim);
  if (sim) $('maisAdmin').lastChild.textContent = state.adminMode ? 'Sair do Modo Admin' : 'Modo Admin';
}

function montarBarra() {
  const nav = criar(`<nav class="barra-baixo">${BARRA.map((b) =>
    `<button data-aba="${b.id}"><span class="ic">${b.icone}</span><span>${b.nome}</span>${b.id === 'pedido' ? '<b class="conta" hidden></b>' : ''}</button>`).join('')}</nav>`);
  nav.onclick = (e) => {
    const b = e.target.closest('[data-aba]');
    if (!b) return;
    const item = BARRA.find((x) => x.id === b.dataset.aba);
    if (item.id === 'mais') return mostrarMais(!$('folhaMais').classList.contains('aberta'));
    fecharTudo();
    item.acao();
  };
  document.body.appendChild(nav);

  const folha = criar(`<div id="folhaMais" class="folha-mais"><div class="folha-caixa">${MAIS.map((m, i) =>
    `<button data-mais="${i}" ${m.id ? `id="${m.id}"` : ''} class="${m.admin ? 'so-admin' : ''} ${m.perigo ? 'danger' : ''}"><span class="ic">${m.icone}</span><span>${m.nome}</span></button>`).join('')}</div></div>`);
  folha.onclick = (e) => {
    const b = e.target.closest('[data-mais]');
    mostrarMais(false);
    if (!b) return;
    const m = MAIS[Number(b.dataset.mais)];
    fecharTudo();
    if (m.botao) $(m.botao).click(); else m.acao();
  };
  document.body.appendChild(folha);

  // O número do pedido no botão de baixo acompanha o contador do programa
  const original = $('restockBadge');
  const conta = nav.querySelector('.conta');
  const copiar = () => { conta.textContent = original.textContent; conta.hidden = original.textContent === '0'; };
  new MutationObserver(copiar).observe(original, { childList: true, characterData: true, subtree: true });
  copiar();
}

// ======================== LIGAÇÃO COM O PC ========================
const NOMES_SITUACAO = {
  'sem-pc': ['cinza', 'Sem PC'], ligado: ['verde', 'PC ligado'], sincronizando: ['azul', 'Sincronizando'],
  fora: ['laranja', 'PC fora do ar'], recusado: ['vermelho', 'Ler QR de novo'], pausado: ['laranja', 'Pausado']
};

function montarLigacao() {
  const pilula = criar('<button id="pilulaPc" class="pilula-pc"><i></i><span></span></button>');
  pilula.onclick = () => { fecharTudo(); abrirLigacao(); };
  document.querySelector('header .brand').appendChild(pilula);

  document.body.appendChild(criar(`
    <div class="modal-backdrop" id="modalLigacao">
      <div class="modal">
        <h3><span>💻 Ligação com o PC</span><button id="btnFecharLigacao">✕</button></h3>
        <div id="ligacaoEstado"></div>
        <div id="ligacaoAcoes" class="pergunta-botoes"></div>
        <div id="ligacaoProcura" class="ligacao-procura"></div>
        <details id="ligacaoManual"><summary>Digitar o endereço do PC</summary>
          <input id="ligacaoHost" type="text" inputmode="url" autocapitalize="off" autocomplete="off" placeholder="Ex: 192.168.0.10" />
          <button id="btnLigacaoHost">Continuar</button>
        </details>
      </div>
    </div>`));
  $('btnFecharLigacao').onclick = () => $('modalLigacao').classList.remove('open');
  $('btnLigacaoHost').onclick = () => {
    const e = lerEndereco($('ligacaoHost').value);
    if (!e || !e.host || /^:/.test(e.host)) return aviso('Digite o endereço que aparece na tela do PC.', 'error');
    pedirCodigo(e.host, '');
  };
  $('ligacaoAcoes').onclick = (e) => {
    const b = e.target.closest('[data-faz]');
    if (b) ACOES[b.dataset.faz]();
  };
  aoMudarSituacao(desenharLigacao);
}

const ACOES = {
  qr: lerQrDoPc,
  procurar,
  agora: async () => { await continuar(); if (situacao.tipo === 'ligado') aviso('Tudo certo: celular e PC iguais.'); },
  desligar: async () => {
    if (!confirm('Desligar este celular do PC? As chaves continuam no celular, mas param de sincronizar.')) return;
    await desligar();
    aviso('Celular desligado do PC.');
  }
};

function desenharLigacao() {
  const [cor, nome] = NOMES_SITUACAO[situacao.tipo];
  const p = $('pilulaPc');
  p.className = `pilula-pc ${cor}`;
  p.lastElementChild.textContent = situacao.fotos ? `Fotos ${situacao.fotos.feitas}/${situacao.fotos.total}` : nome;

  const pc = dados.pc;
  const hora = situacao.ultima ? new Date(situacao.ultima).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
  const frases = {
    'sem-pc': 'Este celular está funcionando sozinho. Ligue ao programa do PC para os dois ficarem sempre iguais: chaves, estoque, pedido, notas, giro e fotos.',
    ligado: `Ligado a <b>${texto(pc && pc.nome)}</b>. O que você muda aqui aparece no PC, e o que muda no PC aparece aqui.${hora ? ` Conferido às ${hora}.` : ''}`,
    sincronizando: `Conversando com <b>${texto(pc && pc.nome)}</b>...`,
    fora: `${situacao.texto ? `${texto(situacao.texto)} ` : `Não encontrei <b>${texto(pc && pc.nome)}</b>. `}Pode continuar usando: quando o programa do PC estiver aberto e no mesmo Wi-Fi, tudo é acertado sozinho.`,
    recusado: texto(situacao.texto),
    pausado: texto(situacao.texto)
  };
  $('ligacaoEstado').innerHTML = `<div class="ligacao-estado ${cor}"><strong>${nome}</strong><span>${frases[situacao.tipo]}</span>${
    situacao.fotos ? `<progress max="${situacao.fotos.total}" value="${situacao.fotos.feitas}"></progress><span>Recebendo fotos do PC: ${situacao.fotos.feitas} de ${situacao.fotos.total}</span>` : ''}</div>${
    pc ? '' : '<ol class="ligacao-passos"><li>No PC, abra o Chaveiro Pro e clique em <b>📱 Celular</b>.</li><li>Deixe o celular no mesmo Wi-Fi do PC.</li><li>Toque em <b>Ler QR Code</b> e aponte para a tela do PC.</li></ol>'}`;

  const botoes = pc
    ? [['agora', 'Sincronizar agora', 'primary'], ...(situacao.tipo === 'ligado' ? [] : [['procurar', 'Procurar o PC na rede']]), ['qr', 'Ler QR Code de novo'], ['desligar', 'Desligar do PC', 'danger']]
    : [['qr', '📷 Ler QR Code', 'primary'], ['procurar', '🔎 Procurar PC']];
  const html = botoes.map(([f, n, c]) => `<button class="${c || ''}" data-faz="${f}">${n}</button>`).join('');
  if ($('ligacaoAcoes').innerHTML !== html) $('ligacaoAcoes').innerHTML = html;
}

export function abrirLigacao() {
  $('ligacaoProcura').innerHTML = '';
  desenharLigacao();
  $('modalLigacao').classList.add('open');
}

async function ligar(opcoes) {
  aviso('Ligando ao PC...');
  try {
    if (await parear(opcoes)) {
      $('ligacaoProcura').innerHTML = '';
      $('ligacaoManual').open = false;
      aviso(`Ligado a ${dados.pc.nome}! ${Object.keys(dados.chaves).length} chaves no celular.`);
    }
    return true;
  } catch (e) {
    aviso(e.semRede ? 'Não alcancei o PC. Confira se os dois estão no mesmo Wi-Fi e se o firewall do Windows está liberado para o Chaveiro Pro.' : e.message, 'error');
    return false;
  }
}

async function lerQrDoPc() {
  const lido = await abrirLeitor('Aponte para o QR Code do botão 📱 Celular, no PC');
  if (lido) usarEndereco(lido);
}

function usarEndereco(lido) {
  const e = lerEndereco(lido);
  if (e && e.tipo === 'estudio') return abrirEnvioDeFotos(e);
  if (!e || !e.host || !e.token) return aviso('Esse QR Code não é do Chaveiro Pro. No PC, clique no botão 📱 Celular.', 'error');
  abrirLigacao();
  return ligar(e);
}

async function procurar() {
  const area = $('ligacaoProcura');
  if (area.dataset.ocupado) return;
  area.dataset.ocupado = '1';
  area.innerHTML = '<progress max="1" value="0"></progress><span>Procurando o Chaveiro Pro no Wi-Fi...</span>';
  const achados = await procurarPcs({ aoAndar: (v) => { const p = area.querySelector('progress'); if (p) p.value = v; } }).catch(() => []);
  delete area.dataset.ocupado;
  if (!achados.length) {
    area.innerHTML = '<span>Nenhum PC encontrado. Veja se o Chaveiro Pro está aberto no PC, com a ligação ativada no botão <b>📱 Celular</b>, e se os dois estão no mesmo Wi-Fi.</span>';
    return;
  }
  const meu = dados.pc && achados.find((p) => p.pcId === dados.pc.pcId);
  if (meu) {
    dados.pc.host = meu.host;
    area.innerHTML = `<span>PC encontrado em ${texto(meu.host)}.</span>`;
    await sincronizar();
    return;
  }
  area.innerHTML = achados.map((p, i) => `<button data-achado="${i}">💻 ${texto(p.nome)} <small>${texto(p.host)}</small></button>`).join('');
  area.onclick = (e) => {
    const b = e.target.closest('[data-achado]');
    if (!b) return;
    const p = achados[Number(b.dataset.achado)];
    if (!p.ligacao) return aviso('Nesse PC a ligação está desativada. Clique no botão 📱 Celular no programa do PC e ative.', 'warn');
    pedirCodigo(p.host, p.nome);
  };
}

function pedirCodigo(host, nome) {
  $('ligacaoProcura').onclick = null;
  $('ligacaoProcura').innerHTML = `
    <label for="ligacaoCodigo">Código de 6 números que aparece na tela ${nome ? `de <b>${texto(nome)}</b>` : 'do PC'}:</label>
    <input id="ligacaoCodigo" type="text" inputmode="numeric" autocomplete="off" maxlength="7" placeholder="000 000" />
    <button class="primary" id="btnLigacaoCodigo">Ligar</button>`;
  const vai = async () => {
    const codigo = $('ligacaoCodigo').value.replace(/\D/g, '');
    if (codigo.length !== 6) return aviso('O código tem 6 números.', 'error');
    $('btnLigacaoCodigo').disabled = true;
    const ok = await ligar({ host, codigo });
    if (!ok && $('btnLigacaoCodigo')) $('btnLigacaoCodigo').disabled = false;
  };
  $('btnLigacaoCodigo').onclick = vai;
  $('ligacaoCodigo').onkeydown = (e) => { if (e.key === 'Enter') vai(); };
  $('ligacaoCodigo').focus();
}

// ======================== LEITOR DE QR CODE ========================
let fecharLeitor = null;
function abrirLeitor(instrucao) {
  return new Promise((resolve) => {
    const el = criar(`<div class="leitor-qr"><video autoplay playsinline muted></video><div class="mira"></div>
      <p>${texto(instrucao)}</p><button>Cancelar</button></div>`);
    const video = el.querySelector('video');
    let corrente = null;
    let relogio = null;
    fecharLeitor = (v) => {
      fecharLeitor = null;
      clearInterval(relogio);
      if (corrente) corrente.getTracks().forEach((t) => t.stop());
      el.remove();
      resolve(v);
    };
    const fim = fecharLeitor;
    el.querySelector('button').onclick = () => fim(null);
    document.body.appendChild(el);

    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false }).then((s) => {
      if (!el.isConnected) { s.getTracks().forEach((t) => t.stop()); return; }
      corrente = s;
      video.srcObject = s;
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d', { willReadFrequently: true });
      relogio = setInterval(() => {
        if (!video.videoWidth) return;
        const k = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
        c.width = Math.round(video.videoWidth * k);
        c.height = Math.round(video.videoHeight * k);
        ctx.drawImage(video, 0, 0, c.width, c.height);
        const r = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' });
        if (r && r.data) fim(r.data);
      }, 160);
    }).catch(() => {
      fim(null);
      aviso('Não consegui abrir a câmera. Libere a câmera para o Chaveiro Pro nas configurações do Android, ou use "Procurar PC".', 'error');
    });
  });
}

// ======================== ESTÚDIO DE FOTOS ========================
let destinoEstudio = null; // lido do QR do Estúdio, para quem não está ligado ao PC

function abrirEnvioDeFotos(destino = null) {
  destinoEstudio = destino;
  if (!destino && !dados.pc) {
    aviso('Ligue o celular ao PC primeiro, ou leia o QR Code do Estúdio de 2 Fotos que está na tela do PC.', 'warn');
    return lerQrDoPc();
  }
  raiz.classList.add('so-enviar');
  return openPhotoStudio({ mode: 'enviar', keyId: null, label: 'Mandar para o PC', existingPhotoUrl: '' });
}

async function porNoEstudio(qual, arquivo) {
  if (!arquivo) return;
  stopStudioWebcam();
  try {
    const img = await loadImageObj(await reduzirFoto(arquivo, 1600, 'image/jpeg'));
    if (qual === 'flat') {
      studioState.flatImg = img;
      studioState.flatRot = 0;
      renderFlatStage();
    } else {
      if (!$('studioFrontCanvas')) {
        $('studioStageFront').innerHTML = '<canvas id="studioFrontCanvas" class="front-canvas" width="240" height="240"></canvas>';
        bindFrontCanvasDrag();
      }
      Object.assign(studioState, { frontImg: img, frontRot: 0, frontPanX: 0, frontPanY: 0 });
      autoDetectOtsuThreshold();
    }
    renderStudioAll();
  } catch (e) {
    aviso(e.message, 'error');
  }
}

function imagemGirada(img, graus) {
  if (!img) return '';
  const g = ((graus % 360) + 360) % 360;
  const deitada = g === 90 || g === 270;
  const c = document.createElement('canvas');
  c.width = deitada ? img.naturalHeight : img.naturalWidth;
  c.height = deitada ? img.naturalWidth : img.naturalHeight;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((g * Math.PI) / 180);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  return c.toDataURL('image/jpeg', 0.9);
}

function montarEstudio() {
  window.initStudioMobileQr = async () => {}; // o QR Code do Estúdio é só para a tela do PC

  ['Flat', 'Front'].forEach((q) => {
    const qual = q.toLowerCase();
    $(`studioFile${q}`).onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; porNoEstudio(qual, f); };
    $(`btnStudioPick${q}`).textContent = '🖼️ Galeria';
    const cam = criar('<button type="button" class="primary">📷 Câmera</button>');
    cam.onclick = async () => porNoEstudio(qual, (await escolherArquivos({ tipo: 'image/*', camera: true }))[0]);
    $(`btnStudioPick${q}`).before(cam);
  });
  $('btnStudioCamFlat').remove();
  $('btnStudioCamFront').textContent = '🎯 Com mira';
  $('btnStudioDownload').textContent = '⬇️ Baixar';

  const enviar = criar('<button type="button" id="btnStudioEnviarPc">📤 Mandar para o Estúdio do PC</button>');
  enviar.onclick = async () => {
    if (!studioState.flatImg && !studioState.frontImg) return aviso('Tire pelo menos uma foto antes de mandar.', 'warn');
    if (!destinoEstudio && !dados.pc) return abrirEnvioDeFotos();
    enviar.disabled = true;
    aviso('Enviando pelo Wi-Fi para o PC...');
    try {
      const r = await enviarParaEstudio({
        ...(destinoEstudio || {}),
        flat: imagemGirada(studioState.flatImg, studioState.flatRot),
        front: imagemGirada(studioState.frontImg, studioState.frontRot)
      });
      if (r.estudioAberto === false) {
        aviso('O Estúdio de 2 Fotos está fechado no PC. Abra a chave no PC, clique em "2 Fotos / Celular" e mande de novo.', 'warn');
      } else {
        aviso('Fotos enviadas! Já apareceram no Estúdio do PC.');
      }
    } catch (e) {
      aviso(e.semRede ? 'Não conectou ao PC. Confira se estão no mesmo Wi-Fi.' : 'O PC não aceitou o envio. Leia o QR Code de novo.', 'error');
    } finally {
      enviar.disabled = false;
    }
  };
  $('btnStudioDownload').before(enviar);

  const fechar = window.closePhotoStudio;
  window.closePhotoStudio = function () { raiz.classList.remove('so-enviar'); destinoEstudio = null; return fechar.apply(this, arguments); };
  $('btnCloseStudio').onclick = window.closePhotoStudio;
  $('btnStudioCancel').onclick = window.closePhotoStudio;
}

// ======================== GESTOS (arrastar e pinça) ========================
function gestos(el, { mover, pincar, vale = () => true }) {
  const dedos = new Map();
  let distancia = 0;
  const medir = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !vale(e)) return;
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (el.setPointerCapture) try { el.setPointerCapture(e.pointerId); } catch (_) {}
    if (dedos.size === 2) distancia = medir();
  });
  el.addEventListener('pointermove', (e) => {
    const d = dedos.get(e.pointerId);
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    if (dedos.size === 1) mover(dx, dy);
    else if (dedos.size === 2) { const n = medir(); if (distancia > 0) pincar(n / distancia); distancia = n; }
  });
  const solta = (e) => dedos.delete(e.pointerId);
  el.addEventListener('pointerup', solta);
  el.addEventListener('pointercancel', solta);
}

function montarGestos() {
  gestos($('zoomStage'), {
    mover: (dx, dy) => { zoomState.x += dx; zoomState.y += dy; applyZoomTransform(); },
    pincar: (f) => { zoomState.scale = Math.min(6, Math.max(0.5, zoomState.scale * f)); applyZoomTransform(); }
  });
  let pedido = false;
  const desenhar = () => { if (pedido) return; pedido = true; requestAnimationFrame(() => { pedido = false; renderStudioAll(); }); };
  gestos($('studioStageFront'), {
    vale: (e) => Boolean(studioState.frontImg) && e.target.id === 'studioFrontCanvas',
    mover: (dx, dy) => { studioState.frontPanX += dx; studioState.frontPanY += dy; desenhar(); },
    pincar: (f) => {
      studioState.frontZoom = Math.min(4, Math.max(1, studioState.frontZoom * f));
      $('studioFrontZoom').value = studioState.frontZoom;
      $('lblFrontZoom').textContent = `${studioState.frontZoom.toFixed(2)}x`;
      desenhar();
    }
  });
}

// ======================== AJUSTES NA TELA DO PROGRAMA ========================
function ajustarPrograma() {
  const admin = criar('<button class="pilula-admin">🔓 Admin</button>');
  admin.onclick = () => $('btnAdminToggle').click();
  document.querySelector('header .brand').appendChild(admin);

  const barra = criar(`<div class="barra-detalhe"><button data-ir="voltar">← Lista</button><span></span>
    <button data-ir="-1" aria-label="Chave anterior">‹</button><button data-ir="1" aria-label="Próxima chave">›</button></div>`);
  barra.onclick = (e) => {
    const b = e.target.closest('[data-ir]');
    if (!b) return;
    if (b.dataset.ir === 'voltar') fecharDetalhe(); else vizinha(Number(b.dataset.ir));
  };
  document.body.appendChild(barra);

  // Abrir a chave em tela cheia ao tocar nela
  $('keyList').addEventListener('click', (e) => {
    if (!e.target.closest('[data-quick-restock]') && e.target.closest('.key-item')) abrirDetalhe();
  }, true);
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-restock-goto], [data-sales-goto], [data-gi-open], [data-fx-abrir]')) setTimeout(abrirDetalhe, 0);
    else if (e.target.closest('[data-marca-goto]')) setTimeout(fecharDetalhe, 0);
    else if (e.target.closest('#btnMarcaChip') && !e.target.closest('.vazia')) setTimeout(fecharDetalhe, 0);
    else if (e.target.closest('#btnPinCompare') && (!state.compareIdA || state.compareIdA === state.selectedId)) setTimeout(fecharDetalhe, 0);
  }, true);

  const busca = $('searchInput');
  busca.removeAttribute('autofocus');
  busca.setAttribute('enterkeyhint', 'search');
  busca.setAttribute('autocapitalize', 'off');
  busca.setAttribute('autocorrect', 'off');
  busca.addEventListener('keydown', (e) => { if (e.key === 'Enter') setTimeout(abrirDetalhe, 0); });

  const makerUI = window.updateMakerUI;
  window.updateMakerUI = function () {
    makerUI.apply(this, arguments);
    busca.placeholder = state.sourceMaker === 'all' ? 'Código, nome ou nota...' : busca.placeholder;
  };
  window.updateMakerUI();

  const detalhe = window.renderDetail;
  window.renderDetail = function () {
    const r = detalhe.apply(this, arguments);
    const c = state.chaves[state.selectedId];
    barra.querySelector('span').textContent = c ? keyLabel(c) : '';
    if (!c) raiz.classList.remove('vendo-detalhe');
    if ($('btnOpenPhotoStudio')) $('btnOpenPhotoStudio').textContent = '📸 2 Fotos e Fresas';
    if ($('btnSetKeyPhoto')) $('btnSetKeyPhoto').textContent = '📷 Foto';
    if ($('inputStock')) $('inputStock').inputMode = 'numeric';
    return r;
  };
  window.renderDetail();

  $('btnNkOpenStudio').textContent = '📸 2 Fotos e Fresas';
  $('btnNkPickPhoto').textContent = '📷 Uma Foto';

  // Com o teclado aberto, esconde a barra de baixo para sobrar espaço
  let maior = window.innerHeight;
  window.addEventListener('resize', () => {
    maior = Math.max(maior, window.innerHeight);
    const foco = document.activeElement;
    raiz.classList.toggle('teclado', window.innerHeight < maior * 0.78 && Boolean(foco) && /^(INPUT|TEXTAREA)$/.test(foco.tagName));
  });
  window.addEventListener('orientationchange', () => { maior = 0; });
}

export function montarTela() {
  montarLigacao();
  montarBarra();
  ajustarPrograma();
  montarEstudio();
  montarGestos();

  if (nativo) {
    App.addListener('backButton', voltar);
    App.addListener('appUrlOpen', ({ url }) => usarEndereco(url));
    App.getLaunchUrl().then((r) => { if (r && r.url && r.url.startsWith('chaveiropro:')) usarEndereco(r.url); }).catch(() => {});
  }
  window.ChaveiroCelular = { voltar, abrirLigacao, usarEndereco };

  // Primeira vez: já mostra como ligar ao PC
  if (!dados.pc && !localStorage.getItem('gi_chaves_celular_apresentado')) {
    localStorage.setItem('gi_chaves_celular_apresentado', '1');
    abrirLigacao();
  }
}
