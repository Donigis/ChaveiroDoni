/* ============================================================================
 * GI MULTI COMERCIO — Regras de sincronização PC <-> Celular
 * O MESMO arquivo roda no PC (main.js e tela) e no aplicativo do celular.
 *
 * Como funciona: o celular guarda uma cópia de como o PC estava na última
 * sincronização ("base"). Na hora de sincronizar ele manda só o que mudou
 * desde então ("ops"). O estoque vai como diferença (+3 / -1), por isso uma
 * baixa feita no celular e outra no PC se somam em vez de uma apagar a outra.
 * ============================================================================ */
(function (raiz, fabrica) {
  const lib = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = lib;
  else raiz.SincroniaComum = lib;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CAMPOS_TEXTO = ['land', 'categoria', 'nome', 'marca', 'gold', 'jas', 'dovale', 'jma', 'silca', 'preco', 'local', 'fotoCustom'];
  const CAMPOS = [...CAMPOS_TEXTO, 'substituicoes'];
  const MAPAS_AUX = ['restock', 'prefs', 'favs', 'notes', 'ciclos'];
  const MAX_VENDAS = 2000;
  const MAX_HISTORICO = 5000;

  const chaveVenda = (v) => `${v && v.ts}|${v && v.id}`;
  const chaveHist = (h) => String((h && h.uid) || `${h && h.id}|${h && h.dataFim}`);

  const copiar = (x) => JSON.parse(JSON.stringify(x));
  const objeto = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const lista = (x) => (Array.isArray(x) ? x : []);
  const inteiro = (x) => parseInt(x, 10) || 0;

  // Só aceita códigos de chave normais (evita nomes especiais como __proto__)
  const idValido = (id) => typeof id === 'string' && id.length <= 60 && /^[\p{L}\p{N}][\p{L}\p{N}\-./+]*$/u.test(id);
  const chaveSegura = (k) => k !== '__proto__' && k !== 'constructor' && k !== 'prototype';

  function igual(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    const ka = Object.keys(a).filter((k) => a[k] !== undefined);
    const kb = Object.keys(b).filter((k) => b[k] !== undefined);
    if (ka.length !== kb.length) return false;
    return ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && igual(a[k], b[k]));
  }

  function auxVazio() {
    return { restock: {}, prefs: {}, favs: {}, notes: {}, ciclos: {}, sales: [], hist: [] };
  }

  function normalizarAux(aux) {
    const a = objeto(aux);
    const r = auxVazio();
    MAPAS_AUX.forEach((m) => { r[m] = objeto(a[m]); });
    r.sales = lista(a.sales);
    r.hist = lista(a.hist);
    return r;
  }

  // ---------------- DIFERENÇAS ----------------
  function diffMapa(base, atual) {
    const b = objeto(base), a = objeto(atual);
    const ops = { set: {}, del: [] };
    for (const k of Object.keys(a)) if (!igual(a[k], b[k])) ops.set[k] = a[k];
    for (const k of Object.keys(b)) if (a[k] === undefined) ops.del.push(k);
    return ops;
  }

  function diffLista(base, atual, chave) {
    const cb = new Set(lista(base).map(chave));
    const ca = new Set(lista(atual).map(chave));
    return {
      add: lista(atual).filter((x) => !cb.has(chave(x))),
      del: [...cb].filter((k) => !ca.has(k))
    };
  }

  function calcularOps(base, atual) {
    const bc = objeto(base.chaves), ac = objeto(atual.chaves);
    const chaves = { novas: {}, campos: {}, estoque: {}, excluidas: [] };

    for (const id of Object.keys(ac)) {
      const a = ac[id], b = bc[id];
      if (!b) { chaves.novas[id] = a; continue; }
      const mudou = {};
      for (const c of CAMPOS) {
        const vazio = c === 'substituicoes' ? [] : '';
        const va = a[c] === undefined ? vazio : a[c];
        const vb = b[c] === undefined ? vazio : b[c];
        if (!igual(va, vb)) mudou[c] = va;
      }
      if (Object.keys(mudou).length) chaves.campos[id] = mudou;
      const d = inteiro(a.estoque) - inteiro(b.estoque);
      if (d) chaves.estoque[id] = d;
    }
    for (const id of Object.keys(bc)) if (!ac[id]) chaves.excluidas.push(id);

    const ba = normalizarAux(base.aux), aa = normalizarAux(atual.aux);
    const aux = {};
    MAPAS_AUX.forEach((m) => { aux[m] = diffMapa(ba[m], aa[m]); });
    aux.sales = diffLista(ba.sales, aa.sales, chaveVenda);
    aux.hist = diffLista(ba.hist, aa.hist, chaveHist);
    return { chaves, aux };
  }

  function contarOps(ops) {
    if (!ops) return 0;
    const c = objeto(ops.chaves), a = objeto(ops.aux);
    let n = Object.keys(objeto(c.novas)).length + Object.keys(objeto(c.campos)).length +
      Object.keys(objeto(c.estoque)).length + lista(c.excluidas).length;
    MAPAS_AUX.forEach((m) => { const o = objeto(a[m]); n += Object.keys(objeto(o.set)).length + lista(o.del).length; });
    ['sales', 'hist'].forEach((m) => { const o = objeto(a[m]); n += lista(o.add).length + lista(o.del).length; });
    return n;
  }

  // ---------------- APLICAR ----------------
  function limparSubstituicoes(v) {
    return lista(v)
      .filter((s) => s && idValido(String(s.id || '')))
      .slice(0, 200)
      .map((s) => ({ id: String(s.id), nota: String(s.nota || '').slice(0, 300) }));
  }

  function limparCampo(campo, v) {
    if (campo === 'substituicoes') return limparSubstituicoes(v);
    const s = String(v === null || v === undefined ? '' : v).slice(0, 400);
    if (campo === 'fotoCustom') return /[\\/]|^\.|\.\./.test(s) ? '' : s; // só nome de arquivo, nunca caminho
    return s;
  }

  function limparChave(id, rec) {
    const r = { id };
    CAMPOS_TEXTO.filter((c) => c !== 'fotoCustom').forEach((c) => { r[c] = limparCampo(c, rec[c]); });
    r.estoque = Math.max(0, inteiro(rec.estoque));
    r.fotoCustom = limparCampo('fotoCustom', rec.fotoCustom);
    r.substituicoes = limparSubstituicoes(rec.substituicoes);
    if (!r.categoria) r.categoria = 'Geral';
    return r;
  }

  // Nome criado sozinho pelo programa a partir da foto (pode ser trocado sem perguntar)
  function nomeAutomatico(nome) {
    const n = String(nome || '').trim();
    return !n || /^(Chave Land |Tetra Zamac )\S+$/i.test(n) || /^(Gold|Dovale) \S+ \(sem Land\)$/i.test(n);
  }

  function aplicarOpsChaves(chaves, ops) {
    const o = objeto(ops);
    let n = 0;

    for (const id of lista(o.excluidas)) {
      if (chaveSegura(id) && chaves[id]) { delete chaves[id]; n++; }
    }
    for (const [id, rec] of Object.entries(objeto(o.novas))) {
      if (!idValido(id) || !rec || typeof rec !== 'object') continue;
      const novo = limparChave(id, rec);
      const ja = chaves[id];
      if (!ja) { chaves[id] = novo; n++; continue; }
      // A mesma chave foi criada dos dois lados: mantém a que já existe e completa o que falta
      if (nomeAutomatico(ja.nome) && !nomeAutomatico(novo.nome)) ja.nome = novo.nome;
      CAMPOS_TEXTO.forEach((c) => { if (!ja[c] && novo[c]) ja[c] = novo[c]; });
      if (!lista(ja.substituicoes).length) ja.substituicoes = novo.substituicoes;
      if (!inteiro(ja.estoque)) ja.estoque = novo.estoque;
      n++;
    }
    for (const [id, campos] of Object.entries(objeto(o.campos))) {
      if (!chaveSegura(id) || !chaves[id]) continue; // excluída do outro lado: continua excluída
      for (const c of CAMPOS) {
        if (Object.prototype.hasOwnProperty.call(objeto(campos), c)) chaves[id][c] = limparCampo(c, campos[c]);
      }
      n++;
    }
    for (const [id, delta] of Object.entries(objeto(o.estoque))) {
      if (!chaveSegura(id) || !chaves[id]) continue;
      chaves[id].estoque = Math.max(0, inteiro(chaves[id].estoque) + inteiro(delta));
      n++;
    }
    return n;
  }

  function aplicarMapa(alvo, ops) {
    const r = { ...objeto(alvo) };
    const o = objeto(ops);
    lista(o.del).forEach((k) => { if (chaveSegura(k)) delete r[k]; });
    Object.entries(objeto(o.set)).forEach(([k, v]) => { if (chaveSegura(k)) r[k] = v; });
    return r;
  }

  function aplicarLista(atual, ops, chave, ordem, max) {
    const o = objeto(ops);
    const fora = new Set(lista(o.del));
    const r = lista(atual).filter((x) => !fora.has(chave(x)));
    const tem = new Set(r.map(chave));
    lista(o.add).forEach((x) => { if (x && typeof x === 'object' && !tem.has(chave(x))) { r.push(x); tem.add(chave(x)); } });
    r.sort((a, b) => (b[ordem] || 0) - (a[ordem] || 0)); // mais recente primeiro
    if (r.length > max) r.length = max;
    return r;
  }

  function aplicarOpsAux(auxAtual, ops) {
    const a = normalizarAux(auxAtual);
    const o = objeto(ops);
    const r = auxVazio();
    ['restock', 'prefs', 'favs', 'notes'].forEach((m) => { r[m] = aplicarMapa(a[m], o[m]); });

    r.sales = o.sales ? aplicarLista(a.sales, o.sales, chaveVenda, 'ts', MAX_VENDAS) : a.sales;
    r.hist = o.hist ? aplicarLista(a.hist, o.hist, chaveHist, 'dataFim', MAX_HISTORICO) : a.hist;

    // Ciclos de giro: junta o histórico dos dois lados, sem repetir e sem trazer de volta o que foi apagado
    r.ciclos = aplicarMapa(a.ciclos, o.ciclos);
    const apagados = new Set(lista(objeto(o.hist).del));
    for (const id of Object.keys(objeto(objeto(o.ciclos).set))) {
      const antes = objeto(a.ciclos[id]), novo = r.ciclos[id];
      if (!novo || typeof novo !== 'object') continue;
      const tem = new Set();
      const junto = [...lista(antes.historico), ...lista(novo.historico)].filter((h) => {
        const k = chaveHist(h);
        if (tem.has(k) || apagados.has(k)) return false;
        tem.add(k);
        return true;
      });
      junto.sort((x, y) => (x.dataFim || 0) - (y.dataFim || 0));
      r.ciclos[id] = { ...novo, historico: junto };
    }
    return r;
  }

  function aplicarOps(dados, ops) {
    const chaves = copiar(objeto(dados.chaves));
    aplicarOpsChaves(chaves, objeto(ops).chaves);
    return { chaves, aux: aplicarOpsAux(dados.aux, objeto(ops).aux) };
  }

  // Primeira ligação, opção "Juntar": vale o que está no PC e entra o que só existe no celular
  function juntar(pc, celular) {
    const chaves = copiar(objeto(pc.chaves));
    for (const [id, rec] of Object.entries(objeto(celular.chaves))) {
      if (!idValido(id)) continue;
      if (!chaves[id]) {
        if (temDadosProprios(rec)) chaves[id] = limparChave(id, rec);
        continue;
      }
      const ja = chaves[id];
      if (nomeAutomatico(ja.nome) && !nomeAutomatico(rec.nome)) ja.nome = limparCampo('nome', rec.nome);
      CAMPOS_TEXTO.forEach((c) => { if (!ja[c] && rec[c]) ja[c] = limparCampo(c, rec[c]); });
      if (!lista(ja.substituicoes).length) ja.substituicoes = limparSubstituicoes(rec.substituicoes);
      if (!inteiro(ja.estoque)) ja.estoque = Math.max(0, inteiro(rec.estoque));
    }
    const a = normalizarAux(pc.aux), b = normalizarAux(celular.aux);
    const aux = auxVazio();
    MAPAS_AUX.forEach((m) => { aux[m] = { ...b[m], ...a[m] }; });
    aux.sales = aplicarLista(a.sales, { add: b.sales }, chaveVenda, 'ts', MAX_VENDAS);
    aux.hist = aplicarLista(a.hist, { add: b.hist }, chaveHist, 'dataFim', MAX_HISTORICO);
    return { chaves, aux };
  }

  // A chave tem algo digitado pela pessoa, ou só foi criada sozinha a partir da foto?
  function temDadosProprios(rec) {
    if (!rec) return false;
    const ehGold = /^GOLD-/.test(rec.id || ''), ehDovale = /^DOVALE-/.test(rec.id || '');
    return Boolean(
      inteiro(rec.estoque) > 0 || !nomeAutomatico(rec.nome) || rec.marca || rec.jas || rec.jma || rec.silca || rec.preco || rec.local ||
      (rec.gold && !ehGold) || (rec.dovale && !ehDovale) || rec.fotoCustom || lista(rec.substituicoes).length
    );
  }

  return {
    CAMPOS, copiar, igual, idValido, auxVazio, normalizarAux,
    calcularOps, contarOps, aplicarOpsChaves, aplicarOpsAux, aplicarOps,
    juntar, temDadosProprios, nomeAutomatico
  };
});
