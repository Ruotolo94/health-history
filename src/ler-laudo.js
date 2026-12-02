// Lê os valores de um laudo em PDF, no próprio aparelho (nada sai dele).
// Só funciona com PDF que tem texto (o laboratório gerou o arquivo). Foto ou PDF escaneado não tem texto.
// O resultado é só uma sugestão: a pessoa confere e marca o que quer gravar.
import { lerNumero } from './logica.js';

const UNIDADES_SEM_BARRA = new Set(['%', 'fl', 'pg', 'mmhg', 'ui', 'u', 'kg', 'cm', 'mm', 'bpm', 'seg', 's', 'mg', 'g', 'ml', 'meq', 'mui']);
const PULAR = ['página', 'pagina', 'paciente', 'data', 'coleta', 'nascimento', 'telefone', 'fone', 'cpf', 'rg', 'crm', 'idade', 'método', 'metodo',
  'material', 'laboratório', 'laboratorio', 'liberado', 'emissão', 'emissao', 'pedido', 'convênio', 'convenio', 'médico', 'medico', 'sexo',
  'valor de referência', 'valores de referência', 'referência', 'resultado', 'protocolo', 'atendimento', 'cadastro'];

const numero = (t) => lerNumero(String(t).replace(/[:;]$/, ''), 'pt');
const casasDe = (t) => (String(t).split(',')[1]?.replace(/\D/g, '').length ?? 0);

function ehUnidade(t) {
  const x = t.toLowerCase();
  if (numero(t) !== null || !/[a-z%µμ/³]/i.test(t)) return false;
  return x.includes('/') || UNIDADES_SEM_BARRA.has(x);
}

function nomeBonito(nome) {
  const limpo = nome.replace(/[.:\s]+$/, '').replace(/\s+/g, ' ').trim();
  return limpo === limpo.toUpperCase() ? limpo.charAt(0) + limpo.slice(1).toLowerCase() : limpo;
}

function faixa(resto) {
  const n = String.raw`(\d[\d.,]*)`;
  let m = resto.match(new RegExp(`${n}\\s*(?:a|à|-|–|até)\\s*${n}`, 'i'));
  if (m) return { ref_min: lerNumero(m[1], 'pt'), ref_max: lerNumero(m[2], 'pt') };
  m = resto.match(new RegExp(`(?:inferior a|menor que|abaixo de|até|<=?|≤)\\s*${n}`, 'i'));
  if (m) return { ref_min: null, ref_max: lerNumero(m[1], 'pt') };
  m = resto.match(new RegExp(`(?:superior a|maior que|acima de|>=?|≥)\\s*${n}`, 'i'));
  if (m) return { ref_min: lerNumero(m[1], 'pt'), ref_max: null };
  return { ref_min: null, ref_max: null };
}

// Uma linha -> { nome, valor, casas, unidade, ref_min, ref_max } ou null.
function lerLinha(linha) {
  const tokens = linha.trim().split(/\s+/);
  const i = tokens.findIndex((t, k) => k > 0 && numero(t.replace(/^[<>]/, '')) !== null);
  if (i < 1) return null;
  const nome = nomeBonito(tokens.slice(0, i).join(' ').replace(/\.{2,}/g, ' '));
  const baixo = nome.toLowerCase();
  if (!/^[a-zà-ÿ]/i.test(nome) || nome.length > 60 || PULAR.some((p) => baixo.startsWith(p) || baixo.includes(` ${p}`))) return null;
  const bruto = tokens[i].replace(/^[<>]/, '').replace(/[:;]$/, '');
  const unidade = tokens[i + 1] && ehUnidade(tokens[i + 1]) ? tokens[i + 1] : null;
  const resto = tokens.slice(unidade ? i + 2 : i + 1).join(' ');
  const ref = faixa(resto);
  if (!unidade && ref.ref_min === null && ref.ref_max === null) return null;
  return { nome, valor: numero(bruto), casas: Math.min(casasDe(bruto), 4), unidade, ...ref };
}

export function acharValores(linhas) {
  return linhas.map(lerLinha).filter(Boolean);
}

// Pedaços de texto do PDF ({ str, x, y }) -> linhas, de cima para baixo, da esquerda para a direita.
export function juntarLinhas(itens, tolerancia = 2) {
  const grupos = [];
  for (const it of [...itens].filter((x) => x.str.trim()).sort((a, b) => b.y - a.y)) {
    const g = grupos.find((x) => Math.abs(x.y - it.y) <= tolerancia);
    if (g) g.itens.push(it); else grupos.push({ y: it.y, itens: [it] });
  }
  return grupos.map((g) => g.itens.sort((a, b) => a.x - b.x).map((x) => x.str.trim()).join(' ').replace(/\s+/g, ' ').trim());
}

// Bytes do PDF -> linhas de texto. A biblioteca de PDF só é carregada quando alguém usa a leitura.
export async function linhasDoPdf(bytes) {
  const pdfjs = await import('pdfjs-dist');
  const { default: worker } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const tarefa = pdfjs.getDocument({ data: bytes, isEvalSupported: false });
  try {
    const doc = await tarefa.promise;
    const linhas = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const pagina = await doc.getPage(n);
      const { items } = await pagina.getTextContent();
      linhas.push(...juntarLinhas(items.filter((it) => 'str' in it).map((it) => ({ str: it.str, x: it.transform[4], y: it.transform[5] }))));
    }
    return linhas;
  } finally {
    await tarefa.destroy();
  }
}
