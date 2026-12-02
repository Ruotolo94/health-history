import { supabase, emailDe, sessaoAtual } from '../supabase.js';
import { el, campo } from '../ui.js';
import { faltam, registrarErro, registrarAcerto, textoEspera } from '../tentativas.js';

const ERRO_LOGIN = 'Usuário ou senha incorretos';

// Mostra a espera e libera o botão quando ela acaba.
function esperar(erro, botao, prefixo) {
  const seg = faltam();
  if (!seg) { botao.disabled = false; return false; }
  botao.disabled = true;
  erro.textContent = `${prefixo}Muitas tentativas erradas. Por segurança, espere ${textoEspera(seg)} para tentar de novo.`;
  setTimeout(() => { if (!faltam()) { botao.disabled = false; erro.textContent = ''; } else esperar(erro, botao, prefixo); }, Math.min(seg, 15) * 1000);
  return true;
}

function avisoErro(base, r) {
  return r.restantes > 0 && r.restantes <= 2 ? `${base}. ${r.restantes > 1 ? `Restam ${r.restantes} tentativas` : "Resta 1 tentativa"} antes de uma espera.` : base + '.';
}

export function telaEntrada(raiz, aoEntrar) {
  const caixa = el('div', 'card entrada');
  raiz.append(caixa);
  passoSenha();

  function passoSenha() {
    caixa.textContent = '';
    const f = el('form', 'campos');
    const erro = el('p', 'erro');
    const ok = el('button', 'btn', 'Entrar');
    ok.type = 'submit';
    f.append(el('h2', null, 'Entrar'), el('p', 'sub', 'Use o usuário ou e-mail e a senha que você recebeu.'),
      campo('Usuário ou e-mail', { name: 'usuario', autocomplete: 'username', required: '', autocapitalize: 'none' }),
      campo('Senha', { name: 'senha', type: 'password', autocomplete: 'current-password', required: '' }),
      erro, ok);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      erro.textContent = '';
      if (esperar(erro, ok, '')) return;
      ok.disabled = true;
      const { error } = await supabase.auth.signInWithPassword({ email: emailDe(f.usuario.value), password: f.senha.value });
      if (error) {
        const r = /rate|too many/i.test(error.message) ? null : registrarErro();
        erro.textContent = r ? avisoErro(ERRO_LOGIN, r) : 'Muitas tentativas. Espere alguns minutos e tente de novo.';
        ok.disabled = false;
        if (r) esperar(erro, ok, erro.textContent + ' ');
        return;
      }
      registrarAcerto();
      await depoisDaSenha();
    });
    caixa.append(f);
    esperar(erro, ok, '');
  }

  async function depoisDaSenha() {
    const s = await sessaoAtual();
    if (s.sessao === null) {
      await supabase.auth.signOut();
      return aviso('Este usuário não tem acesso ao prontuário.');
    }
    if (s.papel === 'medico') {
      if (s.revogado || !s.expira_em || new Date(s.expira_em) <= new Date()) {
        await supabase.auth.signOut();
        return aviso('Seu acesso venceu ou foi encerrado. Peça um novo acesso ao paciente.');
      }
      return aoEntrar();
    }
    if (s.aal === 'aal2') return aoEntrar();
    const { data } = await supabase.auth.mfa.listFactors();
    const fator = data?.totp?.find((x) => x.status === 'verified');
    if (fator) return passoCodigo(fator.id);
    return cadastrarAutenticador();
  }

  function passoCodigo(factorId, extra) {
    caixa.textContent = '';
    const f = el('form', 'campos');
    const erro = el('p', 'erro');
    const ok = el('button', 'btn', 'Confirmar');
    ok.type = 'submit';
    f.append(el('h2', null, 'Segunda etapa'));
    if (extra) f.append(extra);
    f.append(campo('Código do app autenticador', { name: 'codigo', inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9]{6}', maxlength: '6', required: '' }), erro, ok);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      erro.textContent = '';
      if (esperar(erro, ok, '')) return;
      ok.disabled = true;
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: f.codigo.value.trim() });
      if (error) {
        const r = registrarErro();
        erro.textContent = avisoErro('Código incorreto ou vencido. Tente o código novo', r);
        ok.disabled = false;
        esperar(erro, ok, erro.textContent + ' ');
        return;
      }
      registrarAcerto();
      aoEntrar();
    });
    caixa.append(f);
    f.codigo.focus();
  }

  async function cadastrarAutenticador() {
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Prontuário' });
    if (error) return aviso('Não foi possível preparar a segunda etapa. Tente de novo.');
    const ajuda = el('div', 'aviso');
    const img = el('img', 'qr');
    img.src = data.totp.qr_code;
    img.alt = 'QR code para o app autenticador';
    ajuda.append(
      el('p', null, 'Primeira entrada: abra o app autenticador no celular (Google Authenticator, Microsoft Authenticator ou outro), toque em adicionar e leia este QR code.'),
      img,
      el('p', null, 'Se não conseguir ler, digite esta chave no app:'),
      el('code', 'segredo', data.totp.secret),
      el('p', null, 'Depois, digite abaixo o código de 6 números que aparece no app.'));
    passoCodigo(data.id, ajuda);
  }

  function aviso(texto) {
    caixa.textContent = '';
    const voltar = el('button', 'btn leve', 'Voltar');
    voltar.type = 'button';
    voltar.addEventListener('click', passoSenha);
    caixa.append(el('p', 'aviso', texto), voltar);
  }
}
