// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { segundosDeEspera, textoEspera, faltam, registrarErro, registrarAcerto } from '../src/tentativas.js';

beforeEach(() => localStorage.clear());

describe('espera após erros', () => {
  it('4 erros: sem espera; 5: 1 min; 6: 2 min; teto de 30 min', () => {
    expect([4, 5, 6, 7, 20].map(segundosDeEspera)).toEqual([0, 60, 120, 240, 1800]);
  });
  it('texto em português', () => {
    expect(textoEspera(30)).toBe('30 segundos');
    expect(textoEspera(60)).toBe('1 minuto');
    expect(textoEspera(121)).toBe('3 minutos');
  });
  it('bloqueia depois do quinto erro e libera ao acertar', () => {
    const t = 1_000_000;
    for (let i = 0; i < 4; i++) expect(registrarErro(t).espera).toBe(0);
    expect(faltam(t)).toBe(0);
    expect(registrarErro(t)).toMatchObject({ falhas: 5, espera: 60, restantes: 0 });
    expect(faltam(t + 10_000)).toBe(50);
    expect(faltam(t + 61_000)).toBe(0);
    registrarAcerto();
    expect(faltam(t)).toBe(0);
    expect(registrarErro(t).falhas).toBe(1);
  });
});
