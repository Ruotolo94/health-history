// "Usuário" do login: um nome curto (vira e-mail interno) ou um e-mail de verdade.
export function emailDe(usuario) {
  const u = String(usuario ?? '').trim().toLowerCase();
  return u.includes('@') ? u : `${u}@prontuario.invalid`;
}
