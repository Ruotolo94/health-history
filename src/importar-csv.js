// Importar exames de uma planilha (CSV). O modelo fica em public/modelo-exames.csv.
// Aceita o arquivo salvo pelo Excel ou Google Planilhas: ";" ou ",", vírgula decimal e datas dd/mm/aaaa.
import { validarMedicao } from './cadastro-regras.js';

// Bytes do arquivo -> texto. O Excel em português salva CSV em Windows-1252; os outros, em UTF-8.
export function textoDoArquivo(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { return new TextDecoder('windows-1252').decode(bytes); }
}

export const CABECALHO = ['data', 'exame', 'medicao', 'serie', 'valor', 'unidade', 'ref_min', 'ref_max'];

// Divide uma linha respeitando campos entre aspas.
function campos(linha, sep) {
  const saida = [];
  let atual = '', aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i];
    if (aspas) {
      if (ch === '"' && linha[i + 1] === '"') { atual += '"'; i++; }
      else if (ch === '"') aspas = false;
      else atual += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === sep) { saida.push(atual); atual = ''; }
    else atual += ch;
  }
  saida.push(atual);
  return saida.map((c) => c.trim());
}

// Cabeçalho do modelo em inglês (mesmas colunas, na mesma ordem).
export const CABECALHO_EN = ['date', 'exam', 'measurement', 'part', 'value', 'unit', 'ref_min', 'ref_max'];

// Data do CSV -> aaaa-mm-dd. Planilha em português: dd/mm/aaaa. Em inglês: mm/dd/aaaa. aaaa-mm-dd vale nas duas.
function lerData(texto, idioma) {
  const t = String(texto ?? '').trim();
  let a, m, d;
  let x = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (x) [, a, m, d] = x;
  else if ((x = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) [, d, m, a] = idioma === 'en' ? [x[0], x[2], x[1], x[3]] : x;
  else return null;
  const dt = new Date(Date.UTC(+a, +m - 1, +d));
  if (dt.getUTCFullYear() !== +a || dt.getUTCMonth() !== +m - 1 || dt.getUTCDate() !== +d) return null;
  return dt.toISOString().slice(0, 10);
}

export function lerCsv(texto) {
  const brutas = String(texto ?? '').replace(/^﻿/, '').split(/\r?\n/);
  const cab = brutas[0] ?? '';
  const sep = cab.includes(';') ? ';' : ',';
  const cabecalho = campos(cab, sep).map((c) => c.toLowerCase()).join();
  // O idioma da planilha (pelo cabeçalho) decide como ler números e datas, não o idioma do app.
  const idioma = cabecalho === CABECALHO_EN.join() ? 'en' : 'pt';
  if (cabecalho !== CABECALHO.join() && idioma !== 'en') {
    return { linhas: [], erros: [{ linha: 1, motivo: `O cabeçalho precisa ser: ${CABECALHO.join(';')}` }] };
  }
  const linhas = [], erros = [];
  brutas.slice(1).forEach((bruta, i) => {
    const numero = i + 2;
    if (!bruta.replace(new RegExp(`[${sep}\\s]`, 'g'), '')) return;
    const c = Object.fromEntries(CABECALHO.map((k, j) => [k, campos(bruta, sep)[j] ?? '']));
    const data = lerData(c.data, idioma);
    if (!data) { erros.push({ linha: numero, motivo: 'Data inválida (use dd/mm/aaaa)' }); return; }
    if (!c.exame) { erros.push({ linha: numero, motivo: 'Informe o nome do exame' }); return; }
    const v = validarMedicao({ nome: c.medicao, serie: c.serie, valor: c.valor, unidade: c.unidade, ref_min: c.ref_min, ref_max: c.ref_max }, idioma);
    if (v.erro) { erros.push({ linha: numero, motivo: v.erro }); return; }
    linhas.push({ data, exame: c.exame, ...v });
  });
  return { linhas, erros };
}

const igual = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

// O que será gravado: exames novos (agrupados por data + nome) e medições que ainda não existem.
export function planoDeImportacao(linhas, atuais) {
  const exames_novos = [];
  const medicoes_novas = [];
  let repetidas = 0;
  for (const l of linhas) {
    let exame = atuais.exames.find((e) => e.data === l.data && igual(e.nome, l.exame));
    let ref;
    if (exame) ref = { exame_id: exame.id };
    else {
      let novo = exames_novos.find((e) => e.data === l.data && igual(e.nome, l.exame));
      if (!novo) { novo = { chave: exames_novos.length, data: l.data, nome: l.exame }; exames_novos.push(novo); }
      ref = { exame_novo: novo.chave };
    }
    const { data, exame: _, ...medicao } = l;
    const ja = ref.exame_id && atuais.medicoes.some((m) => m.exame_id === ref.exame_id && igual(m.nome, medicao.nome)
      && igual(m.serie, medicao.serie) && Number(m.valor) === medicao.valor);
    if (ja) { repetidas += 1; continue; }
    medicoes_novas.push({ ...ref, ...medicao });
  }
  return { exames_novos, medicoes_novas, repetidas };
}

export async function aplicarImportacao(cliente, plano) {
  const ids = {};
  for (const e of plano.exames_novos) {
    const { data, error } = await cliente.from('exames').insert({ data: e.data, nome: e.nome }).select('id').single();
    if (error) throw new Error(`Não foi possível criar o exame ${e.nome}: ${error.message}`);
    ids[e.chave] = data.id;
  }
  const linhas = plano.medicoes_novas.map(({ exame_novo, exame_id, ...m }) => ({ ...m, exame_id: exame_id ?? ids[exame_novo] }));
  if (linhas.length) {
    const { error } = await cliente.from('medicoes').insert(linhas);
    if (error) throw new Error(`Não foi possível gravar os valores: ${error.message}`);
  }
}
