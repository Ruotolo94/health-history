import { describe, it, expect } from 'vitest';
import { montarPainel } from '../src/dados.js';
import { validarMedicao, sugestoes, casarLaudos } from '../src/cadastro-regras.js';
import { estadoAcesso, loginDoMedico } from '../src/acessos-regras.js';
import { listaDoBackup, nomeDoBackup } from '../src/backup.js';

// Dados fictícios.
const base = () => ({
  alergias: [{ id: 'a1', nome: 'Substância Y', reacao: 'Pele' }],
  especialidades: [{ id: 'esp1', nome: 'Cardiologia' }],
  doencas: [{ id: 'd1', nome: 'Doença X', situacao: 'ativa', especialidade_id: 'esp1' }],
  remedios: [{ id: 'r1', nome: 'Remédio A' }],
  remedio_doenca: [{ remedio_id: 'r1', doenca_id: 'd1' }],
  exames: [
    { id: 'e1', nome: 'Exame 1', data: '2023-01-10', especialidade_id: 'esp1', arquivo_path: 'e1/a.pdf' },
    { id: 'e2', nome: 'Exame 2', data: '2024-03-05', especialidade_id: null, arquivo_path: null },
  ],
  exame_doenca: [{ exame_id: 'e2', doenca_id: 'd1' }],
  medicoes: [
    { exame_id: 'e1', nome: 'Ureia', serie: null, valor: 45, unidade: 'mg/dL', ref_min: 16, ref_max: 48, casas: 1 },
    { exame_id: 'e2', nome: 'Ureia', serie: null, valor: 51, unidade: 'mg/dL', ref_min: 16, ref_max: 48, casas: 1 },
  ],
  historico: [],
});

describe('montarPainel', () => {
  it('liga a data do exame às medições e agrupa', () => {
    const p = montarPainel(base());
    expect(p.grupos).toHaveLength(1);
    expect(p.grupos[0].pontos.map((x) => x.data)).toEqual(['2023-01-10', '2024-03-05']);
  });
  it('exames do mais novo para o mais antigo', () => {
    expect(montarPainel(base()).exames.map((e) => e.id)).toEqual(['e2', 'e1']);
  });
  it('doença com remédios, especialidade e exames ligados', () => {
    const d = montarPainel(base()).doencas[0];
    expect(d.remedios.map((r) => r.nome)).toEqual(['Remédio A']);
    expect(d.especialidade.nome).toBe('Cardiologia');
    expect(d.exames.map((e) => e.id)).toEqual(['e2']);
  });
  it('exame mostra o nome da especialidade', () => {
    const e = montarPainel(base()).exames.find((x) => x.id === 'e1');
    expect(e.especialidade).toBe('Cardiologia');
  });
});

describe('validarMedicao', () => {
  it('converte vírgula e campos vazios', () => {
    expect(validarMedicao({ nome: 'Glicemia', valor: '5,4', unidade: 'mmol/L', ref_min: '', ref_max: '7' }))
      .toMatchObject({ nome: 'Glicemia', valor: 5.4, unidade: 'mmol/L', ref_min: null, ref_max: 7 });
  });
  it('casas decimais seguem o valor digitado', () => {
    expect(validarMedicao({ nome: 'Creatinina', valor: '1,37', unidade: 'mg/dL' }).casas).toBe(2);
  });
  it('sem nome dá erro em português', () => {
    expect(validarMedicao({ nome: '', valor: '5', unidade: 'mg/dL' }).erro).toBe('Informe o nome da medição');
  });
  it('sem unidade dá erro', () => {
    expect(validarMedicao({ nome: 'Ureia', valor: '5', unidade: ' ' }).erro).toBe('Informe a unidade');
  });
  it('valor inválido dá erro', () => {
    expect(validarMedicao({ nome: 'Ureia', valor: 'x', unidade: 'mg/dL' }).erro).toBe('Valor inválido');
  });
  it('faixa invertida dá erro', () => {
    expect(validarMedicao({ nome: 'Ureia', valor: '5', unidade: 'mg/dL', ref_min: '50', ref_max: '10' }).erro)
      .toBe('A referência mínima é maior que a máxima');
  });
});

describe('sugestoes', () => {
  it('sugere nomes e unidades já usados, sem repetir', () => {
    const ms = [
      { nome: 'Glicemia', unidade: 'mg/dL' }, { nome: 'Glicemia', unidade: 'mg/dL' },
      { nome: 'Creatinina', unidade: 'mg/dL' },
    ];
    expect(sugestoes(ms, 'gli')).toEqual([{ nome: 'Glicemia', unidade: 'mg/dL' }]);
  });
});

describe('estadoAcesso', () => {
  const agora = new Date('2026-12-01T12:00:00Z');
  it('vencido', () => expect(estadoAcesso({ expira_em: '2026-11-30T12:00:00Z', revogado: false }, agora)).toBe('vencido'));
  it('cortado', () => expect(estadoAcesso({ expira_em: '2026-12-02T12:00:00Z', revogado: true }, agora)).toBe('cortado'));
  it('ativo', () => expect(estadoAcesso({ expira_em: '2026-12-02T12:00:00Z', revogado: false }, agora)).toBe('ativo'));
});

