// Regras do programa: códigos, nomes de foto e planilhas.
// São as MESMAS do main.js do PC, para o celular e o PC entenderem tudo igual.
import * as XLSX from 'xlsx';
import Catalogo from './catalogo-chaves.js';

const EXT_IMAGEM = new Set(['.webp', '.png', '.jpg', '.jpeg', '.bmp', '.gif', '.jfif', '.avif']);
const NO_LAND_PREFIXES = ['GOLD-', 'DOVALE-'];

export function extensao(nome) {
  const m = String(nome).match(/(?!^)\.[^.\\/]+$/);
  return m ? m[0].toLowerCase() : '';
}
export const ehImagem = (nome) => EXT_IMAGEM.has(extensao(nome));
const nomeBase = (rel) => String(rel).split('/').pop();

export function cleanVal(raw) {
  if (raw === null || raw === undefined) return '';
  const s = String(raw).trim();
  const low = s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (!s || low === 'item nao disponivel' || low === 'nao disponivel' || low === '-' || low === 'n/a' || low === 'nan') return '';
  return s;
}

export function normalizeCode(raw) {
  if (raw === null || raw === undefined) return '';
  return String(raw).trim().toUpperCase().replace(/\s+/g, '').replace(/^0+(?=\d)/, '');
}

function normCol(str) {
  return String(str || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
}

export function createEmptyRecord(id, landDisplay, categoria = 'Geral') {
  return {
    id, land: landDisplay, categoria, nome: '', marca: '', gold: '', jas: '', dovale: '', jma: '', silca: '',
    preco: '', local: '', estoque: 0, fotoCustom: '', substituicoes: []
  };
}

const ehObjeto = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
const CAMPOS_DE_TEXTO = ['land', 'categoria', 'nome', 'marca', 'gold', 'jas', 'dovale', 'jma', 'silca', 'preco', 'local', 'fotoCustom'];

/** Confere e completa as chaves de um backup. Devolve null se não for um banco de chaves. */
export function arrumarChaves(lidas) {
  if (!ehObjeto(lidas)) return null;
  const chaves = {};
  for (const [id, rec] of Object.entries(lidas)) {
    if (id === '__proto__' || !ehObjeto(rec)) continue;
    const r = { ...createEmptyRecord(id, ''), ...rec, id };
    CAMPOS_DE_TEXTO.forEach((c) => { r[c] = r[c] === null || r[c] === undefined ? '' : String(r[c]); });
    if (!r.categoria) r.categoria = 'Geral';
    r.estoque = Math.max(0, parseInt(r.estoque, 10) || 0);
    r.substituicoes = Array.isArray(r.substituicoes) ? r.substituicoes.filter((s) => s && s.id) : [];
    chaves[id] = r;
  }
  return chaves;
}

export function isNoLandId(id) {
  const up = String(id || '').toUpperCase();
  return NO_LAND_PREFIXES.some((p) => up.startsWith(p));
}

export function getSafePhotoFilename(id, ext = '.webp') {
  const cleanExt = ext.startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
  const upId = String(id || '').trim().toUpperCase();
  if (isNoLandId(upId)) return `${upId.replace('-', '_')}${cleanExt}`;
  if (upId === '9') return `LAND_9_custom${cleanExt}`;
  return `LAND_${upId}${cleanExt}`;
}

function buildSuffixIndex(chaves) {
  const idx = Object.create(null);
  for (const [k, rec] of Object.entries(chaves || {})) {
    if (rec && rec.categoria === 'Tetra Zamac') continue;
    const m = k.match(/^(\d+)[A-Z]+$/);
    if (m) (idx[m[1]] = idx[m[1]] || []).push(k);
  }
  return idx;
}

function resolveTargetIdFast(chaves, suffixIndex, normCode) {
  if (chaves[normCode]) return normCode;
  if (/^\d+$/.test(normCode)) {
    const matches = suffixIndex[normCode];
    if (matches && matches.length === 1) return matches[0];
  }
  return normCode;
}

// ======================== FOTOS ========================
export function parsePhotoFilename(filename, hasHighPage9) {
  const ext = extensao(filename);
  if (!EXT_IMAGEM.has(ext)) return null;
  const base = filename.slice(0, filename.length - ext.length).trim();

  // GOLD_150.webp, GOLD_T27.webp, GOLD_PT684.webp, GOLD_GJ1.webp, DOVALE_45.webp
  const mNoLand = base.match(/^(GOLD|DOVALE)[_\s-]+([A-Z0-9]+)$/i);
  if (mNoLand) {
    const prefix = mNoLand[1].toUpperCase();
    const rawCode = mNoLand[2].toUpperCase();
    const code = /^(T|PT|GJ)?\d+$/.test(rawCode) ? rawCode.replace(/^([A-Z]*)0+(?=\d)/, '$1') : rawCode;
    const numeric = (code.match(/^(?:T|PT|GJ)?(\d+)$/) || [])[1];
    return {
      id: `${prefix}-${code}`, landDisplay: '', noLandMaker: prefix === 'GOLD' ? 'gold' : 'dovale',
      makerCode: numeric || code, gorjeNumbering: /^GJ\d+$/.test(code), categoria: 'Geral', nameFromFile: '', filename, priority: 4
    };
  }

  const mTz = base.match(/^(?:LAND[_\s-]+)?TZ[_\s-]*(\d+)(?:[_\s-]+custom)?$/i);
  if (mTz) {
    const norm = normalizeCode(mTz[1]);
    return { id: `TZ-${norm}`, landDisplay: norm, categoria: 'Tetra Zamac', nameFromFile: '', filename, priority: 4 };
  }

  const mCustom = base.match(/^LAND[_\s-]+(\d+(?:[_\s-]?[A-Za-z]{1,2})?)[_\s-]+custom$/i);
  if (mCustom) {
    const norm = normalizeCode(mCustom[1].replace(/[_\s-]+/g, ''));
    return { id: norm, landDisplay: norm, categoria: norm.endsWith('Z') ? 'Tetra Zamac' : 'Geral', nameFromFile: '', filename, priority: 4 };
  }

  const mLand = base.match(/^LAND[_\s-]+(\d+(?:[_\s-]?[A-Za-z]{1,2})?)(?:[_\s-]+p(\d+))?$/i);
  if (mLand) {
    const norm = normalizeCode(mLand[1].replace(/[_\s-]+/g, '').toUpperCase());
    const page = mLand[2] ? parseInt(mLand[2], 10) : null;
    const numVal = /^\d+$/.test(norm) ? parseInt(norm, 10) : -1;

    if ((page === 82 || page === 83) && numVal >= 4 && numVal <= 13) {
      return { id: `TZ-${norm}`, landDisplay: norm, categoria: 'Tetra Zamac', nameFromFile: '', filename, priority: 3 };
    }
    if (norm === '9') {
      if (page === null && hasHighPage9) {
        return { id: 'TZ-9', landDisplay: '9', categoria: 'Tetra Zamac', nameFromFile: '', filename, priority: 2 };
      }
      if (page !== null && page >= 95) {
        return { id: '9', landDisplay: '9', categoria: 'Geral', nameFromFile: '', filename, priority: 3 };
      }
    }
    return { id: norm, landDisplay: norm, categoria: norm.endsWith('Z') ? 'Tetra Zamac' : 'Geral', nameFromFile: '', filename, priority: page === null ? 2 : 1 };
  }

  const mGen = base.match(/^(?:(?:land|landi|chave|foto|img|cod|ref)[\s._-]*)?(\d+(?:[A-Za-z]{1,2}|\s+[Zz])?)(?=$|[\s._\-–—])(?:[\s._\-–—]+(.*))?$/i);
  if (!mGen) return null;

  const rawCodeToken = mGen[1].trim();
  let nameFromFile = mGen[2] ? mGen[2].replace(/^[-–—_\s]+/, '').trim() : '';
  if (/^p\d+$/i.test(nameFromFile)) nameFromFile = '';
  const norm = normalizeCode(rawCodeToken);
  const isThreeDigitZamac = /^\d{3}$/.test(rawCodeToken) && parseInt(norm, 10) >= 4 && parseInt(norm, 10) <= 13;
  return {
    id: isThreeDigitZamac ? `TZ-${norm}` : norm, landDisplay: norm,
    categoria: isThreeDigitZamac || norm.endsWith('Z') ? 'Tetra Zamac' : 'Geral', nameFromFile, filename, priority: 2
  };
}

/**
 * Liga cada arquivo de foto à sua chave.
 * @param {{rel: string, url: string}[]} arquivos
 * @param {object} chaves
 */
export function ligarFotos(arquivos, chaves) {
  const photosMap = {};
  const prioridade = {};
  const naoReconhecidas = [];
  const lista = arquivos.filter((a) => ehImagem(a.rel))
    .map((a) => ({ ...a, nome: nomeBase(a.rel) }))
    .sort((a, b) => (a.rel.toUpperCase() < b.rel.toUpperCase() ? -1 : a.rel.toUpperCase() > b.rel.toUpperCase() ? 1 : 0));
  const porRel = new Map(lista.map((a) => [a.rel, a]));
  const hasHighPage9 = lista.some((a) => /^land[_\s-]+0*9[_\s-]+p(?:9[5-9]|1\d\d)\./i.test(a.nome));
  const suffixIndex = buildSuffixIndex(chaves);

  for (const item of lista) {
    const p = parsePhotoFilename(item.nome, hasHighPage9);
    if (!p || !p.id) { if (naoReconhecidas.length < 8) naoReconhecidas.push(item.nome); continue; }
    const id = (p.categoria === 'Tetra Zamac' || isNoLandId(p.id)) ? p.id : resolveTargetIdFast(chaves, suffixIndex, p.id);
    if (p.priority < (prioridade[id] || 0)) continue;
    prioridade[id] = p.priority;
    photosMap[id] = {
      url: item.url, filename: item.nome, landDisplay: p.landDisplay, categoria: p.categoria, nameFromFile: p.nameFromFile,
      noLandMaker: p.noLandMaker || '', makerCode: p.makerCode || '', gorjeNumbering: Boolean(p.gorjeNumbering)
    };
  }

  for (const rec of Object.values(chaves)) {
    const a = rec && rec.fotoCustom && porRel.get(rec.fotoCustom);
    if (a) photosMap[rec.id] = { url: a.url, filename: rec.fotoCustom, landDisplay: rec.land, categoria: rec.categoria, nameFromFile: '' };
  }

  return {
    photosMap,
    report: {
      dir: 'celular', dirExists: true, totalImagesFound: lista.length, matchedCount: Object.keys(photosMap).length,
      unmatchedFiles: naoReconhecidas, archivesFound: [], truncated: false
    }
  };
}

function splitCodes(v) {
  return String(v || '').split(/[\/;,]/).map((x) => normalizeCode(x)).filter(Boolean);
}

function findKeyWithMakerCode(chaves, maker, code) {
  const c = normalizeCode(code);
  if (!c) return null;
  return Object.values(chaves).find((k) => splitCodes(k[maker]).includes(c)) || null;
}

/** Cria as chaves que só existem como foto. Devolve quantas criou. */
export function criarChavesDasFotos(chaves, photosMap, report, somenteArquivos = null, apagadas = {}) {
  let novas = 0;
  for (const [id, p] of Object.entries(photosMap)) {
    if (!chaves[id]) {
      if (somenteArquivos && !somenteArquivos.has(p.filename)) continue;
      if (!somenteArquivos && apagadas[id]) { delete photosMap[id]; continue; } // apagada pela pessoa: a foto não traz de volta
      const rec = createEmptyRecord(id, p.landDisplay, p.categoria);
      if (p.noLandMaker) {
        const dono = p.gorjeNumbering ? null : findKeyWithMakerCode(chaves, p.noLandMaker, p.makerCode);
        if (dono) {
          delete photosMap[id];
          if (report) {
            report.duplicatePhotos = report.duplicatePhotos || [];
            if (report.duplicatePhotos.length < 30) report.duplicatePhotos.push(`${p.filename} → já é a chave ${dono.id}`);
          }
          continue;
        }
        rec[p.noLandMaker] = p.makerCode;
        rec.nome = `${p.noLandMaker === 'gold' ? 'Gold' : 'Dovale'} ${p.makerCode} (sem Land)`;
      } else {
        rec.nome = p.nameFromFile || (p.categoria === 'Tetra Zamac' ? `Tetra Zamac ${p.landDisplay}` : `Chave Land ${p.landDisplay}`);
      }
      chaves[id] = rec;
      novas++;
    } else if ((!chaves[id].nome || chaves[id].nome.startsWith('Chave Land ')) && p.nameFromFile) {
      chaves[id].nome = p.nameFromFile;
    }
  }
  if (report) report.matchedCount = Object.keys(photosMap).length;
  return novas;
}

// ======================== PLANILHAS ========================
function mapSpreadsheetRow(row) {
  const m = {};
  for (const [k, v] of Object.entries(row)) {
    const nk = normCol(k);
    const val = cleanVal(v);
    if (!val) continue;
    if (nk === 'id') m.id = val.toUpperCase();
    else if (['land', 'landi', 'ref', 'codigo', 'codigoland', 'codland', 'numero'].includes(nk)) m.land = val;
    else if (['nome', 'descricao', 'modelo', 'chave'].includes(nk)) m.nome = val;
    else if (['categoria', 'tipo'].includes(nk)) m.categoria = val;
    else if (['marca', 'marcafechadura', 'marcadafechadura', 'fabricantefechadura', 'fabricantedafechadura', 'marcaveiculo'].includes(nk)) m.marca = val;
    else if (['gold', 'codgold'].includes(nk)) m.gold = val;
    else if (['jas', 'jazz', 'codjas'].includes(nk)) m.jas = val;
    else if (['dovale', 'coddovale', 'dovalle'].includes(nk)) m.dovale = val;
    else if (['jma', 'codjma'].includes(nk)) m.jma = val;
    else if (['silca', 'codsilca'].includes(nk)) m.silca = val;
    else if (['preco', 'valor', 'precovenda', 'precodevenda'].includes(nk)) m.preco = Catalogo.normalizarPreco(val);
    else if (['local', 'localizacao', 'gancho', 'lugar'].includes(nk)) m.local = val;
    else if (['estoque', 'qtd', 'quantidade'].includes(nk)) m.estoque = Math.max(0, parseInt(val, 10) || 0);
    else if (['acao', 'acoes'].includes(nk)) m.acao = val.toUpperCase();
    else if (['substituicoes', 'substitutas', 'substituicao'].includes(nk)) m.substituicoes = val;
  }
  return m;
}

function parseSubstituicoes(raw) {
  if (!raw) return [];
  return String(raw).split(/;/).map((part) => {
    const m = part.trim().match(/^([^\s(]+)\s*(?:\((.*)\))?\s*$/);
    if (!m) return null;
    const id = normalizeCode(m[1]);
    return id ? { id, nota: (m[2] || '').trim() } : null;
  }).filter(Boolean);
}

function mergeSubstituicoes(atual, novas) {
  const lista = Array.isArray(atual) ? [...atual] : [];
  let add = 0;
  for (const s of novas) if (!lista.some((x) => x.id === s.id)) { lista.push(s); add++; }
  return { lista, add };
}

function defaultNomeFor(id, landNorm, mapped) {
  if (landNorm) return `Chave Land ${landNorm}`;
  if (String(id).startsWith('GOLD-')) return `Gold ${mapped.gold || id.slice(5)} (sem Land)`;
  if (String(id).startsWith('DOVALE-')) return `Dovale ${mapped.dovale || id.slice(7)} (sem Land)`;
  return `Chave ${id}`;
}

/** Importa a planilha (Uint8Array) para dentro de "chaves". Mesmas regras do PC. */
export function importarPlanilha(dados, chaves) {
  const workbook = XLSX.read(dados, { type: 'array' });
  const r = { importados: 0, atualizados: 0, mesclados: 0, ignorados: 0, substAdd: 0, naoEncontrados: [], abasLidas: [] };

  for (const sheetName of workbook.SheetNames) {
    const normSheet = normCol(sheetName);
    if (normSheet === 'prontas') continue;
    if (/^(conferir|relatorio|resumo|divergencias|avisos|leiame)/.test(normSheet)) continue;

    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });
    if (!rows.length) continue;
    const isTetraZamacSheet = normSheet.includes('tetrazamac') || normSheet.includes('zamac');
    const mappedRows = rows.map(mapSpreadsheetRow).filter((m) => normalizeCode(m.land) || m.id);
    if (!mappedRows.length) continue;

    r.abasLidas.push(sheetName);
    const sheetLandSet = new Set(mappedRows.map((m) => normalizeCode(m.land)).filter(Boolean));
    const suffixIndex = buildSuffixIndex(chaves);

    for (const mapped of mappedRows) {
      const landNorm = normalizeCode(mapped.land);
      let targetId;
      const categoria = mapped.categoria || (isTetraZamacSheet ? 'Tetra Zamac' : 'Geral');

      if (mapped.id) {
        targetId = mapped.id;
        if (!chaves[targetId] && landNorm && !isNoLandId(targetId)) {
          const alt = resolveTargetIdFast(chaves, suffixIndex, landNorm);
          if (chaves[alt]) targetId = alt;
        }
      } else if (isTetraZamacSheet) {
        targetId = /^\d+$/.test(landNorm) ? `TZ-${landNorm}` : landNorm;
      } else {
        const isConversionOnly = !mapped.nome && (mapped.gold || mapped.jas || mapped.dovale || mapped.jma || mapped.silca);
        targetId = isConversionOnly ? resolveTargetIdFast(chaves, suffixIndex, landNorm) : landNorm;
      }

      if (mapped.acao === 'ATUALIZAR' && !chaves[targetId]) {
        r.ignorados++;
        if (r.naoEncontrados.length < 50) r.naoEncontrados.push(targetId);
        continue;
      }

      if (!isTetraZamacSheet && !isNoLandId(targetId) && landNorm && !chaves[targetId]) {
        const suffixMatch = targetId.match(/^(\d+)[A-Z]+$/);
        if (suffixMatch) {
          const baseNum = suffixMatch[1];
          const orphan = chaves[baseNum];
          if (orphan && !sheetLandSet.has(baseNum) && (!orphan.nome || orphan.nome === `Chave Land ${baseNum}`)) {
            chaves[targetId] = { ...orphan, id: targetId, land: landNorm, categoria, nome: mapped.nome || orphan.nome };
            delete chaves[baseNum];
            r.mesclados++;
          }
        }
      }

      const novasSubs = parseSubstituicoes(mapped.substituicoes);
      if (!chaves[targetId]) {
        const rec = createEmptyRecord(targetId, landNorm, categoria);
        rec.nome = mapped.nome || defaultNomeFor(targetId, landNorm, mapped);
        ['marca', 'gold', 'jas', 'dovale', 'jma', 'silca', 'preco', 'local'].forEach((k) => { rec[k] = mapped[k] || ''; });
        rec.estoque = mapped.estoque || 0;
        rec.substituicoes = novasSubs;
        r.substAdd += novasSubs.length;
        chaves[targetId] = rec;
        r.importados++;
      } else {
        const cur = chaves[targetId];
        ['nome', 'marca', 'categoria', 'gold', 'jas', 'dovale', 'jma', 'silca', 'preco', 'local'].forEach((k) => { if (mapped[k]) cur[k] = mapped[k]; });
        if (mapped.estoque !== undefined) cur.estoque = mapped.estoque;
        if (novasSubs.length) {
          const m = mergeSubstituicoes(cur.substituicoes, novasSubs);
          cur.substituicoes = m.lista;
          r.substAdd += m.add;
        }
        r.atualizados++;
      }
    }
  }
  r.total = Object.keys(chaves).length;
  return r;
}

