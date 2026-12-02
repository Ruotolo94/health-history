import { t } from '../i18n.js';
import { localeAtual } from '../i18n.js';
import { supabase, lerConfig } from '../supabase.js';
import { baixarTudo, precisaLembrete, textoFaltando } from '../backup.js';
import { carregarTudo, montarPainel, abrirLaudo } from '../dados.js';
import { situacao, variacao, escala, formatar, formatarRef, TEXTO_SITUACAO } from '../logica.js';
import { el, botao, dataBR } from '../ui.js';
import { combina } from '../busca.js';
import { resumoPaciente, ordenarGrupos, ORDENS, idade, iniciais } from '../paciente-regras.js';
import { icone } from '../icones.js';
import { urlDaFoto } from '../foto.js';
import { escolha, salvarEscolha } from '../tema.js';

const SIMBOLO = { dentro: ['in-ref', '●'], acima: ['off', '▲'], abaixo: ['off', '▼'], sem_ref: ['sem', '–'] };
const cor = (i) => (i ? 'var(--s2)' : 'var(--s1)');
const sv = (t, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); return e; };
const dia = (iso) => new Date(iso + 'T12:00:00');
const itensDe = (p) => p.valores.map((valor, i) => ({ valor, ...p.refs[i] }));
const txt = (g, vs) => vs.map((v) => formatar(v, g.casas)).join(' / ');
const nomeSerie = (s) => s ?? '';
const tem = (v) => v !== null && v !== undefined;

// Linhas tracejadas nos limites da referência do laudo mais recente (uma por limite existente).
// Bolinha azul em cada medição; a mais recente em preto e um pouco maior.
function pontos(s, ps, i, X, Y, r, rUlt) {
  ps.forEach((x, k) => {
    const ult = k === ps.length - 1;
    s.append(sv('circle', { cx: X(+dia(x.data)), cy: Y(x.valores[i]), r: ult ? rUlt : r, fill: ult ? 'var(--ponto-ultimo)' : 'var(--ponto)', stroke: 'var(--surface)', 'stroke-width': 2 }));
  });
}

function linhasRef(s, refs, Y, x1, x2) {
  for (const r of refs) {
    for (const [lim, classe] of [[r.ref_max, 'ref-max'], [r.ref_min, 'ref-min']]) {
      if (!tem(lim)) continue;
      const y = Y(Number(lim));
      s.append(sv('line', { class: classe, x1, x2, y1: y, y2: y, stroke: `var(--${classe})`, 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }));
    }
  }
}
function valoresComRef(ps) {
  const vs = ps.flatMap((x) => x.valores);
  ps.at(-1).refs.forEach((r) => { if (tem(r.ref_min)) vs.push(Number(r.ref_min)); if (tem(r.ref_max)) vs.push(Number(r.ref_max)); });
  return vs;
}

function estado(itens) {
  const k = situacao(itens);
  const e = el('span', 'st ' + SIMBOLO[k][0]);
  const i = el('i', null, SIMBOLO[k][1]);
  i.setAttribute('aria-hidden', 'true');
  e.append(i, TEXTO_SITUACAO[k]);
  return e;
}

function faixaTexto(g, p) {
  return p.refs.map((r, i) => {
    const s = g.series[i] ? g.series[i] + ': ' : '';
    const a = r.ref_min !== null && r.ref_min !== undefined ? formatarRef(r.ref_min, g.casas) : null;
    const b = r.ref_max !== null && r.ref_max !== undefined ? formatarRef(r.ref_max, g.casas) : null;
    return s + t(a && b ? `${a} a ${b}` : b ? `até ${b}` : a ? `a partir de ${a}` : 'sem faixa');
  }).join('; ');
}

const EMOJI_DADO = { Nascimento: '🎂', Altura: '📏', Peso: '⚖️', 'Contato de emergência': '📞', Convênio: '🏥' };

