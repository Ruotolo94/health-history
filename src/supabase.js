import { createClient } from '@supabase/supabase-js';

// A sessão fica só nesta aba: ao fechar o navegador, sai (bom para computador de consultório).
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
  auth: { persistSession: true, storage: window.sessionStorage },
});

export { emailDe } from './usuario.js';

// { sessao: null } para quem não entrou; senão { papel, nome, expira_em, revogado, aal, proximoAal }.
export async function sessaoAtual() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { sessao: null };
  const { data: nivel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const { data: acesso } = await supabase
    .from('acessos').select('papel, nome, expira_em, revogado').eq('user_id', session.user.id).maybeSingle();
  if (!acesso) return { sessao: null, semAcesso: true };
  return { ...acesso, aal: nivel?.currentLevel, proximoAal: nivel?.nextLevel };
}
