// Ponto de entrada dos dados do app. O nome do arquivo ficou do projeto original:
// aqui não há Supabase nem servidor. Tudo fica no banco do próprio aparelho (src/banco/local.js).
import { abrirBanco, criarCliente } from './banco/local.js';
import { lerConfigCofre, conferirSenha, ligarSenha, trocarSenha, tirarSenha } from './banco/cofre.js';

let db = null;
let cliente = null; // null enquanto trancado
let cofreAtual = null; // guardado só na memória, para trocar ou tirar a senha sem pedir de novo

// As telas usam este objeto; ele aponta sempre para o cliente aberto no momento.
export const supabase = {
  from: (tabela) => exigir().from(tabela),
  storage: { from: (balde) => exigir().storage.from(balde) },
};

function exigir() {
  if (!cliente) throw new Error('O prontuário está trancado. Digite a senha.');
  return cliente;
}

const prometer = (req) => new Promise((ok, falha) => { req.onsuccess = () => ok(req.result); req.onerror = () => falha(req.error); });

export async function iniciar(nome = 'health-history') {
  db = await abrirBanco(nome);
  cliente = null;
  cofreAtual = null;
}

export async function lerConfig(chave) {
  return (await prometer(db.transaction(['config']).objectStore('config').get(chave))) ?? null;
}

export async function gravarConfig(chave, valor) {
  const tx = db.transaction(['config'], 'readwrite');
  tx.objectStore('config').put(valor, chave);
  await new Promise((ok, falha) => { tx.oncomplete = ok; tx.onerror = () => falha(tx.error); });
}

export async function temSenha() {
  return (await lerConfigCofre(db)) !== null;
}

// { novo } na primeira vez; { bloqueado } com senha e trancado; { aberto, papel } pronto para usar.
export async function sessaoAtual() {
  if (!db) await iniciar();
  if (!(await lerConfig('iniciado'))) return { novo: true };
  if (!cliente) {
    if (await temSenha()) return { bloqueado: true };
    cliente = criarCliente(db);
  }
  return { aberto: true, papel: 'dono' };
}

// dados: os dados básicos do paciente (nome, nascimento, altura...). nome sozinho também serve.
export async function comecar({ nome, senha, dados }) {
  cofreAtual = senha ? await ligarSenha(db, senha) : null;
  cliente = criarCliente(db, cofreAtual);
  const paciente = dados ?? (nome ? { nome } : null);
  if (paciente) await cliente.from('paciente').upsert({ id: true, ...paciente, atualizado_em: new Date().toISOString() });
  await gravarConfig('iniciado', new Date().toISOString());
  try { await navigator.storage?.persist?.(); } catch { /* o navegador pode recusar; os dados ficam assim mesmo */ }
}

export async function desbloquear(senha) {
  const cofre = await conferirSenha(senha, await lerConfigCofre(db));
  if (!cofre) return false;
  cofreAtual = cofre;
  cliente = criarCliente(db, cofre);
  return true;
}

export function trancar() {
  cliente = null;
  cofreAtual = null;
}

// Avisa as outras janelas do app quando a tranca muda, para elas recarregarem.
const canal = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('health-history');
canal?.unref?.();
export function aoMudarTrancaEmOutraJanela(fazer) {
  if (canal) canal.onmessage = (ev) => { if (ev.data === 'tranca-mudou') fazer(); };
}
const avisarOutrasJanelas = () => canal?.postMessage('tranca-mudou');

export async function ativarSenha(senha) {
  cofreAtual = await ligarSenha(db, senha);
  cliente = criarCliente(db, cofreAtual);
  avisarOutrasJanelas();
}

// Trocar ou tirar a senha pede a senha atual: quem pegar o aparelho aberto não consegue tirar a proteção.
export async function mudarSenha(atual, nova) {
  cofreAtual = await trocarSenha(db, await conferirAtual(atual), nova);
  cliente = criarCliente(db, cofreAtual);
  avisarOutrasJanelas();
}

export async function removerSenha(atual) {
  await tirarSenha(db, await conferirAtual(atual));
  cofreAtual = null;
  cliente = criarCliente(db);
  avisarOutrasJanelas();
}

async function conferirAtual(senha) {
  const cofre = await conferirSenha(senha, await lerConfigCofre(db));
  if (!cofre) throw new Error('A senha atual está errada.');
  return cofre;
}
