/* ============================================================================
 * GI MULTI COMERCIO — Módulo de Inventário Inicial & Giro por Reposição
 * Não altera nem remove nenhuma função existente do index.html.
 * ============================================================================ */
(function () {
  'use strict';

  const STORAGE_KEY = 'gi_chaves_inventario_giro_v1';

  // ---------------- HELPERS DE DATA E PERSISTÊNCIA ----------------
  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object' && parsed.ciclos) return parsed;
    } catch (_) {}
    return { ciclos: {}, historicoGeral: [] };
  }

  function saveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(giroData));
    } catch (_) {}
  }

  let giroData = loadData();

  function todayInputStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function dateInputToTs(str) {
    if (!str) return Date.now();
    const d = new Date(`${str}T12:00:00`);
    return Number.isNaN(d.getTime()) ? Date.now() : d.getTime();
  }

  function fmtDate(ts) {
    if (!ts) return '—';
    return new Date(ts).toLocaleDateString('pt-BR');
  }

  function startOfDay(ts) {
    const d = new Date(ts);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }

  function daysBetween(tsStart, tsEnd) {
    const diff = Math.round((startOfDay(tsEnd) - startOfDay(tsStart)) / 86400000);
    return Math.max(0, diff);
  }

  function fmtNum(n, dec = 1) {
    return Number(n || 0).toLocaleString('pt-BR', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec
    });
  }

  // ---------------- BUSCA INTELIGENTE DE CHAVE ----------------
  function findKeyByInput(rawText) {
    const q = normalizeSearch(rawText);
    const qc = normalizeCodeCompare(rawText);
    if (!q || !state || !state.chaves) return null;

    const all = Object.values(state.chaves);
    let best = null;
    let bestScore = 999;

    for (const c of all) {
      let score = 999;
      if (normalizeSearch(c.id) === q) return c; // ID exato vence: TZ-4 (tetra zamac) não pode virar a Land 4
      if ( normalizeSearch(c.land) === q || (qc && normalizeCodeCompare(c.land) === qc)) {
        score = 1;
      } else if (['gold', 'jas', 'dovale', 'jma', 'silca'].some((k) => codeRank(getMakerValue(c, k), q, qc) === 1)) {
        score = 2;
      } else if (normalizeSearch(c.land).startsWith(q) || (qc && normalizeCodeCompare(c.land).startsWith(qc))) {
        score = 3;
      } else if (['gold', 'jas', 'dovale', 'jma', 'silca'].some((k) => codeRank(getMakerValue(c, k), q, qc) === 2)) {
        score = 4;
      } else if (normalizeSearch(c.nome).includes(q)) {
        score = 5;
      }

      if (score < bestScore) {
        bestScore = score;
        best = c;
        if (score === 1) break;
      }
    }
    return best;
  }

  // ---------------- CÁLCULO DE ESTATÍSTICAS E CLASSIFICAÇÃO ----------------
  function getKeyMetrics(id) {
    const entry = giroData.ciclos[id];
    if (!entry) return null;

    const hist = Array.isArray(entry.historico) ? entry.historico : [];
    const totalConsumido = hist.reduce((acc, h) => acc + (h.qtdConsumida || 0), 0);
    const totalDias = hist.reduce((acc, h) => acc + Math.max(1, h.diasCorridos || 0), 0);
    const reposicoes = hist.length;

    const consumoDia = reposicoes > 0 && totalDias > 0 ? totalConsumido / totalDias : 0;
    const consumoMes = consumoDia * 30;
    const diasDesdeInicio = entry.dataInicio ? daysBetween(entry.dataInicio, Date.now()) : 0;
    const ultimoCiclo = reposicoes > 0 ? hist[hist.length - 1] : null;

    // Sugestão de pedido para 30 dias (mínimo 5 un se já girou)
    const sugestao30d = consumoMes > 0 ? Math.max(5, Math.ceil(consumoMes)) : (entry.qtdInicial || 10);

    return {
      id,
      entry,
      reposicoes,
      totalConsumido,
      totalDias,
      consumoDia,
      consumoMes,
      diasDesdeInicio,
      ultimoCiclo,
      sugestao30d
    };
  }

  function classifySpeed(metrics, maxMensal) {
    if (!metrics || metrics.reposicoes === 0) {
      return { tag: 'parada', label: '🧊 Sem Reposição', color: '#64748b', bg: '#1e293b' };
    }
    const ratio = maxMensal > 0 ? metrics.consumoMes / maxMensal : 0;
    if (ratio >= 0.55 || metrics.consumoMes >= 15) {
      return { tag: 'alta', label: '🔥 Sai Muito', color: '#fca5a5', bg: '#7f1d1d', bar: '#ef4444' };
    }
    if (ratio >= 0.22 || metrics.consumoMes >= 5) {
      return { tag: 'media', label: '⚡ Giro Médio', color: '#93c5fd', bg: '#1e3a8a', bar: '#3b82f6' };
    }
    return { tag: 'baixa', label: '🐢 Sai Pouco', color: '#fde68a', bg: '#78350f', bar: '#f59e0b' };
  }

  // ---------------- AÇÕES PRINCIPAIS (CATALOGAR E REPOR) ----------------
  async function syncRealStock(id, qtd) {
    const val = Math.max(0, parseInt(qtd, 10) || 0);
    if (window.api && typeof window.api.updateStock === 'function') {
      try {
        const res = await window.api.updateStock(id, val);
        if (res && res.ok && state.chaves[id]) {
          state.chaves[id].estoque = res.estoque;
          return res.estoque;
        }
      } catch (_) {}
    }
    if (state.chaves[id]) state.chaves[id].estoque = val;
    return val;
  }

  async function catalogarChave(id, qtd, dateStr, origem = 'inventario') {
    const c = state.chaves[id];
    if (!c) return false;
    const qtyNum = Math.max(0, parseInt(qtd, 10) || 0);
    const ts = dateInputToTs(dateStr);

    const prev = giroData.ciclos[id];
    giroData.ciclos[id] = {
      dataInicio: ts,
      qtdInicial: qtyNum,
      origem,
      historico: prev && Array.isArray(prev.historico) ? prev.historico : []
    };
    saveData();

    await syncRealStock(id, qtyNum);
    if (typeof renderList === 'function') renderList();
    if (typeof renderDetail === 'function') renderDetail();
    return true;
  }

  async function registrarAcabouERepor({ id, qtdRestante = 0, qtdPedir = 10, dateStr, incluirNoPedido = true }) {
    const c = state.chaves[id];
    if (!c) return null;

    const tsFim = dateInputToTs(dateStr);
    const rest = Math.max(0, parseInt(qtdRestante, 10) || 0);
    const pedir = Math.max(1, parseInt(qtdPedir, 10) || 10);

    let entry = giroData.ciclos[id];
    // Se a chave ainda não tinha sido catalogada no módulo, usa o estoque atual do sistema como base
    if (!entry) {
      entry = {
        dataInicio: tsFim - 30 * 86400000,
        qtdInicial: Math.max(c.estoque || 0, pedir),
        origem: 'auto',
        historico: []
      };
      giroData.ciclos[id] = entry;
    }

    const qtdIni = Math.max(0, parseInt(entry.qtdInicial, 10) || 0);
    const qtdConsumida = Math.max(0, qtdIni - rest);
    const diasRaw = daysBetween(entry.dataInicio, tsFim);
    const diasCalc = Math.max(1, diasRaw);
    const consumoDia = qtdConsumida / diasCalc;
    const consumoMes = consumoDia * 30;

    const registro = {
      id,
      uid: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      label: keyLabel(c),
      nome: c.nome || '',
      dataInicio: entry.dataInicio,
      qtdInicial: qtdIni,
      dataFim: tsFim,
      qtdRestante: rest,
      qtdConsumida,
      diasCorridos: diasRaw,
      consumoDia,
      consumoMes,
      qtdPedida: pedir
    };

    entry.historico.push(registro);
    // Marca que o ciclo anterior fechou e aguarda a chegada do novo pedido
    entry.aguardandoChegada = true;
    entry.ultimoPedidoTs = tsFim;
    entry.ultimoPedidoQtd = pedir;

    giroData.historicoGeral.unshift(registro);
    if (giroData.historicoGeral.length > 5000) giroData.historicoGeral.length = 5000;
    saveData();

    // Atualiza o estoque real para o que sobrou (normalmente 0)
    await syncRealStock(id, rest);

    // Opcionalmente já coloca na Lista de Pedido (🛒) nativa do sistema
    if (incluirNoPedido && state.restockMap) {
      state.restockMap[id] = { qty: pedir, addedAt: Date.now() };
      if (typeof saveRestock === 'function') saveRestock();
    }

    if (typeof renderList === 'function') renderList();
    if (typeof renderDetail === 'function') renderDetail();
    return registro;
  }

  // ---------------- INJEÇÃO DE CSS ----------------
  function injectStyles() {
    if (document.getElementById('giro-reposicao-styles')) return;
    const style = document.createElement('style');
    style.id = 'giro-reposicao-styles';
    style.textContent = `
      .gi-tabs {
        display: flex;
        gap: 6px;
        border-bottom: 1px solid var(--border);
        padding-bottom: 10px;
        flex-wrap: wrap;
      }
      .gi-tab-btn {
        background: var(--panel-2);
        border: 1px solid var(--border);
        color: var(--muted);
        padding: 8px 14px;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
      }
      .gi-tab-btn.active {
        background: var(--primary);
        border-color: #60a5fa;
        color: #fff;
      }
      .gi-panel { display: none; flex-direction: column; gap: 12px; }
      .gi-panel.active { display: flex; }

      .gi-quick-form {
        display: grid;
        grid-template-columns: minmax(180px, 1.4fr) 110px 145px auto;
        gap: 8px;
        align-items: end;
        background: var(--panel-2);
        border: 1px solid var(--border);
        border-radius: 10px;
        padding: 12px;
      }
      .gi-quick-form.rep-grid {
        grid-template-columns: minmax(180px, 1.4fr) 105px 105px 140px auto;
      }
      .gi-quick-form label {
        display: flex;
        flex-direction: column;
        gap: 4px;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        color: #93c5fd;
      }
      .gi-match-box {
        background: #0d1930;
        border: 1px solid #1e40af;
        border-radius: 8px;
        padding: 9px 12px;
        font-size: 12.5px;
        color: #dbeafe;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }
      .gi-match-box.warn {
        background: #451a03;
        border-color: #d97706;
        color: #fef3c7;
      }
      .gi-kpi-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 10px;
      }
      .gi-chart-wrap {
        background: var(--panel-2);
        border: 1px solid var(--border);
        border-radius: 10px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .gi-chart-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .gi-chart-head select { width: auto; padding: 5px 8px; font-size: 12px; }
      #giChartCanvas { width: 100%; display: block; border-radius: 6px; }

      .gi-badge {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 800;
        white-space: nowrap;
      }
      .gi-subtabs {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
      }
      .gi-subtab-btn { padding: 5px 10px; font-size: 12px; }
      .gi-subtab-btn.active { background: #0f766e; border-color: #14b8a6; color: #f0fdfa; }

      .gi-inline-qty {
        width: 72px !important;
        text-align: center;
        padding: 4px 6px !important;
        font-weight: 700;
      }
      .gi-detail-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        margin-left: 8px;
        padding: 1px 8px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 700;
        background: #0f172a;
        border: 1px solid #334155;
        color: #93c5fd;
      }
      @media (max-width: 900px) {
        .gi-quick-form, .gi-quick-form.rep-grid { grid-template-columns: 1fr 1fr; }
        .gi-kpi-grid { grid-template-columns: repeat(2, 1fr); }
      }
    `;
    document.head.appendChild(style);
  }

  // ---------------- INJEÇÃO DE HTML (BOTÃO + MODAL) ----------------
  let uiState = {
    activeTab: 'catalogar',
    catFilter: 'all',
    catSearch: '',
    reportSubtab: 'ranking',
    chartMetric: 'mensal'
  };

  function injectUI() {
    // 1) Botão no cabeçalho ao lado de "📈 Giro"
    const btnSales = document.getElementById('btnSalesStats');
    if (btnSales && !document.getElementById('btnInvGiroOpen')) {
      const btn = document.createElement('button');
      btn.id = 'btnInvGiroOpen';
      btn.className = 'primary';
      btn.title = 'Catalogar estoque inicial, registrar chaves que acabaram ao pedir e ver gráfico de giro';
      btn.innerHTML = '📊 Estoque & Giro';
      btn.onclick = () => openInvGiroModal('catalogar');
      btnSales.insertAdjacentElement('afterend', btn);
    }

    // 2) Botão de atalho dentro do Modal de Pedido (#modalRestock)
    const btnClearRestock = document.getElementById('btnClearRestock');
    if (btnClearRestock && !document.getElementById('btnRestockLogConsumo')) {
      const btnLog = document.createElement('button');
      btnLog.id = 'btnRestockLogConsumo';
      btnLog.className = 'primary';
      btnLog.title = 'Registra no relatório de giro que todas as chaves desta lista de pedido acabaram hoje';
      btnLog.innerHTML = '🔁 Marcar Lista como "Acabou Hoje"';
      btnLog.onclick = handleMarkRestockListAsEnded;
      btnClearRestock.insertAdjacentElement('beforebegin', btnLog);
    }

    // 3) Modal principal do módulo
    if (!document.getElementById('modalInvGiro')) {
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      backdrop.id = 'modalInvGiro';
      backdrop.innerHTML = `
        <div class="modal modal-xl">
          <h3>
            <span>📊 Inventário de Estoque &amp; Giro por Reposição</span>
            <button id="btnCloseInvGiro">✕ Fechar</button>
          </h3>

          <div class="gi-tabs" id="giTabs">
            <button class="gi-tab-btn active" data-gi-tab="catalogar">📋 1. Catalogar Estoque</button>
            <button class="gi-tab-btn" data-gi-tab="repor">🔁 2. Chave Acabou / Pedir</button>
            <button class="gi-tab-btn" data-gi-tab="relatorio">📈 3. Relatório &amp; Gráfico</button>
          </div>

          <!-- ABA 1: CATALOGAR ESTOQUE -->
          <div class="gi-panel active" id="giPanel_catalogar">
            <div class="gi-quick-form">
              <label>
                Código da Chave (Land, Gold, JAS...)
                <input id="giCatCode" type="text" placeholder="Ex: 499, 1, 5, GOLD-150..." />
              </label>
              <label>
                Qtd. no Estoque
                <input id="giCatQty" type="number" min="0" value="10" />
              </label>
              <label>
                Data da Contagem
                <input id="giCatDate" type="date" />
              </label>
              <button class="success" id="btnGiCatSave" style="height:37px;">✅ Catalogar</button>
            </div>

            <div class="gi-match-box" id="giCatPreview">
              <span>Digite o código da chave (ex: <b>499</b>) e a quantidade que há na parede. Aperte <b>Enter</b> para lançar rápido uma atrás da outra.</span>
            </div>

            <div class="restock-controls" style="justify-content:space-between;">
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                <input id="giCatSearch" type="text" placeholder="Filtrar tabela..." style="width:200px;padding:6px 9px;font-size:12.5px;" />
                <button class="gi-subtab-btn active" data-gi-catf="all">Todas</button>
                <button class="gi-subtab-btn" data-gi-catf="catalogadas">✅ Catalogadas</button>
                <button class="gi-subtab-btn" data-gi-catf="faltando">⬜ Falta Catalogar</button>
              </div>
              <button id="btnGiSnapshotAll" title="Registra como contagem inicial de hoje todas as chaves que já têm estoque maior que 0 no sistema">
                📥 Puxar Estoque Atual (&gt; 0) como Início de Hoje
              </button>
            </div>

            <div class="restock-table-wrap" id="giCatTableWrap" style="max-height:42vh;"></div>
          </div>

          <!-- ABA 2: REGISTRAR QUE ACABOU / PEDIR NOVAMENTE -->
          <div class="gi-panel" id="giPanel_repor">
            <div class="gi-quick-form rep-grid">
              <label>
                Qual Chave Acabou?
                <input id="giRepCode" type="text" placeholder="Ex: 499, 5..." />
              </label>
              <label>
                Sobrou na Parede
                <input id="giRepRestante" type="number" min="0" value="0" />
              </label>
              <label>
                Pedir (un)
                <input id="giRepPedir" type="number" min="1" value="10" />
              </label>
              <label>
                Data do Pedido
                <input id="giRepDate" type="date" />
              </label>
              <button class="warning" id="btnGiRepConfirm" style="height:37px;">🔁 Acabou / Pedir</button>
            </div>

            <div class="gi-match-box" id="giRepPreview">
              <span>Digite o código da chave que acabou. O sistema compara com o dia em que foi catalogada e calcula automaticamente a velocidade de saída.</span>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;font-size:12.5px;color:#cbd5e1;">
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
                <input id="giRepAddCart" type="checkbox" checked style="width:auto;" />
                Jogar automaticamente na Lista de Pedido (🛒)
              </label>
              <span style="color:#94a3b8;font-size:12px;">Quando a mercadoria chegar e você clicar em <b>📦 Receber Pedido no Estoque</b>, o novo ciclo inicia sozinho!</span>
            </div>

            <div class="restock-table-wrap" id="giRepListWrap" style="max-height:40vh;"></div>
          </div>

          <!-- ABA 3: RELATÓRIO & GRÁFICO -->
          <div class="gi-panel" id="giPanel_relatorio">
            <div class="gi-kpi-grid" id="giKpiGrid"></div>

            <div class="gi-chart-wrap">
              <div class="gi-chart-head">
                <strong style="font-size:12.5px;color:#93c5fd;text-transform:uppercase;">📊 Gráfico — Chaves que Mais Saem (por Reposição)</strong>
                <select id="giChartMetric">
                  <option value="mensal">Ordenar por Velocidade (un/mês)</option>
                  <option value="total">Ordenar por Total Consumido (un)</option>
                  <option value="vezes">Ordenar por Nº de Reposições</option>
                </select>
              </div>
              <canvas id="giChartCanvas" height="230"></canvas>
            </div>

            <div class="gi-subtabs">
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button class="gi-subtab-btn active" data-gi-sub="ranking">🏆 Ranking (Saem Mais)</button>
                <button class="gi-subtab-btn" data-gi-sub="paradas">🧊 Saem Menos / Paradas</button>
                <button class="gi-subtab-btn" data-gi-sub="historico">📜 Linha do Tempo (Em tal dia...)</button>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button class="success" id="btnGiCopyReport" style="padding:5px 9px;font-size:12px;">💬 Copiar Resumo</button>
                <button class="primary" id="btnGiExportCsv" style="padding:5px 9px;font-size:12px;">📄 CSV</button>
                <button id="btnGiPrintReport" style="padding:5px 9px;font-size:12px;">🖨️ Imprimir</button>
                <button id="btnGiBackup" style="padding:5px 9px;font-size:12px;" title="Salvar backup do histórico de giro em arquivo JSON">💾 Backup</button>
                <button id="btnGiRestore" style="padding:5px 9px;font-size:12px;" title="Restaurar backup do histórico de giro">♻️ Restaurar</button>
                <input id="giRestoreFile" type="file" accept=".json" style="display:none;" />
              </div>
            </div>

            <div class="restock-table-wrap" id="giReportTableWrap" style="max-height:34vh;"></div>
          </div>
        </div>
      `;
      document.body.appendChild(backdrop);
      bindModalEvents();
    }
  }

  // ---------------- RENDERIZAÇÃO DAS 3 ABAS ----------------
  function openInvGiroModal(tabName = 'catalogar', prefillCode = '') {
    uiState.activeTab = tabName;
    $('giCatDate').value = todayInputStr();
    $('giRepDate').value = todayInputStr();

    if (prefillCode) {
      if (tabName === 'repor') $('giRepCode').value = prefillCode;
      else $('giCatCode').value = prefillCode;
    }

    switchTab(tabName);
    $('modalInvGiro').classList.add('open');

    setTimeout(() => {
      if (tabName === 'catalogar') $('giCatCode').focus();
      if (tabName === 'repor') $('giRepCode').focus();
    }, 50);
  }

  function switchTab(tabName) {
    uiState.activeTab = tabName;
    document.querySelectorAll('#giTabs .gi-tab-btn').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-gi-tab') === tabName);
    });
    document.querySelectorAll('#modalInvGiro .gi-panel').forEach((p) => {
      p.classList.toggle('active', p.id === `giPanel_${tabName}`);
    });

    if (tabName === 'catalogar') {
      updateCatPreview();
      renderCatTable();
    } else if (tabName === 'repor') {
      updateRepPreview();
      renderRepList();
    } else if (tabName === 'relatorio') {
      renderReportTab();
    }
  }

  // ---- ABA 1: CATALOGAR ----
  function updateCatPreview() {
    const raw = $('giCatCode').value.trim();
    const box = $('giCatPreview');
    if (!raw) {
      box.className = 'gi-match-box';
      box.innerHTML = '<span>Digite o código da chave (ex: <b>499</b>) e a quantidade que há na parede. Aperte <b>Enter</b> para lançar rápido uma atrás da outra.</span>';
      return;
    }
    const c = findKeyByInput(raw);
    if (!c) {
      box.className = 'gi-match-box warn';
      box.innerHTML = `<span>⚠️ Nenhuma chave encontrada com "<b>${esc(raw)}</b>".</span>`;
      return;
    }
    const entry = giroData.ciclos[c.id];
    const statusTxt = entry
      ? `Já catalogada em <b>${fmtDate(entry.dataInicio)}</b> com <b>${entry.qtdInicial} un</b> (${entry.historico.length} reposição/ões)`
      : `Ainda não catalogada • Estoque atual no sistema: <b>${c.estoque || 0} un</b>`;

    box.className = 'gi-match-box';
    box.innerHTML = `
      <span>🔑 <b>${esc(keyLabel(c))}</b> — ${esc(c.nome || 'Sem descrição')}</span>
      <span style="font-size:12px;color:#93c5fd;">${statusTxt}</span>
    `;
  }

  function renderCatTable() {
    const wrap = $('giCatTableWrap');
    const q = normalizeSearch(uiState.catSearch);
    const all = Object.values(state.chaves || {});

    const filtered = all.filter((c) => {
      const hasEntry = Boolean(giroData.ciclos[c.id]);
      if (uiState.catFilter === 'catalogadas' && !hasEntry) return false;
      if (uiState.catFilter === 'faltando' && hasEntry) return false;
      if (!q) return true;
      const hay = normalizeSearch(`${c.land} ${c.id} ${c.nome} ${c.gold} ${c.jas} ${c.dovale} ${c.jma} ${c.silca}`);
      return hay.includes(q);
    });

    // Ordena: catalogadas primeiro (ou por código Land)
    filtered.sort((a, b) => {
      const ca = giroData.ciclos[a.id] ? 0 : 1;
      const cb = giroData.ciclos[b.id] ? 0 : 1;
      if (ca !== cb) return ca - cb;
      const na = parseInt(a.land, 10) || 999999;
      const nb = parseInt(b.land, 10) || 999999;
      return na - nb || a.id.localeCompare(b.id);
    });

    const slice = filtered.slice(0, 150);
    if (slice.length === 0) {
      wrap.innerHTML = '<div style="padding:26px;text-align:center;color:#94a3b8;font-size:13px;">Nenhuma chave encontrada neste filtro.</div>';
      return;
    }

    const rows = slice.map((c) => {
      const entry = giroData.ciclos[c.id];
      const est = c.estoque || 0;
      const statusHtml = entry
        ? `<span style="color:#34d399;font-weight:700;">${entry.qtdInicial} un</span> <small style="color:#94a3b8;">desde ${fmtDate(entry.dataInicio)} (${daysBetween(entry.dataInicio, Date.now())}d)</small>${entry.aguardandoChegada ? ' <span class="gi-badge" style="background:#78350f;color:#fde68a;">Pedido aberto</span>' : ''}`
        : '<span style="color:#64748b;">Não catalogada</span>';

      return `
        <tr>
          <td><strong>${esc(keyLabel(c))}</strong></td>
          <td>${esc(c.nome || 'Sem descrição')}</td>
          <td>${statusHtml}</td>
          <td>
            <input type="number" min="0" class="gi-inline-qty" data-gi-row-qty="${esc(c.id)}" value="${entry ? entry.qtdInicial : est}" />
          </td>
          <td style="text-align:right;white-space:nowrap;">
            <button class="success" style="padding:4px 8px;font-size:11px;" data-gi-row-save="${esc(c.id)}" title="Salvar contagem desta chave">💾</button>
            ${entry ? `<button class="warning" style="padding:4px 8px;font-size:11px;" data-gi-row-repor="${esc(c.id)}" title="Registrar que esta chave acabou hoje">🔁 Acabou</button>` : ''}
          </td>
        </tr>
      `;
    }).join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Chave</th>
            <th>Descrição</th>
            <th>Referência Catalogada</th>
            <th>Qtd. Parede</th>
            <th style="text-align:right;">Ações</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      ${filtered.length > 150 ? `<div style="padding:8px;text-align:center;font-size:11.5px;color:#94a3b8;">Mostrando 150 de ${filtered.length} chaves. Use a busca acima para localizar uma chave específica.</div>` : ''}
    `;

    wrap.querySelectorAll('[data-gi-row-save]').forEach((btn) => {
      btn.onclick = async () => {
        const id = btn.getAttribute('data-gi-row-save');
        const inp = wrap.querySelector(`[data-gi-row-qty="${CSS.escape(id)}"]`);
        const qty = inp ? inp.value : 0;
        await catalogarChave(id, qty, $('giCatDate').value || todayInputStr(), 'inventario');
        showToast(`${keyLabel(state.chaves[id])} catalogada com ${qty} un!`);
        renderCatTable();
      };
    });

    wrap.querySelectorAll('[data-gi-row-qty]').forEach((inp) => {
      inp.onkeydown = (e) => {
        if (e.key === 'Enter') {
          const id = inp.getAttribute('data-gi-row-qty');
          const btn = wrap.querySelector(`[data-gi-row-save="${CSS.escape(id)}"]`);
          if (btn) btn.click();
        }
      };
    });

    wrap.querySelectorAll('[data-gi-row-repor]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-gi-row-repor');
        const c = state.chaves[id];
        if (!c) return;
        $('giRepCode').value = c.id;
        const entry = giroData.ciclos[id];
        $('giRepRestante').value = '0';
        $('giRepPedir').value = String((entry && entry.qtdInicial) || state.prefs.defaultOrderQty || 10);
        switchTab('repor');
      };
    });
  }

  // ---- ABA 2: REGISTRAR QUE ACABOU / PEDIR ----
  function updateRepPreview() {
    const raw = $('giRepCode').value.trim();
    const box = $('giRepPreview');
    if (!raw) {
      box.className = 'gi-match-box';
      box.innerHTML = '<span>Digite o código da chave que acabou. O sistema compara com o dia em que foi catalogada e calcula automaticamente a velocidade de saída.</span>';
      return;
    }

    const c = findKeyByInput(raw);
    if (!c) {
      box.className = 'gi-match-box warn';
      box.innerHTML = `<span>⚠️ Nenhuma chave encontrada com "<b>${esc(raw)}</b>".</span>`;
      return;
    }

    const entry = giroData.ciclos[c.id];
    const tsFim = dateInputToTs($('giRepDate').value);
    const rest = Math.max(0, parseInt($('giRepRestante').value, 10) || 0);

    if (!entry) {
      box.className = 'gi-match-box warn';
      box.innerHTML = `<span>⚠️ <b>${esc(keyLabel(c))}</b> (${esc(c.nome || '')}) ainda não foi catalogada na Aba 1. Catalogar primeiro dá precisão exata de datas, ou confirme para usar o estoque atual (${c.estoque || 0} un) como base de 30 dias.</span>`;
      return;
    }

    const dias = daysBetween(entry.dataInicio, tsFim);
    const diasCalc = Math.max(1, dias);
    const consumidas = Math.max(0, (entry.qtdInicial || 0) - rest);
    const mediaMes = (consumidas / diasCalc) * 30;
    const diasTxt = dias === 0 ? 'mesmo dia (< 1 dia)' : `${dias} dia(s)`;

    box.className = 'gi-match-box';
    box.innerHTML = `
      <div>
        <div>🔑 <b>${esc(keyLabel(c))}</b> — ${esc(c.nome || 'Sem descrição')}</div>
        <div style="margin-top:4px;font-size:12.5px;color:#fde68a;">
          Em <b>${fmtDate(entry.dataInicio)}</b> tinha <b>${entry.qtdInicial} un</b> ➔ Hoje (${fmtDate(tsFim)}) restam <b>${rest} un</b> ➔
          Consumiu <b>${consumidas} un</b> em <b>${diasTxt}</b> (média de <b>${fmtNum(mediaMes)} un/mês</b>).
        </div>
      </div>
    `;
  }

  function renderRepList() {
    const wrap = $('giRepListWrap');
    const ids = Object.keys(giroData.ciclos).filter((id) => Boolean(state.chaves[id]));

    if (ids.length === 0) {
      wrap.innerHTML = '<div style="padding:28px;text-align:center;color:#94a3b8;font-size:13px;">Nenhuma chave catalogada ainda. Vá na <b>Aba 1 (Catalogar Estoque)</b> para informar as quantidades iniciais das suas chaves.</div>';
      return;
    }

    ids.sort((a, b) => (giroData.ciclos[a].dataInicio || 0) - (giroData.ciclos[b].dataInicio || 0));

    const rows = ids.map((id) => {
      const c = state.chaves[id];
      const entry = giroData.ciclos[id];
      const m = getKeyMetrics(id);
      const dias = daysBetween(entry.dataInicio, Date.now());
      return `
        <tr>
          <td><strong>${esc(keyLabel(c))}</strong></td>
          <td>${esc(c.nome || 'Sem descrição')}</td>
          <td>Em <b>${fmtDate(entry.dataInicio)}</b> tinha <b>${entry.qtdInicial} un</b> <small style="color:#94a3b8;">(há ${dias}d)</small></td>
          <td>${m.reposicoes > 0 ? `<b style="color:#34d399;">${m.reposicoes}x</b> (${fmtNum(m.consumoMes)}/mês)` : '<span style="color:#64748b;">1º ciclo</span>'}</td>
          <td style="text-align:right;">
            <button class="warning" style="padding:4px 9px;font-size:11.5px;" data-gi-quick-end="${esc(id)}">🔁 Acabou / Pedir</button>
          </td>
        </tr>
      `;
    }).join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Chave</th>
            <th>Descrição</th>
            <th>Última Contagem / Entrada</th>
            <th>Histórico</th>
            <th style="text-align:right;">Ação Rápida</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;

    wrap.querySelectorAll('[data-gi-quick-end]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-gi-quick-end');
        const c = state.chaves[id];
        const entry = giroData.ciclos[id];
        if (!c) return;
        $('giRepCode').value = c.id;
        $('giRepRestante').value = '0';
        $('giRepPedir').value = String((entry && entry.qtdInicial) || state.prefs.defaultOrderQty || 10);
        updateRepPreview();
        $('giRepPedir').focus();
        $('giRepPedir').select();
      };
    });
  }

  // ---- ABA 3: RELATÓRIO & GRÁFICO ----
  function getAllMetricsList() {
    return Object.keys(giroData.ciclos)
      .filter((id) => Boolean(state.chaves[id]))
      .map((id) => getKeyMetrics(id))
      .filter(Boolean);
  }

  function renderChart(metricsList) {
    const canvas = $('giChartCanvas');
    if (!canvas) return;

    const metric = uiState.chartMetric || 'mensal';
    const withCycles = metricsList.filter((m) => m.reposicoes > 0);

    withCycles.sort((a, b) => {
      if (metric === 'total') return b.totalConsumido - a.totalConsumido;
      if (metric === 'vezes') return b.reposicoes - a.reposicoes || b.consumoMes - a.consumoMes;
      return b.consumoMes - a.consumoMes;
    });

    const top = withCycles.slice(0, 10);
    const dpr = window.devicePixelRatio || 1;
    const cssWidth = Math.max(520, canvas.parentElement ? canvas.parentElement.clientWidth - 26 : 860);
    const rowH = 28;
    const padTop = 12;
    const padBot = 16;
    const cssHeight = top.length > 0 ? Math.max(150, padTop + padBot + top.length * rowH) : 130;

    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    canvas.style.height = `${cssHeight}px`;

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    if (top.length === 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 13px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Ainda não há reposições registradas para montar o gráfico.', cssWidth / 2, cssHeight / 2 - 8);
      ctx.font = '400 12px Segoe UI, sans-serif';
      ctx.fillStyle = '#64748b';
      ctx.fillText('Cataloge suas chaves na Aba 1 e registre na Aba 2 quando alguma acabar e for pedida novamente.', cssWidth / 2, cssHeight / 2 + 14);
      return;
    }

    const maxMensal = Math.max(...top.map((m) => m.consumoMes), 1);
    const getVal = (m) => (metric === 'total' ? m.totalConsumido : metric === 'vezes' ? m.reposicoes : m.consumoMes);
    const maxVal = Math.max(...top.map(getVal), 1);

    const labelW = 195;
    const rightPad = 145;
    const barAreaW = Math.max(120, cssWidth - labelW - rightPad);

    top.forEach((m, idx) => {
      const c = state.chaves[m.id];
      const y = padTop + idx * rowH;
      const val = getVal(m);
      const w = Math.max(6, (val / maxVal) * barAreaW);
      const tier = classifySpeed(m, maxMensal);

      // Texto à esquerda
      const title = `${keyLabel(c)}${c.nome ? ' — ' + c.nome : ''}`;
      const shortTitle = title.length > 26 ? title.slice(0, 25) + '…' : title;
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 12px Segoe UI, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(shortTitle, labelW - 10, y + rowH / 2);

      // Trilho da barra
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(labelW, y + 5, barAreaW, rowH - 10, 5) : ctx.rect(labelW, y + 5, barAreaW, rowH - 10);
      ctx.fill();

      // Barra colorida
      ctx.fillStyle = tier.bar || '#3b82f6';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(labelW, y + 5, w, rowH - 10, 5) : ctx.rect(labelW, y + 5, w, rowH - 10);
      ctx.fill();

      // Valor à direita
      let valLabel = '';
      if (metric === 'total') valLabel = `${m.totalConsumido} un (${m.reposicoes}x)`;
      else if (metric === 'vezes') valLabel = `${m.reposicoes} ped. (${fmtNum(m.consumoMes)}/mês)`;
      else valLabel = `${fmtNum(m.consumoMes)} un/mês (${m.totalConsumido} un)`;

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 11.5px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(valLabel, labelW + w + 8, y + rowH / 2);
    });
  }

  function renderReportTab() {
    const list = getAllMetricsList();
    const catalogadas = list.length;
    const totalUnParede = list.reduce((acc, m) => acc + ((state.chaves[m.id] && state.chaves[m.id].estoque) || 0), 0);
    const totalReposicoes = list.reduce((acc, m) => acc + m.reposicoes, 0);
    const totalConsumido = list.reduce((acc, m) => acc + m.totalConsumido, 0);

    const comGiro = list.filter((m) => m.reposicoes > 0).sort((a, b) => b.consumoMes - a.consumoMes);
    const campea = comGiro[0];
    const campeaTxt = campea ? `${keyLabel(state.chaves[campea.id])} (${fmtNum(campea.consumoMes)}/mês)` : '—';

    $('giKpiGrid').innerHTML = `
      <div class="kpi-card"><span>Chaves Catalogadas</span><strong>${catalogadas}</strong><small style="color:#94a3b8;font-size:11px;">${totalUnParede} un no estoque</small></div>
      <div class="kpi-card"><span>Reposições Feitas</span><strong>${totalReposicoes}</strong><small style="color:#94a3b8;font-size:11px;">ciclos concluídos</small></div>
      <div class="kpi-card"><span>Total Consumido</span><strong style="color:#34d399;">${totalConsumido} un</strong><small style="color:#94a3b8;font-size:11px;">calculado nos pedidos</small></div>
      <div class="kpi-card"><span>Campeã de Saída</span><strong style="font-size:16px;color:#fbbf24;margin-top:8px;">${esc(campeaTxt)}</strong></div>
    `;

    renderChart(list);

    const wrap = $('giReportTableWrap');
    const sub = uiState.reportSubtab;
    const maxMensal = comGiro.length ? comGiro[0].consumoMes : 1;

    if (sub === 'ranking') {
      if (comGiro.length === 0) {
        wrap.innerHTML = '<div style="padding:26px;text-align:center;color:#94a3b8;font-size:13px;">Nenhuma chave com ciclo de reposição concluído ainda.</div>';
        return;
      }
      wrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Chave</th>
              <th>Classificação</th>
              <th>Média de Saída</th>
              <th>Último Registro ("Em tal dia...")</th>
              <th>Sug. 30d</th>
              <th style="text-align:right;">Ações</th>
            </tr>
          </thead>
          <tbody>
            ${comGiro.map((m, i) => {
              const c = state.chaves[m.id];
              const tier = classifySpeed(m, maxMensal);
              const u = m.ultimoCiclo;
              const frase = u
                ? `Em ${fmtDate(u.dataInicio)} tinha <b>${u.qtdInicial} un</b> ➔ em ${fmtDate(u.dataFim)} restou <b>${u.qtdRestante}</b> (${u.diasCorridos === 0 ? 'mesmo dia' : u.diasCorridos + 'd'})`
                : '—';
              return `
                <tr>
                  <td><b>${i + 1}º</b></td>
                  <td><b>${esc(keyLabel(c))}</b><div style="font-size:11px;color:#94a3b8;">${esc(c.nome || '')}</div></td>
                  <td><span class="gi-badge" style="background:${tier.bg};color:${tier.color};">${tier.label}</span></td>
                  <td><strong style="color:#34d399;">${fmtNum(m.consumoMes)}/mês</strong><div style="font-size:11px;color:#94a3b8;">${fmtNum(m.consumoDia, 2)}/dia • ${m.reposicoes}x</div></td>
                  <td style="font-size:12px;">${frase}</td>
                  <td><b>${m.sugestao30d} un</b></td>
                  <td style="text-align:right;white-space:nowrap;">
                    <button style="padding:4px 7px;font-size:11px;" data-gi-open="${esc(m.id)}">👁️</button>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>`;
    } else if (sub === 'paradas') {
      const paradas = list
        .filter((m) => m.reposicoes === 0)
        .sort((a, b) => (a.entry.dataInicio || 0) - (b.entry.dataInicio || 0));

      if (paradas.length === 0) {
        wrap.innerHTML = '<div style="padding:26px;text-align:center;color:#94a3b8;font-size:13px;">Todas as chaves catalogadas já tiveram pelo menos 1 reposição (ou nenhuma foi catalogada ainda).</div>';
        return;
      }
      wrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Chave</th>
              <th>Descrição</th>
              <th>Catalogada em</th>
              <th>Qtd. Inicial</th>
              <th>Tempo Sem Repor</th>
              <th style="text-align:right;">Ação</th>
            </tr>
          </thead>
          <tbody>
            ${paradas.map((m) => {
              const c = state.chaves[m.id];
              return `
                <tr>
                  <td><b>${esc(keyLabel(c))}</b></td>
                  <td>${esc(c.nome || 'Sem descrição')}</td>
                  <td>${fmtDate(m.entry.dataInicio)}</td>
                  <td><b>${m.entry.qtdInicial} un</b></td>
                  <td><span class="gi-badge" style="background:#1e293b;color:#cbd5e1;">${m.diasDesdeInicio} dia(s) sem pedir</span></td>
                  <td style="text-align:right;">
                    <button class="warning" style="padding:4px 8px;font-size:11px;" data-gi-go-repor="${esc(m.id)}">🔁 Acabou</button>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>`;
    } else {
      // Linha do tempo completa
      const hist = giroData.historicoGeral || [];
      if (hist.length === 0) {
        wrap.innerHTML = '<div style="padding:26px;text-align:center;color:#94a3b8;font-size:13px;">Nenhum evento de reposição registrado ainda.</div>';
        return;
      }
      wrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Data Pedido</th>
              <th>Chave</th>
              <th>Relatório do Ciclo</th>
              <th>Consumo</th>
              <th style="text-align:right;">Excluir</th>
            </tr>
          </thead>
          <tbody>
            ${hist.slice(0, 200).map((h) => {
              const c = state.chaves[h.id];
              const lbl = c ? `${keyLabel(c)} — ${c.nome || ''}` : `${h.label || h.id} — ${h.nome || ''}`;
              const dTxt = h.diasCorridos === 0 ? 'mesmo dia' : `${h.diasCorridos} dia(s)`;
              return `
                <tr>
                  <td style="white-space:nowrap;"><b>${fmtDate(h.dataFim)}</b></td>
                  <td><b>${esc(lbl)}</b></td>
                  <td>Em <b>${fmtDate(h.dataInicio)}</b> tinha <b>${h.qtdInicial} un</b> ➔ em <b>${fmtDate(h.dataFim)}</b> restava <b>${h.qtdRestante} un</b> (durou ${dTxt}).</td>
                  <td><strong style="color:#34d399;">${h.qtdConsumida} un</strong> <small style="color:#94a3b8;">(${fmtNum(h.consumoMes)}/mês)</small></td>
                  <td style="text-align:right;">
                    <button class="danger" style="padding:3px 7px;font-size:11px;" data-gi-del-uid="${esc(h.uid)}" title="Apagar este lançamento">✕</button>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>`;
    }

    // Eventos dos botões da tabela de relatório
    wrap.querySelectorAll('[data-gi-open]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-gi-open');
        if (state.chaves[id]) {
          state.selectedId = id;
          $('modalInvGiro').classList.remove('open');
          renderList();
          renderDetail();
        }
      };
    });

    wrap.querySelectorAll('[data-gi-go-repor]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-gi-go-repor');
        const c = state.chaves[id];
        if (!c) return;
        $('giRepCode').value = c.id;
        $('giRepRestante').value = '0';
        $('giRepPedir').value = String((giroData.ciclos[id] && giroData.ciclos[id].qtdInicial) || 10);
        switchTab('repor');
      };
    });

    wrap.querySelectorAll('[data-gi-del-uid]').forEach((btn) => {
      btn.onclick = () => {
        const uid = btn.getAttribute('data-gi-del-uid');
        if (!confirm('Remover este registro do histórico de giro?')) return;
        giroData.historicoGeral = (giroData.historicoGeral || []).filter((h) => h.uid !== uid);
        Object.values(giroData.ciclos).forEach((entry) => {
          if (Array.isArray(entry.historico)) {
            entry.historico = entry.historico.filter((h) => h.uid !== uid);
          }
        });
        saveData();
        renderReportTab();
        if (typeof renderDetail === 'function') renderDetail();
        showToast('Registro removido do histórico.');
      };
    });
  }

  // ---------------- EXPORTAÇÕES (WHATSAPP, CSV, IMPRESSÃO, BACKUP) ----------------
  function buildReportWhatsApp() {
    const list = getAllMetricsList().filter((m) => m.reposicoes > 0).sort((a, b) => b.consumoMes - a.consumoMes);
    if (list.length === 0) return '';
    const maxMensal = list[0].consumoMes;
    const lines = list.slice(0, 30).map((m, i) => {
      const c = state.chaves[m.id];
      const tier = classifySpeed(m, maxMensal);
      const u = m.ultimoCiclo;
      return `${i + 1}. *${keyLabel(c)}* (${c.nome || 'Sem nome'}) — ${tier.label} | Média: *${fmtNum(m.consumoMes)}/mês* | Último: ${fmtDate(u.dataInicio)} (${u.qtdInicial} un) ➔ ${fmtDate(u.dataFim)} (${u.diasCorridos}d)`;
    });
    return [
      `*RELATÓRIO DE GIRO POR REPOSIÇÃO — GI MULTI COMERCIO*`,
      `Gerado em: ${new Date().toLocaleDateString('pt-BR')}`,
      `----------------------------------`,
      ...lines
    ].join('\n');
  }

  function exportReportCsv() {
    const list = getAllMetricsList().sort((a, b) => b.consumoMes - a.consumoMes);
    if (list.length === 0) return showToast('Nenhuma chave catalogada para exportar.', 'warn');
    const maxMensal = Math.max(...list.map((m) => m.consumoMes), 1);
    const sep = ';';
    const clean = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = [
      'Chave', 'Descricao', 'Classificacao', 'Data_Catalogo_Atual', 'Qtd_Inicial_Atual',
      'Reposicoes', 'Total_Consumido', 'Media_Dia', 'Media_Mes', 'Sugestao_30d', 'Ultimo_Ciclo'
    ].join(sep);

    const rows = list.map((m) => {
      const c = state.chaves[m.id];
      const tier = classifySpeed(m, maxMensal);
      const u = m.ultimoCiclo;
      const uTxt = u ? `Em ${fmtDate(u.dataInicio)} tinha ${u.qtdInicial} un -> ${fmtDate(u.dataFim)} restou ${u.qtdRestante} (${u.diasCorridos}d)` : 'Ainda sem reposicao';
      return [
        clean(keyLabel(c)),
        clean(c.nome || ''),
        clean(tier.label.replace(/^[^\wÀ-ÿ]+\s*/, '')),
        clean(fmtDate(m.entry.dataInicio)),
        m.entry.qtdInicial || 0,
        m.reposicoes,
        m.totalConsumido,
        fmtNum(m.consumoDia, 2),
        fmtNum(m.consumoMes, 1),
        m.sugestao30d,
        clean(uTxt)
      ].join(sep);
    });

    const csv = '\uFEFF' + [header, ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio_giro_chaves_${todayInputStr()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Relatório CSV exportado!');
  }

  function printReport() {
    const list = getAllMetricsList().sort((a, b) => b.consumoMes - a.consumoMes);
    if (list.length === 0) return showToast('Nada catalogado para imprimir.', 'warn');
    const maxMensal = Math.max(...list.map((m) => m.consumoMes), 1);

    const rows = list.map((m, i) => {
      const c = state.chaves[m.id];
      const tier = classifySpeed(m, maxMensal);
      const u = m.ultimoCiclo;
      const detalhe = u
        ? `Em ${fmtDate(u.dataInicio)} tinha ${u.qtdInicial} un -> ${fmtDate(u.dataFim)} restou ${u.qtdRestante} (${u.diasCorridos}d)`
        : `Catalogada em ${fmtDate(m.entry.dataInicio)} (${m.entry.qtdInicial} un) — sem reposição`;
      return `
        <tr>
          <td>${i + 1}</td>
          <td><strong>${esc(keyLabel(c))}</strong></td>
          <td>${esc(c.nome || '')}</td>
          <td>${esc(tier.label)}</td>
          <td><strong>${fmtNum(m.consumoMes)}/mês</strong></td>
          <td>${m.reposicoes}x (${m.totalConsumido} un)</td>
          <td>${esc(detalhe)}</td>
        </tr>`;
    }).join('');

    $('printArea').innerHTML = `
      <h2>GI MULTI COMERCIO — Relatório de Giro de Chaves por Reposição</h2>
      <p>Gerado em: ${esc(new Date().toLocaleString('pt-BR'))} | ${list.length} chaves catalogadas</p>
      <table>
        <thead>
          <tr><th>#</th><th>Chave</th><th>Descrição</th><th>Giro</th><th>Média/Mês</th><th>Total</th><th>Histórico</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
    window.print();
  }

  // ---------------- INTEGRAÇÃO COM O PEDIDO NATIVO (🛒) ----------------
  async function handleMarkRestockListAsEnded() {
    const ids = typeof getValidRestockIds === 'function' ? getValidRestockIds() : [];
    if (ids.length === 0) return showToast('A lista de pedido está vazia.', 'warn');

    const catalogadasNaLista = ids.filter((id) => Boolean(giroData.ciclos[id]) && !giroData.ciclos[id].aguardandoChegada);
    if (catalogadasNaLista.length === 0) {
      return showToast('As chaves deste pedido já foram contabilizadas ou ainda não foram catalogadas em "📊 Estoque & Giro".', 'warn');
    }

    if (!confirm(`Registrar que ${catalogadasNaLista.length} chave(s) catalogada(s) desta lista acabaram hoje (restante = 0) para atualizar o gráfico de giro?`)) return;

    const hoje = todayInputStr();
    for (const id of catalogadasNaLista) {
      const qtyPedir = (state.restockMap[id] && state.restockMap[id].qty) || 10;
      await registrarAcabouERepor({
        id,
        qtdRestante: 0,
        qtdPedir: qtyPedir,
        dateStr: hoje,
        incluirNoPedido: true
      });
    }
    if (typeof renderRestockModal === 'function') renderRestockModal();
    showToast(`Consumo registrado para ${catalogadasNaLista.length} chave(s)! Confira em 📊 Estoque & Giro.`);
  }

  function hookReceiveRestock() {
    const btn = document.getElementById('btnReceiveRestock');
    if (!btn || btn.__giHooked) return;
    const originalHandler = btn.onclick;
    btn.__giHooked = true;

    btn.onclick = async function (ev) {
      const idsAntes = typeof getValidRestockIds === 'function' ? getValidRestockIds() : [];
      const snapshot = idsAntes.map((id) => ({
        id,
        qty: Math.max(1, parseInt((state.restockMap[id] && state.restockMap[id].qty) || 1, 10)),
        oldStock: (state.chaves[id] && state.chaves[id].estoque) || 0,
        entry: giroData.ciclos[id] ? { ...giroData.ciclos[id] } : null
      }));

      // Verifica se há chaves catalogadas cujo estoque antigo não foi zerado antes de receber
      const pendentesFechar = snapshot.filter((s) => s.entry && !s.entry.aguardandoChegada && s.oldStock > 0);
      let zerarAntes = false;
      if (pendentesFechar.length > 0) {
        zerarAntes = confirm(
          `${pendentesFechar.length} chave(s) deste pedido estavam catalogadas e ainda constam com estoque antigo no computador.\n\n` +
          `Deseja contabilizar que o estoque anterior ACABOU hoje (atualizando o relatório de giro) antes de dar entrada no novo pedido?`
        );
        if (zerarAntes) {
          const hoje = todayInputStr();
          for (const s of pendentesFechar) {
            await registrarAcabouERepor({
              id: s.id,
              qtdRestante: 0,
              qtdPedir: s.qty,
              dateStr: hoje,
              incluirNoPedido: true
            });
          }
        }
      }

      // Executa o recebimento padrão do sistema
      if (typeof originalHandler === 'function') {
        await originalHandler.call(this, ev);
      }

      // Para cada chave realmente recebida (removida do restockMap), inicia novo ciclo a partir de hoje!
      const hoje = todayInputStr();
      let novosCiclos = 0;
      for (const s of snapshot) {
        if (!state.restockMap[s.id] && state.chaves[s.id]) {
          const novoEst = state.chaves[s.id].estoque || s.qty;
          const prev = giroData.ciclos[s.id];
          giroData.ciclos[s.id] = {
            dataInicio: dateInputToTs(hoje),
            qtdInicial: novoEst,
            origem: 'reposicao',
            aguardandoChegada: false,
            historico: prev && Array.isArray(prev.historico) ? prev.historico : []
          };
          novosCiclos++;
        }
      }
      if (novosCiclos > 0) {
        saveData();
        if (typeof renderDetail === 'function') renderDetail();
      }
    };
  }

  // ---------------- INTEGRAÇÃO DISCRETA NA TELA DA CHAVE ----------------
  function hookRenderDetail() {
    if (typeof window.renderDetail !== 'function' || window.renderDetail.__giHooked) return;
    const origRenderDetail = window.renderDetail;
    const wrapped = function () {
      const res = origRenderDetail.apply(this, arguments);
      try {
        const id = state && state.selectedId;
        if (!id || !giroData.ciclos[id]) return res;
        const subEl = document.querySelector('#detailPane .detail-sub');
        if (!subEl) return res;

        const m = getKeyMetrics(id);
        const all = getAllMetricsList();
        const maxMensal = Math.max(...all.map((x) => x.consumoMes), 1);
        const tier = classifySpeed(m, maxMensal);

        const pill = document.createElement('span');
        pill.className = 'gi-detail-pill';
        pill.style.cursor = 'pointer';
        pill.title = 'Clique para ver o histórico de reposições desta chave';
        pill.innerHTML = m.reposicoes > 0
          ? `📅 ${fmtDate(m.entry.dataInicio)} (${m.entry.qtdInicial} un) • ${tier.label} (${fmtNum(m.consumoMes)}/mês)`
          : `📅 Catalogada em ${fmtDate(m.entry.dataInicio)} (${m.entry.qtdInicial} un • há ${m.diasDesdeInicio}d)`;
        pill.onclick = () => openInvGiroModal(m.reposicoes > 0 ? 'relatorio' : 'repor', id);
        subEl.appendChild(pill);
      } catch (_) {}
      return res;
    };
    wrapped.__giHooked = true;
    window.renderDetail = wrapped;
  }

  // ---------------- EVENTOS DO MODAL ----------------
  function bindModalEvents() {
    $('btnCloseInvGiro').onclick = () => $('modalInvGiro').classList.remove('open');

    $('giTabs').onclick = (e) => {
      const btn = e.target.closest('[data-gi-tab]');
      if (btn) switchTab(btn.getAttribute('data-gi-tab'));
    };

    // Aba 1: Catalogar
    $('giCatCode').oninput = updateCatPreview;
    $('giCatCode').onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        $('giCatQty').focus();
        $('giCatQty').select();
      }
    };

    const submitCat = async () => {
      const raw = $('giCatCode').value.trim();
      const c = findKeyByInput(raw);
      if (!c) return showToast('Informe um código de chave válido para catalogar.', 'error');
      const qty = Math.max(0, parseInt($('giCatQty').value, 10) || 0);
      const dt = $('giCatDate').value || todayInputStr();
      await catalogarChave(c.id, qty, dt, 'inventario');
      showToast(`✅ ${keyLabel(c)} catalogada: ${qty} un em ${fmtDate(dateInputToTs(dt))}!`);
      $('giCatCode').value = '';
      updateCatPreview();
      renderCatTable();
      $('giCatCode').focus();
    };

    $('btnGiCatSave').onclick = submitCat;
    $('giCatQty').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); submitCat(); } };
    $('giCatDate').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); submitCat(); } };

    $('giCatSearch').oninput = (e) => {
      uiState.catSearch = e.target.value;
      renderCatTable();
    };

    document.querySelectorAll('[data-gi-catf]').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('[data-gi-catf]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        uiState.catFilter = btn.getAttribute('data-gi-catf');
        renderCatTable();
      };
    });

    $('btnGiSnapshotAll').onclick = async () => {
      const dt = $('giCatDate').value || todayInputStr();
      const candidatas = Object.values(state.chaves || {}).filter((c) => (c.estoque || 0) > 0 && !giroData.ciclos[c.id]);
      if (candidatas.length === 0) {
        return showToast('Todas as chaves com estoque > 0 já estão catalogadas (ou nenhum estoque foi lançado ainda).', 'warn');
      }
      if (!confirm(`Catalogar ${candidatas.length} chave(s) que já têm estoque > 0 usando a data ${fmtDate(dateInputToTs(dt))} como ponto de partida?`)) return;
      const ts = dateInputToTs(dt);
      candidatas.forEach((c) => {
        giroData.ciclos[c.id] = {
          dataInicio: ts,
          qtdInicial: c.estoque || 0,
          origem: 'inventario',
          historico: []
        };
      });
      saveData();
      renderCatTable();
      if (typeof renderDetail === 'function') renderDetail();
      showToast(`${candidatas.length} chave(s) catalogadas com sucesso!`);
    };

    // Aba 2: Repor / Acabou
    $('giRepCode').oninput = () => {
      const c = findKeyByInput($('giRepCode').value.trim());
      if (c && giroData.ciclos[c.id]) {
        $('giRepPedir').value = String(giroData.ciclos[c.id].qtdInicial || state.prefs.defaultOrderQty || 10);
      }
      updateRepPreview();
    };
    $('giRepRestante').oninput = updateRepPreview;
    $('giRepDate').onchange = updateRepPreview;

    const submitRep = async () => {
      const c = findKeyByInput($('giRepCode').value.trim());
      if (!c) return showToast('Informe qual chave acabou.', 'error');
      const rest = Math.max(0, parseInt($('giRepRestante').value, 10) || 0);
      const pedir = Math.max(1, parseInt($('giRepPedir').value, 10) || 10);
      const dt = $('giRepDate').value || todayInputStr();
      const addCart = $('giRepAddCart').checked;

      const reg = await registrarAcabouERepor({
        id: c.id,
        qtdRestante: rest,
        qtdPedir: pedir,
        dateStr: dt,
        incluirNoPedido: addCart
      });

      if (reg) {
        const dTxt = reg.diasCorridos === 0 ? 'no mesmo dia' : `em ${reg.diasCorridos} dia(s)`;
        showToast(
          `🔁 ${keyLabel(c)}: consumiu ${reg.qtdConsumida} un ${dTxt} (${fmtNum(reg.consumoMes)}/mês)` +
          (addCart ? ' • Adicionada ao Pedido 🛒!' : '')
        );
        $('giRepCode').value = '';
        $('giRepRestante').value = '0';
        updateRepPreview();
        renderRepList();
        $('giRepCode').focus();
      }
    };

    $('btnGiRepConfirm').onclick = submitRep;
    $('giRepCode').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('giRepPedir').focus(); $('giRepPedir').select(); } };
    $('giRepPedir').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); submitRep(); } };

    // Aba 3: Relatório & Gráfico
    $('giChartMetric').onchange = (e) => {
      uiState.chartMetric = e.target.value;
      renderChart(getAllMetricsList());
    };

    document.querySelectorAll('[data-gi-sub]').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('[data-gi-sub]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        uiState.reportSubtab = btn.getAttribute('data-gi-sub');
        renderReportTab();
      };
    });

    $('btnGiCopyReport').onclick = () => {
      const txt = buildReportWhatsApp();
      if (!txt) return showToast('Ainda não há reposições registradas para copiar.', 'warn');
      copyText(txt, 'Relatório de giro copiado!');
    };
    $('btnGiExportCsv').onclick = exportReportCsv;
    $('btnGiPrintReport').onclick = printReport;

    $('btnGiBackup').onclick = () => {
      const blob = new Blob([JSON.stringify(giroData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup_giro_chaves_${todayInputStr()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Backup do histórico de giro salvo!');
    };

    $('btnGiRestore').onclick = () => $('giRestoreFile').click();
    $('giRestoreFile').onchange = (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed || !parsed.ciclos || typeof parsed.ciclos !== 'object' || Array.isArray(parsed.ciclos)) throw new Error('Arquivo inválido');
          giroData = {
            ciclos: parsed.ciclos,
            historicoGeral: Array.isArray(parsed.historicoGeral) ? parsed.historicoGeral : []
          };
          saveData();
          renderReportTab();
          if (typeof renderDetail === 'function') renderDetail();
          showToast('Histórico de giro restaurado com sucesso!');
        } catch (err) {
          showToast('Arquivo de backup inválido.', 'error');
        }
      };
      reader.readAsText(f);
    };

    window.addEventListener('resize', () => {
      if ($('modalInvGiro').classList.contains('open') && uiState.activeTab === 'relatorio') {
        renderChart(getAllMetricsList());
      }
    });
  }

  // ---------------- INICIALIZAÇÃO SEGURA ----------------
  function init() {
    injectStyles();
    injectUI();
    hookReceiveRestock();
    hookRenderDetail();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Usado pela sincronização com o celular: redesenha a janela se ela estiver aberta
  function refresh() {
    const modal = document.getElementById('modalInvGiro');
    if (!modal || !modal.classList.contains('open')) return;
    const foco = document.activeElement;
    if (foco && foco.classList && foco.classList.contains('gi-inline-qty')) return; // digitando uma quantidade
    switchTab(uiState.activeTab);
  }

  window.GiroReposicao = { open: openInvGiroModal, getData: () => giroData, refresh };
})();