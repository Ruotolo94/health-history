export function estadoAcesso(a, agora = new Date()) {
  if (a.revogado) return 'cortado';
  if (!a.expira_em || new Date(a.expira_em) <= agora) return 'vencido';
  return 'ativo';
}

export const TEXTO_ESTADO = { ativo: 'Ativo', vencido: 'Vencido', cortado: 'Cortado' };

// Login do médico: o e-mail dele ou um usuário curto (que vira e-mail interno, sem caixa de entrada).
// A mesma regra está em supabase/functions/criar-medico/index.ts; mude as duas juntas.
export function loginDoMedico(texto) {
  const u = String(texto ?? '').trim().toLowerCase();
  if (!u) return { erro: 'Informe o e-mail do médico' };
  if (u.includes('@')) {
    if (u.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u)) return { erro: 'E-mail inválido. Confira, ex.: dra.ana@clinica.com.br' };
    return { usuario: u, email: u };
  }
  if (!/^[a-z0-9][a-z0-9._-]{2,30}$/.test(u)) return { erro: 'Use o e-mail do médico ou um usuário curto, sem espaços nem acentos (ex.: dr.teste)' };
  return { usuario: u, email: `${u}@prontuario.invalid` };
}
