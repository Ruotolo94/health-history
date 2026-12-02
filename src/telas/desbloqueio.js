// Primeira abertura (nome e senha opcional) e desbloqueio com senha.
import { comecar, desbloquear } from '../supabase.js';
import { validarNovaSenha } from '../conta-regras.js';
import { el, campo } from '../ui.js';

export const AVISO_SENHA = 'Se esquecer a senha, os dados não podem ser recuperados. Mantenha uma cópia de segurança (backup).';

export function telaComecar(raiz, pronto) {
  const f = el('form', 'campos'), msg = el('p', 'erro');
  const senhas = el('div', 'grade-form');
  senhas.append(campo('Senha (mínimo 12 caracteres; pode ser uma frase)', { name: 'nova', type: 'password', autocomplete: 'new-password' }),
    campo('Repita a senha', { name: 'repetida', type: 'password', autocomplete: 'new-password' }));
  senhas.hidden = true;
  const quer = el('label', 'opcao');
  const caixa = el('input'); caixa.type = 'checkbox'; caixa.name = 'quer';
  quer.append(caixa, el('span', null, 'Proteger com senha (recomendado se outras pessoas usam este aparelho)'));
  const aviso = el('p', 'aviso', AVISO_SENHA); aviso.hidden = true;
  caixa.addEventListener('change', () => { senhas.hidden = aviso.hidden = !caixa.checked; });
  const ok = el('button', 'btn', 'Começar'); ok.type = 'submit';
  f.append(el('h2', null, 'Bem-vindo'),
    el('p', 'sub', 'Seus dados ficam só neste aparelho. Nada é enviado para a internet.'),
    campo('Seu nome (aparece no topo do resumo)', { name: 'nome', required: '', maxlength: '120', autocomplete: 'name' }),
    quer, senhas, aviso, msg, ok);
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    msg.textContent = '';
    let senha = null;
    if (caixa.checked) {
      const erro = validarNovaSenha(f.nova.value, f.repetida.value);
      if (erro) { msg.textContent = erro; return; }
      senha = f.nova.value;
    }
    ok.disabled = true; ok.textContent = 'Preparando…';
    try { await comecar({ nome: f.nome.value.trim(), senha }); pronto(); }
    catch (e) { msg.textContent = e.message; ok.disabled = false; ok.textContent = 'Começar'; }
  });
  raiz.append(f);
}

export function telaDesbloqueio(raiz, pronto) {
  const f = el('form', 'campos'), msg = el('p', 'erro');
  const ok = el('button', 'btn', 'Abrir'); ok.type = 'submit';
  f.append(el('h2', null, 'Prontuário trancado'),
    campo('Senha', { name: 'senha', type: 'password', autocomplete: 'current-password', required: '', autofocus: '' }),
    msg, ok, el('p', 'sub', AVISO_SENHA));
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    ok.disabled = true; msg.textContent = '';
    const certo = await desbloquear(f.senha.value);
    ok.disabled = false;
    if (!certo) { msg.textContent = 'Senha errada. Tente de novo.'; f.senha.select(); return; }
    pronto();
  });
  raiz.append(f);
}
