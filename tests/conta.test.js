import { describe, it, expect } from 'vitest';
import { expirou, validarNovaSenha } from '../src/conta-regras.js';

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
