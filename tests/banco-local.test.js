import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { abrirBanco, criarCliente } from '../src/banco/local.js';

let n = 0;
let db, c;
beforeEach(async () => {
  db = await abrirBanco(`teste-${++n}`);
  c = criarCliente(db);
});

const blob = (bytes, tipo = 'application/pdf') => new Blob([new Uint8Array(bytes)], { type: tipo });

describe('tabelas', () => {
  it('inclui e lê um exame, com id e criado_em', async () => {
    const { data, error } = await c.from('exames').insert({ nome: 'Hemograma', data: '2024-01-10' }).select('id').single();
    expect(error).toBeNull();
    expect(data.id).toMatch(/[0-9a-f-]{36}/);
    const { data: todos } = await c.from('exames').select('*');
    expect(todos).toHaveLength(1);
    expect(todos[0]).toMatchObject({ nome: 'Hemograma', data: '2024-01-10' });
    expect(todos[0].criado_em).toBeTruthy();
  });

  it('eq filtra e order ordena', async () => {
    await c.from('exames').insert([{ nome: 'A', data: '2023-01-01' }, { nome: 'B', data: '2024-01-01' }, { nome: 'C', data: '2022-01-01' }]);
    const { data } = await c.from('exames').select('*').order('data', { ascending: false });
    expect(data.map((e) => e.nome)).toEqual(['B', 'A', 'C']);
    const { data: so } = await c.from('exames').select('*').eq('nome', 'A');
    expect(so.map((e) => e.nome)).toEqual(['A']);
    const { data: dois } = await c.from('exames').select('*').order('data').limit(2);
    expect(dois.map((e) => e.nome)).toEqual(['C', 'A']);
  });

  it('update().eq() muda só a linha certa', async () => {
    const { data } = await c.from('alergias').insert([{ nome: 'X' }, { nome: 'Y' }]).select('*');
    await c.from('alergias').update({ reacao: 'Pele' }).eq('id', data[0].id);
    const { data: todas } = await c.from('alergias').select('*').order('nome');
    expect(todas.map((a) => a.reacao ?? null)).toEqual(['Pele', null]);
  });

  it('upsert não duplica e junta com o que já existe', async () => {
    await c.from('paciente').upsert({ id: true, nome: 'Fulana' });
    await c.from('paciente').upsert({ id: true, foto_path: 'paciente/f.jpg' });
    const { data } = await c.from('paciente').select('*');
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({ id: true, nome: 'Fulana', foto_path: 'paciente/f.jpg', quadros_ocultos: [] });
  });

  it('upsert em tabela de ligação usa a chave composta', async () => {
    await c.from('remedio_doenca').upsert([{ remedio_id: 'r', doenca_id: 'd' }], { onConflict: 'remedio_id,doenca_id' });
    await c.from('remedio_doenca').upsert([{ remedio_id: 'r', doenca_id: 'd' }], { onConflict: 'remedio_id,doenca_id' });
    expect((await c.from('remedio_doenca').select('*')).data).toHaveLength(1);
  });

  it('maybeSingle sem linha devolve null; single sem linha devolve erro', async () => {
    expect(await c.from('paciente').select('nome').maybeSingle()).toEqual({ data: null, error: null });
    expect((await c.from('paciente').select('nome').single()).error).toBeTruthy();
  });

  it('valores padrão: doença ativa, casas 0', async () => {
    await c.from('doencas').insert({ nome: 'D' });
    await c.from('medicoes').insert({ exame_id: 'e', nome: 'M', valor: 1, unidade: 'u' });
    expect((await c.from('doencas').select('*').single()).data.situacao).toBe('ativa');
    expect((await c.from('medicoes').select('*').single()).data.casas).toBe(0);
  });
});

