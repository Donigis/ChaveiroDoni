/* ============================================================================
 * GI MULTI COMERCIO — Liga a sincronização à tela (index.html)
 * O MESMO arquivo roda na tela do PC e no aplicativo do celular.
 * Lê e grava: pedido de reposição, favoritos, notas, cópias feitas e giro.
 * ============================================================================ */
(function () {
  'use strict';

  const Comum = window.SincroniaComum;
  const GUARDADOS = {
    restock: 'gi_chaves_restock_v1',
    prefs: 'gi_chaves_prefs_v1',
    favs: 'gi_chaves_favs_v1',
    notes: 'gi_chaves_notes_v1',
    sales: 'gi_chaves_sales_v1',
    giro: 'gi_chaves_inventario_giro_v1'
  };
  const NOMES = new Set(Object.values(GUARDADOS));

  let aplicando = false;
  let detalhePendente = false;
  const ouvintes = new Set();

  // Avisa quando a tela grava algo (pedido, favorito, nota, giro...)
  const gravarOriginal = Storage.prototype.setItem;
  Storage.prototype.setItem = function (chave, valor) {
    gravarOriginal.call(this, chave, valor);
    if (!aplicando && this === window.localStorage && NOMES.has(String(chave))) {
      ouvintes.forEach((f) => { try { f(); } catch (_) {} });
    }
  };

  function telaPronta() {
    return typeof state !== 'undefined' && Boolean(state && state.apiReady);
  }

  function dadosGiro() {
    if (window.GiroReposicao && typeof window.GiroReposicao.getData === 'function') return window.GiroReposicao.getData();
    try {
      const g = JSON.parse(localStorage.getItem(GUARDADOS.giro) || 'null');
      if (g && g.ciclos) return g;
    } catch (_) {}
    return { ciclos: {}, historicoGeral: [] };
  }

  function lerAux() {
    const g = dadosGiro();
    return Comum.copiar(Comum.normalizarAux({
      restock: state.restockMap,
      prefs: state.prefs,
      favs: state.favorites,
      notes: state.benchNotes,
      sales: state.salesLog,
      ciclos: g.ciclos,
      hist: g.historicoGeral
    }));
  }

  function aplicarAux(aux) {
    const a = Comum.copiar(Comum.normalizarAux(aux));
    const g = dadosGiro();
    state.restockMap = a.restock;
    state.prefs = Object.assign({ lowThreshold: 2, defaultOrderQty: 10, orderMaker: 'land', autoRestock: true }, a.prefs);
    state.favorites = a.favs;
    state.benchNotes = a.notes;
    state.salesLog = a.sales;
    g.ciclos = a.ciclos;
    g.historicoGeral = a.hist;

    aplicando = true;
    try {
      const por = (k, v) => localStorage.setItem(k, JSON.stringify(v));
      por(GUARDADOS.restock, state.restockMap);
      por(GUARDADOS.prefs, state.prefs);
      por(GUARDADOS.favs, state.favorites);
      por(GUARDADOS.notes, state.benchNotes);
      por(GUARDADOS.sales, state.salesLog);
      por(GUARDADOS.giro, g);
    } finally {
      aplicando = false;
    }
  }

  // "Retrato" do que aparece na tela da chave aberta, para só redesenhar se mudou
  function retrato() {
    const id = state.selectedId;
    const c = state.chaves[id];
    if (!c) return '';
    const foto = typeof getKeyPhoto === 'function' ? getKeyPhoto(c) : null;
    const subs = (c.substituicoes || []).map((s) => state.chaves[s.id] && [state.chaves[s.id].nome, state.chaves[s.id].estoque]);
    return JSON.stringify([c, foto, state.restockMap[id], state.favorites[id], state.benchNotes[id], dadosGiro().ciclos[id], subs]);
  }

  function digitandoEm(el) {
    if (!el) return false;
    const foco = document.activeElement;
    if (foco && el.contains(foco) && /^(INPUT|SELECT|TEXTAREA)$/.test(foco.tagName)) return true;
    return Array.from(el.querySelectorAll('input:not([type=checkbox]):not([type=range]):not([type=file])'))
      .some((i) => {
        if (i.readOnly || i.value === i.defaultValue) return false;
        // Nota de bancada já salva não conta como "digitando"
        if (i.id === 'inputBenchNote') return i.value.trim() !== (state.benchNotes[state.selectedId] || '');
        return true;
      });
  }

  function redesenharDetalhe() {
    const painel = document.getElementById('detailPane');
    if (digitandoEm(painel)) {
      // A pessoa está digitando: não apaga o que ela escreveu, só acerta o estoque
      detalhePendente = true;
      const est = document.getElementById('inputStock');
      const c = state.chaves[state.selectedId];
      if (est && c && est !== document.activeElement) { est.value = c.estoque || 0; est.defaultValue = est.value; }
      return;
    }
    detalhePendente = false;
    renderDetail();
  }

  document.addEventListener('focusout', () => {
    if (!detalhePendente) return;
    setTimeout(() => {
      if (detalhePendente && telaPronta() && !digitandoEm(document.getElementById('detailPane'))) redesenharDetalhe();
    }, 80);
  });

  function aberto(id) {
    const m = document.getElementById(id);
    return Boolean(m && m.classList.contains('open'));
  }

  /** Coloca na tela o que chegou do outro aparelho. */
  function aplicar({ chaves, photosMap, fotosDir, photoReport, aux, opsAux } = {}) {
    const antes = retrato();
    if (opsAux) aplicarAux(Comum.aplicarOpsAux(lerAux(), opsAux));
    if (aux) aplicarAux(aux);
    if (chaves) state.chaves = chaves;
    if (photosMap) state.photosMap = photosMap;
    if (fotosDir) state.fotosDir = fotosDir;
    if (photoReport !== undefined) state.photoReport = photoReport;

    let sumiu = false;
    // Busca sem resultado: continua sem chave aberta (senão o F2 daria baixa numa chave que ninguém escolheu)
    if (!state.semResultado && (!state.selectedId || !state.chaves[state.selectedId])) {
      state.selectedId = Object.keys(state.chaves)[0] || null;
      sumiu = true;
    }

    updateRestockBadge();
    if (photoReport !== undefined && typeof updatePhotoDiagnostics === 'function') updatePhotoDiagnostics();
    if (typeof updateCompareBanner === 'function') updateCompareBanner();
    renderList();
    if (sumiu) renderDetail();
    else if (retrato() !== antes) redesenharDetalhe();

    if (aberto('modalRestock') && !digitandoEm(document.getElementById('restockTableWrap'))) renderRestockModal();
    if (aberto('modalSales')) renderSalesModal();
    if (aberto('modalMarcas') && !digitandoEm(document.getElementById('marcasTableWrap'))) renderMarcasModal();
    if (window.GiroReposicao && typeof window.GiroReposicao.refresh === 'function') window.GiroReposicao.refresh();
    return { trocouSelecao: sumiu };
  }

  window.SincroniaTela = {
    pronta: telaPronta,
    lerAux,
    aplicarAux,
    aplicar,
    aoMudar: (f) => { ouvintes.add(f); return () => ouvintes.delete(f); }
  };
})();
