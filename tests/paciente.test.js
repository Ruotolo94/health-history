import { describe, it, expect } from 'vitest';
import { idade, validarPaciente, resumoPaciente, ordenarGrupos } from '../src/paciente-regras.js';

// Dados fictícios.
const hoje = new Date(2026, 11, 1); // 01/12/2026

describe('idade', () => {
  it('antes do aniversário no ano', () => expect(idade('1990-12-15', hoje)).toBe(35));
  it('no dia do aniversário', () => expect(idade('1990-12-01', hoje)).toBe(36));
  it('sem data', () => expect(idade(null, hoje)).toBeNull());
});

describe('validarPaciente', () => {
  const base = { nome: ' Fulano de Tal ', nascimento: '1990-05-10', sexo: 'masculino', tipo_sanguineo: 'O+', altura_cm: '175', peso_kg: '80,5' };
  it('limpa e converte', () => {
    expect(validarPaciente(base, hoje)).toMatchObject({ nome: 'Fulano de Tal', altura_cm: 175, peso_kg: 80.5, tipo_sanguineo: 'O+', convenio: null });
  });
  it('nome obrigatório', () => expect(validarPaciente({ ...base, nome: '' }, hoje).erro).toBe('Informe o nome do paciente'));
  it('nascimento no futuro', () => expect(validarPaciente({ ...base, nascimento: '2030-01-01' }, hoje).erro).toBe('Data de nascimento inválida'));
  it('altura absurda', () => expect(validarPaciente({ ...base, altura_cm: '1,75' }, hoje).erro).toBe('Altura (em cm) inválido'));
  it('campos opcionais vazios viram null', () => {
    expect(validarPaciente({ nome: 'X' }, hoje)).toMatchObject({ nascimento: null, sexo: null, tipo_sanguineo: null, altura_cm: null, peso_kg: null });
  });
  it('tipo sanguíneo fora da lista é ignorado', () => expect(validarPaciente({ ...base, tipo_sanguineo: 'Z' }, hoje).tipo_sanguineo).toBeNull());
});

describe('resumoPaciente', () => {
  it('só mostra o que foi preenchido', () => {
    const l = resumoPaciente({ nome: 'X', nascimento: '1990-12-15', tipo_sanguineo: 'A-', emergencia_nome: 'Maria', emergencia_telefone: '(11) 9999-0000' }, hoje);
    expect(l).toEqual([['Idade', '35 anos (nascido em 15/12/1990)'], ['Tipo sanguíneo', 'A-'], ['Contato de emergência', 'Maria · (11) 9999-0000']]);
  });
});

describe('ordenarGrupos', () => {
  const g = (nome, n, valor, data) => ({ nome, pontos: Array.from({ length: n }, (_, i) => ({ data: i === n - 1 ? data : '2020-01-01', valores: [valor], refs: [{ ref_min: 1, ref_max: 10 }] })) });
  const itensDe = (p) => p.valores.map((valor, i) => ({ valor, ...p.refs[i] }));
  const gs = [g('Ureia', 1, 5, '2024-01-01'), g('Ácido úrico', 3, 5, '2023-01-01'), g('Creatinina', 2, 50, '2025-01-01')];
  const nomes = (o) => ordenarGrupos(gs, o, itensDe).map((x) => x.nome);
  it('alfabética é o padrão e ignora acento', () => expect(nomes(undefined)).toEqual(['Ácido úrico', 'Creatinina', 'Ureia']));
  it('fora da referência primeiro', () => expect(nomes('fora')[0]).toBe('Creatinina'));
  it('mais medições primeiro', () => expect(nomes('medicoes')).toEqual(['Ácido úrico', 'Creatinina', 'Ureia']));
  it('mais recentes primeiro', () => expect(nomes('recentes')).toEqual(['Creatinina', 'Ureia', 'Ácido úrico']));
});

import { iniciais } from '../src/paciente-regras.js';
describe('iniciais', () => {
  it('primeira e última, sem "da"', () => expect(iniciais('Paciente Fictício da Silva')).toBe('PS'));
  it('ignora Jr., Filho, Neto', () => { expect(iniciais('Ana B. Souza Jr.')).toBe('AS'); expect(iniciais('Carlos Lima Filho')).toBe('CL'); });
  it('um nome só', () => expect(iniciais('ana')).toBe('A'));
  it('vazio', () => expect(iniciais('')).toBe('?'));
});
