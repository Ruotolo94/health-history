import { describe, it, expect, vi } from 'vitest';
vi.mock('../src/supabase.js', () => ({ supabase: {} }));
const { recorteQuadrado, caminhoFoto } = await import('../src/foto.js');

describe('foto do paciente', () => {
  it('recorte central de foto deitada', () => expect(recorteQuadrado(400, 300)).toEqual({ x: 50, y: 0, lado: 300 }));
  it('recorte central de foto em pé', () => expect(recorteQuadrado(300, 500)).toEqual({ x: 0, y: 100, lado: 300 }));
  it('caminho aceito pela regra do banco', () => expect(caminhoFoto(1796160000000)).toMatch(/^paciente\/foto-[0-9]+\.jpg$/));
});
