import { lerNumero } from './logica.js';
import { idiomaAtual } from './i18n.js';

// idioma: como ler os números (português: 1,37; inglês: 1.37). Por padrão, o idioma do app.
export function validarMedicao(f, idioma = idiomaAtual()) {
  const nome = String(f.nome ?? '').trim();
  const unidade = String(f.unidade ?? '').trim();
  if (!nome) return { erro: 'Informe o nome da medição' };
  if (!unidade) return { erro: 'Informe a unidade' };
  const valor = lerNumero(f.valor, idioma);
  if (valor === null) return { erro: 'Valor inválido' };
  const ref_min = lerNumero(f.ref_min, idioma);
  const ref_max = lerNumero(f.ref_max, idioma);
  if (String(f.ref_min ?? '').trim() && ref_min === null) return { erro: 'Referência mínima inválida' };
  if (String(f.ref_max ?? '').trim() && ref_max === null) return { erro: 'Referência máxima inválida' };
  if (ref_min !== null && ref_max !== null && ref_min > ref_max) return { erro: 'A referência mínima é maior que a máxima' };
  const bruto = String(f.valor).trim();
  const decimal = idioma === 'en' ? bruto.replace(/,/g, '').split('.')[1] : bruto.split(',')[1];
  const casas = Math.min(decimal ? decimal.length : 0, 4);
  const serie = String(f.serie ?? '').trim() || null;
  return { nome, serie, valor, unidade, ref_min, ref_max, casas };
}

export function sugestoes(medicoes, texto) {
  const t = String(texto ?? '').trim().toLowerCase();
  if (!t) return [];
  const vistos = new Set();
  const saida = [];
  for (const m of medicoes) {
    const k = `${m.nome}|${m.unidade}`;
    if (!vistos.has(k) && m.nome.toLowerCase().includes(t)) {
      vistos.add(k);
      saida.push({ nome: m.nome, unidade: m.unidade });
    }
  }
  return saida;
}

// Liga arquivos de laudo aos exames pela data no começo do nome (AAAA-MM-DD).
// Se houver mais de um exame na data, escolhe o que tem mais palavras em comum com o nome do arquivo.
const palavras = (s) => new Set(String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((p) => p.length >= 4));

export function casarLaudos(exames, nomes) {
  return nomes.map((arquivo) => {
    const m = /^(\d{4}-\d{2}-\d{2})(?!\d)/.exec(arquivo);
    const candidatos = m ? exames.filter((e) => e.data === m[1]) : [];
    if (!candidatos.length) return { arquivo, exame_id: null };
    const pa = palavras(arquivo);
    const pontos = (e) => [...palavras(e.nome)].filter((p) => pa.has(p)).length;
    const melhor = candidatos.reduce((a, b) => (pontos(b) > pontos(a) ? b : a));
    return { arquivo, exame_id: melhor.id };
  });
}

const mesmo = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

// Faixa de referência e unidade já usadas para esta medição (do exame mais recente), para não digitar de novo.
export function ultimaReferencia(medicoes, exames, nome, serie = null) {
  const dataDe = new Map(exames.map((e) => [e.id, e.data]));
  const achadas = medicoes
    .filter((m) => mesmo(m.nome, nome) && mesmo(m.serie, serie) && dataDe.has(m.exame_id))
    .sort((a, b) => dataDe.get(b.exame_id).localeCompare(dataDe.get(a.exame_id)));
  if (!achadas.length) return null;
  const m = achadas[0];
  return { unidade: m.unidade, ref_min: m.ref_min ?? null, ref_max: m.ref_max ?? null, data: dataDe.get(m.exame_id) };
}

// Nomes de exames já usados, sem repetir (ignora maiúsculas e espaços), do mais usado para o menos.
export function nomesDeExames(exames) {
  const conta = new Map();
  for (const e of exames) {
    const k = String(e.nome ?? '').trim().toLowerCase();
    if (!k) continue;
    const atual = conta.get(k) ?? { nome: String(e.nome).trim(), n: 0 };
    atual.n += 1;
    conta.set(k, atual);
  }
  return [...conta.values()].sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome)).map((x) => x.nome);
}
