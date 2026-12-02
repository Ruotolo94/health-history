import { describe, it, expect } from 'vitest';
import { situacao, variacao, escala, lerNumero, agrupar, TEXTO_SITUACAO } from '../src/logica.js';

describe('situacao', () => {
  const f = (valor, ref_min, ref_max) => ({ valor, ref_min, ref_max });
  it('acima da faixa', () => expect(situacao([f(104, 70, 99)])).toBe('acima'));
  it('abaixo da faixa', () => expect(situacao([f(69, 70, 99)])).toBe('abaixo'));
  it('no limite conta como dentro', () => expect(situacao([f(99, 70, 99)])).toBe('dentro'));
  it('sem faixa', () => expect(situacao([f(81.7, null, null)])).toBe('sem_ref'));
  it('só limite máximo', () => expect(situacao([f(131, null, 129)])).toBe('acima'));
  it('pressão com um valor acima', () => expect(situacao([f(134, 90, 129), f(87, 60, 84)])).toBe('acima'));
  it('pressão dentro', () => expect(situacao([f(124, 90, 129), f(79, 60, 84)])).toBe('dentro'));
  it('acima ganha de abaixo', () => expect(situacao([f(50, 60, 84), f(140, 90, 129)])).toBe('acima'));
  it('textos da tela', () => expect(TEXTO_SITUACAO).toEqual({
    dentro: 'Dentro da referência', acima: 'Acima da referência',
    abaixo: 'Abaixo da referência', sem_ref: 'Sem faixa de referência',
  }));
});

describe('variacao', () => {
  it('duas séries', () => expect(variacao([134, 87], [128, 82], 0)).toBe('+6 / +5'));
  it('decimal com vírgula', () => expect(variacao([5.4], [5.5], 1)).toBe('-0,1'));
  it('primeira medição', () => expect(variacao([94], null, 0)).toBe('primeira medição'));
  it('sem mudança', () => expect(variacao([1.3], [1.3], 2)).toBe('0,00'));
});

describe('lerNumero', () => {
  it('vírgula decimal', () => expect(lerNumero('5,4')).toBe(5.4));
  it('milhar com ponto', () => expect(lerNumero('1.000,5')).toBe(1000.5));
  it('ponto decimal', () => expect(lerNumero('7.6')).toBe(7.6));
  it('milhar sem vírgula (plaquetas)', () => expect(lerNumero('252.000')).toBe(252000));
  it('texto inválido', () => expect(lerNumero('abc')).toBeNull());
  it('vazio', () => expect(lerNumero('')).toBeNull());
});

describe('escala', () => {
  it('passos redondos que cobrem os valores', () => {
    const e = escala([92, 104]);
    expect(e.a).toBeLessThanOrEqual(92);
    expect(e.b).toBeGreaterThanOrEqual(104);
    expect([1, 2, 5, 10]).toContain(e.passo / 10 ** Math.floor(Math.log10(e.passo)));
  });
  it('um valor só não quebra', () => {
    const e = escala([1]);
    expect(e.b).toBeGreaterThan(e.a);
  });
});

describe('agrupar', () => {
  const m = (exame_id, data, nome, unidade, valor, serie = null) =>
    ({ exame_id, data, nome, unidade, valor, serie, ref_min: null, ref_max: null, casas: 0 });

  it('unidades diferentes viram grupos diferentes', () => {
    const g = agrupar([m('e1', '2024-01-01', 'Glicemia', 'mg/dL', 90), m('e2', '2024-02-01', 'Glicemia', 'mmol/L', 5)]);
    expect(g.map(x => x.chave).sort()).toEqual(['Glicemia|mg/dL', 'Glicemia|mmol/L']);
  });

  it('séries do mesmo exame formam um ponto', () => {
    const g = agrupar([
      m('e1', '2024-01-01', 'Pressão arterial', 'mmHg', 124, 'Sistólica'),
      m('e1', '2024-01-01', 'Pressão arterial', 'mmHg', 79, 'Diastólica'),
    ]);
    expect(g).toHaveLength(1);
    expect(g[0].series).toEqual(['Sistólica', 'Diastólica']);
    expect(g[0].pontos).toHaveLength(1);
    expect(g[0].pontos[0].valores).toEqual([124, 79]);
  });

  it('pontos em ordem de data', () => {
    const g = agrupar([m('e2', '2024-05-01', 'Ureia', 'mg/dL', 50), m('e1', '2023-01-01', 'Ureia', 'mg/dL', 45)]);
    expect(g[0].pontos.map(p => p.data)).toEqual(['2023-01-01', '2024-05-01']);
  });
});

import { formatarRef } from '../src/logica.js';
describe('formatarRef', () => {
  it('faixa usa as próprias casas, mesmo se o resultado não tem decimais', () => {
    expect(formatarRef(0.7, 0)).toBe('0,7');
    expect(formatarRef(1.3, 0)).toBe('1,3');
  });
  it('usa as casas do resultado quando são mais', () => expect(formatarRef(0.7, 2)).toBe('0,70'));
  it('número inteiro continua inteiro', () => expect(formatarRef(99, 0)).toBe('99'));
});
