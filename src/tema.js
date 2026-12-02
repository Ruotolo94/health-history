// Preferências de visualização, guardadas só neste navegador.
// O primeiro valor de cada lista é o padrão.
export const OPCOES = {
  tema: ['auto', 'claro', 'escuro'],
  tela: ['auto', 'celular', 'computador'],
  letra: ['normal', 'grande', 'maior'],
  ordem: ['alfabetica', 'fora', 'medicoes', 'recentes'],
};

export const temaEfetivo = (esc, prefereEscuro) =>
  (esc === 'claro' || esc === 'escuro' ? esc : prefereEscuro ? 'escuro' : 'claro');

export function escolha(chave) {
  let v = null;
  try { v = localStorage.getItem(chave); } catch { /* sem armazenamento */ }
  return OPCOES[chave].includes(v) ? v : OPCOES[chave][0];
}

const escuroNoAparelho = () => (typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : { matches: false });

export function aplicarPreferencias() {
  const raiz = document.documentElement;
  raiz.dataset.tema = temaEfetivo(escolha('tema'), escuroNoAparelho().matches);
  const tela = escolha('tela');
  raiz.dataset.tela = tela;
  raiz.dataset.letra = escolha('letra');
  const vp = document.querySelector('meta[name=viewport]');
  if (vp) vp.content = tela === 'computador' ? 'width=1200' : 'width=device-width, initial-scale=1';
}

export function salvarEscolha(chave, valor) {
  try { localStorage.setItem(chave, valor); } catch { /* sem armazenamento */ }
  aplicarPreferencias();
}

// No automático, acompanha quando o aparelho troca de claro para escuro.
export function acompanharAparelho() {
  escuroNoAparelho().addEventListener?.('change', aplicarPreferencias);
}
