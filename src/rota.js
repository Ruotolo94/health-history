// Decide para qual tela ir.
// estado: { novo: true } na primeira abertura; { bloqueado: true } com senha e ainda trancado; { aberto: true } pronto para usar.
const ROTAS = ['#/painel', '#/cadastro', '#/configuracoes', '#/imprimir'];

export function destino(estado, hash) {
  if (estado?.novo) return '#/comecar';
  if (!estado?.aberto) return '#/desbloquear';
  return ROTAS.includes(hash) ? hash : '#/painel';
}
