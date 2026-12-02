// Aba Configurações.
// Todos: aparência, ordem dos quadros e senha (vale para este navegador / esta conta).
// Só o paciente (dono): dados do paciente, prazo padrão dos médicos, quem abriu o prontuário e cópia de segurança.
import { supabase } from '../supabase.js';
import { el, campo, seletor, botao, dataBR, dataBRHora } from '../ui.js';
import { escolha, salvarEscolha } from '../tema.js';
import { validarPaciente, TIPOS_SANGUE, ORDENS } from '../paciente-regras.js';
import { validarNovaSenha, resumoAcessos, MINUTOS_SEM_USO } from '../conta-regras.js';
import { baixarTudo, restaurar } from '../backup.js';
import { enviarFoto, removerFoto, urlDaFoto, TIPOS_FOTO } from '../foto.js';
import { iniciais } from '../paciente-regras.js';

// Avatar: foto, se houver; senão as iniciais. Usado aqui e no resumo.
export async function avatar(pac, classe = 'avatar') {
  const a = el('div', classe, iniciais(pac?.nome));
  a.setAttribute('aria-hidden', 'true');
  const url = await urlDaFoto(pac?.foto_path);
  if (url) { a.textContent = ''; const img = el('img'); img.src = url; img.alt = ''; a.append(img); }
  return a;
}

function blocoFoto(p) {
  const caixa = el('div', 'foto-cfg');
  const msg = el('p', 'erro');
  let atual = p?.foto_path ?? null;
  const lado = el('div', 'foto-lado');
  const entrada = el('input');
  Object.assign(entrada, { type: 'file', accept: TIPOS_FOTO.join(','), hidden: true });
  const escolher = botao(atual ? 'Trocar foto' : 'Escolher foto', 'btn leve', () => entrada.click());
  const tirar = botao('Remover foto', 'btn leve', async () => {
    tirar.disabled = true; msg.textContent = '';
    try { await removerFoto(atual); atual = null; await mostrar(); document.dispatchEvent(new CustomEvent('paciente-mudou')); }
    catch (e) { msg.className = 'erro'; msg.textContent = e.message; }
    tirar.disabled = false;
  });
  async function mostrar() {
    const a = await avatar({ ...p, foto_path: atual }, 'avatar grande');
    lado.replaceChildren(a);
    escolher.textContent = atual ? 'Trocar foto' : 'Escolher foto';
    tirar.hidden = !atual;
  }
  entrada.addEventListener('change', async () => {
    const arq = entrada.files[0]; entrada.value = '';
    if (!arq) return;
    escolher.disabled = true; msg.className = 'sub'; msg.textContent = 'Enviando…';
    try { atual = await enviarFoto(arq, atual); await mostrar(); msg.className = 'ok'; msg.textContent = 'Foto salva.'; }
    catch (e) { msg.className = 'erro'; msg.textContent = e.message; }
    escolher.disabled = false;
  });
  const acoes = el('div');
  acoes.append(el('p', 'sub', 'Aparece no círculo do resumo. Sem foto, ficam as iniciais. A foto é cortada em quadrado.'), el('div', 'linha'), msg);
  acoes.querySelector('.linha').append(escolher, tirar, entrada);
  caixa.append(lado, acoes);
  mostrar();
  return caixa;
}

const GRUPOS = [
  { chave: 'tema', titulo: 'Cores', ajuda: 'O modo escuro cansa menos a vista em ambiente com pouca luz.', opcoes: [
    ['auto', 'Automático', 'Segue o celular ou computador'], ['claro', 'Modo claro', 'Fundo branco'], ['escuro', 'Modo escuro', 'Fundo preto']] },
  { chave: 'tela', titulo: 'Formato da tela', ajuda: 'No automático o site se ajusta sozinho ao tamanho da tela.', opcoes: [
    ['auto', 'Automático', 'Ajusta ao tamanho da tela'], ['celular', 'Celular', 'Uma coluna, mais estreita'], ['computador', 'Computador', 'Versão larga, mesmo no celular']] },
  { chave: 'letra', titulo: 'Tamanho da letra', ajuda: 'Aumenta tudo: textos, números e gráficos.', opcoes: [
    ['normal', 'Normal', 'Tamanho padrão'], ['grande', 'Grande', 'Um pouco maior'], ['maior', 'Maior', 'Para ler de longe ou sem óculos']] },
  { chave: 'ordem', titulo: 'Ordem dos quadros no resumo', ajuda: 'Também dá para trocar direto no resumo, ao lado dos filtros.', opcoes: ORDENS.map(([v, t]) => [v, t, '']) },
];

function grupoOpcoes(g) {
  const fs = el('fieldset', 'card opcoes');
  fs.append(el('legend', null, g.titulo), el('p', 'sub', g.ajuda));
  const atual = escolha(g.chave);
  for (const [valor, nome, desc] of g.opcoes) {
    const lb = el('label', 'opcao');
    const r = el('input');
    Object.assign(r, { type: 'radio', name: g.chave, value: valor, checked: valor === atual });
    r.addEventListener('change', () => salvarEscolha(g.chave, valor));
    const t = el('span');
    t.append(el('b', null, nome));
    if (desc) t.append(el('small', null, desc));
    lb.append(r, t);
    fs.append(lb);
  }
  return fs;
}

