// Busca simples: sem diferença de acento ou maiúscula; todas as palavras digitadas precisam aparecer
// em algum dos textos (nome do exame, resumo, especialidade, nomes dos valores).
const limpar = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function combina(textos, busca) {
  const palavras = limpar(busca).split(/\s+/).filter(Boolean);
  if (!palavras.length) return true;
  const tudo = textos.map(limpar).join(' ');
  return palavras.every((p) => tudo.includes(p));
}
