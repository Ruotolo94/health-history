// Foto do paciente: recortada em quadrado, reduzida e salva como JPG (isso também apaga dados escondidos da foto, como local).
import { supabase } from './supabase.js';

export const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];
export const LADO = 320;

// Recorte central em quadrado: devolve a área da imagem original a usar.
export function recorteQuadrado(largura, altura) {
  const lado = Math.min(largura, altura);
  return { x: Math.round((largura - lado) / 2), y: Math.round((altura - lado) / 2), lado };
}

export const caminhoFoto = (agora = Date.now()) => `paciente/foto-${agora}.jpg`;

async function paraJpg(arquivo) {
  const bmp = await createImageBitmap(arquivo);
  const r = recorteQuadrado(bmp.width, bmp.height);
  const c = document.createElement('canvas');
  c.width = c.height = LADO;
  c.getContext('2d').drawImage(bmp, r.x, r.y, r.lado, r.lado, 0, 0, LADO, LADO);
  bmp.close?.();
  return new Promise((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('Não foi possível ler a foto'))), 'image/jpeg', 0.85));
}

export async function enviarFoto(arquivo, anterior) {
  if (!TIPOS_FOTO.includes(arquivo.type)) throw new Error('Use uma foto JPG, PNG ou WEBP');
  if (arquivo.size > 15 * 1024 * 1024) throw new Error('Foto muito grande (máximo 15 MB)');
  const jpg = await paraJpg(arquivo);
  const caminho = caminhoFoto();
  const up = await supabase.storage.from('laudos').upload(caminho, jpg, { contentType: 'image/jpeg' });
  if (up.error) throw new Error('Não foi possível enviar a foto');
  const { error } = await supabase.from('paciente').upsert({ id: true, foto_path: caminho });
  if (error) { await supabase.storage.from('laudos').remove([caminho]); throw new Error('Não foi possível salvar a foto'); }
  if (anterior) await supabase.storage.from('laudos').remove([anterior]);
  return caminho;
}

export async function removerFoto(anterior) {
  const { error } = await supabase.from('paciente').upsert({ id: true, foto_path: null });
  if (error) throw new Error('Não foi possível remover a foto');
  if (anterior) await supabase.storage.from('laudos').remove([anterior]);
}

// Baixa a foto e devolve um endereço local (blob:), permitido pela política de segurança do site.
export async function urlDaFoto(caminho) {
  if (!caminho) return null;
  const { data, error } = await supabase.storage.from('laudos').download(caminho);
  return error ? null : URL.createObjectURL(data);
}
