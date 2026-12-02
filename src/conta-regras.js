// Regras da conta: saída automática por falta de uso e troca de senha.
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

// Quem abriu o prontuário: junta o registro com o nome de cada acesso, do mais recente para o mais antigo.
export function resumoAcessos(registros, acessos) {
  const nomes = new Map(acessos.map((a) => [a.user_id, a.papel === 'dono' ? 'Você (paciente)' : a.nome]));
  const porPessoa = new Map();
  for (const r of registros) {
    const p = porPessoa.get(r.user_id) ?? { nome: nomes.get(r.user_id) ?? 'Acesso apagado', vezes: 0, ultima: r.em };
    p.vezes++;
    if (r.em > p.ultima) p.ultima = r.em;
    porPessoa.set(r.user_id, p);
  }
  return [...porPessoa.values()].sort((a, b) => b.ultima.localeCompare(a.ultima));
}
