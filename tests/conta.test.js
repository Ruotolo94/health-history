import { describe, it, expect } from 'vitest';
import { expirou, validarNovaSenha, resumoAcessos } from '../src/conta-regras.js';

describe('saída automática', () => {
  const t0 = Date.UTC(2026, 11, 1, 10, 0);
  it('89 minutos parado: continua', () => expect(expirou(t0, t0 + 89 * 60_000)).toBe(false));
  it('90 minutos parado: sai', () => expect(expirou(t0, t0 + 90 * 60_000)).toBe(true));
});

describe('validarNovaSenha', () => {
  it('curta', () => expect(validarNovaSenha('abc', 'abc')).toMatch(/12 caracteres/));
  it('diferentes', () => expect(validarNovaSenha('senha-bem-longa-1', 'senha-bem-longa-2')).toMatch(/não são iguais/));
  it('espaço nas pontas', () => expect(validarNovaSenha(' senha-bem-longa', ' senha-bem-longa')).toMatch(/espaço/));
  it('boa', () => expect(validarNovaSenha('senha-bem-longa-1', 'senha-bem-longa-1')).toBeNull());
});

describe('resumoAcessos', () => {
  // Dados fictícios.
  const acessos = [{ user_id: 'd', papel: 'dono', nome: 'X' }, { user_id: 'm', papel: 'medico', nome: 'Dra. Ana' }];
  const regs = [
    { user_id: 'm', em: '2026-11-30T10:00:00Z' }, { user_id: 'm', em: '2026-12-01T09:00:00Z' },
    { user_id: 'd', em: '2026-11-29T08:00:00Z' }, { user_id: 'z', em: '2026-11-01T08:00:00Z' },
  ];
  it('agrupa por pessoa, mais recente primeiro', () => {
    expect(resumoAcessos(regs, acessos)).toEqual([
      { nome: 'Dra. Ana', vezes: 2, ultima: '2026-12-01T09:00:00Z' },
      { nome: 'Você (paciente)', vezes: 1, ultima: '2026-11-29T08:00:00Z' },
      { nome: 'Acesso apagado', vezes: 1, ultima: '2026-11-01T08:00:00Z' },
    ]);
  });
});