describe('exclusão em cascata', () => {
  it('apagar exame apaga medições, ligações e o laudo', async () => {
    const { data: e } = await c.from('exames').insert({ nome: 'E', data: '2024-01-01', arquivo_path: 'e/l.pdf' }).select('*').single();
    const { data: outro } = await c.from('exames').insert({ nome: 'F', data: '2024-01-02' }).select('*').single();
    await c.from('medicoes').insert([{ exame_id: e.id, nome: 'M', valor: 1, unidade: 'u' }, { exame_id: outro.id, nome: 'M', valor: 2, unidade: 'u' }]);
    await c.from('exame_doenca').insert({ exame_id: e.id, doenca_id: 'd' });
    await c.storage.from('laudos').upload('e/l.pdf', blob([1, 2, 3]));
    await c.from('exames').delete().eq('id', e.id);
    expect((await c.from('medicoes').select('*')).data.map((m) => m.valor)).toEqual([2]);
    expect((await c.from('exame_doenca').select('*')).data).toEqual([]);
    expect((await c.storage.from('laudos').download('e/l.pdf')).error).toBeTruthy();
  });

  it('apagar doença apaga ligações com remédios e exames', async () => {
    const { data: d } = await c.from('doencas').insert({ nome: 'D' }).select('*').single();
    await c.from('remedio_doenca').insert({ remedio_id: 'r', doenca_id: d.id });
    await c.from('exame_doenca').insert({ exame_id: 'e', doenca_id: d.id });
    await c.from('doencas').delete().eq('id', d.id);
    expect((await c.from('remedio_doenca').select('*')).data).toEqual([]);
    expect((await c.from('exame_doenca').select('*')).data).toEqual([]);
  });

  it('apagar remédio apaga só a ligação', async () => {
    const { data: r } = await c.from('remedios').insert({ nome: 'R' }).select('*').single();
    await c.from('remedio_doenca').insert([{ remedio_id: r.id, doenca_id: 'd' }, { remedio_id: 'outro', doenca_id: 'd' }]);
    await c.from('remedios').delete().eq('id', r.id);
    expect((await c.from('remedio_doenca').select('*')).data.map((l) => l.remedio_id)).toEqual(['outro']);
  });

  it('apagar especialidade só desliga doenças e exames', async () => {
    const { data: s } = await c.from('especialidades').insert({ nome: 'S' }).select('*').single();
    await c.from('doencas').insert({ nome: 'D', especialidade_id: s.id });
    await c.from('exames').insert({ nome: 'E', data: '2024-01-01', especialidade_id: s.id });
    await c.from('especialidades').delete().eq('id', s.id);
    expect((await c.from('doencas').select('*').single()).data.especialidade_id).toBeNull();
    expect((await c.from('exames').select('*').single()).data.especialidade_id).toBeNull();
  });
});

describe('laudos', () => {
  it('sobe e desce com os mesmos bytes', async () => {
    expect((await c.storage.from('laudos').upload('x/a.pdf', blob([9, 8, 7]))).error).toBeNull();
    const { data } = await c.storage.from('laudos').download('x/a.pdf');
    expect([...new Uint8Array(await data.arrayBuffer())]).toEqual([9, 8, 7]);
    expect(data.type).toBe('application/pdf');
  });

  it('aceita Uint8Array (restauro do backup)', async () => {
    await c.storage.from('laudos').upload('x/b.png', new Uint8Array([5]), { contentType: 'image/png' });
    const { data } = await c.storage.from('laudos').download('x/b.png');
    expect(data.type).toBe('image/png');
  });

  it('sem upsert não sobrescreve; com upsert sobrescreve', async () => {
    await c.storage.from('laudos').upload('x/a.pdf', blob([1]));
    expect((await c.storage.from('laudos').upload('x/a.pdf', blob([2]))).error).toBeTruthy();
    await c.storage.from('laudos').upload('x/a.pdf', blob([3]), { upsert: true });
    const { data } = await c.storage.from('laudos').download('x/a.pdf');
    expect([...new Uint8Array(await data.arrayBuffer())]).toEqual([3]);
  });

  it('remove apaga', async () => {
    await c.storage.from('laudos').upload('x/a.pdf', blob([1]));
    await c.storage.from('laudos').remove(['x/a.pdf']);
    expect((await c.storage.from('laudos').download('x/a.pdf')).error).toBeTruthy();
  });

  it('createSignedUrl devolve endereço local', async () => {
    await c.storage.from('laudos').upload('x/a.pdf', blob([1]));
    const { data } = await c.storage.from('laudos').createSignedUrl('x/a.pdf', 60);
    expect(data.signedUrl).toMatch(/^blob:/);
  });

  it('arquivo acima de 10 MB é recusado e nada muda', async () => {
    const grande = { size: 10 * 1024 * 1024 + 1, type: 'application/pdf', arrayBuffer: async () => new ArrayBuffer(1) };
    const { error } = await c.storage.from('laudos').upload('x/g.pdf', grande);
    expect(error.message).toMatch(/até 10 MB/);
    expect((await c.storage.from('laudos').download('x/g.pdf')).error).toBeTruthy();
  });

  it('falta de espaço vira mensagem clara', async () => {
    const cheio = criarCliente(db, null, { aoGravar: () => { const e = new Error('cota'); e.name = 'QuotaExceededError'; throw e; } });
    const { error } = await cheio.from('alergias').insert({ nome: 'X' });
    expect(error.message).toMatch(/^Sem espaço no aparelho/);
    expect((await c.from('alergias').select('*')).data).toEqual([]);
  });
});
