import { localeAtual } from './i18n.js';
// Regras dos dados do paciente e da ordem dos quadros do resumo (sem tela, fáceis de testar).
import { lerNumero } from './logica.js';
import { situacao } from './logica.js';

export const TIPOS_SANGUE = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const TEXTOS = { nome: 120, emergencia_nome: 120, emergencia_parentesco: 60, emergencia_telefone: 30, convenio: 80, carteirinha: 40, observacao: 500 };

export function idade(nascimento, hoje = new Date()) {
  if (!nascimento) return null;
  const [a, m, d] = nascimento.split('-').map(Number);
  let i = hoje.getFullYear() - a;
  if (hoje.getMonth() + 1 < m || (hoje.getMonth() + 1 === m && hoje.getDate() < d)) i--;
  return i;
}

// Recebe o que veio do formulário (textos) e devolve a linha para gravar, ou { erro }.
export function validarPaciente(f, hoje = new Date()) {
  const p = {};
  for (const [k, max] of Object.entries(TEXTOS)) {
    const v = String(f[k] ?? '').trim();
    if (v.length > max) return { erro: `Texto muito longo em "${k.replace(/_/g, ' ')}" (máximo ${max} letras)` };
    p[k] = v || null;
  }
  if (!p.nome) return { erro: 'Informe o nome do paciente' };
  p.nascimento = String(f.nascimento ?? '').trim() || null;
  if (p.nascimento && (!/^\d{4}-\d{2}-\d{2}$/.test(p.nascimento) || p.nascimento > hoje.toISOString().slice(0, 10)))
    return { erro: 'Data de nascimento inválida' };
  p.sexo = ['masculino', 'feminino'].includes(f.sexo) ? f.sexo : null;
  p.tipo_sanguineo = TIPOS_SANGUE.includes(f.tipo_sanguineo) ? f.tipo_sanguineo : null;
  for (const [k, min, max, nome] of [['altura_cm', 30, 250, 'Altura (em cm)'], ['peso_kg', 1, 400, 'Peso (em kg)']]) {
    const bruto = String(f[k] ?? '').trim();
    const n = bruto ? lerNumero(bruto) : null;
    if (bruto && (n === null || n < min || n > max)) return { erro: `${nome} inválido` };
    p[k] = n;
  }
  return p;
}

// Linhas para mostrar ao médico no topo do resumo. Só o que foi preenchido.
export function resumoPaciente(p, hoje = new Date()) {
  if (!p) return [];
  const anos = idade(p.nascimento, hoje);
  const nasc = p.nascimento ? new Date(p.nascimento + 'T12:00:00').toLocaleDateString(localeAtual(), { day: '2-digit', month: '2-digit', year: 'numeric' }) : null;
  const num = (v) => Number(v).toLocaleString(localeAtual());
  const linhas = [
    ['Idade', anos !== null ? `${anos} anos (nascido em ${nasc})` : null],
    ['Sexo biológico', p.sexo ? p.sexo[0].toUpperCase() + p.sexo.slice(1) : null],
    ['Tipo sanguíneo', p.tipo_sanguineo],
    ['Altura', p.altura_cm ? `${num(p.altura_cm)} cm` : null],
    ['Peso', p.peso_kg ? `${num(p.peso_kg)} kg` : null],
    ['Contato de emergência', [p.emergencia_nome, p.emergencia_parentesco, p.emergencia_telefone].filter(Boolean).join(' · ') || null],
    ['Convênio', [p.convenio, p.carteirinha ? 'carteirinha ' + p.carteirinha : null].filter(Boolean).join(' · ') || null],
  ];
  return linhas.filter(([, v]) => v);
}

export const ORDENS = [
  ['alfabetica', 'Ordem alfabética'],
  ['fora', 'Fora da referência primeiro'],
  ['medicoes', 'Mais medições primeiro'],
  ['recentes', 'Mais recentes primeiro'],
];

const alfa = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' });
const PESO_SIT = { acima: 0, abaixo: 0, dentro: 1, sem_ref: 2 };

// itensDe: (ponto) => itens para situacao(). Devolve uma cópia ordenada.
export function ordenarGrupos(grupos, ordem, itensDe) {
  const g = [...grupos];
  if (ordem === 'fora') return g.sort((a, b) => PESO_SIT[situacao(itensDe(a.pontos.at(-1)))] - PESO_SIT[situacao(itensDe(b.pontos.at(-1)))] || alfa(a, b));
  if (ordem === 'medicoes') return g.sort((a, b) => b.pontos.length - a.pontos.length || alfa(a, b));
  if (ordem === 'recentes') return g.sort((a, b) => b.pontos.at(-1).data.localeCompare(a.pontos.at(-1).data) || alfa(a, b));
  return g.sort(alfa);
}

// Iniciais para o círculo do paciente: primeira e última palavra do nome, sem "da", "de", "dos".
export function iniciais(nome) {
  const p = String(nome ?? '').trim().split(/\s+/).filter((x) => x && !/^(d[aeo]s?|e|jr\.?|j[uú]nior|filho|neto|sobrinho)$/i.test(x) && /^\p{L}/u.test(x));
  if (!p.length) return '?';
  return (p[0][0] + (p.length > 1 ? p.at(-1)[0] : '')).toUpperCase();
}
