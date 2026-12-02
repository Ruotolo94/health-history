// Regras da senha: tranca automática por falta de uso e escolha da senha.
export const MINUTOS_SEM_USO = 90;

export const expirou = (ultimoUso, agora, minutos = MINUTOS_SEM_USO) => agora - ultimoUso >= minutos * 60_000;

export function validarNovaSenha(nova, repetida) {
  const n = String(nova ?? '');
  if (n.length < 12) return 'A senha precisa ter pelo menos 12 caracteres';
  if (n.length > 72) return 'A senha pode ter no máximo 72 caracteres';
  if (!n.trim() || n !== n.trim()) return 'A senha não pode começar nem terminar com espaço';
  if (n !== String(repetida ?? '')) return 'As duas senhas não são iguais';
  return null;
}
