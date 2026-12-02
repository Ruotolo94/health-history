import { localeAtual } from './i18n.js';
// Pequenos ajudantes de tela. Texto sempre por textContent (nunca HTML montado com dados).
export function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined && texto !== null) e.textContent = texto;
  return e;
}

export function campo(rotulo, atributos = {}) {
  const l = el('label', null, rotulo);
  const tipo = atributos.tag ?? 'input';
  const i = document.createElement(tipo);
  for (const [k, v] of Object.entries(atributos)) if (k !== 'tag' && v !== undefined) i.setAttribute(k, v);
  l.append(i);
  return l;
}

export function seletor(rotulo, nome, opcoes, valor = '', multiplo = false) {
  const l = el('label', null, rotulo);
  const s = document.createElement('select');
  s.name = nome;
  if (multiplo) s.multiple = true;
  for (const [v, t] of opcoes) {
    const o = el('option', null, t);
    o.value = v;
    if (Array.isArray(valor) ? valor.includes(v) : v === valor) o.selected = true;
    s.append(o);
  }
  l.append(s);
  return l;
}

export function botao(texto, classe = 'btn', aoClicar) {
  const b = el('button', classe, texto);
  b.type = 'button';
  if (aoClicar) b.addEventListener('click', aoClicar);
  return b;
}

export const dataBR = (iso) => (iso ? new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString(localeAtual(), { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
export const dataBRHora = (iso) => (iso ? new Date(iso).toLocaleString(localeAtual(), { dateStyle: 'short', timeStyle: 'short' }) : '');
