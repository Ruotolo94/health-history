import { describe, it, expect } from 'vitest';
import { ultimaReferencia, nomesDeExames } from '../src/cadastro-regras.js';

// Dados fictícios.
const exames = [
  { id: 'a', nome: 'Exame de sangue', data: '2023-01-10' },
  { id: 'b', nome: 'exame de sangue ', data: '2024-05-02' },
  { id: 'c', nome: 'Urina', data: '2024-06-01' },
];
const medicoes = [
  { exame_id: 'a', nome: 'Creatinina', serie: null, unidade: 'mg/dL', ref_min: 0.6, ref_max: 1.2 },
  { exame_id: 'b', nome: 'Creatinina', serie: null, unidade: 'mg/dL', ref_min: 0.7, ref_max: 1.3 },
  { exame_id: 'b', nome: 'Pressão arterial', serie: 'Sistólica', unidade: 'mmHg', ref_min: null, ref_max: 130 },
  { exame_id: 'b', nome: 'Pressão arterial', serie: 'Diastólica', unidade: 'mmHg', ref_min: null, ref_max: 85 },
];

describe('ultimaReferencia', () => {
  it('traz unidade e faixa do exame mais recente, sem diferença de maiúsculas', () => {
    expect(ultimaReferencia(medicoes, exames, ' creatinina')).toEqual({ unidade: 'mg/dL', ref_min: 0.7, ref_max: 1.3, data: '2024-05-02' });
  });
  it('respeita a parte (série)', () => {
    expect(ultimaReferencia(medicoes, exames, 'Pressão arterial', 'Diastólica')).toMatchObject({ ref_max: 85 });
  });
  it('nome novo devolve null', () => expect(ultimaReferencia(medicoes, exames, 'Ferritina')).toBeNull());
});

describe('nomesDeExames', () => {
  it('lista nomes já usados, sem repetir, do mais usado para o menos', () => {
    expect(nomesDeExames(exames)).toEqual(['Exame de sangue', 'Urina']);
  });
});
