// Regras do painel. Só compara números com a faixa do laudo; não interpreta.
import { idiomaAtual, localeAtual } from './i18n.js';

export const TEXTO_SITUACAO = {
  dentro: 'Dentro da referência',
  acima: 'Acima da referência',
  abaixo: 'Abaixo da referência',
  sem_ref: 'Sem faixa de referência',
};

const tem = (x) => x !== null && x !== undefined;

export function situacao(itens) {
  if (!itens.some((i) => tem(i.ref_min) || tem(i.ref_max))) return 'sem_ref';
  if (itens.some((i) => tem(i.ref_max) && i.valor > i.ref_max)) return 'acima';
  if (itens.some((i) => tem(i.ref_min) && i.valor < i.ref_min)) return 'abaixo';
  return 'dentro';
}

export const formatar = (v, casas = 0) =>
  v.toLocaleString(localeAtual(), { minimumFractionDigits: casas, maximumFractionDigits: casas });

// Limite da faixa de referência: usa as casas do resultado ou as do próprio limite, o que for maior
// (resultado 100 com faixa 0,7 a 1,3 mostra "0,7 a 1,3", e não "1 a 1").
export function formatarRef(v, casas = 0) {
  const n = Number(v);
  const proprias = Math.min((String(n).split('.')[1] ?? '').length, 4);
  return formatar(n, Math.max(casas, proprias));
}

export function variacao(atual, anterior, casas = 0) {
  if (!anterior) return 'primeira medição';
  return atual
    .map((v, i) => {
      const d = Number((v - anterior[i]).toFixed(casas));
      return (d > 0 ? '+' : '') + formatar(d === 0 ? 0 : d, casas);
    })
    .join(' / ');
}

// Texto digitado -> número. Português: 1,37 e 6.500 (milhar). Inglês: 1.37 e 6,500 (milhar).
export function lerNumero(texto, idioma = idiomaAtual()) {
  const t = String(texto ?? '').trim();
  if (!t) return null;
  let s = t;
  if (idioma === 'en') s = s.replace(/,/g, '');
  else if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // "252.000" é milhar no Brasil
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

export function escala(valores) {
  let a = Math.min(...valores);
  let b = Math.max(...valores);
  const folga = (b - a || Math.abs(a) || 1) * 0.12;
  a -= folga;
  b += folga;
  const bruto = (b - a) / 4;
  const mag = 10 ** Math.floor(Math.log10(bruto));
  const n = bruto / mag;
  const passo = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
  return { a: Math.floor(a / passo) * passo, b: Math.ceil(b / passo) * passo, passo };
}

// medicoes: [{exame_id, data, nome, serie, valor, unidade, ref_min, ref_max, casas}]
export function agrupar(medicoes) {
  const grupos = new Map();
  for (const m of medicoes) {
    const chave = `${m.nome}|${m.unidade}`;
    if (!grupos.has(chave)) {
      grupos.set(chave, { chave, nome: m.nome, unidade: m.unidade, casas: m.casas ?? 0, series: [], porExame: new Map() });
    }
    const g = grupos.get(chave);
    const serie = m.serie ?? null;
    if (!g.series.includes(serie)) g.series.push(serie);
    if (!g.porExame.has(m.exame_id)) g.porExame.set(m.exame_id, { data: m.data, exame_id: m.exame_id, itens: new Map() });
    g.porExame.get(m.exame_id).itens.set(serie, m);
  }
  return [...grupos.values()].map((g) => {
    const pontos = [...g.porExame.values()]
      .filter((p) => g.series.every((s) => p.itens.has(s)))
      .sort((x, y) => x.data.localeCompare(y.data))
      .map((p) => {
        const itens = g.series.map((s) => p.itens.get(s));
        return {
          data: p.data,
          exame_id: p.exame_id,
          valores: itens.map((i) => Number(i.valor)),
          refs: itens.map((i) => ({ ref_min: i.ref_min, ref_max: i.ref_max })),
        };
      });
    return { chave: g.chave, nome: g.nome, unidade: g.unidade, casas: g.casas, series: g.series, pontos };
  });
}