/** Planilha das 6 empresas, igual à do PC. Devolve { base64, count }. */
export function exportarPlanilha(chaves) {
  const lista = Object.values(chaves)
    .sort((a, b) => {
      if (a.categoria !== b.categoria) return String(a.categoria).localeCompare(String(b.categoria));
      const na = parseInt(a.land, 10) || 999999;
      const nb = parseInt(b.land, 10) || 999999;
      return na !== nb ? na - nb : String(a.land).localeCompare(String(b.land)) || a.id.localeCompare(b.id);
    })
    .map((c) => ({
      ID: c.id, Land: c.land, Categoria: c.categoria, Nome: c.nome, Marca: c.marca || '', Gold: c.gold, JAS: c.jas,
      Dovale: c.dovale, JMA: c.jma, Silca: c.silca, Preco: c.preco ? Number(c.preco) : '', Local: c.local || '', Estoque: c.estoque,
      Foto_Padrao: c.fotoCustom || getSafePhotoFilename(c.id, '.webp'),
      Substituicoes: (c.substituicoes || []).map((s) => `${s.id}${s.nota ? ` (${s.nota})` : ''}`).join('; ')
    }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lista), 'Conversao_6_Empresas');
  return { base64: XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }), count: lista.length };
}

// ======================== CADASTRO ========================
/** Monta o registro de uma chave (nova ou editada). Lança erro com a mesma mensagem do PC. */
export function montarChave(keyObj, chaves) {
  const landNorm = normalizeCode(keyObj.land);
  const goldNorm = normalizeCode(keyObj.gold);
  const dovaleNorm = normalizeCode(keyObj.dovale);
  const categoria = String(keyObj.categoria || 'Geral').trim();
  let id = keyObj.id ? String(keyObj.id).trim().toUpperCase() : '';
  if (!id) {
    if (landNorm) id = (categoria === 'Tetra Zamac' && /^\d+$/.test(landNorm)) ? `TZ-${landNorm}` : landNorm;
    else if (goldNorm) id = `GOLD-${goldNorm}`;
    else if (dovaleNorm) id = `DOVALE-${dovaleNorm}`;
  }
  if (!id) throw new Error('Informe o código Land (ou o código Gold / Dovale para chave sem Land).');
  if (!/^[\p{L}\p{N}][\p{L}\p{N}\-./+]*$/u.test(id) || id.length > 60) throw new Error(`O código "${id}" tem um símbolo que não pode ser usado. Use só letras, números, ponto, barra e traço.`);
  if (!landNorm && !isNoLandId(id)) throw new Error('Código Land inválido.');
  if (keyObj.isNew && chaves[id]) {
    throw new Error(`Conflito: já existe a chave "${id}" (${chaves[id].nome || 'sem nome'}) cadastrada nessa categoria.`);
  }
  const existing = chaves[id] || {};
  const veio = (campo) => (keyObj[campo] !== undefined ? keyObj[campo] : existing[campo]); // o que a tela não mandou continua como estava
  return {
    ...createEmptyRecord(id, landNorm, categoria), ...existing,
    id, land: landNorm, categoria,
    nome: String(veio('nome') || '').trim(),
    marca: String(veio('marca') || '').trim(),
    gold: cleanVal(veio('gold')), jas: cleanVal(veio('jas')), dovale: cleanVal(veio('dovale')), jma: cleanVal(veio('jma')), silca: cleanVal(veio('silca')),
    preco: Catalogo.normalizarPreco(veio('preco')), local: String(veio('local') || '').trim(),
    estoque: Math.max(0, parseInt(veio('estoque'), 10) || 0),
    fotoCustom: existing.fotoCustom || '',
    substituicoes: Array.isArray(veio('substituicoes')) ? veio('substituicoes') : []
  };
}
