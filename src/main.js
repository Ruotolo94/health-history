import './estilo.css';
import { supabase, sessaoAtual } from './supabase.js';
import { destino } from './rota.js';
import { el, botao, dataBR } from './ui.js';
import { telaEntrada } from './telas/entrada.js';
import { telaPainel } from './telas/painel.js';
import { telaCadastro } from './telas/cadastro.js';
import { telaAcessos } from './telas/acessos.js';
import { telaConfiguracoes } from './telas/configuracoes.js';
import { aplicarPreferencias, acompanharAparelho } from './tema.js';
import { expirou } from './conta-regras.js';
import { icone } from './icones.js';

aplicarPreferencias();
acompanharAparelho();

const app = document.getElementById('app');
const TELAS = { '#/painel': telaPainel, '#/cadastro': telaCadastro, '#/acessos': telaAcessos, '#/configuracoes': telaConfiguracoes };

// Sai sozinho depois de 90 minutos sem uso (computador de consultório).
const USO = 'ultimoUso';
const marcarUso = () => { try { localStorage.setItem(USO, String(Date.now())); } catch { /* sem armazenamento */ } };
let logado = false;
async function conferirUso() {
  if (!logado) return;
  const ultimo = Number(localStorage.getItem(USO) || Date.now());
  if (expirou(ultimo, Date.now())) {
    logado = false;
    await supabase.auth.signOut();
    sessionStorage.setItem('saiuPorInatividade', '1');
    history.replaceState(null, '', '#/entrar');
    render();
  }
}
for (const ev of ['pointerdown', 'keydown', 'scroll', 'touchstart']) addEventListener(ev, marcarUso, { passive: true });
setInterval(conferirUso, 30_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) conferirUso(); });

async function nomeDoPaciente() {
  const { data } = await supabase.from('paciente').select('nome').maybeSingle();
  return data?.nome || null;
}

async function render() {
  const estado = await sessaoAtual();
  if (estado.papel) {
    if (!logado) { logado = true; await conferirUso(); if (!logado) return; }
  } else logado = false;
  const alvo = destino(estado, location.hash);
  if (alvo !== location.hash) history.replaceState(null, '', alvo);
  app.textContent = '';

  if (alvo === '#/entrar') return telaDeEntrada();

  const header = el('header');
  const dentro = el('div', 'in');
  const subtitulo = estado.papel === 'medico' ? 'Resumo do paciente para a consulta. Você pode ver, mas não alterar.'
    : 'Doenças, remédios, alergias e exames em um só lugar, para mostrar a qualquer médico.';
  const nome = await nomeDoPaciente();
  document.title = nome ? `Prontuário de ${nome}` : 'Prontuário';
  const marca = el('div', 'topo-marca');
  const texto = el('div');
  texto.append(el('span', 'rotulo', 'Prontuário'), el('h1', null, nome ?? 'Paciente'), el('p', null, subtitulo));
  marca.append(icone('pulso', 'ico logo-ico'), texto);
  const nav = el('nav', 'topo-nav');
  nav.setAttribute('aria-label', 'Menu');
  const abas = estado.papel === 'dono'
    ? [['#/painel', 'Resumo', 'pulso'], ['#/cadastro', 'Editar prontuário', 'lapis'], ['#/acessos', 'Acesso dos médicos', 'cadeado'], ['#/configuracoes', 'Configurações', 'engrenagem']]
    : [['#/painel', 'Resumo', 'pulso'], ['#/configuracoes', 'Configurações', 'engrenagem']];
  const grupo = el('div', 'abas-topo');
  for (const [h, t, ic] of abas) {
    const a = el('a'); a.href = h; a.append(icone(ic), el('span', null, t));
    if (h === alvo) a.setAttribute('aria-current', 'page');
    grupo.append(a);
  }
  nav.append(grupo);
  if (estado.papel !== 'dono') nav.append(el('span', 'demo', `Acesso até ${dataBR(estado.expira_em)}`));
  const sair = botao('', 'sair', async () => { await supabase.auth.signOut(); history.replaceState(null, '', '#/entrar'); render(); });
  sair.append(icone('sair'), el('span', null, 'Sair'));
  nav.append(sair);
  dentro.append(marca, nav);
  header.append(dentro);
  const main = el('main');
  app.append(header, main);

  await TELAS[alvo](main, estado);
}

// Tela de entrada: painel da marca à esquerda (em cima no celular) e o formulário ao lado.
// Não mostra o nome do paciente: quem achar o link não sabe de quem é.
function telaDeEntrada() {
  document.title = 'Prontuário';
  const tela = el('div', 'tela-entrada');
  const marca = el('aside', 'marca');
  const logo = el('div', 'logo');
  logo.append(icone('pulso', 'ico logo-ico'), el('span', null, 'Prontuário'));
  const lista = el('ul', 'pontos');
  for (const [ic, t] of [
    ['historico', 'Doenças, remédios, alergias e exames organizados, com a evolução de cada resultado.'],
    ['cadeado', 'Cada médico entra com a própria senha, por tempo limitado.'],
    ['local', 'Dados guardados no Brasil, com acesso protegido.'],
  ]) { const li = el('li'); li.append(icone(ic), el('span', null, t)); lista.append(li); }
  marca.append(logo, el('p', 'frase', 'O histórico de saúde em um só lugar, pronto para mostrar a qualquer médico.'), lista);
  const main = el('main', 'lado-form');
  if (sessionStorage.getItem('saiuPorInatividade')) {
    sessionStorage.removeItem('saiuPorInatividade');
    main.append(el('p', 'aviso', 'Você saiu automaticamente depois de 90 minutos sem uso. Entre de novo.'));
  }
  tela.append(marca, main);
  app.append(tela);
  telaEntrada(main, () => { marcarUso(); history.replaceState(null, '', '#/painel'); render(); });
}

addEventListener('hashchange', render);
document.addEventListener('paciente-mudou', async () => {
  const n = await nomeDoPaciente(); const h = document.querySelector('header h1');
  if (h) h.textContent = n ?? 'Paciente';
  document.title = n ? `Prontuário de ${n}` : 'Prontuário';
});
render();