describe('backup', () => {
  it('lista o json e cada laudo', () => {
    expect(listaDoBackup(base())).toEqual(['dados.json', 'laudos/e1/a.pdf']);
  });
  it('nome do arquivo com a data', () => {
    expect(nomeDoBackup(new Date(2026, 11, 1))).toBe('prontuario-backup-2026-12-01.zip');
  });
});

describe('casarLaudos', () => {
  const exames = [
    { id: 'a', data: '2026-09-29', nome: 'Exames de sangue e urina (HC)', arquivo_path: null },
    { id: 'b', data: '2026-10-23', nome: 'Exames de sangue (HC)', arquivo_path: null },
    { id: 'c', data: '2026-10-23', nome: 'Pesquisa de proteínas anômalas (HC)', arquivo_path: null },
    { id: 'd', data: '2020-07-27', nome: 'Exame de sangue completo', arquivo_path: null },
  ];
  it('liga pela data no início do nome do arquivo', () => {
    expect(casarLaudos(exames, ['2026-09-29-hc-sangue-urina.pdf'])).toEqual([{ arquivo: '2026-09-29-hc-sangue-urina.pdf', exame_id: 'a' }]);
  });
  it('mesma data: escolhe pelo nome do exame', () => {
    expect(casarLaudos(exames, ['2026-10-23-hc-proteinas-anomalas.pdf', '2026-10-23-hc-sangue.pdf']).map((x) => x.exame_id)).toEqual(['c', 'b']);
  });
  it('aceita data no formato do Drive (2026-10-23 - Exames de sangue (HC).pdf)', () => {
    expect(casarLaudos(exames, ['2026-10-23 - Exames de sangue (HC).pdf'])[0].exame_id).toBe('b');
  });
  it('sem data reconhecível fica para escolher na tela', () => {
    expect(casarLaudos(exames, ['2020-2023-laudo-evolutivo.pdf'])[0].exame_id).toBeNull();
  });
  it('data sem exame cadastrado fica para escolher', () => {
    expect(casarLaudos(exames, ['2019-01-01-qualquer.pdf'])[0].exame_id).toBeNull();
  });
});

describe('loginDoMedico', () => {
  it('aceita o e-mail do médico, em minúsculas', () => {
    expect(loginDoMedico(' Dra.Ana@Clinica.com.br ')).toEqual({ usuario: 'dra.ana@clinica.com.br', email: 'dra.ana@clinica.com.br' });
  });
  it('aceita usuário curto, que vira e-mail interno', () => {
    expect(loginDoMedico('dra.ana')).toEqual({ usuario: 'dra.ana', email: 'dra.ana@prontuario.invalid' });
  });
  it('usuário com espaço explica o que fazer', () => {
    expect(loginDoMedico('Dr teste').erro).toMatch(/sem espaços/);
  });
  it('e-mail incompleto dá erro', () => {
    expect(loginDoMedico('ana@clinica').erro).toMatch(/E-mail inválido/);
  });
  it('vazio dá erro', () => {
    expect(loginDoMedico('').erro).toBeTruthy();
  });
});

describe('backup com foto', () => {
  it('inclui a foto do paciente quando houver', () => {
    const d = { exames: [], paciente: [{ foto_path: 'paciente/foto-1.jpg' }] };
    expect(listaDoBackup(d)).toEqual(['dados.json', 'laudos/paciente/foto-1.jpg']);
  });
});

import { planoDeRestauro } from '../src/backup.js';
import { strToU8 } from 'fflate';
describe('restaurar cópia', () => {
  const zip = (dados, extra = {}) => ({ 'dados.json': strToU8(JSON.stringify(dados)), ...extra });
  it('segue a ordem das ligações e lista os laudos', () => {
    const p = planoDeRestauro(zip({ medicoes: [{ id: 'm' }], exames: [{ id: 'e' }], especialidades: [{ id: 's' }] }, { 'laudos/e/a.pdf': new Uint8Array([1]), 'laudos/../x.pdf': new Uint8Array([1]), 'laudos/e/b.exe': new Uint8Array([1]) }));
    expect(p.tabelas.map((t) => t.tabela)).toEqual(['especialidades', 'exames', 'medicoes']);
    expect(p.laudos).toEqual([{ caminho: 'e/a.pdf', tipo: 'application/pdf' }]);
    expect(p.total).toBe(3);
  });
  it('arquivo sem dados.json é recusado', () => expect(planoDeRestauro({}).erro).toMatch(/não é uma cópia/));
  it('json quebrado é recusado', () => expect(planoDeRestauro({ 'dados.json': strToU8('{') }).erro).toMatch(/danificada/));
});