function bloco(titulo, ajuda) {
  const fs = el('fieldset', 'card opcoes');
  fs.append(el('legend', null, titulo));
  if (ajuda) fs.append(el('p', 'sub', ajuda));
  return fs;
}

function formSenha() {
  const fs = bloco('Sua senha', `Por segurança, o site sai sozinho depois de ${MINUTOS_SEM_USO} minutos sem uso.`);
  const f = el('form', 'campos'), msg = el('p', 'erro');
  const g = el('div', 'grade-form');
  g.append(campo('Nova senha (mínimo 12 caracteres)', { name: 'nova', type: 'password', autocomplete: 'new-password', required: '' }),
    campo('Repita a nova senha', { name: 'repetida', type: 'password', autocomplete: 'new-password', required: '' }));
  const ok = el('button', 'btn', 'Trocar senha'); ok.type = 'submit';
  f.append(g, msg, ok);
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const erro = validarNovaSenha(f.nova.value, f.repetida.value);
    msg.className = 'erro'; msg.textContent = erro ?? '';
    if (erro) return;
    ok.disabled = true;
    const { error } = await supabase.auth.updateUser({ password: f.nova.value });
    ok.disabled = false;
    if (error) { msg.textContent = /same|different/i.test(error.message) ? 'A nova senha precisa ser diferente da atual.' : 'Não foi possível trocar a senha. Entre de novo e tente outra vez.'; return; }
    f.reset(); msg.className = 'ok'; msg.textContent = 'Senha trocada. Use a nova na próxima entrada.';
  });
  fs.append(f);
  return fs;
}

function formPaciente(p) {
  const fs = bloco('Dados do paciente', 'Aparecem no topo do resumo para os médicos. Só você pode mudar. Preencha só o que quiser mostrar.');
  fs.append(blocoFoto(p));
  const f = el('form', 'campos'), msg = el('p', 'erro');
  const g = el('div', 'grade-form');
  const v = (k) => (p?.[k] == null ? '' : String(p[k]));
  g.append(
    campo('Nome completo', { name: 'nome', required: '', maxlength: '120', value: v('nome') }),
    campo('Data de nascimento', { name: 'nascimento', type: 'date', value: v('nascimento') }),
    seletor('Sexo biológico', 'sexo', [['', 'Não informar'], ['masculino', 'Masculino'], ['feminino', 'Feminino']], v('sexo')),
    seletor('Tipo sanguíneo', 'tipo_sanguineo', [['', 'Não informar'], ...TIPOS_SANGUE.map((t) => [t, t])], v('tipo_sanguineo')),
    campo('Altura (cm)', { name: 'altura_cm', inputmode: 'decimal', value: v('altura_cm').replace('.', ',') }),
    campo('Peso (kg)', { name: 'peso_kg', inputmode: 'decimal', value: v('peso_kg').replace('.', ',') }),
    campo('Contato de emergência: nome', { name: 'emergencia_nome', maxlength: '120', value: v('emergencia_nome') }),
    campo('Parentesco', { name: 'emergencia_parentesco', maxlength: '60', value: v('emergencia_parentesco') }),
    campo('Telefone', { name: 'emergencia_telefone', type: 'tel', maxlength: '30', value: v('emergencia_telefone') }),
    campo('Convênio', { name: 'convenio', maxlength: '80', value: v('convenio') }),
    campo('Nº da carteirinha', { name: 'carteirinha', maxlength: '40', value: v('carteirinha') }),
  );
  const obs = campo('Aviso importante para todo médico (ex.: toma anticoagulante)', { tag: 'textarea', name: 'observacao', maxlength: '500', rows: '3' });
  obs.querySelector('textarea').value = v('observacao');
  const ok = el('button', 'btn', 'Salvar dados do paciente'); ok.type = 'submit';
  f.append(g, obs, msg, ok);
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const dados = validarPaciente(Object.fromEntries(new FormData(f)));
    msg.className = 'erro'; msg.textContent = dados.erro ?? '';
    if (dados.erro) return;
    ok.disabled = true;
    const { error } = await supabase.from('paciente').upsert({ id: true, ...dados, atualizado_em: new Date().toISOString() });
    ok.disabled = false;
    if (error) { msg.textContent = 'Não foi possível salvar. Confira os campos e tente de novo.'; return; }
    msg.className = 'ok'; msg.textContent = 'Dados salvos.';
    document.dispatchEvent(new CustomEvent('paciente-mudou'));
  });
  fs.append(f);
  return fs;
}

