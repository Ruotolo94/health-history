import { supabase } from '../supabase.js';
import { estadoAcesso, TEXTO_ESTADO, loginDoMedico } from '../acessos-regras.js';
import { el, campo, botao, dataBR, dataBRHora } from '../ui.js';

export async function telaAcessos(raiz) {
  const sec = el('section');
  sec.append(el('h2', null, 'Acessos dos médicos'),
    el('p', 'sub', 'Cada médico recebe um usuário próprio, só para ver. O acesso vence sozinho no prazo, e você pode cortar antes.'));
  const lista = el('div', 'card');
  const nova = el('div', 'card');
  const inativosCaixa = el('div', 'card inativos');
  sec.append(lista, el('h2', null, 'Criar acesso'), nova, el('h2', null, 'Inativos'),
    el('p', 'sub', 'Acessos cortados ou vencidos. Reative para liberar de novo pelo prazo padrão, ou desative para apagar o login de vez.'), inativosCaixa);
  raiz.append(sec);

  async function carregar() {
    lista.textContent = '';
    const [{ data: acessos, error }, { data: registros }] = await Promise.all([
      supabase.from('acessos').select('*').eq('papel', 'medico').order('criado_em', { ascending: false }),
      supabase.from('registro_acesso').select('user_id, em').order('em', { ascending: false }).limit(500),
    ]);
    if (error) { lista.append(el('p', 'aviso', 'Não foi possível carregar os acessos.')); return; }
    if (!acessos.length) { lista.append(el('p', null, 'Nenhum médico com acesso ainda.')); return; }
    const ultimo = new Map();
    for (const r of registros ?? []) if (!ultimo.has(r.user_id)) ultimo.set(r.user_id, r.em);
    const { data: pac } = await supabase.from('paciente').select('prazo_padrao_dias').maybeSingle();
    const prazo = pac?.prazo_padrao_dias ?? 30;
    const ativos = acessos.filter((a) => estadoAcesso(a) === 'ativo');
    const inativos = acessos.filter((a) => estadoAcesso(a) !== 'ativo');

    function linha(a) {
      const est = estadoAcesso(a);
      const li = el('li', 'acesso');
      const info = el('div', 'acesso-info');
      const topo = el('div', 'acesso-topo');
      topo.append(el('strong', null, a.nome), el('span', 'etiqueta ' + est, TEXTO_ESTADO[est]));
      info.append(topo, el('small', null, `${est === 'ativo' ? 'Vale até' : est === 'vencido' ? 'Venceu em' : 'Prazo era'} ${dataBR(a.expira_em)} · último acesso: ${ultimo.has(a.user_id) ? dataBRHora(ultimo.get(a.user_id)) : 'nunca'}`));
      const acoes = el('div', 'linha');
      if (est === 'ativo') {
        acoes.append(botao('Mais 7 dias', 'btn leve', async () => {
          const base = Math.max(Date.now(), new Date(a.expira_em).getTime());
          await supabase.from('acessos').update({ expira_em: new Date(base + 7 * 86_400_000).toISOString() }).eq('user_id', a.user_id);
          carregar();
        }), botao('Cortar acesso', 'btn perigo', async () => {
          if (!confirm(`Cortar o acesso de ${a.nome} agora? Ele vai para a lista de inativos e pode ser reativado depois.`)) return;
          await supabase.from('acessos').update({ revogado: true }).eq('user_id', a.user_id);
          carregar();
        }));
      } else {
        acoes.append(botao(`Reativar por ${prazo} dias`, 'btn leve', async () => {
          await supabase.from('acessos').update({ revogado: false, expira_em: new Date(Date.now() + prazo * 86_400_000).toISOString() }).eq('user_id', a.user_id);
          carregar();
        }), botao('Desativar login', 'btn perigo', async (ev) => {
          if (!confirm(`Apagar de vez o login de ${a.nome}?

Isso não tem volta: a conta e o registro de visitas dela somem. Para dar acesso de novo, será preciso criar um acesso novo.`)) return;
          ev.target.disabled = true;
          const { error } = await supabase.functions.invoke('apagar-medico', { body: { user_id: a.user_id } });
          if (error) { alert('Não foi possível apagar o login. Tente de novo.'); ev.target.disabled = false; return; }
          carregar();
        }));
      }
      li.append(info, acoes);
      return li;
    }

    const ul = el('ul', 'lista-cad');
    if (!ativos.length) ul.append(el('li', 'sub', 'Nenhum médico com acesso ativo agora.'));
    ativos.forEach((a) => ul.append(linha(a)));
    lista.append(ul);
    inativosCaixa.textContent = '';
    if (inativos.length) {
      const u2 = el('ul', 'lista-cad');
      inativos.forEach((a) => u2.append(linha(a)));
      inativosCaixa.append(u2);
    } else inativosCaixa.append(el('p', 'sub', 'Nenhum acesso inativo.'));
  }

  async function formulario() {
    nova.textContent = '';
    const { data: pac } = await supabase.from('paciente').select('prazo_padrao_dias').maybeSingle();
    const padrao = String(pac?.prazo_padrao_dias ?? 30);
    const f = el('form', 'campos'), erro = el('p', 'erro'), grade = el('div', 'grade-form');
    grade.append(campo('Nome do médico', { name: 'nome', required: '' }),
      campo('E-mail do médico (será o login)', { name: 'usuario', inputmode: 'email', required: '', autocapitalize: 'none', autocomplete: 'off', placeholder: 'dra.ana@clinica.com.br' }),
      campo('Prazo em dias (até 730 = 2 anos)', { name: 'dias', type: 'number', min: '1', max: '730', value: padrao, required: '' }));
    const ok = el('button', 'btn', 'Criar acesso'); ok.type = 'submit';
    f.append(grade, erro, ok);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault(); erro.textContent = '';
      const login = loginDoMedico(f.usuario.value);
      if (login.erro) { erro.textContent = login.erro; return; }
      ok.disabled = true;
      const { data, error } = await supabase.functions.invoke('criar-medico', {
        body: { nome: f.nome.value, usuario: login.usuario, dias: Number(f.dias.value) },
      });
      if (error || !data?.senha) {
        let msg = 'Não foi possível criar o acesso.';
        try { msg = (await error.context.json()).erro ?? msg; } catch { /* mantém a mensagem padrão */ }
        erro.textContent = msg; ok.disabled = false; return;
      }
      nova.textContent = '';
      const aviso = el('div', 'aviso');
      aviso.append(el('p', null, 'Anote agora: a senha não aparece de novo. Envie ao médico junto com o endereço do site.'),
        el('p', null, `Login: ${data.usuario}`), el('p', null, `Senha: ${data.senha}`), el('p', null, `Válido até: ${dataBRHora(data.expira_em)}`));
      nova.append(aviso, botao('Pronto, anotei', 'btn', () => { formulario(); }));
      carregar();
    });
    nova.append(f);
  }

  formulario();
  await carregar();
}
