// Idioma da interface: português (Brasil) ou inglês (EUA).
// Os textos do código são em português; em inglês, cada texto da tela é trocado pelo dicionário (i18n-en.js).
// Textos com partes variáveis usam {} no dicionário (ex.: "Achei {} valores...").
// Os dados da pessoa (nomes de exames, remédios...) não são traduzidos de propósito, exceto se forem iguais a um texto da tela.
import EN from './i18n-en.js';

export const IDIOMAS = [['pt', 'Português (Brasil)'], ['en', 'English (US)']];
const CHAVE = 'idioma';
let atual = 'pt';

export const idiomaAtual = () => atual;
export const localeAtual = () => (atual === 'en' ? 'en-US' : 'pt-BR');

// Número guardado -> texto para pôr num campo (1,5 em português, 1.5 em inglês).
export const numCampo = (v) => (v === null || v === undefined || v === '' ? '' : atual === 'en' ? String(v) : String(v).replace('.', ','));

// Idioma escolhido antes; se nunca escolheu, o do aparelho (português se for pt-*, senão inglês).
export function idiomaSalvo() {
  try { const v = localStorage.getItem(CHAVE); if (v === 'pt' || v === 'en') return v; } catch { /* sem armazenamento */ }
  const doAparelho = (globalThis.navigator?.languages?.[0] ?? globalThis.navigator?.language ?? 'pt').toLowerCase();
  return doAparelho.startsWith('pt') ? 'pt' : 'en';
}

export function definirIdioma(idioma) {
  atual = idioma === 'en' ? 'en' : 'pt';
}

export function salvarIdioma(idioma) {
  try { localStorage.setItem(CHAVE, idioma); } catch { /* sem armazenamento */ }
}

const escapar = (s) => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
const PADROES = Object.entries(EN)
  .filter(([pt]) => /\{#?\}/.test(pt))
  // {} pega qualquer texto; {#} só número ou data (1,37 · 6.500 · 01/02/2025), para não mexer em frases comuns.
  .map(([pt, en]) => ({ re: new RegExp('^' + escapar(pt).replace(/\{#\}/g, '([-+]?\\d[\\d.,/]*)').replace(/\{\}/g, '(.+?)') + '$', 's'), en }))
  .sort((a, b) => b.re.source.length - a.re.source.length);

// Textos que já saíram em inglês: não passam de novo pelo dicionário (evita "made a backup" virar "made to backup").
const JA_EM_INGLES = new Set(Object.values(EN));

// Traduz um texto da tela. Em português devolve como está.
export function t(texto, idioma = atual) {
  if (idioma !== 'en' || typeof texto !== 'string') return texto;
  const limpo = texto.trim();
  if (!limpo || JA_EM_INGLES.has(limpo)) return texto;
  let saida = EN[limpo];
  if (saida === undefined) {
    for (const p of PADROES) {
      const m = limpo.match(p.re);
      if (m) { let i = 1; saida = p.en.replace(/\{\}/g, () => t(m[i++], idioma)); break; }
    }
  }
  if (saida === undefined) return texto;
  JA_EM_INGLES.add(saida);
  return texto.replace(limpo, saida);
}

// Traduz a tela inteira e tudo que aparecer depois (mensagens, listas, avisos).
const ATRIBUTOS = ['placeholder', 'title', 'aria-label'];
function traduzirNo(no) {
  if (no.nodeType === Node.TEXT_NODE) {
    const novo = t(no.nodeValue);
    if (novo !== no.nodeValue) no.nodeValue = novo;
    return;
  }
  if (no.nodeType !== Node.ELEMENT_NODE || no.closest?.('[data-sem-traducao]')) return;
  for (const a of ATRIBUTOS) if (no.hasAttribute(a)) { const v = no.getAttribute(a); const n = t(v); if (n !== v) no.setAttribute(a, n); }
  for (const filho of no.childNodes) traduzirNo(filho);
}

export function traduzirTela() {
  if (atual !== 'en') return;
  document.documentElement.lang = 'en';
  traduzirNo(document.documentElement);
  new MutationObserver((mudancas) => {
    for (const m of mudancas) {
      if (m.type === 'characterData') traduzirNo(m.target);
      else if (m.type === 'attributes') traduzirNo(m.target);
      else m.addedNodes.forEach(traduzirNo);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATRIBUTOS });
  const confirmar = window.confirm.bind(window), avisar = window.alert.bind(window);
  window.confirm = (m) => confirmar(t(m));
  window.alert = (m) => avisar(t(m));
}
