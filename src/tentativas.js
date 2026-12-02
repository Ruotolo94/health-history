// Espera crescente depois de várias senhas (ou códigos) errados neste navegador.
// 5 erros: 1 minuto. Cada erro a mais dobra a espera, até 30 minutos. Acertar zera.
// O Supabase também limita tentativas no servidor, por endereço de internet.
const CHAVE = 'tentativasLogin';
export const LIVRES = 5;

export function segundosDeEspera(falhas) {
  if (falhas < LIVRES) return 0;
  return Math.min(60 * 2 ** (falhas - LIVRES), 30 * 60);
}

export function textoEspera(seg) {
  const m = Math.ceil(seg / 60);
  return seg < 60 ? `${seg} segundos` : m === 1 ? '1 minuto' : `${m} minutos`;
}

const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) ?? { falhas: 0, ate: 0 }; } catch { return { falhas: 0, ate: 0 }; } };
const gravar = (v) => { try { localStorage.setItem(CHAVE, JSON.stringify(v)); } catch { /* sem armazenamento */ } };

// Quantos segundos ainda faltam para poder tentar de novo (0 = pode).
export const faltam = (agora = Date.now()) => Math.max(0, Math.ceil((ler().ate - agora) / 1000));

export function registrarErro(agora = Date.now()) {
  const v = ler();
  v.falhas += 1;
  v.ate = agora + segundosDeEspera(v.falhas) * 1000;
  gravar(v);
  return { falhas: v.falhas, espera: segundosDeEspera(v.falhas), restantes: Math.max(0, LIVRES - v.falhas) };
}

export const registrarAcerto = () => gravar({ falhas: 0, ate: 0 });
