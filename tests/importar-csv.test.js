import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { lerCsv, planoDeImportacao, aplicarImportacao, CABECALHO, textoDoArquivo } from '../src/importar-csv.js';
import { abrirBanco, criarCliente } from '../src/banco/local.js';
import { readFileSync } from 'node:fs';

// Dados fictícios.
const CSV = '﻿data;exame;medicao;serie;valor;unidade;ref_min;ref_max\r\n'
  + '10/01/2024;Exame de sangue;Glicemia;;5,4;mmol/L;3,9;5,5\r\n'
  + '2024-01-10;Exame de sangue;Creatinina;;1,10;mg/dL;0,7;1,3\r\n'
  + '\r\n'
  + '15/03/2024;Pressão;Pressão arterial;Sistólica;120;mmHg;;130\r\n';

describe('lerCsv', () => {
  it('lê arquivo do Excel (BOM, ponto e vírgula, vírgula decimal, linha vazia)', () => {
    const { linhas, erros } = lerCsv(CSV);
    expect(erros).toEqual([]);
    expect(linhas).toHaveLength(3);
    expect(linhas[0]).toMatchObject({ data: '2024-01-10', exame: 'Exame de sangue', nome: 'Glicemia', serie: null, valor: 5.4, unidade: 'mmol/L', ref_min: 3.9, ref_max: 5.5, casas: 1 });
    expect(linhas[1]).toMatchObject({ data: '2024-01-10', nome: 'Creatinina', valor: 1.1, casas: 2 });
    expect(linhas[2]).toMatchObject({ serie: 'Sistólica', ref_min: null, ref_max: 130 });
  });

  it('aceita vírgula como separador e campos entre aspas', () => {
    const { linhas, erros } = lerCsv('data,exame,medicao,serie,valor,unidade,ref_min,ref_max\n2024-02-01,"Sangue, completo",Ureia,,30,mg/dL,16,48\n');
    expect(erros).toEqual([]);
    expect(linhas[0]).toMatchObject({ exame: 'Sangue, completo', nome: 'Ureia', valor: 30 });
  });

  it('aponta a linha com erro (cabeçalho é a linha 1)', () => {
    const { linhas, erros } = lerCsv('data;exame;medicao;serie;valor;unidade;ref_min;ref_max\n2024-01-10;E;Ureia;;30;;;\n31/02/2024;E;Ureia;;30;mg/dL;;\n2024-01-10;;Ureia;;30;mg/dL;;\n');
    expect(linhas).toEqual([]);
    expect(erros).toEqual([
      { linha: 2, motivo: 'Informe a unidade' },
      { linha: 3, motivo: 'Data inválida (use dd/mm/aaaa)' },
      { linha: 4, motivo: 'Informe o nome do exame' },
    ]);
  });

  it('cabeçalho errado é recusado', () => {
    expect(lerCsv('a;b;c\n1;2;3').erros[0]).toEqual({ linha: 1, motivo: `O cabeçalho precisa ser: ${CABECALHO.join(';')}` });
  });

  it('o modelo começa com BOM, para o Excel mostrar os acentos certos', () => {
    expect(readFileSync('public/modelo-exames.csv').subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
  });

  it('o modelo que acompanha o app é lido sem erros', () => {
    const { linhas, erros } = lerCsv(readFileSync('public/modelo-exames.csv', 'utf8'));
    expect(erros).toEqual([]);
    expect(linhas.length).toBeGreaterThan(2);
  });
});

describe('textoDoArquivo', () => {
  it('UTF-8 com acento', () => expect(textoDoArquivo(new TextEncoder().encode('Pressão'))).toBe('Pressão'));
  it('arquivo salvo pelo Excel em Windows-1252', () => expect(textoDoArquivo(new Uint8Array([0x50, 0x72, 0x65, 0x73, 0x73, 0xe3, 0x6f]))).toBe('Pressão'));
});

describe('planoDeImportacao', () => {
  it('mesma data e mesmo exame viram um exame só', () => {
    const p = planoDeImportacao(lerCsv(CSV).linhas, { exames: [], medicoes: [] });
    expect(p.exames_novos.map((e) => [e.data, e.nome])).toEqual([['2024-01-10', 'Exame de sangue'], ['2024-03-15', 'Pressão']]);
    expect(p.medicoes_novas).toHaveLength(3);
    expect(p.repetidas).toBe(0);
  });

  it('usa exame que já existe (mesma data e nome, sem diferença de maiúsculas)', () => {
    const atuais = { exames: [{ id: 'x', data: '2024-01-10', nome: 'exame de SANGUE ' }], medicoes: [] };
    const p = planoDeImportacao(lerCsv(CSV).linhas, atuais);
    expect(p.exames_novos.map((e) => e.nome)).toEqual(['Pressão']);
    expect(p.medicoes_novas.filter((m) => m.exame_id === 'x')).toHaveLength(2);
  });
});

describe('aplicarImportacao', () => {
  it('grava, e a mesma planilha importada de novo não duplica', async () => {
    const c = criarCliente(await abrirBanco('importar-1'));
    const atuais = async () => ({ exames: (await c.from('exames').select('*')).data, medicoes: (await c.from('medicoes').select('*')).data });
    await aplicarImportacao(c, planoDeImportacao(lerCsv(CSV).linhas, await atuais()));
    const depois = await atuais();
    expect(depois.exames).toHaveLength(2);
    expect(depois.medicoes).toHaveLength(3);
    const segunda = planoDeImportacao(lerCsv(CSV).linhas, depois);
    expect(segunda).toMatchObject({ exames_novos: [], medicoes_novas: [], repetidas: 3 });
  });
});