export async function telaPainel(raiz, sessao = {}) {
  raiz.append(el('p', 'sub', 'Carregando…'));
  let p;
  try {
    p = montarPainel(await carregarTudo(supabase));
  } catch {
    raiz.textContent = '';
    raiz.append(el('p', 'aviso', 'Não foi possível carregar o prontuário. Recarregue a página.'));
    return;
  }
  raiz.textContent = '';

  const vazio = !p.alergias.length && !p.doencas.length && !p.remedios.length && !p.exames.length && !p.historico.length;
  if (vazio) {
    const c = el('div', 'aviso');
    if (sessao.papel === 'dono') {
      c.append(el('h2', null, 'Seu prontuário ainda está vazio'),
        el('p', null, 'Siga estes passos, na ordem. Dá para parar e continuar quando quiser.'));
      const passos = el('ol', 'passos');
      const temDados = p.paciente?.nascimento || p.paciente?.altura_cm || p.paciente?.peso_kg;
      for (const [texto, destino, aba] of [
        [temDados ? 'Seus dados (nome, nascimento, altura, peso): conferir ou completar' : 'Seus dados: nome, nascimento, altura, peso, tipo sanguíneo', '#/configuracoes', null],
        ['Seus médicos e especialidades', '#/cadastro', 'medicos'],
        ['Doenças e diagnósticos', '#/cadastro', 'doencas'],
        ['Remédios que você toma', '#/cadastro', 'remedios'],
        ['Alergias', '#/cadastro', 'alergias'],
        ['Exames: o laudo e os valores (ou importe de uma planilha)', '#/cadastro', 'exames'],
      ]) {
        const a = el('a', null, texto); a.href = destino;
        if (aba) a.addEventListener('click', () => sessionStorage.setItem('abaCadastro', aba));
        const li = el('li'); li.append(a); passos.append(li);
      }
      c.append(passos);
    } else {
      c.append(el('p', null, 'O paciente ainda não cadastrou informações.'));
    }
    raiz.append(c);
    return;
  }

  // Lembrete de cópia de segurança (os dados só existem neste aparelho).
  const ultimo = await lerConfig('ultimo_backup');
  if (precisaLembrete(ultimo)) {
    const aviso = el('div', 'aviso lembrete-backup');
    const dias = ultimo ? Math.floor((Date.now() - new Date(ultimo)) / 86_400_000) : null;
    const msg = el('span', 'sub');
    aviso.append(el('p', null, (dias === null ? 'Você ainda não fez uma cópia de segurança.' : `Sua última cópia de segurança foi há ${dias} dias.`)
      + ' Seus dados existem só neste aparelho: baixe uma cópia e guarde fora dele.'),
    botao('Baixar cópia agora', 'btn', async (ev) => {
      ev.target.disabled = true;
      try { const f = await baixarTudo(supabase); aviso.replaceChildren(el('p', 'ok', 'Cópia baixada. Guarde o arquivo em lugar seguro: ele não tem senha.' + textoFaltando(f))); }
      catch (e) { msg.textContent = e.message; ev.target.disabled = false; }
    }), msg);
    raiz.append(aviso);
  }

  // Barra de ações do resumo
  const acoesTopo = el('div', 'acoes-resumo');
  const pdf = botao('', 'btn leve', () => { sessionStorage.setItem('imprimirAgora', '1'); location.hash = '#/imprimir'; });
  pdf.append(icone('baixar'), el('span', null, 'Gerar PDF para o médico'));
  pdf.title = 'Abre um resumo limpo e a janela de impressão: escolha "Salvar como PDF"';
  acoesTopo.append(pdf);
  raiz.append(acoesTopo);

  // Paciente (dados da aba Configurações)
  if (p.paciente) {
    const pac = p.paciente;
    const c = el('section', 'card paciente');
    c.setAttribute('aria-label', 'Dados do paciente');
    if (pac.observacao) {
      const a = el('p', 'aviso obs'); a.append(icone('alerta'), el('span', null, pac.observacao)); c.append(a);
    }
    const topo = el('div', 'pac-topo');
    const av = el('div', 'avatar', iniciais(pac.nome)); av.setAttribute('aria-hidden', 'true');
    urlDaFoto(pac.foto_path).then((url) => { if (url) { const img = el('img'); img.src = url; img.alt = ''; av.replaceChildren(img); } });
    const quem = el('div');
    quem.append(el('p', 'pac-nome', pac.nome ?? 'Paciente'));
    const chips = el('div', 'chips');
    const anos = idade(pac.nascimento);
    for (const t of [anos !== null ? `${anos} anos` : null, pac.sexo ? (pac.sexo === 'feminino' ? '👩 ' : '👨 ') + pac.sexo[0].toUpperCase() + pac.sexo.slice(1) : null, pac.tipo_sanguineo ? '🩸 Tipo sanguíneo ' + pac.tipo_sanguineo : null]) if (t) chips.append(el('span', 'chip', t));
    quem.append(chips);
    topo.append(av, quem);
    c.append(topo);
    const resto = resumoPaciente(pac).filter(([k]) => !['Idade', 'Sexo biológico', 'Tipo sanguíneo'].includes(k));
    if (pac.nascimento) resto.unshift(['Nascimento', pac.nascimento.split('-').reverse().join('/')]);
    if (resto.length) {
      const dl = el('dl');
      for (const [k, v] of resto) { const d = el('div'); d.append(el('dt', null, (EMOJI_DADO[k] ? EMOJI_DADO[k] + ' ' : '') + t(k)), el('dd', null, v)); dl.append(d); }
      c.append(dl);
    }
    raiz.append(c);
  }

  // Resumo
  const res = el('div', 'res');
  const hoje = new Date().toISOString().slice(0, 10);
  const blocos = [
    ['Alergias', p.alergias.map((a) => [a.nome, a.reacao])],
    ['Doenças em acompanhamento', p.doencas.filter((d) => d.situacao === 'ativa').map((d) => [d.nome,
      [d.desde ? 'Desde ' + dataBR(d.desde) : '', d.especialidade?.nome, d.remedios.length ? 'Remédios: ' + d.remedios.map((r) => r.nome).join(', ') : ''].filter(Boolean).join(' · ')])],
    ['Remédios em uso', p.remedios.filter((r) => !r.fim || r.fim >= hoje).map((r) => [r.nome + (r.dose ? ', ' + r.dose : ''), r.frequencia])],
    ['Histórico (cirurgias, internações, família)', p.historico.map((h) => [h.texto, h.data ? dataBR(h.data) : ''])],
  ];
  const ESTILO_BLOCO = [['alergias', 'alerta'], ['doencas', 'doenca'], ['remedios', 'remedio'], ['historico', 'historico']];
  for (const [i, [titulo, itens]] of blocos.entries()) {
    const c = el('div', 'card bloco ' + ESTILO_BLOCO[i][0]);
    const h = el('h3');
    h.append(el('span', 'ico-caixa'), el('span', 'tit', titulo), el('span', 'conta', String(itens.length)));
    h.firstChild.append(icone(ESTILO_BLOCO[i][1]));
    h.lastChild.setAttribute('aria-label', `${itens.length} ${itens.length === 1 ? 'item' : 'itens'}`);
    c.append(h);
    const u = el('ul', 'rola');
    u.tabIndex = 0; // dá para rolar pelo teclado
    u.setAttribute('aria-label', titulo);
    if (!itens.length) u.append(el('li', 'sub', 'Nenhuma informada'));
    for (const [a, b] of itens) { const li = el('li', null, a); if (b) li.append(el('small', null, b)); u.append(li); }
    c.append(u);
    if (itens.length > 4) c.append(el('p', 'mais', `${itens.length} itens · role para ver todos`));
    res.append(c);
  }
  raiz.append(res);

  // Filtros
  const filtros = el('div', 'filtros');
  const per = document.createElement('select');
  for (const [v, t] of [['3', 'Últimos 3 meses'], ['6', 'Últimos 6 meses'], ['12', 'Últimos 12 meses'], ['0', 'Todo o período']]) {
    const o = el('option', null, t); o.value = v; if (v === '0') o.selected = true; per.append(o);
  }
  const esp = document.createElement('select');
  for (const [v, t] of [['', 'Todas'], ...[...new Set(p.exames.map((e) => e.especialidade).filter(Boolean))].sort().map((x) => [x, x])]) {
    const o = el('option', null, t); o.value = v; esp.append(o);
  }
  const lp = el('label', null, 'Período'); lp.append(per);
  const le = el('label', null, 'Especialidade'); le.append(esp);
  const busca = document.createElement('input');
  busca.type = 'search';
  busca.placeholder = 'Ex.: creatinina, endoscopia, sangue';
  busca.setAttribute('aria-label', 'Buscar exame');
  const lb = el('label', 'busca', 'Buscar exame'); lb.append(busca);
  const sit = document.createElement('select');
  sit.name = 'situacao';
  for (const [v, txtOp] of [['', 'Todas'], ['acima', 'Acima da referência'], ['abaixo', 'Abaixo da referência'], ['dentro', 'Dentro da referência'], ['sem_ref', 'Sem faixa de referência']]) {
    const o = el('option', null, txtOp); o.value = v; sit.append(o);
  }
  const ls = el('label', null, 'Situação (resultado mais recente)'); ls.append(sit);
  const ord = document.createElement('select');
  ord.name = 'ordem';
  for (const [v, t] of ORDENS) { const o = el('option', null, t); o.value = v; if (v === escolha('ordem')) o.selected = true; ord.append(o); }
  const lo = el('label', null, 'Ordem dos quadros'); lo.append(ord);
  filtros.append(lb, lp, le, ls, lo);
  raiz.append(filtros);

  const secMed = el('section'); secMed.append(el('h2', null, 'Evolução dos exames'), el('p', 'sub', 'Cada cartão mostra o resultado mais recente. Toque em um para ver o gráfico e todos os resultados anteriores, com as datas.'));
  const legenda = el('div', 'legenda-ref');
  legenda.setAttribute('aria-label', 'Como ler os gráficos');
  const amostra = (classe) => { const i = el('span', 'amostra ' + classe); i.setAttribute('aria-hidden', 'true'); return i; };
  for (const [cl, texto] of [['ref-max', 'Linha vermelha tracejada: limite máximo da referência do laudo'], ['ref-min', 'Linha verde tracejada: limite mínimo da referência do laudo'], ['ponto', 'Bolinha azul: cada medição'], ['ponto-ultimo', 'Bolinha preta: medição mais recente'], ['faixa', 'Faixa sombreada: intervalo considerado normal pelo laudo']]) {
    const x = el('span'); x.append(amostra(cl), texto); legenda.append(x);
  }
  const grade = el('div', 'grade'); secMed.append(legenda, grade);
  const det = el('section', 'det'); det.setAttribute('aria-live', 'polite');
  const secEx = el('section'); secEx.append(el('h2', null, 'Exames'), el('p', 'sub', 'Todos os exames, do mais recente para o mais antigo. Abra um para ver o resumo, os valores e o laudo (PDF ou foto), se houver.'));
  const listaEx = el('div', 'card'); secEx.append(listaEx);
  raiz.append(secMed, det, secEx,
    el('footer', null, '"Dentro", "acima" e "abaixo" só comparam o valor com a faixa de referência do próprio laudo. A avaliação é do médico.'));

  let sel = null;
  // Quadros escondidos pelo paciente (valem para todos). Só o paciente marca/desmarca.
  const ocultos = new Set(p.paciente?.quadros_ocultos ?? []);
  const podeEsconder = sessao.papel === 'dono';
  let verOcultos = false;
  async function trocarOculto(chave, mostrar) {
    if (mostrar) ocultos.delete(chave); else ocultos.add(chave);
    const { error } = await supabase.from('paciente').upsert({ id: true, quadros_ocultos: [...ocultos] });
    if (error) {
      if (mostrar) ocultos.add(chave); else ocultos.delete(chave);
      alert('Não foi possível salvar. Tente de novo.');
    }
    desenhar();
  }
  function examesVisiveis() {
    const m = Number(per.value);
    const ini = m ? new Date(new Date().setMonth(new Date().getMonth() - m)).toISOString().slice(0, 10) : '';
    return new Set(p.exames.filter((e) => (!ini || e.data >= ini) && (!esp.value || e.especialidade === esp.value)).map((e) => e.id));
  }

  function desenhar() {
    const vis = examesVisiveis();
    const achados = new Set(p.exames.filter((e) => vis.has(e.id) && combinaExame(e, true)).map((e) => e.id));
    const exameBate = new Set(p.exames.filter((e) => vis.has(e.id) && combinaExame(e, false)).map((e) => e.id));
    let grupos = p.grupos
      .map((g) => {
        const porNome = combina([g.nome, ...g.series], busca.value);
        return { ...g, pontos: g.pontos.filter((x) => vis.has(x.exame_id) && (porNome || exameBate.has(x.exame_id))) };
      })
      .filter((g) => g.pontos.length)
      .filter((g) => !sit.value || situacao(itensDe(g.pontos.at(-1))) === sit.value);
    const ocultosAqui = grupos.filter((g) => ocultos.has(g.chave));
    grupos = ordenarGrupos(verOcultos ? grupos : grupos.filter((g) => !ocultos.has(g.chave)), ord.value, itensDe);
    grade.textContent = '';
    if (!grupos.length) grade.append(el('p', 'sub', busca.value.trim() ? `Nenhum resultado para "${busca.value.trim()}". Tente outra palavra ou um período maior.` : 'Nenhum resultado neste período. Escolha um período maior ou outra especialidade.'));
    if (!grupos.some((g) => g.chave === sel)) sel = grupos[0]?.chave ?? null;
    const minis = [];
    for (const g of grupos) {
      const u = g.pontos.at(-1);
      const b = el('button', 'card med'); b.type = 'button'; b.setAttribute('aria-pressed', g.chave === sel);
      const v = el('div', 'val', txt(g, u.valores) + ' '); v.append(el('span', 'un', g.unidade));
      const sp = el('div', 'spark');
      b.append(el('div', 'nome', g.nome), v, estado(itensDe(u)), sp,
        el('span', 'st', dataBR(u.data) + (g.pontos.length > 1 ? `, ${g.pontos.length} medições` : ', 1 medição')));
      b.addEventListener('click', () => { sel = g.chave; desenhar(); det.scrollIntoView({ block: 'start' }); });
      const caixa = el('div', 'med-caixa' + (ocultos.has(g.chave) ? ' oculto' : ''));
      caixa.append(b);
      if (podeEsconder) {
        const lb = el('label', 'esconder');
        lb.title = 'Desmarque para esconder este quadro do resumo';
        const ck = el('input');
        Object.assign(ck, { type: 'checkbox', checked: !ocultos.has(g.chave) });
        ck.setAttribute('aria-label', `Mostrar "${g.nome}" no resumo`);
        ck.addEventListener('change', () => trocarOculto(g.chave, ck.checked));
        lb.append(ck);
        caixa.append(lb);
      }
      grade.append(caixa);
      minis.push(() => mini(sp, g));
    }
    minis.forEach((f) => f());
    if (ocultosAqui.length) {
      const n = ocultosAqui.length;
      grade.append(botao(verOcultos ? 'Esconder de novo os quadros escondidos' : `Mostrar ${n} ${n > 1 ? 'quadros escondidos' : 'quadro escondido'}`, 'btn leve ver-ocultos', () => { verOcultos = !verOcultos; desenhar(); }));
    }
    detalhe(grupos.find((g) => g.chave === sel));
    exames(vis, achados);
  }

  function mini(box, g) {
    const w = box.clientWidth || 220, h = 84, ps = g.pontos;
    const s = sv('svg', { viewBox: `0 0 ${w} ${h}`, 'aria-hidden': 'true' });
    const e = escala(valoresComRef(ps)), t0 = +dia(ps[0].data), t1 = +dia(ps.at(-1).data);
    const X = (d) => (t1 === t0 ? w / 2 : 6 + ((d - t0) / (t1 - t0)) * (w - 12)), Y = (v) => h - 6 - ((v - e.a) / (e.b - e.a)) * (h - 12);
    for (const ref of ps.at(-1).refs) { // faixa normal pintada entre as linhas
      if (!tem(ref.ref_min) && !tem(ref.ref_max)) continue;
      const y1 = Y(tem(ref.ref_max) ? Number(ref.ref_max) : e.b), y2 = Y(tem(ref.ref_min) ? Number(ref.ref_min) : e.a);
      s.append(sv('rect', { class: 'faixa-normal', x: 0, y: y1, width: w, height: Math.max(0, y2 - y1), fill: 'var(--ref-min)', 'fill-opacity': 0.08 }));
    }
    linhasRef(s, ps.at(-1).refs, Y, 0, w);
    g.series.forEach((_, i) => {
      s.append(sv('polyline', { points: ps.map((x) => X(+dia(x.data)) + ',' + Y(x.valores[i])).join(' '), fill: 'none', stroke: cor(i), 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      pontos(s, ps, i, X, Y, 4, 5);
    });
    box.append(s);
  }

  function detalhe(g) {
    det.textContent = '';
    if (!g) return;
    const ult = g.pontos.at(-1);
    det.append(el('h2', null, g.nome), el('p', 'sub', `Referência do laudo mais recente: ${faixaTexto(g, ult)} ${g.unidade}.`));
    const c = el('div', 'card'), lg = el('div', 'leg');
    if (g.series.length > 1) g.series.forEach((s, i) => { const x = el('span'), b = el('b'); b.style.borderColor = cor(i); x.append(b, nomeSerie(s)); lg.append(x); });
    if (ult.refs.some((r) => r.ref_min !== null || r.ref_max !== null)) { const x = el('span'); x.append(el('b', 'faixa'), 'Faixa de referência (laudo mais recente)'); lg.append(x); }
    const plot = el('div', 'plot');
    c.append(lg, plot);
    const todos = p.grupos.find((x) => x.chave === g.chave).pontos;
    const r = el('div', 'rolar'), t = el('table'), th = el('thead'), hr = el('tr');
    for (const h of ['Data', `Valor (${g.unidade})`, 'Variação', 'Situação', 'Referência', 'Exame']) { const x = el('th', null, h); x.scope = 'col'; hr.append(x); }
    th.append(hr);
    const tb = el('tbody');
    for (const x of [...g.pontos].reverse()) {
      const i = todos.indexOf(todos.find((q) => q.exame_id === x.exame_id));
      const tr = el('tr');
      const nomeEx = p.exames.find((e) => e.id === x.exame_id)?.nome ?? '';
      for (const v of [dataBR(x.data), txt(g, x.valores), variacao(x.valores, todos[i - 1]?.valores ?? null, g.casas), estado(itensDe(x)), faixaTexto(g, x), nomeEx]) {
        const td = el('td'); td.append(v); tr.append(td);
      }
      tb.append(tr);
    }
    t.append(th, tb); r.append(t); c.append(r);
    det.append(c);
    grafico(plot, g);
  }

  function grafico(box, g) {
    const ps = g.pontos, w = box.clientWidth, h = box.clientHeight, L = 46, R = g.series.length > 1 ? 84 : 46, T = 12, B = 28;
    const s = sv('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', tabindex: 0, 'aria-label': `Gráfico de ${g.nome}. Use as setas para percorrer as datas. Os valores estão na tabela abaixo.` });
    const ult = ps.at(-1);
    const vs = ps.flatMap((x) => x.valores);
    ult.refs.forEach((r) => { if (r.ref_min !== null) vs.push(Number(r.ref_min)); if (r.ref_max !== null) vs.push(Number(r.ref_max)); });
    const e = escala(vs), t0 = +dia(ps[0].data), t1 = +dia(ult.data);
    const X = (d) => (t1 === t0 ? (L + w - R) / 2 : L + ((d - t0) / (t1 - t0)) * (w - L - R)), Y = (v) => h - B - ((v - e.a) / (e.b - e.a)) * (h - T - B);
    ult.refs.forEach((r) => {
      if (r.ref_min === null && r.ref_max === null) return;
      const y1 = Y(r.ref_max ?? e.b), y2 = Y(r.ref_min ?? e.a);
      s.append(sv('rect', { x: L, y: y1, width: w - L - R, height: Math.max(0, y2 - y1), fill: 'var(--axis)', 'fill-opacity': 0.22 }));
    });
    linhasRef(s, ult.refs, Y, L, w - R);
    const c = e.passo < 0.1 ? 2 : e.passo < 1 ? 1 : 0;
    for (let v = e.a; v <= e.b + e.passo / 2; v += e.passo) {
      s.append(sv('line', { x1: L, x2: w - R, y1: Y(v), y2: Y(v), stroke: 'var(--grid)' }));
      const tx = sv('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--muted)' }); tx.textContent = formatar(v, c); s.append(tx);
    }
    s.append(sv('line', { x1: L, x2: w - R, y1: h - B, y2: h - B, stroke: 'var(--axis)' }));
    let ultX = -99;
    ps.forEach((x) => {
      const px = X(+dia(x.data)); if (px - ultX < 64) return; ultX = px;
      const tx = sv('text', { x: px, y: h - 8, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--muted)' });
      tx.textContent = dia(x.data).toLocaleDateString(localeAtual(), { month: 'short', year: '2-digit' }); s.append(tx);
    });
    const cross = sv('line', { y1: T, y2: h - B, stroke: 'var(--axis)', visibility: 'hidden' }); s.append(cross);
    g.series.forEach((serie, i) => {
      s.append(sv('polyline', { points: ps.map((x) => X(+dia(x.data)) + ',' + Y(x.valores[i])).join(' '), fill: 'none', stroke: cor(i), 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      pontos(s, ps, i, X, Y, 5, 6.5);
      const tx = sv('text', { x: X(t1) + 10, y: Y(ult.valores[i]) + 4, 'font-size': 13, 'font-weight': 600, fill: 'var(--ink)' });
      tx.textContent = formatar(ult.valores[i], g.casas) + (serie ? ' ' + serie.slice(0, 4) + '.' : ''); s.append(tx);
    });
    const tip = el('div', 'tip');
    box.append(s, tip);
    let at = -1;
    const mostra = (i) => {
      at = i; const x = ps[i], px = X(+dia(x.data));
      cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
      tip.textContent = ''; tip.append(el('em', null, dataBR(x.data)));
      g.series.forEach((serie, k) => { const r = el('div'), b = el('b'); b.style.borderColor = cor(k); r.append(b, el('strong', null, formatar(x.valores[k], g.casas)), el('em', null, serie || g.unidade)); tip.append(r); });
      tip.append(estado(itensDe(x))); tip.style.display = 'block';
      const tw = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(w - tw, px + 14 + tw > w ? px - tw - 14 : px + 14)) + 'px'; tip.style.top = '8px';
    };
    const some = () => { tip.style.display = 'none'; cross.setAttribute('visibility', 'hidden'); };
    s.addEventListener('pointermove', (ev) => {
      const px = ev.clientX - s.getBoundingClientRect().left;
      let m = 0; ps.forEach((x, i) => { if (Math.abs(X(+dia(x.data)) - px) < Math.abs(X(+dia(ps[m].data)) - px)) m = i; }); mostra(m);
    });
    s.addEventListener('pointerleave', some);
    s.addEventListener('focus', () => mostra(ps.length - 1));
    s.addEventListener('blur', some);
    s.addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      ev.preventDefault(); mostra(Math.max(0, Math.min(ps.length - 1, at + (ev.key === 'ArrowRight' ? 1 : -1))));
    });
  }

  // comValores: o laudo também aparece quando a busca bate com o nome de um valor dele
  function combinaExame(e, comValores) {
    return combina([e.nome, e.resumo, e.especialidade, ...(comValores ? e.medicoes.map((m) => m.nome) : [])], busca.value);
  }

  function exames(vis, achados) {
    listaEx.textContent = '';
    const lista = p.exames.filter((e) => vis.has(e.id) && achados.has(e.id)
      && (!sit.value || e.medicoes.some((m) => situacao([{ valor: Number(m.valor), ref_min: m.ref_min, ref_max: m.ref_max }]) === sit.value)));
    if (!lista.length) { listaEx.append(el('p', 'sub', busca.value.trim() ? 'Nenhum exame com essa busca.' : 'Nenhum exame neste período.')); return; }
    lista.forEach((x, i) => {
      const d = el('details'); if (!i) d.open = true;
      const s = el('summary');
      s.append(el('span', 'dt', dataBR(x.data)), el('span', 'nm', x.nome), el('span', 'es', x.especialidade ?? ''));
      const corpo = el('div', 'corpo');
      if (x.resumo) corpo.append(el('p', null, x.resumo));
      if (x.medicoes.length) {
        const ul = el('ul');
        for (const m of x.medicoes) ul.append(el('li', null, `${m.nome}${m.serie ? ' (' + m.serie + ')' : ''}: ${formatar(Number(m.valor), m.casas)} ${m.unidade}`));
        corpo.append(ul);
      }
      if (x.local) corpo.append(el('p', 'sub', x.local));
      if (!x.arquivo_path) corpo.append(el('p', 'sub', 'Sem laudo anexado. Anexe em Editar prontuário → Exames e medições.'));
      if (x.arquivo_path) {
        const msg = el('span', 'erro');
        corpo.append(el('div', 'linha'));
        corpo.lastChild.append(botao('Baixar laudo', 'btn leve', async () => {
          msg.textContent = '';
          try { const a = document.createElement('a'); a.href = await abrirLaudo(supabase, x.arquivo_path); a.download = x.arquivo_path.split('/').pop(); a.click(); }
          catch { msg.textContent = 'Não foi possível baixar o laudo.'; }
        }), botao('Abrir laudo', 'btn leve', async () => {
          msg.textContent = '';
          const janela = window.open('', '_blank'); // com 'noopener' o navegador devolve null
          if (janela) janela.opener = null;
          try { const url = await abrirLaudo(supabase, x.arquivo_path); if (janela) janela.location = url; else location.assign(url); }
          catch { if (janela) janela.close(); msg.textContent = 'Não foi possível abrir o laudo.'; }
        }), msg);
      }
      d.append(s, corpo);
      listaEx.append(d);
    });
  }

  per.addEventListener('change', desenhar);
  busca.addEventListener('input', desenhar);
  esp.addEventListener('change', desenhar);
  sit.addEventListener('change', desenhar);
  ord.addEventListener('change', () => { salvarEscolha('ordem', ord.value); desenhar(); });
  desenhar();
}
