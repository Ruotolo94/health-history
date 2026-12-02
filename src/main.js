import './estilo.css';
import { supabase, sessaoAtual, temSenha, trancar, aoMudarTrancaEmOutraJanela } from './supabase.js';
import { destino } from './rota.js';
import { el, botao } from './ui.js';
import { telaComecar, telaDesbloqueio } from './telas/desbloqueio.js';
import { telaPainel } from './telas/painel.js';
import { telaCadastro } from './telas/cadastro.js';
import { telaConfiguracoes } from './telas/configuracoes.js';
import { telaImpressao } from './telas/impressao.js';
import { aplicarPreferencias, acompanharAparelho } from './tema.js';
import { expirou } from './conta-regras.js';
import { icone } from './icones.js';
import { definirIdioma, idiomaSalvo, traduzirTela, IDIOMAS, idiomaAtual, salvarIdioma } from './i18n.js';

definirIdioma(idiomaSalvo());
traduzirTela();
aplicarPreferencias();
acompanharAparelho();

const app = document.getElementById('app');
const TELAS = { '#/painel': telaPainel, '#/cadastro': telaCadastro, '#/configuracoes': telaConfiguracoes, '#/imprimir': telaImpressao };

// Com senha, tranca sozinho depois de 90 minutos sem uso.
let ultimoUso = Date.now();
for (const ev of ['pointerdown', 'keydown', 'scroll', 'touchstart']) addEventListener(ev, () => { ultimoUso = Date.now(); }, { passive: true });
async function conferirUso() {
  if (!expirou(ultimoUso, Date.now()) || !(await temSenha())) return;
  trancar();
  sessionStorage.setItem('trancouPorInatividade', '1');
  render();
}
setInterval(conferirUso, 30_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) conferirUso(); });

async function nomeDoPaciente() {
  const { data } = await supabase.from('paciente').select('nome').maybeSingle();
  return data?.nome || null;
}

async function render() {
  const estado = await sessaoAtual();
  const alvo = destino(estado, location.hash);
  if (alvo !== location.hash) history.replaceState(null, '', alvo);
  app.textContent = '';

  if (alvo === '#/comecar') return telaDeFora(telaComecar);
  if (alvo === '#/desbloquear') return telaDeFora(telaDesbloqueio);
  if (alvo === '#/imprimir') { const main = el('main', 'impressao'); app.append(main); return TELAS[alvo](main, estado); }

  const header = el('header');
  const dentro = el('div', 'in');
  const nome = await nomeDoPaciente();
  document.title = nome ? `Prontuário de ${nome}` : 'Health History';
  const marca = el('div', 'topo-marca');
  const texto = el('div');
  texto.append(el('span', 'rotulo', 'Prontuário'), el('h1', null, nome ?? 'Paciente'),
    el('p', null, 'Doenças, remédios, alergias e exames em um só lugar, para mostrar a qualquer médico.'));
  marca.append(icone('pulso', 'ico logo-ico'), texto);
  const nav = el('nav', 'topo-nav');
  nav.setAttribute('aria-label', 'Menu');
  const grupo = el('div', 'abas-topo');
  for (const [h, t, ic] of [['#/painel', 'Resumo', 'pulso'], ['#/cadastro', 'Editar prontuário', 'lapis'], ['#/configuracoes', 'Configurações', 'engrenagem']]) {
    const a = el('a'); a.href = h; a.append(icone(ic), el('span', null, t));
    if (h === alvo) a.setAttribute('aria-current', 'page');
    grupo.append(a);
  }
  nav.append(grupo);
  if (await temSenha()) {
    const sair = botao('', 'sair', () => { trancar(); render(); });
    sair.append(icone('cadeado'), el('span', null, 'Trancar'));
    nav.append(sair);
  }
  dentro.append(marca, nav);
  header.append(dentro);
  const main = el('main');
  app.append(header, main);

  await TELAS[alvo](main, estado);
}

// Telas antes de abrir o prontuário: painel da marca ao lado (em cima no celular) e o formulário.
// Não mostra o nome do paciente: quem pegar o aparelho trancado não sabe de quem é.
function telaDeFora(tela) {
  document.title = 'Health History';
  const caixa = el('div', 'tela-entrada');
  const marca = el('aside', 'marca');
  const logo = el('div', 'logo');
  logo.append(icone('pulso', 'ico logo-ico'), el('span', null, 'Health History'));
  const lista = el('ul', 'pontos');
  for (const [ic, t] of [
    ['historico', 'Doenças, remédios, alergias e exames organizados, com a evolução de cada resultado.'],
    ['local', 'Tudo fica só neste aparelho. Nada é enviado para a internet.'],
    ['cadeado', 'Funciona sem internet. Mostre ao médico na tela ou em PDF.'],
  ]) { const li = el('li'); li.append(icone(ic), el('span', null, t)); lista.append(li); }
  marca.append(logo, el('p', 'frase', 'O histórico de saúde em um só lugar, pronto para mostrar a qualquer médico.'), lista);
  const main = el('main', 'lado-form');
  // Idioma, escolhido antes de tudo (o nome dos idiomas não é traduzido).
  const idioma = el('label', 'idioma-entrada', 'Idioma / Language');
  const escolhaIdioma = el('select');
  escolhaIdioma.setAttribute('data-sem-traducao', '');
  for (const [v, nome] of IDIOMAS) { const o = el('option', null, nome); o.value = v; o.selected = v === idiomaAtual(); escolhaIdioma.append(o); }
  escolhaIdioma.addEventListener('change', () => { salvarIdioma(escolhaIdioma.value); location.reload(); });
  idioma.append(escolhaIdioma);
  main.append(idioma);
  if (sessionStorage.getItem('trancouPorInatividade')) {
    sessionStorage.removeItem('trancouPorInatividade');
    main.append(el('p', 'aviso', 'O prontuário trancou sozinho depois de 90 minutos sem uso.'));
  }
  caixa.append(marca, main);
  app.append(caixa);
  tela(main, () => { ultimoUso = Date.now(); history.replaceState(null, '', '#/painel'); render(); });
}

addEventListener('hashchange', render);
// Senha ligada, trocada ou tirada em outra janela: recarrega para usar a tranca nova.
aoMudarTrancaEmOutraJanela(() => location.reload());
document.addEventListener('paciente-mudou', async () => {
  const n = await nomeDoPaciente(); const h = document.querySelector('header h1');
  if (h) h.textContent = n ?? 'Paciente';
  document.title = n ? `Prontuário de ${n}` : 'Health History';
});
render();
