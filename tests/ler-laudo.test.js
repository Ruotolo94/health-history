import { describe, it, expect } from 'vitest';
import { acharValores, juntarLinhas } from '../src/ler-laudo.js';

// Linhas fictícias, no formato comum de laudos de laboratório brasileiros.
const LINHAS = [
  'LABORATÓRIO EXEMPLO - Página 1 de 2',
  'Paciente: Fulana de Tal   Data de nascimento: 02/03/1980',
  'Data da coleta: 10/01/2024',
  'CREATININA ........: 1,37 mg/dL      0,70 a 1,30 mg/dL',
  'Hemoglobina   14,2  g/dL   13,5 - 17,5',
  'Glicose em jejum: 92 mg/dL   Valor de referência: 70 a 99 mg/dL',
  'Leucócitos  6.500 /mm3  4.000 a 11.000',
  'Colesterol LDL  128 mg/dL  Desejável: inferior a 130',
  'Vitamina D (25-OH)  32,5 ng/mL  superior a 30',
  'Método: enzimático colorimétrico',
  'Telefone: (11) 3218-0000',
];

describe('acharValores', () => {
  const achados = acharValores(LINHAS);
  const por = (nome) => achados.find((a) => a.nome === nome);

  it('acha nome, valor, unidade e faixa "a"', () => {
    expect(por('Creatinina')).toMatchObject({ valor: 1.37, casas: 2, unidade: 'mg/dL', ref_min: 0.7, ref_max: 1.3 });
  });
  it('faixa com hífen', () => expect(por('Hemoglobina')).toMatchObject({ valor: 14.2, unidade: 'g/dL', ref_min: 13.5, ref_max: 17.5 }));
  it('faixa depois de "Valor de referência"', () => expect(por('Glicose em jejum')).toMatchObject({ valor: 92, ref_min: 70, ref_max: 99 }));
  it('milhar com ponto', () => expect(por('Leucócitos')).toMatchObject({ valor: 6500, unidade: '/mm3', ref_min: 4000, ref_max: 11000 }));
  it('só limite máximo ("inferior a")', () => expect(por('Colesterol LDL')).toMatchObject({ valor: 128, ref_min: null, ref_max: 130 }));
  it('só limite mínimo ("superior a")', () => expect(por('Vitamina D (25-OH)')).toMatchObject({ valor: 32.5, ref_min: 30, ref_max: null }));
  it('ignora datas, telefones, cabeçalhos e métodos', () => {
    expect(achados.map((a) => a.nome)).toEqual(['Creatinina', 'Hemoglobina', 'Glicose em jejum', 'Leucócitos', 'Colesterol LDL', 'Vitamina D (25-OH)']);
  });
  it('texto vazio não acha nada', () => expect(acharValores([])).toEqual([]));
});

describe('juntarLinhas', () => {
  it('agrupa pedaços de texto pela altura na página e ordena da esquerda para a direita', () => {
    const itens = [
      { str: '1,37', x: 200, y: 700 }, { str: 'CREATININA', x: 50, y: 700.4 },
      { str: 'mg/dL', x: 240, y: 699.8 }, { str: 'Hemoglobina', x: 50, y: 680 }, { str: '14,2', x: 200, y: 680 },
    ];
    expect(juntarLinhas(itens)).toEqual(['CREATININA 1,37 mg/dL', 'Hemoglobina 14,2']);
  });
});
