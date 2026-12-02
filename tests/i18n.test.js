import { describe, it, expect, afterEach } from 'vitest';
import { t, definirIdioma, numCampo } from '../src/i18n.js';
import { lerNumero, formatar } from '../src/logica.js';
import { dataBR } from '../src/ui.js';
import { validarMedicao } from '../src/cadastro-regras.js';
import { lerCsv } from '../src/importar-csv.js';
import EN from '../src/i18n-en.js';
import { readFileSync } from 'node:fs';

afterEach(() => definirIdioma('pt'));

describe('t', () => {
  it('em português devolve o próprio texto', () => expect(t('Salvar')).toBe('Salvar'));
  it('em inglês troca o texto exato, mantendo espaços em volta', () => {
    definirIdioma('en');
    expect(t('Salvar')).toBe('Save');
    expect(t('  Incluir valor ')).toBe('  Add value ');
  });
  it('troca textos com partes variáveis', () => {
    definirIdioma('en');
    expect(t('Achei 4 valores. Desmarque o que não quiser e confira os números com o laudo.')).toBe('Found 4 values. Uncheck what you do not want and check the numbers against the report.');
    expect(t('Valores do exame de 01/02/2025')).toBe('Values from the exam on 01/02/2025');
  });
  it('faixa só com números; frase comum com " a " e texto já em inglês ficam iguais', () => {
    definirIdioma('en');
    expect(t('0,70 a 1,30')).toBe('0,70 to 1,30');
    expect(t('Pesquisa a fresco')).toBe('Pesquisa a fresco');
    const ingles = t('Você ainda não fez uma cópia de segurança. Seus dados existem só neste aparelho: baixe uma cópia e guarde fora dele.');
    expect(ingles).toMatch(/made a backup/);
    expect(t(ingles)).toBe(ingles);
  });
  it('texto que não está no dicionário (dado da pessoa) fica igual', () => {
    definirIdioma('en');
    expect(t('Creatinina')).toBe('Creatinina');
  });
  it('todo texto do dicionário tem tradução e o mesmo número de partes variáveis', () => {
    for (const [pt, en] of Object.entries(EN)) {
      expect(en, pt).toBeTruthy();
      expect((en.match(/\{\}/g) ?? []).length, pt).toBe((pt.match(/\{#?\}/g) ?? []).length);
    }
  });
});

describe('números e datas por idioma', () => {
  it('português: vírgula decimal, ponto de milhar', () => {
    expect(lerNumero('1,37')).toBe(1.37);
    expect(lerNumero('6.500')).toBe(6500);
    expect(formatar(1.5, 2)).toBe('1,50');
    expect(dataBR('2025-02-03')).toBe('03/02/2025');
    expect(numCampo(70.5)).toBe('70,5');
  });
  it('inglês: ponto decimal, vírgula de milhar, data mês/dia/ano', () => {
    definirIdioma('en');
    expect(lerNumero('1.37')).toBe(1.37);
    expect(lerNumero('6,500')).toBe(6500);
    expect(lerNumero('6.500')).toBe(6.5);
    expect(formatar(1.5, 2)).toBe('1.50');
    expect(dataBR('2025-02-03')).toBe('02/03/2025');
    expect(numCampo(70.5)).toBe('70.5');
    expect(validarMedicao({ nome: 'X', valor: '1.37', unidade: 'u' })).toMatchObject({ valor: 1.37, casas: 2 });
  });
});

describe('planilha em inglês', () => {
  it('aceita cabeçalho em inglês, data ISO ou mês/dia/ano e ponto decimal, em qualquer idioma do app', () => {
    const { linhas, erros } = lerCsv('date,exam,measurement,part,value,unit,ref_min,ref_max\n2024-01-10,Blood test,Creatinine,,0.95,mg/dL,0.70,1.30\n01/22/2024,Blood test,Creatinine,,1.02,mg/dL,0.70,1.30\n');
    expect(erros).toEqual([]);
    expect(linhas.map((l) => [l.data, l.valor, l.ref_min])).toEqual([['2024-01-10', 0.95, 0.7], ['2024-01-22', 1.02, 0.7]]);
  });
  it('o modelo em inglês é lido sem erros', () => {
    const { linhas, erros } = lerCsv(readFileSync('public/exams-template.csv', 'utf8'));
    expect(erros).toEqual([]);
    expect(linhas).toHaveLength(7);
  });
  it('planilha em português continua com vírgula decimal mesmo com o app em inglês', () => {
    definirIdioma('en');
    const { linhas } = lerCsv('data;exame;medicao;serie;valor;unidade;ref_min;ref_max\n10/01/2024;Sangue;Creatinina;;0,95;mg/dL;0,70;1,30\n');
    expect(linhas[0]).toMatchObject({ data: '2024-01-10', valor: 0.95, ref_max: 1.3 });
  });
});
