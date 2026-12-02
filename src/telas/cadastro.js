import { idiomaAtual, numCampo } from '../i18n.js';
import { supabase } from '../supabase.js';
import { carregarTudo } from '../dados.js';
import { validarMedicao, sugestoes, casarLaudos, ultimaReferencia, nomesDeExames } from '../cadastro-regras.js';
import { abrirLaudo } from '../dados.js';
import { acharValores, linhasDoPdf } from '../ler-laudo.js';
import { baixarTudo, textoFaltando } from '../backup.js';
import { formatar, formatarRef } from '../logica.js';
import { lerCsv, planoDeImportacao, aplicarImportacao, textoDoArquivo } from '../importar-csv.js';
import { el, campo, seletor, botao, dataBR } from '../ui.js';

const TIPOS_LAUDO = ['application/pdf', 'image/jpeg', 'image/png'];

export async function telaCadastro(raiz) {
  let d;
  async function recarregar() { d = await carregarTudo(supabase); }
  try { await recarregar(); } catch { raiz.append(el('p', 'aviso', 'Não foi possível carregar. Recarregue a página.')); return; }

  const topo = el('section');
  const msgB = el('span', 'erro');
  topo.append(el('h2', null, 'Editar prontuário'),
    el('p', 'sub', 'O que você salvar aqui aparece no Resumo e no PDF para o médico. Escolha abaixo o que quer incluir ou corrigir.'));
  raiz.append(topo);

  const abas = el('nav', 'abas');
  abas.setAttribute('aria-label', 'Partes do prontuário');
  const area = el('div');
  const rodape = el('section');
  rodape.append(el('h2', null, 'Cópia de segurança'),
    el('p', 'sub', 'Baixa um arquivo .zip com todos os dados e laudos. Guarde o arquivo fora do aparelho (pen drive, outro computador ou nuvem de sua confiança).'),
    el('div', 'linha'));
  rodape.lastChild.append(botao('Baixar cópia de tudo', 'btn leve', async (ev) => {
    ev.target.disabled = true; msgB.textContent = '';
    try { const f = await baixarTudo(supabase); msgB.className = 'ok'; msgB.textContent = 'Cópia baixada. Guarde o arquivo fora do aparelho.' + textoFaltando(f); }
    catch (e) { msgB.className = 'erro'; msgB.textContent = e.message; }
    ev.target.disabled = false;
  }), msgB);
  raiz.append(abas, area, rodape);

  const especialidades = () => [['', 'Nenhuma'], ...d.especialidades.map((e) => [e.id, e.medico ? `${e.nome} (${e.medico})` : e.nome])];
  const doencasOp = () => d.doencas.map((x) => [x.id, x.nome]);

  const SECOES = [
    { id: 'medicos', titulo: 'Médicos', tabela: 'especialidades',
      explica: 'Comece por aqui. Cadastre cada especialidade que você consulta e o nome do médico. Depois dá para ligar doenças e exames a cada uma.',
      vazio: 'Nenhum médico cadastrado.',
      resumo: (x) => `${x.nome}${x.medico ? ' · ' + x.medico : ''}`,
      campos: () => [
        ['Especialidade', { name: 'nome', required: '', placeholder: 'Ex.: Nefrologia' }],
        ['Nome do médico', { name: 'medico', placeholder: 'Ex.: Dra. Ana Souza' }],
        ['Telefone ou clínica', { name: 'contato', placeholder: 'Ex.: (11) 3218-0000, Clínica X' }],
      ] },
    { id: 'doencas', titulo: 'Doenças e diagnósticos', tabela: 'doencas',
      explica: 'Doenças, condições e diagnósticos que você tem ou já teve. Marque "Resolvida" quando não estiver mais ativa; ela continua no histórico.',
      vazio: 'Nenhuma doença cadastrada.',
      resumo: (x) => `${x.nome} · ${x.situacao === 'ativa' ? 'ativa' : 'resolvida'}`,
      campos: () => [
        ['Nome', { name: 'nome', required: '', placeholder: 'Ex.: Gastrite' }],
        ['Desde quando', { name: 'desde', type: 'date' }],
        ['sel', 'Situação', 'situacao', () => [['ativa', 'Ativa (em acompanhamento)'], ['resolvida', 'Resolvida']]],
        ['sel', 'Quem acompanha', 'especialidade_id', especialidades],
        ['Observações para o médico', { name: 'obs', tag: 'textarea', placeholder: 'Ex.: piora com café; última crise em março' }],
      ] },
    { id: 'remedios', titulo: 'Remédios', tabela: 'remedios',
      explica: 'Remédios que você toma ou já tomou. Deixe "Parei de tomar em" vazio enquanto estiver tomando: ele aparece no resumo como "em uso".',
      vazio: 'Nenhum remédio cadastrado.',
      resumo: (x) => `${x.nome}${x.dose ? ', ' + x.dose : ''}${x.fim ? ' · parou em ' + dataBR(x.fim) : ' · em uso'}`,
      campos: () => [
        ['Nome do remédio', { name: 'nome', required: '', placeholder: 'Ex.: Omeprazol' }],
        ['Dose', { name: 'dose', placeholder: 'Ex.: 20 mg' }],
        ['Como toma', { name: 'frequencia', placeholder: 'Ex.: 1 vez ao dia, em jejum' }],
        ['Comecei a tomar em', { name: 'inicio', type: 'date' }],
        ['Parei de tomar em', { name: 'fim', type: 'date' }],
        ['multi', 'Para qual doença', 'doencas', doencasOp, 'remedio_doenca', 'remedio_id', 'doenca_id'],
        ['Observações', { name: 'obs', tag: 'textarea', placeholder: 'Ex.: causa sono; não tomar com álcool' }],
      ] },
    { id: 'alergias', titulo: 'Alergias', tabela: 'alergias',
      explica: 'Alergias a remédios, alimentos ou outras substâncias. Aparecem em destaque no topo do resumo.',
      vazio: 'Nenhuma alergia cadastrada.',
      resumo: (x) => `${x.nome}${x.reacao ? ' · ' + x.reacao : ''}`,
      campos: () => [
        ['Alergia a', { name: 'nome', required: '', placeholder: 'Ex.: Dipirona' }],
        ['O que acontece', { name: 'reacao', placeholder: 'Ex.: manchas vermelhas na pele' }],
      ] },
    { id: 'exames', titulo: 'Exames e medições', tabela: 'exames', ordem: (a, b) => b.data.localeCompare(a.data),
      explica: '1) Cadastre o exame (nome, data e, se tiver, o laudo em PDF ou foto). 2) Depois de salvar, inclua embaixo os valores do laudo (ex.: Creatinina 1,37 mg/dL): são eles que viram os gráficos do Resumo.',
      vazio: 'Nenhum exame cadastrado.',
      resumo: (x) => `${dataBR(x.data)} · ${x.nome}`,
      campos: () => [
        ['Nome do exame', { name: 'nome', required: '', list: 'nomes-exames', autocomplete: 'off', placeholder: 'Ex.: Exame de sangue' }],
        ['Data do exame', { name: 'data', type: 'date', required: '' }],
        ['sel', 'Pedido por', 'especialidade_id', especialidades],
        ['Laboratório ou local', { name: 'local', placeholder: 'Ex.: Laboratório X' }],
        ['Resumo em poucas palavras', { name: 'resumo', tag: 'textarea', placeholder: 'Ex.: creatinina acima da referência; resto normal' }],
        ['multi', 'Ligado a qual doença', 'doencas', doencasOp, 'exame_doenca', 'exame_id', 'doenca_id'],
        ['Laudo (PDF, JPG ou PNG, até 10 MB)', { name: 'arquivo', type: 'file', accept: '.pdf,.jpg,.jpeg,.png' }],
      ], extra: editorMedicoes },
    { id: 'historico', titulo: 'Histórico', tabela: 'historico', ordem: (a, b) => (b.data ?? '').localeCompare(a.data ?? ''),
      explica: 'Cirurgias, internações, idas ao pronto-socorro e doenças na família. Uma linha por acontecimento.',
      vazio: 'Nada no histórico ainda.',
      resumo: (x) => `${x.data ? dataBR(x.data) + ' · ' : ''}${x.texto}`,
      campos: () => [
        ['Quando', { name: 'data', type: 'date' }],
        ['O que aconteceu', { name: 'texto', tag: 'textarea', required: '', placeholder: 'Ex.: Pronto-socorro por dor de cabeça; tomografia normal' }],
      ] },
  ];

  let aba = sessionStorage.getItem('abaCadastro') ?? 'medicos';
  if (!SECOES.some((s) => s.id === aba)) aba = 'medicos';

  function desenhar() {
    abas.textContent = '';
    for (const s of SECOES) {
      const n = d[s.tabela].length;
      const b = botao(`${s.titulo}${n ? ` (${n})` : ''}`, 'aba', () => { aba = s.id; sessionStorage.setItem('abaCadastro', aba); desenhar(); });
      b.setAttribute('aria-pressed', s.id === aba);
      abas.append(b);
    }
    area.textContent = '';
    area.append(secao(SECOES.find((s) => s.id === aba)));
  }

  function secao(s, editando = null, aviso = null, lerAgora = false) {
    const sec = el('section');
    const card = el('div', 'card');
    sec.append(el('h2', null, s.titulo), el('p', 'sub', s.explica), card);
    const lista = el('ul', 'lista-cad');
    const linhas = [...d[s.tabela]].sort(s.ordem ?? ((a, b) => a.nome?.localeCompare(b.nome ?? '') ?? 0));
    if (!linhas.length) lista.append(el('li', 'sub', s.vazio));
    for (const x of linhas) {
      const li = el('li');
      const acoes = el('div', 'linha');
      acoes.append(
        botao('Editar', 'btn leve', () => sec.replaceWith(secao(s, x))),
        botao('Apagar', 'btn perigo', async () => {
          if (!confirm(`Apagar "${s.resumo(x)}"? Não dá para desfazer.`)) return;
          const { error } = await supabase.from(s.tabela).delete().eq('id', x.id);
          if (error) return alert('Não foi possível apagar.');
          await recarregar(); desenhar();
        }));
      li.append(el('span', null, s.resumo(x)), acoes);
      lista.append(li);
    }
    if (s.id === 'exames' && !editando) card.append(importacaoPlanilha(), envioEmLote());
    card.append(lista);

    const f = el('form', 'campos');
    const erro = el('p', 'erro');
    f.append(el('h3', null, !editando ? 'Incluir novo' : s.id === 'exames' ? `Exame: ${editando.nome} · ${dataBR(editando.data)}` : 'Corrigir'));
    const grade = el('div', 'grade-form');
    const multis = [];
    for (const c of s.campos()) {
      if (c[0] === 'sel') grade.append(seletor(c[1], c[2], c[3](), editando?.[c[2]] ?? ''));
      else if (c[0] === 'multi') {
        const ligados = editando ? d[c[4]].filter((l) => l[c[5]] === editando.id).map((l) => l[c[6]]) : [];
        grade.append(seletor(c[1] + ' (segure Ctrl para marcar mais de uma)', c[2], c[3](), ligados, true));
        multis.push(c);
      } else {
        const l = campo(c[0], c[1]);
        const i = l.lastChild;
        if (editando && c[1].type !== 'file' && editando[c[1].name] !== null && editando[c[1].name] !== undefined) i.value = editando[c[1].name];
        grade.append(l);
      }
    }
    const salvar = el('button', 'btn', 'Salvar'); salvar.type = 'submit';
    const acoes = el('div', 'linha'); acoes.append(salvar);
    if (editando) acoes.append(botao('Cancelar', 'btn leve', () => sec.replaceWith(secao(s))));
    let laudoAtual = null;
    if (s.id === 'exames') {
      const nomes = document.createElement('datalist'); nomes.id = 'nomes-exames';
      for (const n of nomesDeExames(d.exames)) { const o = el('option'); o.value = n; nomes.append(o); }
      f.append(nomes);
      const arq = grade.querySelector('input[name=arquivo]');
      if (editando?.arquivo_path) {
        arq.previousSibling.textContent = 'Trocar o laudo (PDF, JPG ou PNG, até 10 MB)';
        laudoAtual = estadoLaudo(editando);
      }
    }
    f.append(grade, ...(laudoAtual ? [laudoAtual] : []), erro, acoes);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      salvar.disabled = true; erro.textContent = '';
      try {
        const pdfNovo = /\.pdf$/i.test(f.elements.arquivo?.files?.[0]?.name ?? '');
        const id = await gravar(s, f, editando, multis);
        await recarregar();
        const novo = secao(s, s.extra ? d[s.tabela].find((x) => x.id === id) : null, editando ? 'Exame atualizado.' : 'Exame salvo. Agora inclua abaixo os valores do laudo.', pdfNovo);
        sec.replaceWith(novo);
      } catch (e) { erro.textContent = e.message; salvar.disabled = false; }
    });
    card.append(f);
    if (editando && s.extra) card.append(s.extra(editando, aviso, lerAgora));
    return sec;
  }

  async function gravar(s, f, editando, multis) {
    const linha = {};
    for (const c of s.campos()) {
      if (c[0] === 'multi') continue;
      const nome = c[0] === 'sel' ? c[2] : c[1].name;
      if (nome === 'arquivo') continue;
      const v = f.elements[nome].value.trim();
      linha[nome] = v === '' ? null : v;
    }
    const arquivo = f.elements.arquivo?.files?.[0];
    if (arquivo && (!TIPOS_LAUDO.includes(arquivo.type) || arquivo.size > 10 * 1024 * 1024)) throw new Error('O laudo precisa ser PDF, JPG ou PNG, até 10 MB.');
    const r = editando
      ? await supabase.from(s.tabela).update(linha).eq('id', editando.id).select('id').single()
      : await supabase.from(s.tabela).insert(linha).select('id').single();
    if (r.error) throw new Error('Não foi possível salvar. Confira os campos obrigatórios.');
    const id = r.data.id;
    for (const c of multis) {
      const escolhidos = [...f.elements[c[2]].selectedOptions].map((o) => o.value);
      await supabase.from(c[4]).delete().eq(c[5], id);
      if (escolhidos.length) {
        const { error } = await supabase.from(c[4]).insert(escolhidos.map((x) => ({ [c[5]]: id, [c[6]]: x })));
        if (error) throw new Error('Salvo, mas não foi possível ligar as doenças.');
      }
    }
    if (arquivo) {
      const nomeArq = arquivo.name.normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-80);
      const caminho = `${id}/${nomeArq}`;
      const up = await supabase.storage.from('laudos').upload(caminho, arquivo, { upsert: true, contentType: arquivo.type });
      if (up.error) throw new Error(`Exame salvo, mas o laudo não subiu: ${up.error.message}`);
      // Só apaga o laudo antigo depois de o exame apontar para o novo.
      const { error: e2 } = await supabase.from('exames').update({ arquivo_path: caminho }).eq('id', id);
      if (e2) throw new Error(`O laudo subiu, mas não foi ligado ao exame: ${e2.message}`);
      if (editando?.arquivo_path && editando.arquivo_path !== caminho) await supabase.storage.from('laudos').remove([editando.arquivo_path]);
    }
    return id;
  }

  // Importar vários resultados de uma planilha (CSV). Mostra o resumo antes de gravar.
  function importacaoPlanilha() {
    const box = el('details', 'lote');
    box.append(el('summary', null, 'Importar resultados de uma planilha'));
    const corpo = el('div', 'campos');
    const modelo = el('a', 'btn leve', 'Baixar modelo de planilha');
    const arquivoModelo = idiomaAtual() === 'en' ? 'exams-template.csv' : 'modelo-exames.csv';
    modelo.href = `${import.meta.env.BASE_URL}${arquivoModelo}`;
    modelo.download = arquivoModelo;
    corpo.append(el('p', 'sub', 'Baixe o modelo, abra no Excel ou Google Planilhas, troque os exemplos pelos seus resultados (uma linha por valor) e salve como CSV. Depois escolha o arquivo aqui.'), modelo);
    const entrada = document.createElement('input');
    entrada.type = 'file'; entrada.accept = '.csv,text/csv';
    entrada.setAttribute('aria-label', 'Escolher planilha');
    const resumo = el('div');
    const msg = el('p', 'erro');
    const gravar = botao('Importar', 'btn');
    gravar.hidden = true;
    corpo.append(entrada, resumo, msg, gravar);
    box.append(corpo);
    let plano = null;
    entrada.addEventListener('change', async () => {
      resumo.textContent = ''; msg.textContent = ''; gravar.hidden = true; plano = null;
      const arq = entrada.files[0];
      if (!arq) return;
      const { linhas, erros } = lerCsv(textoDoArquivo(new Uint8Array(await arq.arrayBuffer())));
      if (erros.length) {
        msg.className = 'erro';
        msg.textContent = 'Corrija a planilha e escolha de novo. Nada foi gravado.';
        const ul = el('ul');
        for (const e of erros.slice(0, 20)) ul.append(el('li', null, `Linha ${e.linha}: ${e.motivo}`));
        if (erros.length > 20) ul.append(el('li', null, `… e mais ${erros.length - 20} linhas com problema.`));
        resumo.append(ul);
        return;
      }
      plano = planoDeImportacao(linhas, d);
      resumo.append(el('p', null, `${plano.exames_novos.length} exames novos, ${plano.medicoes_novas.length} valores novos`
        + (plano.repetidas ? `, ${plano.repetidas} valores que já estavam cadastrados (serão ignorados).` : '.')));
      gravar.hidden = !plano.medicoes_novas.length;
    });
    gravar.addEventListener('click', async () => {
      gravar.disabled = true; msg.className = 'sub'; msg.textContent = 'Gravando…';
      try { await aplicarImportacao(supabase, plano); await recarregar(); desenhar(); }
      catch (e) { msg.className = 'erro'; msg.textContent = e.message; gravar.disabled = false; }
    });
    return box;
  }

  // Anexar vários laudos de uma vez: cada arquivo é ligado ao exame pela data no nome (AAAA-MM-DD).
  function envioEmLote() {
    const box = el('details', 'lote');
    box.append(el('summary', null, 'Anexar laudos (PDF ou foto) a exames já cadastrados'));
    const corpo = el('div', 'campos');
    corpo.append(el('p', 'sub', 'Escolha os PDFs (pode marcar vários). Arquivos que começam com a data, como 2026-10-23-exame.pdf, já vêm ligados ao exame certo. Confira e ajuste antes de enviar.'));
    const entrada = document.createElement('input');
    entrada.type = 'file'; entrada.multiple = true; entrada.accept = '.pdf,.jpg,.jpeg,.png';
    entrada.setAttribute('aria-label', 'Escolher laudos');
    const lista = el('div');
    const msg = el('p', 'erro');
    const enviar = botao('Anexar laudos', 'btn');
    enviar.disabled = true;
    corpo.append(entrada, lista, msg, enviar);
    box.append(corpo);
    const opcoes = [['', 'Não anexar'], ...[...d.exames].sort((a, b) => b.data.localeCompare(a.data))
      .map((e) => [e.id, `${dataBR(e.data)} · ${e.nome}${e.arquivo_path ? ' (já tem laudo)' : ''}`])];
    let linhas = [];
    entrada.addEventListener('change', () => {
      lista.textContent = ''; msg.textContent = '';
      const arquivos = [...entrada.files];
      const pares = casarLaudos(d.exames, arquivos.map((f) => f.name));
      linhas = arquivos.map((f, i) => {
        const sel = seletor(f.name, 'exame', opcoes, pares[i].exame_id ?? '');
        const st = el('span', 'sub');
        const linha = el('div', 'linha'); linha.append(sel, st);
        lista.append(linha);
        return { f, sel: sel.lastChild, st };
      });
      enviar.disabled = !linhas.length;
    });
    enviar.addEventListener('click', async () => {
      enviar.disabled = true; msg.textContent = '';
      let ok = 0, tentados = 0;
      for (const l of linhas) {
        const id = l.sel.value;
        if (!id) { l.st.textContent = 'não anexado'; continue; }
        tentados += 1;
        if (!TIPOS_LAUDO.includes(l.f.type) || l.f.size > 10 * 1024 * 1024) { l.st.textContent = 'precisa ser PDF, JPG ou PNG até 10 MB'; continue; }
        l.st.textContent = 'enviando…';
        const caminho = `${id}/${l.f.name.normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-80)}`;
        const up = await supabase.storage.from('laudos').upload(caminho, l.f, { upsert: true, contentType: l.f.type });
        if (up.error) { l.st.textContent = up.error.message; continue; }
        const antigo = d.exames.find((e) => e.id === id)?.arquivo_path;
        const { error } = await supabase.from('exames').update({ arquivo_path: caminho }).eq('id', id);
        if (error) { l.st.textContent = 'subiu, mas não ligou ao exame'; continue; }
        if (antigo && antigo !== caminho) await supabase.storage.from('laudos').remove([antigo]);
        l.st.textContent = 'anexado'; ok += 1;
      }
      msg.className = ok === tentados ? 'ok' : 'erro';
      msg.textContent = `${ok} de ${tentados} laudos anexados.`;
      await recarregar();
    });
    return box;
  }

  // Mostra se o exame já tem laudo, com abrir, baixar e remover.
  function estadoLaudo(exame) {
    const caixa = el('div', 'laudo-atual');
    const msg = el('span', 'erro');
    const nome = exame.arquivo_path.split('/').pop();
    caixa.append(el('span', null, `Laudo anexado: ${nome}`),
      botao('Abrir', 'btn leve', async () => {
        msg.textContent = '';
        try { window.open(await abrirLaudo(supabase, exame.arquivo_path), '_blank', 'noopener'); }
        catch { msg.textContent = 'Não foi possível abrir o laudo.'; }
      }),
      botao('Baixar', 'btn leve', async () => {
        msg.textContent = '';
        try {
          const a = document.createElement('a');
          a.href = await abrirLaudo(supabase, exame.arquivo_path); a.download = nome; a.click();
        } catch { msg.textContent = 'Não foi possível baixar o laudo.'; }
      }),
      botao('Remover laudo', 'btn leve perigo', async () => {
        if (!confirm('Remover o laudo deste exame? Os valores e o exame continuam.')) return;
        const { error } = await supabase.from('exames').update({ arquivo_path: null }).eq('id', exame.id);
        if (error) { msg.textContent = 'Não foi possível remover.'; return; }
        await supabase.storage.from('laudos').remove([exame.arquivo_path]);
        await recarregar(); desenhar();
      }), msg);
    return caixa;
  }

  // Lê os valores do PDF do laudo e mostra para a pessoa conferir e marcar antes de gravar.
  function leituraDoLaudo(exame, box, automatico) {
    const caixa = el('div', 'leitura-laudo');
    const msg = el('p', 'sub');
    const lista = el('div');
    const ler = botao('Ler valores do PDF do laudo', 'btn leve', () => executar());
    caixa.append(el('h3', null, 'Preencher pelo laudo'),
      el('p', 'sub', 'O app lê o texto do PDF neste aparelho e sugere os valores. Confira cada um com o laudo antes de incluir. Não funciona com foto ou PDF escaneado.'),
      ler, msg, lista);
    async function executar() {
      ler.disabled = true; lista.textContent = ''; msg.className = 'sub'; msg.textContent = 'Lendo o laudo…';
      try {
        const { data, error } = await supabase.storage.from('laudos').download(exame.arquivo_path);
        if (error) throw new Error(error.message);
        const achados = acharValores(await linhasDoPdf(new Uint8Array(await data.arrayBuffer())));
        const jaTem = new Set(d.medicoes.filter((m) => m.exame_id === exame.id).map((m) => `${m.nome}|${m.serie ?? ''}`.toLowerCase()));
        const novos = achados.filter((a) => !jaTem.has(`${a.nome}|`.toLowerCase()));
        ler.disabled = false;
        if (!novos.length) {
          msg.textContent = achados.length ? 'Os valores que achei já estão incluídos.' : 'Não achei valores neste PDF. Se for foto ou escaneado, digite os valores abaixo.';
          return;
        }
        msg.textContent = `Achei ${novos.length} valores. Desmarque o que não quiser e confira os números com o laudo.`;
        const itens = novos.map((a) => {
          const ref = ultimaReferencia(d.medicoes, d.exames, a.nome);
          const v = { ...a, serie: null, unidade: a.unidade ?? ref?.unidade ?? null,
            ref_min: a.ref_min ?? (a.ref_max === null ? ref?.ref_min ?? null : null), ref_max: a.ref_max ?? (a.ref_min === null ? ref?.ref_max ?? null : null) };
          const lb = el('label', 'opcao');
          const marca = el('input'); marca.type = 'checkbox'; marca.checked = !!v.unidade; marca.disabled = !v.unidade;
          const num = (x) => (x === null || x === undefined ? '' : formatarRef(x, v.casas));
          const faixa = v.ref_min !== null && v.ref_max !== null ? ` (ref. ${num(v.ref_min)} a ${num(v.ref_max)})`
            : v.ref_max !== null ? ` (ref. até ${num(v.ref_max)})` : v.ref_min !== null ? ` (ref. a partir de ${num(v.ref_min)})` : '';
          lb.append(marca, el('span', null, `${v.nome}: ${formatar(v.valor, v.casas)} ${v.unidade ?? '(sem unidade: digite abaixo)'}${faixa}`));
          lista.append(lb);
          return { v, marca };
        });
        const incluir = botao('Incluir marcados', 'btn', async () => {
          const escolhidos = itens.filter((x) => x.marca.checked).map(({ v }) => ({
            exame_id: exame.id, nome: v.nome, serie: null, valor: v.valor, unidade: v.unidade, ref_min: v.ref_min, ref_max: v.ref_max, casas: v.casas }));
          if (!escolhidos.length) return;
          incluir.disabled = true;
          const { error: e } = await supabase.from('medicoes').insert(escolhidos);
          if (e) { msg.className = 'erro'; msg.textContent = `Não foi possível incluir: ${e.message}`; incluir.disabled = false; return; }
          await recarregar();
          box.replaceWith(editorMedicoes(exame, `${escolhidos.length} valores incluídos a partir do laudo. Eles já aparecem no gráfico do Resumo.`));
        });
        lista.append(incluir);
      } catch (e) {
        console.error('Leitura do laudo:', e);
        ler.disabled = false; msg.className = 'erro';
        msg.textContent = 'Não consegui ler este PDF. Se for foto ou escaneado, digite os valores abaixo.';
      }
    }
    if (automatico) executar();
    return caixa;
  }

  // Valores do exame: incluir, editar e apagar. Unidade e faixa vêm sozinhas quando a medição já foi usada antes.
  function editorMedicoes(exame, aviso = null, lerAgora = false) {
    const box = el('div', 'editor-valores');
    box.append(el('h3', null, `Valores do exame de ${dataBR(exame.data)}`));
    if (aviso) box.append(el('p', 'ok', aviso));
    box.append(el('p', 'sub', 'Copie do laudo cada valor que você quer acompanhar no gráfico. Se a medição já apareceu em outro exame, a unidade e a faixa de referência vêm preenchidas: só confira.'));
    const ul = el('ul', 'lista-cad');
    const minhas = d.medicoes.filter((x) => x.exame_id === exame.id);
    if (!minhas.length) ul.append(el('li', 'sub', 'Nenhum valor ainda. Inclua abaixo.'));
    let editando = null;
    const f = el('form', 'campos'), erro = el('p', 'erro'), dica = el('p', 'sub'), grade = el('div', 'grade-form');
    const titulo = el('h3', null, 'Incluir valor');
    const num = numCampo;
    const add = el('button', 'btn', 'Incluir valor'); add.type = 'submit';
    const cancelar = botao('Cancelar', 'btn leve', () => box.replaceWith(editorMedicoes(exame)));
    cancelar.hidden = true;
    for (const m of minhas) {
      const li = el('li');
      const faixa = [m.ref_min, m.ref_max].some((v) => v !== null && v !== undefined) ? ` (ref. ${num(m.ref_min)} a ${num(m.ref_max)})` : '';
      const acoes = el('div', 'linha');
      acoes.append(botao('Editar', 'btn leve', () => {
        editando = m;
        for (const k of ['nome', 'serie', 'unidade']) f.elements[k].value = m[k] ?? '';
        f.elements.valor.value = num(Number(m.valor).toFixed(m.casas ?? 0));
        f.elements.ref_min.value = num(m.ref_min); f.elements.ref_max.value = num(m.ref_max);
        titulo.textContent = `Corrigir: ${m.nome}`; add.textContent = 'Salvar alteração'; cancelar.hidden = false;
        dica.textContent = '';
        f.scrollIntoView({ block: 'center' });
      }), botao('Apagar', 'btn perigo', async () => {
        if (!confirm(`Apagar ${m.nome}?`)) return;
        await supabase.from('medicoes').delete().eq('id', m.id);
        await recarregar(); box.replaceWith(editorMedicoes(exame));
      }));
      li.append(el('span', null, `${m.nome}${m.serie ? ' · ' + m.serie : ''}: ${formatar(Number(m.valor), m.casas)} ${m.unidade}${faixa}`), acoes);
      ul.append(li);
    }
    box.append(ul);
    if (/\.pdf$/i.test(exame.arquivo_path ?? '')) box.append(leituraDoLaudo(exame, box, lerAgora));
    const lista = document.createElement('datalist'); lista.id = 'nomes-medicao';
    const nomeCampo = campo('O que foi medido', { name: 'nome', list: 'nomes-medicao', required: '', autocomplete: 'off', placeholder: 'Ex.: Creatinina' });
    const serieCampo = campo('Parte (só se tiver duas, como na pressão)', { name: 'serie', placeholder: 'Ex.: Sistólica' });
    grade.append(nomeCampo, serieCampo,
      campo('Resultado', { name: 'valor', inputmode: 'decimal', required: '', placeholder: 'Ex.: 1,37' }), campo('Unidade', { name: 'unidade', required: '', placeholder: 'Ex.: mg/dL' }),
      campo('Referência: de', { name: 'ref_min', inputmode: 'decimal', placeholder: 'Ex.: 0,70' }), campo('Referência: até', { name: 'ref_max', inputmode: 'decimal', placeholder: 'Ex.: 1,30' }));
    // Preenche unidade e faixa a partir da última vez que esta medição apareceu.
    function preencher() {
      if (editando) return;
      const ref = ultimaReferencia(d.medicoes, d.exames, f.elements.nome.value, f.elements.serie.value.trim() || null);
      dica.textContent = '';
      if (!ref) return;
      f.elements.unidade.value = ref.unidade ?? '';
      f.elements.ref_min.value = num(ref.ref_min); f.elements.ref_max.value = num(ref.ref_max);
      dica.textContent = `Unidade e faixa preenchidas a partir do exame de ${dataBR(ref.data)}. Mude só se o laudo novo trouxer outra faixa.`;
    }
    nomeCampo.lastChild.addEventListener('input', (ev) => {
      lista.textContent = '';
      for (const x of sugestoes(d.medicoes, ev.target.value)) { const o = el('option'); o.value = x.nome; o.label = x.unidade; lista.append(o); }
    });
    nomeCampo.lastChild.addEventListener('change', preencher);
    serieCampo.lastChild.addEventListener('change', preencher);
    const linhaBotoes = el('div', 'linha'); linhaBotoes.append(add, cancelar);
    f.append(titulo, grade, lista, dica, erro, linhaBotoes);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const v = validarMedicao(Object.fromEntries(new FormData(f)));
      if (v.erro) { erro.textContent = v.erro; return; }
      const { error } = editando
        ? await supabase.from('medicoes').update(v).eq('id', editando.id)
        : await supabase.from('medicoes').insert({ ...v, exame_id: exame.id });
      if (error) { erro.textContent = `Não foi possível salvar: ${error.message}`; return; }
      await recarregar();
      box.replaceWith(editorMedicoes(exame, editando ? 'Valor corrigido.' : 'Valor incluído. Ele já aparece no gráfico do Resumo.'));
    });
    box.append(f);
    return box;
  }

  desenhar();
}
