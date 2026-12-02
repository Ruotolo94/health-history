import { describe, it, expect } from 'vitest';
import { combina } from '../src/busca.js';

describe('combina', () => {
  it('busca vazia mostra tudo', () => expect(combina(['Creatinina'], '')).toBe(true));
  it('parte do nome', () => expect(combina(['Creatinina'], 'creat')).toBe(true));
  it('ignora acentos e maiúsculas', () => expect(combina(['Ácido úrico'], 'ACIDO URICO')).toBe(true));
  it('procura em todos os textos dados', () => expect(combina(['Exame de sangue', 'Gastroenterologia'], 'gastro')).toBe(true));
  it('todas as palavras precisam aparecer', () => expect(combina(['Exame de sangue completo'], 'sangue urina')).toBe(false));
  it('palavras em textos diferentes contam', () => expect(combina(['Exame de sangue', 'Ureia'], 'sangue ureia')).toBe(true));
  it('sem relação não combina', () => expect(combina(['Endoscopia digestiva alta'], 'creatinina')).toBe(false));
  it('aceita textos vazios', () => expect(combina([null, undefined, 'TSH'], 'tsh')).toBe(true));
});