function formPrazo(p) {
  const fs = bloco('Acesso dos médicos', 'Prazo que já vem preenchido ao criar o acesso de um médico. Máximo de 2 anos (730 dias).');
  const f = el('form', 'campos'), msg = el('p', 'erro');
  const ok = el('button', 'btn leve', 'Salvar prazo'); ok.type = 'submit';
  const lin = el('div', 'campo-botao');
  lin.append(campo('Prazo padrão em dias', { name: 'dias', type: 'number', min: '1', max: '730', required: '', value: String(p?.prazo_padrao_dias ?? 30) }), ok);
  f.append(lin, msg);
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const dias = Number(f.dias.value);
    msg.className = 'erro';
    if (!Number.isInteger(dias) || dias < 1 || dias > 730) { msg.textContent = 'Use um número de 1 a 730 dias'; return; }
    const { error } = await supabase.from('paciente').upsert({ id: true, prazo_padrao_dias: dias });
    if (error) { msg.textContent = 'Não foi possível salvar.'; return; }
    msg.className = 'ok'; msg.textContent = `Prazo padrão: ${dias} dias.`;
  });
  fs.append(f);
  return fs;
}

async function blocoQuemAbriu() {
  const fs = bloco('Quem abriu o prontuário', 'Cada vez que alguém abre o resumo fica registrado. Últimos 500 registros.');
  const [{ data: regs, error: e1 }, { data: acessos, error: e2 }] = await Promise.all([
    supabase.from('registro_acesso').select('user_id, em').order('em', { ascending: false }).limit(500),
    supabase.from('acessos').select('user_id, papel, nome'),
  ]);
  if (e1 || e2) { fs.append(el('p', 'erro', 'Não foi possível carregar o registro.')); return fs; }
  const linhas = resumoAcessos(regs, acessos);
  if (!linhas.length) { fs.append(el('p', 'sub', 'Ninguém abriu ainda.')); return fs; }
  const r = el('div', 'rolar'), t = el('table'), th = el('thead'), hr = el('tr');
  for (const h of ['Quem', 'Última vez', 'Vezes']) { const x = el('th', null, h); x.scope = 'col'; hr.append(x); }
  th.append(hr);
  const tb = el('tbody');
  for (const l of linhas) {
    const tr = el('tr');
    for (const v of [l.nome, dataBRHora(l.ultima), String(l.vezes)]) tr.append(el('td', null, v));
    tb.append(tr);
  }
  t.append(th, tb); r.append(t); fs.append(r);
  return fs;
}

function blocoBackup() {
  const fs = bloco('Cópia de segurança', 'Baixe um arquivo .zip com todos os dados e laudos e guarde em lugar seguro. Para trazer tudo de volta, use "Restaurar de uma cópia".');
  const msg = el('p', 'erro');
  fs.append(botao('Baixar cópia de tudo', 'btn leve', async (ev) => {
    ev.target.disabled = true; msg.textContent = '';
    try { await baixarTudo(supabase); msg.className = 'ok'; msg.textContent = `Cópia baixada em ${dataBR(new Date().toISOString())}.`; }
    catch (e) { msg.className = 'erro'; msg.textContent = e.message; }
    ev.target.disabled = false;
  }));
  const zip = el('input');
  Object.assign(zip, { type: 'file', accept: '.zip,application/zip', hidden: true });
  zip.addEventListener('change', async () => {
    const arq = zip.files[0]; zip.value = '';
    if (!arq) return;
    if (!confirm(`Restaurar a cópia "${arq.name}"?

O que está na cópia volta para o prontuário. Itens com o mesmo código são substituídos pela versão da cópia; nada que existe hoje é apagado.`)) return;
    msg.className = 'sub';
    try {
      const p = await restaurar(supabase, arq, (t) => { msg.textContent = t; });
      msg.className = 'ok'; msg.textContent = `Cópia restaurada: ${p.total} registros e ${p.laudos.length} arquivos.`;
    } catch (e) { msg.className = 'erro'; msg.textContent = e.message; }
  });
  fs.append(el('div', 'linha'), msg);
  fs.querySelector('.linha:last-of-type').append(botao('Restaurar de uma cópia (.zip)', 'btn leve', () => zip.click()), zip);
  return fs;
}

export async function telaConfiguracoes(raiz, estado = {}) {
  const sec = el('section', 'config');
  sec.append(el('h2', null, 'Configurações'));
  const dono = estado.papel === 'dono';
  let p = null;
  // Computador: duas colunas (dados do paciente | blocos menores) e o registro de visitas embaixo, na largura toda.
  const grade = el('div', 'config-grade');
  const esq = el('div', 'config-col'), dir = el('div', 'config-col');
  const aparencia = el('div', 'opcoes-lado');
  aparencia.append(...GRUPOS.map(grupoOpcoes));
  if (dono) {
    const { data } = await supabase.from('paciente').select('*').maybeSingle();
    p = data;
    esq.append(el('h3', 'secao', 'Prontuário (só você vê esta parte)'), formPaciente(p));
    dir.append(el('h3', 'secao', 'Médicos e cópia'), formPrazo(p), blocoBackup(), el('h3', 'secao', 'Conta'), formSenha());
    grade.append(esq, dir);
    sec.append(grade, el('h3', 'secao', 'Aparência (vale só neste navegador)'), aparencia, el('h3', 'secao', 'Registro'), await blocoQuemAbriu());
  } else {
    sec.append(el('h3', 'secao', 'Aparência (vale só neste navegador)'), aparencia, el('h3', 'secao', 'Conta'), formSenha());
  }
  raiz.append(sec);
}
