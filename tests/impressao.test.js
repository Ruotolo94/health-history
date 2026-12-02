// @vitest-environment jsdom
// Página de resumo para o médico, com dados fictícios.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const DADOS = {
  paciente: [{ id: true, nome: 'Maria Exemplo', nascimento: '1980-05-02', tipo_sanguineo: 'O+', observacao: 'Toma anticoagulante' }],
  alergias: [{ id: 'a1', nome: 'Substância Y', reacao: 'Pele' }],
  especialidades: [{ id: 'esp1', nome: 'Nefrologia' }],
  doencas: [
    { id: 'd1', nome: 'Doença X', situacao: 'ativa', especialidade_id: 'esp1' },
    { id: 'd2', nome: 'Doença antiga', situacao: 'resolvida', especialidade_id: null },
  ],
  remedios: [
    { id: 'r1', nome: 'Remédio A', dose: '10 mg', frequencia: '1 vez ao dia', fim: null },
    { id: 'r2', nome: 'Remédio parado', dose: '5 mg', frequencia: null, fim: '2020-01-01' },
  ],
  remedio_doenca: [],
  exames: [
    { id: 'e1', nome: 'Exame de sangue', data: '2023-01-10', especialidade_id: 'esp1', resumo: 'Função renal', arquivo_path: null },
    { id: 'e2', nome: 'Exame de sangue', data: '2024-03-05', especialidade_id: 'esp1', resumo: null, arquivo_path: null },
  ],
  exame_doenca: [],
  medicoes: [
    { exame_id: 'e1', nome: 'Creatinina', serie: null, valor: 1.1, unidade: 'mg/dL', ref_min: 0.7, ref_max: 1.3, casas: 2 },
    { exame_id: 'e2', nome: 'Creatinina', serie: null, valor: 1.5, unidade: 'mg/dL', ref_min: 0.7, ref_max: 1.3, casas: 2 },
  ],
  historico: [{ id: 'h1', texto: 'Cirurgia de apêndice', data: '2010-02-01' }],
};

vi.mock('../src/supabase.js', () => ({ supabase: {} }));
vi.mock('../src/dados.js', async (orig) => ({ ...(await orig()), carregarTudo: async () => DADOS }));
const { telaImpressao } = await import('../src/telas/impressao.js');

let raiz, texto;
beforeEach(async () => {
  document.body.innerHTML = '';
  raiz = document.createElement('main');
  document.body.append(raiz);
  window.print = vi.fn();
  await telaImpressao(raiz, {}, new Date(2026, 11, 1));
  texto = raiz.textContent;
});

describe('resumo para o médico', () => {
  it('mostra nome, data de geração e dados do paciente', () => {
    expect(raiz.querySelector('h1').textContent).toContain('Maria Exemplo');
    expect(texto).toContain('Gerado em 01/12/2026');
    expect(texto).toContain('O+');
    expect(texto).toContain('Toma anticoagulante');
  });
  it('alergias, doenças em acompanhamento e remédios em uso', () => {
    expect(texto).toContain('Substância Y');
    expect(texto).toContain('Doença X');
    expect(texto).not.toContain('Doença antiga');
    expect(texto).toContain('Remédio A');
    expect(texto).not.toContain('Remédio parado');
  });
  it('último resultado de cada medição com faixa e situação', () => {
    const linha = [...raiz.querySelectorAll('tr')].find((tr) => tr.textContent.includes('Creatinina'));
    expect(linha.textContent).toContain('1,50 mg/dL');
    expect(linha.textContent).toContain('05/03/2024');
    expect(linha.textContent).toContain('0,70 a 1,30');
    expect(linha.textContent).toContain('Acima da referência');
  });
  it('lista de exames com data, mais novo primeiro, e histórico', () => {
    const datas = [...raiz.querySelectorAll('.lista-exames tr td:first-child')].map((td) => td.textContent);
    expect(datas).toEqual(['05/03/2024', '10/01/2023']);
    expect(texto).toContain('Cirurgia de apêndice');
  });
  it('botões ficam fora da impressão e o aviso de origem dos dados aparece', () => {
    expect(raiz.querySelector('button').closest('.nao-imprimir')).not.toBeNull();
    expect(texto).toMatch(/informados pelo próprio paciente/);
  });
});
