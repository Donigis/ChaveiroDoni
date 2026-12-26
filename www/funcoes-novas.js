/* ============================================================================
 * GI MULTI COMERCIO — Funções da versão 2.6
 * O MESMO arquivo roda na tela do PC e no aplicativo do celular.
 *
 *  1. Serve no lugar (com estoque)     6. Preço por chave e valor do estoque
 *  2. Conversor com RCA e JSA          7. Local na parede
 *  3. Catálogo da internet             8. Orçamento para WhatsApp
 *  4. Backup completo                  9. Saúde do banco
 *  5. Backup automático               10. Vistas por último   (+ etiquetas)
 * ============================================================================ */
(function () {
  'use strict';
  if (window.FuncoesNovas || !window.CatalogoChaves || typeof window.renderDetail !== 'function') return;

  const Cat = window.CatalogoChaves;
  const RECENTES = 'gi_chaves_recentes_v1';
  const ORCAMENTO = 'gi_chaves_orcamento_v1';
  const TIPOS = { plana: 'Plana / cadeado', tetra: 'Tetra', gorje: 'Gorje', auto: 'Automotiva / moto' };
  const noCelular = () => document.documentElement.classList.contains('celular');
  const el = (id) => document.getElementById(id);
  const estoqueDe = (c) => (c && c.estoque) || 0;
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  function criar(html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  function podeAdmin() {
    if (state.adminMode) return true;
    showToast('Ative o Modo Admin para fazer isso.', 'warn');
    return false;
  }

  async function chamar(funcao, ...args) {
    if (!window.api || typeof window.api[funcao] !== 'function') {
      showToast('Este programa é de uma versão antiga. Instale a versão 2.6 para usar esta função.', 'error');
      return null;
    }
    const r = await window.api[funcao](...args);
    if (!r || !r.ok) {
      if (!r || !r.canceled) showToast((r && r.error) || 'Não deu certo. Tente de novo.', 'error');
      return null;
    }
    return r;
  }

  async function salvarCampos(mudancas) {
    const r = await chamar('salvarCampos', mudancas);
    if (!r) return null;
    state.chaves = r.chaves;
    renderList();
    renderDetail();
    return r;
  }

  function irPara(id) {
    if (!state.chaves[id]) return showToast('Essa chave não está mais no banco.', 'warn');
    state.selectedId = id;
    fechar();
    renderList();
    renderDetail();
    const item = el('keyList').querySelector('.key-item.active');
    if (item) item.scrollIntoView({ block: 'nearest' });
  }

  const pilula = (c) => {
    const n = estoqueDe(c);
    return `<span class="stock-pill ${n === 0 ? 'stock-zero' : n <= state.prefs.lowThreshold ? 'stock-low' : 'stock-ok'}">${n} un</span>`;
  };
  const linhaChave = (id, direita = '') => {
    const c = state.chaves[id];
    if (!c) return '';
    return `<div class="fx-linha" data-fx-abrir="${esc(id)}"><div><b>${esc(keyLabel(c))}</b> <span>${esc(c.nome || 'Sem descrição')}</span></div><div class="fx-dir">${direita || pilula(c)}</div></div>`;
  };

  // ---------------- JANELA ÚNICA PARA TODAS AS FUNÇÕES ----------------
  document.head.appendChild(criar(`<style>
    .fx-corpo { display: flex; flex-direction: column; gap: 12px; min-height: 0; }
    .fx-corpo p, .fx-dica { font-size: 13px; line-height: 1.55; color: #cbd5e1; }
    .fx-form { display: flex; gap: 8px; flex-wrap: wrap; align-items: end; background: var(--panel-2); border: 1px solid var(--border); border-radius: 10px; padding: 12px; }
    .fx-form label { display: flex; flex-direction: column; gap: 4px; font-size: 11.5px; font-weight: 700; color: #93c5fd; flex: 1 1 130px; }
    .fx-form button { flex: 0 0 auto; height: 38px; }
    .fx-lista { display: flex; flex-direction: column; gap: 6px; max-height: 48vh; overflow-y: auto; }
    .fx-linha { display: flex; justify-content: space-between; align-items: center; gap: 10px; background: var(--panel-2); border: 1px solid var(--border); border-radius: 8px; padding: 9px 11px; font-size: 13px; cursor: pointer; }
    .fx-linha:hover { border-color: var(--primary); }
    .fx-linha > div:first-child { min-width: 0; }
    .fx-linha span { color: #cbd5e1; }
    .fx-dir { display: flex; gap: 6px; align-items: center; flex-shrink: 0; }
    .fx-menu { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 8px; }
    .fx-menu button { justify-content: flex-start; text-align: left; padding: 12px; background: var(--panel-2); display: flex; flex-direction: column; align-items: flex-start; gap: 3px; white-space: normal; }
    .fx-menu small { color: var(--muted); font-weight: 400; line-height: 1.4; }
    .fx-cods { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 6px; margin-top: 8px; }
    .fx-cods div { background: #0b1220; border: 1px solid var(--border); border-radius: 6px; padding: 5px 7px; font-size: 13px; font-weight: 700; word-break: break-word; }
    .fx-cods small { display: block; color: var(--muted); font-size: 10.5px; font-weight: 600; }
    .fx-cods .achou { border-color: #34d399; color: #6ee7b7; }
    .fx-cartao { background: var(--panel-2); border: 1px solid var(--border); border-radius: 10px; padding: 11px 12px; }
    .fx-vazio { padding: 22px 12px; text-align: center; color: #94a3b8; font-size: 13px; line-height: 1.6; }
    .fx-chip { display: inline-flex; align-items: center; margin-left: 6px; padding: 1px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 700; background: #0f172a; border: 1px solid #334155; color: #e2e8f0; cursor: pointer; }
    .fx-chip:hover { border-color: var(--primary); }
    .fx-chip.vazio { color: #94a3b8; border-style: dashed; font-weight: 600; }
    .sub-item.fx-auto { border-style: dashed; }
    .sub-item.fx-auto .sub-badge { color: #93c5fd; }
    .fx-cuidado { color: #fca5a5; font-size: 12px; margin-top: 2px; font-weight: 700; }
    .fx-saude { border-left: 4px solid #f59e0b; }
    .fx-saude.ok { border-left-color: #10b981; }
    .fx-saude h4 { font-size: 13.5px; display: flex; justify-content: space-between; gap: 8px; align-items: center; }
    .fx-saude .fx-lista { max-height: 210px; margin-top: 8px; }
    .fx-total { font-size: 20px; font-weight: 800; color: #34d399; text-align: right; }
    .fx-item { display: grid; grid-template-columns: 1fr 64px 92px 34px; gap: 6px; align-items: center; font-size: 13px; }
    .fx-item input { padding: 7px !important; text-align: right; }
    .fx-item .fx-desc { text-align: left; }
  </style>`));

  document.body.appendChild(criar(`
    <div class="modal-backdrop" id="modalFx">
      <div class="modal modal-lg">
        <h3><span id="fxTitulo"></span><span style="display:flex;gap:6px;"><button id="fxVoltar">← Mais</button><button id="fxFechar">✕ Fechar</button></span></h3>
        <div class="fx-corpo" id="fxCorpo"></div>
      </div>
    </div>`));
  const corpo = el('fxCorpo');
  const fechar = () => el('modalFx').classList.remove('open');
  el('fxFechar').onclick = fechar;
  el('fxVoltar').onclick = () => abrir('menu');
  corpo.addEventListener('click', (e) => {
    const alvo = e.target.closest('[data-fx-abrir]');
    if (alvo && !e.target.closest('button:not([data-fx-abrir]), input, select')) irPara(alvo.getAttribute('data-fx-abrir'));
  });

  function mostrar(titulo, html, menu = false) {
    el('fxTitulo').textContent = titulo;
    el('fxVoltar').style.display = menu || noCelular() ? 'none' : '';
    corpo.onclick = null;
    corpo.innerHTML = html;
    el('modalFx').classList.add('open');
  }

  // ---------------- 1) SERVE NO LUGAR ----------------
  function mostrarSubstitutas(c) {
    const lista = document.querySelector('#detailPane .subs-list');
    if (!lista) return;
    const achadas = Cat.acharSubstitutas(c, state.chaves);
    if (!achadas.length) return;
    const vazio = lista.querySelector('.subs-empty');
    if (vazio) vazio.remove();
    const cadastradas = new Map([...lista.querySelectorAll('.sub-item')].map((x) => [x.getAttribute('data-jump'), x]));
    let pelosCodigos = 0;
    for (const s of achadas) {
      const k = state.chaves[s.id];
      let item = cadastradas.get(s.id);
      if (!item) {
        if (!k) continue;
        pelosCodigos++;
        item = criar(`<div class="sub-item fx-auto"><div><div class="sub-badge">${esc(keyLabel(k))} — ${esc(k.nome || '')}</div>
          <div class="sub-note">${esc(s.motivo || (s.origem === 'volta' ? 'Cadastrada na outra chave' : ''))}</div></div></div>`);
        item.onclick = () => irPara(s.id);
      }
      if (s.cuidado) item.firstElementChild.appendChild(criar('<div class="fx-cuidado">⚠️ Uma é L.Y e a outra L.UM (perfil ao contrário): confira antes</div>'));
      if (k) item.insertBefore(criar(pilula(k)), item.children[1] || null);
      lista.appendChild(item); // as que têm estoque ficam em cima
    }
    const conta = document.querySelector('#detailPane .subs-count');
    if (conta) {
      const comEstoque = achadas.filter((s) => !s.cuidado && estoqueDe(state.chaves[s.id]) > 0).length;
      conta.textContent = [cadastradas.size && plural(cadastradas.size, 'cadastrada', 'cadastradas'), pelosCodigos && `${pelosCodigos} pelo código`, comEstoque && `${comEstoque} com estoque`].filter(Boolean).join(' • ');
      if (pelosCodigos) conta.title = 'As de borda tracejada foram achadas pelo código igual do fabricante. Confira o perfil antes de cortar.';
    }
  }

  // ---------------- 6 e 7) PREÇO E LOCAL NA TELA DA CHAVE ----------------
  function mostrarChips(c) {
    const linha = document.querySelector('#detailPane .detail-sub');
    if (!linha) return;
    const chip = (texto, vazio, titulo, f) => {
      const s = criar(`<span class="fx-chip ${vazio ? 'vazio' : ''}" title="${esc(titulo)}">${texto}</span>`);
      s.onclick = f;
      linha.appendChild(s);
    };
    chip(c.preco ? `💲 ${esc(Cat.dinheiro(c.preco))}` : '💲 pôr preço', !c.preco, 'Preço de venda desta cópia', () => editarPrecoLocal(c.id));
    chip(c.local ? `📍 ${esc(c.local)}` : '📍 pôr local', !c.local, 'Onde esta chave fica na parede', () => editarPrecoLocal(c.id));
    chip('💬 Orçar', false, 'Colocar esta chave no orçamento do cliente', () => { porNoOrcamento(c.id); abrir('orcamento'); });
  }

  function editarPrecoLocal(id) {
    const c = state.chaves[id];
    mostrar(`💲 Preço e local — ${keyLabel(c)}`, `
      <p>${esc(c.nome || '')}</p>
      <div class="fx-form">
        <label>Preço da cópia (R$)<input id="fxPreco" type="text" inputmode="decimal" value="${esc(c.preco ? c.preco.replace('.', ',') : '')}" placeholder="15,00" ${state.adminMode ? '' : 'disabled'} /></label>
        <label>Local na parede<input id="fxLocal" type="text" maxlength="80" value="${esc(c.local || '')}" placeholder="Painel 2, gancho B-14" /></label>
        <button class="success" id="fxSalvar">💾 Salvar</button>
      </div>
      ${state.adminMode ? '' : '<p class="fx-dica">🔒 O preço só muda no Modo Admin. O local qualquer um pode acertar.</p>'}
      <p class="fx-dica">Dica: a busca também acha pelo local. Digite <b>B-14</b> e aparecem as chaves daquele gancho.</p>`);
    const salvar = async () => {
      const digitado = el('fxPreco').value.trim();
      if (digitado && !Cat.normalizarPreco(digitado)) return showToast('Esse preço não parece certo. Exemplo: 15,00', 'error');
      const mudou = { local: el('fxLocal').value };
      if (state.adminMode) mudou.preco = digitado;
      if (await salvarCampos({ [id]: mudou })) { fechar(); showToast('Preço e local salvos!'); }
    };
    el('fxSalvar').onclick = salvar;
    corpo.querySelectorAll('input').forEach((i) => { i.onkeydown = (e) => { if (e.key === 'Enter') salvar(); }; });
    setTimeout(() => el(state.adminMode && !c.preco ? 'fxPreco' : 'fxLocal').focus(), 60);
  }

  function telaValor() {
    const todas = Object.values(state.chaves);
    const comEstoque = todas.filter((c) => estoqueDe(c) > 0);
    const valor = (c) => estoqueDe(c) * (Number(c.preco) || 0);
    const total = comEstoque.reduce((n, c) => n + valor(c), 0);
    const semPreco = todas.filter((c) => !c.preco).length;
    const semPrecoComEstoque = comEstoque.filter((c) => !c.preco).length;
    const top = comEstoque.filter((c) => c.preco).sort((a, b) => valor(b) - valor(a)).slice(0, 30);
    mostrar('💰 Preços e valor do estoque', `
      <div class="kpi-grid">
        <div class="kpi-card"><span>Vale o estoque (venda)</span><strong style="color:#34d399;">${esc(Cat.dinheiro(total))}</strong></div>
        <div class="kpi-card"><span>Chaves no estoque</span><strong>${comEstoque.reduce((n, c) => n + estoqueDe(c), 0)} un</strong></div>
        <div class="kpi-card"><span>Modelos sem preço</span><strong style="color:#fbbf24;">${semPreco}</strong></div>
      </div>
      ${semPrecoComEstoque ? `<p>⚠️ ${plural(semPrecoComEstoque, 'modelo com estoque está', 'modelos com estoque estão')} sem preço e não ${semPrecoComEstoque === 1 ? 'entrou' : 'entraram'} na conta.</p>` : ''}
      <div class="fx-form">
        <label>Pôr o mesmo preço em todas as chaves do tipo
          <select id="fxTipo">${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}">${v} (${todas.filter((c) => Cat.tipoDe(c) === k).length})</option>`).join('')}</select></label>
        <label>Preço (R$)<input id="fxPrecoLote" type="text" inputmode="decimal" placeholder="10,00" /></label>
        <label>Mudar quais?<select id="fxQuais"><option value="vazias">Só as que estão sem preço</option><option value="todas">Todas desse tipo</option></select></label>
        <button class="success" id="fxLote">Aplicar</button>
      </div>
      <p class="fx-dica">Depois de aplicar, acerte uma por uma as chaves que custam diferente, tocando em 💲 na tela da chave.</p>
      ${top.length ? `<b style="font-size:13px;">Onde está o dinheiro parado</b><div class="fx-lista">${top.map((c) => linhaChave(c.id, `${pilula(c)} <b style="color:#34d399;">${esc(Cat.dinheiro(valor(c)))}</b>`)).join('')}</div>` : ''}`);
    el('fxLote').onclick = async () => {
      if (!podeAdmin()) return;
      const preco = Cat.normalizarPreco(el('fxPrecoLote').value);
      if (!preco) return showToast('Digite o preço. Exemplo: 10,00', 'error');
      const tipo = el('fxTipo').value, soVazias = el('fxQuais').value === 'vazias';
      const quais = Object.values(state.chaves).filter((c) => Cat.tipoDe(c) === tipo && (!soVazias || !c.preco) && c.preco !== preco);
      if (!quais.length) return showToast('Nenhuma chave desse tipo precisa mudar.', 'warn');
      if (!confirm(`Pôr ${Cat.dinheiro(preco)} em ${quais.length} chave(s) do tipo "${TIPOS[tipo]}"?`)) return;
      const r = await salvarCampos(Object.fromEntries(quais.map((c) => [c.id, { preco }])));
      if (r) { showToast(`${r.alteradas} chave(s) com preço de ${Cat.dinheiro(preco)}.`); telaValor(); }
    };
  }

  // ---------------- 2) CONVERSOR ----------------
  function telaConversor(texto = '') {
    mostrar('🔄 Conversor de códigos', `
      <div class="fx-form">
        <label>Código que você tem na mão<input id="fxCod" type="text" autocomplete="off" autocapitalize="characters" value="${esc(texto)}" placeholder="Ex: 5792, Z-484, PDO23" /></label>
        <label>De qual fabricante?<select id="fxFab"><option value="">Não sei (procurar em todos)</option>${['land', 'gold', 'jas', 'dovale', 'silca', 'jma', 'rca', 'jsa'].map((m) => `<option value="${m}">${Cat.NOMES[m]}</option>`).join('')}</select></label>
      </div>
      <div class="fx-lista" id="fxResultado"></div>
      <p class="fx-dica">Procura o código igual em ${Cat.LINHAS.length} linhas das tabelas <b>RCA</b> e <b>JSA</b> e em todas as chaves do seu banco. Confira sempre o perfil antes de cortar.</p>`);
    const procurar = () => {
      const t = el('fxCod').value;
      if (!t.trim()) { el('fxResultado').innerHTML = '<div class="fx-vazio">Digite o código que está gravado na chave.</div>'; return; }
      const achados = Cat.converter(t, el('fxFab').value, state.chaves).slice(0, 40);
      el('fxResultado').innerHTML = achados.length ? achados.map((r) => {
        const c = state.chaves[r.id];
        const cods = ['land', 'gold', 'jas', 'dovale', 'silca', 'jma', 'rca', 'jsa'].filter((m) => r[m])
          .map((m) => `<div class="${r.onde.includes(Cat.NOMES[m]) ? 'achou' : ''}"><small>${Cat.NOMES[m]}</small>${esc(r[m])}</div>`).join('');
        return `<div class="fx-cartao"><div class="fx-dir" style="justify-content:space-between;"><b>${esc(c ? `${keyLabel(c)} — ${c.nome || ''}` : `${r.marca || ''} (não está no seu banco)`)}</b>${c ? `<span class="fx-dir">${pilula(c)}<button data-fx-abrir="${esc(c.id)}">Abrir</button></span>` : ''}</div><div class="fx-cods">${cods}</div></div>`;
      }).join('') : '<div class="fx-vazio">Esse código não aparece em nenhuma tabela. Confira se digitou igual ao da chave.</div>';
    };
    el('fxCod').oninput = procurar;
    el('fxFab').onchange = procurar;
    procurar();
    setTimeout(() => el('fxCod').focus(), 60);
  }

  // ---------------- 3) CATÁLOGO DA INTERNET ----------------
  function relatorioCatalogo(r) {
    if (!r) return '';
    if (!r.total) return '<div class="fx-cartao">✅ Seu banco já tem tudo que está no catálogo.</div>';
    return `<div class="kpi-grid">
        <div class="kpi-card"><span>Códigos completados</span><strong>${r.codigos}</strong><small style="color:#94a3b8;">em ${plural(r.chavesCompletadas, 'chave', 'chaves')}</small></div>
        <div class="kpi-card"><span>Chaves novas</span><strong>${r.novas.length}</strong></div>
        <div class="kpi-card"><span>Uma serve na outra</span><strong>${r.ligacoes}</strong><small style="color:#94a3b8;">ligações novas</small></div>
      </div>${r.novas.length ? `<b style="font-size:13px;">Chaves novas (toque para abrir)</b><div class="fx-lista">${r.novas.map((id) => linhaChave(id)).join('')}</div>` : ''}`;
  }

  function telaCatalogo(r = null) {
    mostrar('🌐 Catálogo da internet', `
      ${relatorioCatalogo(r)}
      <p>Equivalências pesquisadas nas tabelas da <b>JSA</b>, <b>RCA</b>, <b>Forte Chaves</b>, <b>JMA</b> e <b>Dovale</b> (${Cat.DATA}): ${Cat.resumo.completar} chaves para completar, ${Cat.resumo.novas} modelos novos e ${Cat.resumo.pares} pares em que uma serve no lugar da outra.</p>
      <p>Só preenche o que está <b>vazio</b>. Nada que você digitou é trocado, e antes é feito um backup.</p>
      <div class="modal-actions"><button class="primary" id="fxAplicarCat">🌐 Conferir e completar agora</button></div>`);
    el('fxAplicarCat').onclick = async () => {
      if (!podeAdmin()) return;
      const x = await chamar('atualizarCatalogo');
      if (!x) return;
      state.chaves = x.chaves;
      renderList();
      renderDetail();
      telaCatalogo(x.resultado);
    };
  }

  // ---------------- 5) BACKUPS AUTOMÁTICOS ----------------
  const MOTIVOS = { antes_do_catalogo: 'antes do catálogo da internet', antes_da_planilha: 'antes de importar planilha', antes_de_restaurar: 'antes de restaurar', antes_de_zerar: 'antes de zerar', antes_do_celular: 'antes de receber do celular', antes_da_mudanca: 'antes de mudar várias chaves' };
  async function telaBackups() {
    const r = await chamar('listarBackups');
    if (!r) return;
    const nomeDe = (b) => (b.nome.startsWith('diario') ? '📅 Backup do dia' : `🛟 Backup ${MOTIVOS[(b.nome.match(/antes_[a-z_]+/) || [])[0]] || 'antes de uma mudança grande'}`);
    mostrar('🗂️ Backups automáticos', `
      <p>O programa guarda sozinho <b>um backup por dia</b> e mais um antes de cada mudança grande. O backup do dia tem tudo: chaves, estoque, preços, pedido, notas, favoritas, cópias e giro. As fotos não entram.</p>
      <div class="fx-lista">${r.lista.length ? r.lista.map((b) => `<div class="fx-linha" style="cursor:default;"><div><b>${esc(nomeDe(b))}</b><br><span>${esc(new Date(b.quando).toLocaleString('pt-BR'))} • ${b.completo ? 'completo' : 'só as chaves'}</span></div><div class="fx-dir"><button data-voltar="${esc(b.nome)}">♻️ Voltar para este</button></div></div>`).join('') : '<div class="fx-vazio">Ainda não tem nenhum. O primeiro é feito sozinho em alguns instantes.</div>'}</div>
      <p class="fx-dica">⚠️ Estes backups ficam neste mesmo aparelho. De vez em quando use <b>💾 Backup</b> e guarde o arquivo num pendrive ou no Google Drive.</p>
      ${r.pasta ? '<div class="modal-actions"><button id="fxPasta">📂 Abrir a pasta</button></div>' : ''}`);
    if (el('fxPasta')) el('fxPasta').onclick = () => chamar('abrirPastaBackups');
    corpo.onclick = async (e) => {
      const b = e.target.closest('[data-voltar]');
      if (!b || !podeAdmin()) return;
      if (!confirm('Voltar o banco para este backup? O que foi mudado depois dele sai da tela (mas fica guardado num backup novo).')) return;
      const x = await chamar('restaurarBackup', b.getAttribute('data-voltar'));
      if (x) { fechar(); depoisDeRestaurar(x); }
    };
  }

  // ---------------- 8) ORÇAMENTO ----------------
  const orcVazio = () => ({ cliente: '', telefone: '', obs: '', itens: [] });
  function lerOrcamento() {
    const o = loadJson(ORCAMENTO, null);
    return o && Array.isArray(o.itens) ? { ...orcVazio(), ...o } : orcVazio();
  }
  let orc = lerOrcamento();
  const gravarOrc = () => saveJson(ORCAMENTO, orc);
  const totalOrc = () => orc.itens.reduce((n, i) => n + (i.qtd || 0) * (Number(i.preco) || 0), 0);

  function porNoOrcamento(id) {
    const c = state.chaves[id];
    if (!c) return;
    const ja = orc.itens.find((i) => i.id === id);
    if (ja) ja.qtd++;
    else orc.itens.push({ id, desc: `Cópia de chave ${c.nome || keyLabel(c)}`, qtd: 1, preco: c.preco || '' });
    gravarOrc();
  }

  function textoOrcamento() {
    return [
      '*ORÇAMENTO — GI MULTI COMERCIO*',
      `Data: ${new Date().toLocaleDateString('pt-BR')}`,
      orc.cliente && `Cliente: ${orc.cliente}`,
      '----------------------------------',
      ...orc.itens.map((i) => `${i.qtd}x ${i.desc || 'Item'} — ${i.preco ? Cat.dinheiro(i.qtd * Number(i.preco)) : 'a combinar'}`),
      '----------------------------------',
      `*Total: ${Cat.dinheiro(totalOrc())}*${orc.itens.some((i) => !i.preco) ? ' + itens a combinar' : ''}`,
      orc.obs && `Obs.: ${orc.obs}`
    ].filter(Boolean).join('\n');
  }

  function telaOrcamento() {
    const aberta = state.chaves[state.selectedId];
    mostrar('💬 Orçamento para WhatsApp', `
      <div class="fx-form">
        <label>Cliente<input id="fxCliente" type="text" value="${esc(orc.cliente)}" placeholder="Nome (se quiser)" /></label>
        ${noCelular() ? '' : `<label>WhatsApp do cliente<input id="fxTel" type="tel" value="${esc(orc.telefone)}" placeholder="(11) 91234-5678" /></label>`}
      </div>
      <div class="fx-lista" id="fxItens">${orc.itens.length ? orc.itens.map((i, n) => `<div class="fx-item">
        <input class="fx-desc" data-n="${n}" data-c="desc" type="text" value="${esc(i.desc)}" />
        <input data-n="${n}" data-c="qtd" type="number" min="1" value="${i.qtd}" title="Quantidade" />
        <input data-n="${n}" data-c="preco" type="text" inputmode="decimal" value="${esc(i.preco ? String(i.preco).replace('.', ',') : '')}" placeholder="R$" title="Preço de cada" />
        <button class="danger" data-tirar="${n}" title="Tirar">✕</button></div>`).join('') : '<div class="fx-vazio">Orçamento vazio. Abra uma chave e toque em <b>💬 Orçar</b>, ou use os botões abaixo.</div>'}</div>
      <div class="fx-total" id="fxTotal">${esc(Cat.dinheiro(totalOrc()))}</div>
      <div class="fx-form"><label>Observação<input id="fxObs" type="text" value="${esc(orc.obs)}" placeholder="Válido por 7 dias" /></label></div>
      <div class="modal-actions">
        ${aberta ? `<button id="fxMaisChave">➕ ${esc(keyLabel(aberta))}</button>` : ''}
        <button id="fxMaisServico">➕ Serviço</button>
        <button class="danger" id="fxLimparOrc">Limpar</button>
        <button id="fxCopiarOrc">📋 Copiar</button>
        <button class="success" id="fxMandarOrc">💬 Mandar no WhatsApp</button>
      </div>`);
    if (el('fxMaisChave')) el('fxMaisChave').onclick = () => { porNoOrcamento(aberta.id); telaOrcamento(); };
    el('fxMaisServico').onclick = () => { orc.itens.push({ id: '', desc: 'Serviço de chaveiro', qtd: 1, preco: '' }); gravarOrc(); telaOrcamento(); };
    el('fxLimparOrc').onclick = () => { if (!orc.itens.length || confirm('Limpar o orçamento?')) { orc = orcVazio(); gravarOrc(); telaOrcamento(); } };
    el('fxCliente').oninput = (e) => { orc.cliente = e.target.value; gravarOrc(); };
    if (el('fxTel')) el('fxTel').oninput = (e) => { orc.telefone = e.target.value; gravarOrc(); };
    el('fxObs').oninput = (e) => { orc.obs = e.target.value; gravarOrc(); };
    el('fxItens').oninput = (e) => {
      const i = orc.itens[Number(e.target.dataset.n)], campo = e.target.dataset.c;
      if (!i || !campo) return;
      i[campo] = campo === 'qtd' ? Math.max(1, parseInt(e.target.value, 10) || 1) : campo === 'preco' ? Cat.normalizarPreco(e.target.value) : e.target.value;
      gravarOrc();
      el('fxTotal').textContent = Cat.dinheiro(totalOrc());
    };
    el('fxItens').onclick = (e) => {
      const b = e.target.closest('[data-tirar]');
      if (b) { orc.itens.splice(Number(b.dataset.tirar), 1); gravarOrc(); telaOrcamento(); }
    };
    const pronto = () => { if (!orc.itens.length) { showToast('O orçamento está vazio.', 'warn'); return false; } return true; };
    el('fxCopiarOrc').onclick = () => pronto() && copyText(textoOrcamento(), 'Orçamento copiado! Só colar no WhatsApp.');
    el('fxMandarOrc').onclick = () => pronto() && chamar('mandarWhatsapp', textoOrcamento(), orc.telefone);
  }

  // ---------------- 9) SAÚDE DO BANCO ----------------
  function telaSaude() {
    const d = Cat.diagnosticar(state.chaves);
    const par = ([a, b], botoes = '') => {
      const x = state.chaves[a], y = state.chaves[b];
      return `<div class="fx-linha" data-fx-abrir="${esc(a)}"><div><b>${esc(keyLabel(x))}</b> <span>${esc(x.nome || '')}</span><br>➔ <b>${esc(y ? keyLabel(y) : b)}</b> <span>${esc(y ? y.nome || '' : '(não existe mais)')}</span></div><div class="fx-dir">${botoes}</div></div>`;
    };
    const tirar = (p) => `<button class="danger" data-tirar-par="${esc(p.join('|'))}">Tirar ligação</button>`;
    const comparar = (p) => `<button data-comparar="${esc(p.slice(0, 2).join('|'))}">⚖️ Comparar</button>`;
    const quebradas = [...d.orfas, ...d.proprias, ...d.repetidas];
    const bloco = (n, titulo, explica, itens = [], acao = '') => `<div class="fx-cartao fx-saude ${n ? '' : 'ok'}"><h4><span>${n ? '⚠️' : '✅'} ${titulo}</span><b>${n}</b></h4>${n ? `<p class="fx-dica">${explica}</p>${acao}<div class="fx-lista">${itens.slice(0, 80).join('')}${itens.length > 80 ? `<div class="fx-vazio">e mais ${itens.length - 80}...</div>` : ''}</div>` : ''}</div>`;
    mostrar('🩺 Saúde do banco', `
      ${bloco(d.ladoTrocado.length, 'Ligação de L.Y com L.UM', 'Uma é o perfil ao contrário da outra: normalmente não serve. Confira com a chave na mão e tire a ligação se estiver errada.', d.ladoTrocado.map((p) => par(p, tirar(p))))}
      ${bloco(d.tipoDiferente.length, 'Ligação entre tipos diferentes', 'Uma parece tetra e a outra plana, por exemplo. Confira.', d.tipoDiferente.map((p) => par(p, tirar(p))))}
      ${bloco(quebradas.length, 'Ligação quebrada', 'Aponta para uma chave que não existe, para ela mesma, ou está repetida.', quebradas.map((p) => par(p)), '<button class="success" id="fxArrumaQuebradas">🔧 Arrumar todas</button>')}
      ${bloco(d.umLado.length, 'Ligação só de um lado', 'A chave A aponta para a B, mas a B não aponta para a A. Se estiver certo, ligue os dois lados.', d.umLado.map((p) => par(p, tirar(p))), '<button class="success" id="fxDoisLados">🔗 Ligar os dois lados em todas</button>')}
      ${bloco(d.duplicadas.length, 'Pode ser a mesma chave cadastrada 2 vezes', 'Têm os mesmos códigos em tudo. Compare as fotos; se for a mesma, deixe uma só.', d.duplicadas.map((g) => par(g, comparar(g))))}
      ${bloco(d.semCodigo.length, 'Sem código de nenhum outro fabricante', 'Só têm o código Land: ainda não dá para converter.', d.semCodigo.map((id) => linhaChave(id)))}
      ${bloco(d.semMarca.length, 'Sem marca', 'Preencha no Modo Admin, na tela da chave.', d.semMarca.map((id) => linhaChave(id)))}
      <p class="fx-dica">Sem preço: <b>${d.semPreco.length}</b> • Sem local na parede: <b>${d.semLocal.length}</b> • Total: <b>${Object.keys(state.chaves).length}</b> chaves</p>`);

    const refazer = async (mudancas, msg) => { const r = await salvarCampos(mudancas); if (r) { showToast(msg); telaSaude(); } };
    const sem = (id, fora) => (state.chaves[id].substituicoes || []).filter((s) => s.id !== fora);
    if (el('fxArrumaQuebradas')) el('fxArrumaQuebradas').onclick = () => {
      if (!podeAdmin()) return;
      const m = {};
      quebradas.forEach(([id]) => {
        const vistas = new Set([id]);
        m[id] = { substituicoes: state.chaves[id].substituicoes.filter((s) => state.chaves[s.id] && !vistas.has(s.id) && vistas.add(s.id)) };
      });
      refazer(m, 'Ligações quebradas arrumadas.');
    };
    if (el('fxDoisLados')) el('fxDoisLados').onclick = () => {
      if (!podeAdmin() || !confirm(`Ligar os dois lados em ${d.umLado.length} par(es)?`)) return;
      const m = {};
      d.umLado.forEach(([a, b]) => {
        const nota = (state.chaves[a].substituicoes.find((s) => s.id === b) || {}).nota || '';
        m[b] = { substituicoes: [...((m[b] || state.chaves[b]).substituicoes || []), { id: a, nota }] };
      });
      refazer(m, 'Pronto: agora valem nos dois sentidos.');
    };
    corpo.onclick = (e) => {
      const t = e.target.closest('[data-tirar-par]'), k = e.target.closest('[data-comparar]');
      if (k) { const [a, b] = k.getAttribute('data-comparar').split('|'); fechar(); return openCompareModal(a, b); }
      if (!t || !podeAdmin()) return;
      const [a, b] = t.getAttribute('data-tirar-par').split('|');
      if (!confirm(`Tirar a ligação entre ${keyLabel(state.chaves[a])} e ${keyLabel(state.chaves[b])}?`)) return;
      refazer({ [a]: { substituicoes: sem(a, b) }, [b]: { substituicoes: sem(b, a) } }, 'Ligação tirada.');
    };
  }

  // ---------------- 10) VISTAS POR ÚLTIMO ----------------
  let relogioVista = null, ultimaVista = null;
  function anotarVista(id) {
    if (id === ultimaVista) return;
    ultimaVista = id;
    clearTimeout(relogioVista);
    if (!id) return;
    relogioVista = setTimeout(() => { // passar rápido pela lista com as setas não conta
      if (state.selectedId !== id) return;
      const lista = loadJson(RECENTES, []);
      saveJson(RECENTES, [{ id, ts: Date.now() }, ...(Array.isArray(lista) ? lista : []).filter((x) => x && x.id !== id)].slice(0, 40));
    }, 2500);
  }
  function telaRecentes() {
    const lista = loadJson(RECENTES, []);
    const validas = (Array.isArray(lista) ? lista : []).filter((x) => x && state.chaves[x.id]);
    mostrar('🕘 Vistas por último', `<p>As chaves que ficaram abertas por mais de 2 segundos neste aparelho.</p>
      <div class="fx-lista">${validas.length ? validas.map((x) => linhaChave(x.id, `<span style="font-size:11.5px;">${esc(new Date(x.ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}</span>${pilula(state.chaves[x.id])}`)).join('') : '<div class="fx-vazio">Nenhuma ainda.</div>'}</div>`);
  }

  // ---------------- EXTRA) ETIQUETAS ----------------
  function telaEtiquetas() {
    const { filtered } = getFilteredList();
    mostrar('🖨️ Etiquetas para o painel', `
      <p>Imprime uma etiqueta para cada chave que está <b>na lista agora</b>: ${plural(filtered.length, 'chave', 'chaves')}. Use os filtros, a marca ou a busca antes, para escolher.</p>
      <div class="fx-form"><label>Mostrar o preço?<select id="fxComPreco"><option value="1">Sim</option><option value="">Não</option></select></label>
      <button class="primary" id="fxImprimir">🖨️ Imprimir</button></div>
      ${filtered.length > 300 ? '<p>⚠️ São muitas: vão ser impressas só as 300 primeiras.</p>' : ''}`);
    el('fxImprimir').onclick = () => {
      if (!filtered.length) return showToast('Nenhuma chave na lista.', 'warn');
      const comPreco = Boolean(el('fxComPreco').value);
      el('printArea').innerHTML = `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:2mm;">${filtered.slice(0, 300).map((c) => `
        <div style="border:1px solid #999;border-radius:1.5mm;padding:1.5mm 2mm;break-inside:avoid;font-family:Arial,sans-serif;color:#000;">
          <div style="font-size:15pt;font-weight:800;line-height:1.1;">${esc(keyLabel(c))}</div>
          <div style="font-size:7.5pt;height:7mm;overflow:hidden;">${esc(c.nome || '')}</div>
          <div style="font-size:7pt;">${['gold', 'jas', 'dovale', 'silca'].filter((m) => c[m]).map((m) => `${Cat.NOMES[m]} ${esc(c[m])}`).join(' • ')}</div>
          <div style="font-size:8pt;font-weight:700;display:flex;justify-content:space-between;"><span>${esc(c.local || '')}</span><span>${comPreco && c.preco ? esc(Cat.dinheiro(c.preco)) : ''}</span></div>
        </div>`).join('')}</div>`;
      window.print();
    };
  }

  // ---------------- MENU ----------------
  const TELAS = {
    conversor: ['🔄', 'Conversor de códigos', 'Land, Gold, JAS, Dovale, Silca, JMA, RCA e JSA', telaConversor],
    orcamento: ['💬', 'Orçamento', 'Monta o texto e manda no WhatsApp', telaOrcamento],
    recentes: ['🕘', 'Vistas por último', 'Volta rápido para a chave de agora há pouco', telaRecentes],
    valor: ['💰', 'Preços e valor', 'Quanto vale o estoque e preço por tipo', telaValor],
    catalogo: ['🌐', 'Catálogo da internet', 'Equivalências e modelos pesquisados', telaCatalogo],
    saude: ['🩺', 'Saúde do banco', 'Acha ligação errada, chave repetida e o que falta', telaSaude],
    etiquetas: ['🖨️', 'Etiquetas', 'Imprime as etiquetas do painel', telaEtiquetas],
    backups: ['🗂️', 'Backups automáticos', 'Um por dia, com botão para voltar', telaBackups]
  };
  function abrir(qual = 'menu') {
    if (TELAS[qual]) return TELAS[qual][3]();
    mostrar('🧰 Mais funções', `<div class="fx-menu">${Object.entries(TELAS).map(([k, [ic, nome, dica]]) => `<button data-tela="${k}"><b>${ic} ${nome}</b><small>${dica}</small></button>`).join('')}</div>`, true);
    corpo.onclick = (e) => { const b = e.target.closest('[data-tela]'); if (b) abrir(b.dataset.tela); };
  }

  const botao = criar('<button id="btnMaisFuncoes" title="Conversor, orçamento, preços, catálogo da internet, saúde do banco, etiquetas e backups">🧰 Mais</button>');
  botao.onclick = () => abrir('menu');
  const vizinho = el('btnShortcutsHelp');
  if (vizinho) vizinho.insertAdjacentElement('beforebegin', botao);

  // ---------------- LIGAÇÃO COM A TELA ----------------
  const original = window.renderDetail;
  window.renderDetail = function () {
    const r = original.apply(this, arguments);
    try {
      const c = state.chaves[state.selectedId];
      if (c && state.apiReady) { mostrarSubstitutas(c); mostrarChips(c); }
      anotarVista(c ? c.id : null);
    } catch (e) { console.error('[Funções novas]', e); }
    return r;
  };

  function comecar() {
    const d = window.__dadosIniciais;
    if (!d) return;
    window.__dadosIniciais = null;
    if (state.chaves[state.selectedId]) renderDetail();
    if (d.aviso) {
      mostrar('⚠️ Banco recuperado', `<p>${esc(d.aviso)}</p>`, true);
    } else if (d.catalogo && d.catalogo.total) {
      const c = d.catalogo;
      if (noCelular()) showToast(`🌐 Catálogo atualizado: ${c.codigos} códigos completados, ${c.novas.length} chaves novas e ${c.ligacoes} equivalências.`);
      else telaCatalogo(c);
    }
  }
  window.addEventListener('chaveiro-pronto', comecar);
  comecar();

  window.FuncoesNovas = { abrir, irPara };
})();
