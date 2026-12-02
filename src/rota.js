// Decide para onde a pessoa vai, conforme quem ela é. O banco confere de novo.
// estado: { sessao: null } para quem não entrou; senão { papel: 'dono'|'medico', aal }.
const SO_DONO = ['#/cadastro', '#/acessos'];
const ROTAS = ['#/painel', '#/configuracoes', ...SO_DONO];

export function destino(estado, hash) {
  if (!estado || estado.sessao === null || !estado.papel) return '#/entrar';
  if (estado.papel === 'dono' && estado.aal !== 'aal2') return '#/entrar';
  if (!ROTAS.includes(hash)) return '#/painel';
  if (SO_DONO.includes(hash) && estado.papel !== 'dono') return '#/painel';
  return hash;
}
