import { t } from '../i18n.js';
// Resumo para o médico: uma página limpa, feita para imprimir ou salvar como PDF pelo próprio aparelho.
import { supabase } from '../supabase.js';
import { carregarTudo, montarPainel } from '../dados.js';
import { resumoPaciente } from '../paciente-regras.js';
import { situacao, formatar, formatarRef, TEXTO_SITUACAO } from '../logica.js';
import { el, botao, dataBR } from '../ui.js';

function tabela(cabecalho, linhas, classe = '') {
  const t = el('table', classe), th = el('thead'), hr = el('tr');
  for (const h of cabecalho) { const x = el('th', null, h); x.scope = 'col'; hr.append(x); }
  th.append(hr);
  const tb = el('tbody');
  for (const l of linhas) { const tr = el('tr'); for (const v of l) tr.append(el('td', null, v ?? '')); tb.append(tr); }
  t.append(th, tb);
  return t;
}

function secao(titulo, conteudo, vazio = 'Nenhum informado.') {
  const s = el('section', 'imp-secao');
  s.append(el('h2', null, titulo));
  const vazioMesmo = Array.isArray(conteudo) ? !conteudo.length : !conteudo;
  if (vazioMesmo) s.append(el('p', 'sub', vazio));
  else if (Array.isArray(conteudo)) { const ul = el('ul'); for (const c of conteudo) ul.append(el('li', null, c)); s.append(ul); }
  else s.append(conteudo);
  return s;
}

const faixa = (r, casas) => {
  const f = (v) => formatarRef(v, casas);
  if (r.ref_min != null && r.ref_max != null) return t(`${f(r.ref_min)} a ${f(r.ref_max)}`);
  if (r.ref_max != null) return t(`até ${f(r.ref_max)}`);
  if (r.ref_min != null) return t(`a partir de ${f(r.ref_min)}`);
  return '—';
};

export async function telaImpressao(raiz, _estado, agora = new Date()) {
  let p;
  try { p = montarPainel(await carregarTudo(supabase)); }
  catch { raiz.append(el('p', 'aviso', 'Não foi possível carregar. Volte e tente de novo.')); return; }
  const hoje = agora.toISOString().slice(0, 10);

  const barra = el('div', 'nao-imprimir linha');
  barra.append(botao('Imprimir ou salvar PDF', 'btn', () => window.print()),
    botao('Voltar', 'btn leve', () => { location.hash = '#/painel'; }),
    el('p', 'sub', 'Na janela que abrir, escolha "Salvar como PDF" para guardar ou enviar o arquivo.'));

  const nome = p.paciente?.nome ?? 'Paciente';
  const topo = el('header', 'imp-topo');
  topo.append(el('h1', null, `Resumo de saúde · ${nome}`),
    el('p', 'sub', `Gerado em ${dataBR(agora.toISOString())} pelo app Health History. Dados informados pelo próprio paciente; confira os laudos originais.`));
  const dadosPac = resumoPaciente(p.paciente, agora);
  if (dadosPac.length) topo.append(el('p', null, dadosPac.map(([k, v]) => `${t(k)}: ${t(v)}`).join(' · ')));
  if (p.paciente?.observacao) topo.append(el('p', 'aviso', `Aviso: ${p.paciente.observacao}`));

  const ultimos = p.grupos.filter((g) => g.pontos.length).map((g) => {
    const u = g.pontos[g.pontos.length - 1];
    const itens = u.valores.map((valor, i) => ({ valor, ...u.refs[i] }));
    const valores = u.valores.map((v) => formatar(v, g.casas)).join(' / ');
    const serie = g.series.filter(Boolean).length ? ` (${g.series.join(' / ')})` : '';
    return [g.nome + serie, `${valores} ${g.unidade}`, dataBR(u.data), u.refs.map((r) => faixa(r, g.casas)).join(' / '), TEXTO_SITUACAO[situacao(itens)]];
  }).sort((a, b) => a[0].localeCompare(b[0]));

  raiz.append(barra, topo,
    secao('Alergias', p.alergias.map((a) => a.nome + (a.reacao ? ` (${a.reacao})` : '')), 'Nenhuma informada.'),
    secao('Doenças em acompanhamento', p.doencas.filter((d) => d.situacao === 'ativa')
      .map((d) => [d.nome, d.especialidade?.nome].filter(Boolean).join(' · ')), 'Nenhuma informada.'),
    secao('Remédios em uso', p.remedios.filter((r) => !r.fim || r.fim >= hoje)
      .map((r) => [r.nome, r.dose, r.frequencia].filter(Boolean).join(' · '))),
    secao('Últimos resultados', ultimos.length ? tabela(['Medição', 'Último valor', 'Data', 'Referência do laudo', 'Situação'], ultimos) : null, 'Nenhum resultado cadastrado.'),
    secao('Exames', p.exames.length ? tabela(['Data', 'Exame', 'Especialidade', 'Resumo'],
      p.exames.map((e) => [dataBR(e.data), e.local ? `${e.nome} · ${e.local}` : e.nome, e.especialidade, e.resumo]), 'lista-exames') : null),
    secao('Histórico (cirurgias, internações, família)', p.historico.map((h) => [h.data ? dataBR(h.data) : null, h.texto].filter(Boolean).join(' · '))));
  document.title = `Resumo de saúde · ${nome}`;

  if (sessionStorage.getItem('imprimirAgora')) {
    sessionStorage.removeItem('imprimirAgora');
    setTimeout(() => window.print(), 300);
  }
}
