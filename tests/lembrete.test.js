import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { precisaLembrete, montarZip, restaurar } from '../src/backup.js';
import { abrirBanco, criarCliente } from '../src/banco/local.js';
import { ligarSenha } from '../src/banco/cofre.js';

describe('precisaLembrete', () => {
  const agora = new Date('2026-12-01T12:00:00Z');
  it('sem cópia nenhuma: lembra', () => expect(precisaLembrete(null, agora)).toBe(true));
  it('cópia há 31 dias: lembra', () => expect(precisaLembrete('2026-10-31T12:00:00Z', agora)).toBe(true));
  it('cópia há 10 dias: não lembra', () => expect(precisaLembrete('2026-11-21T12:00:00Z', agora)).toBe(false));
});

// Cópia feita num app sem senha volta num app com senha, e vice-versa.
async function preparar(nome, comSenha) {
  const db = await abrirBanco(nome);
  return criarCliente(db, comSenha ? await ligarSenha(db, 'senha de teste longa') : null);
}

async function copiarEntre(origem, destino) {
  await origem.from('exames').insert({ id: 'e1', nome: 'Exame fictício', data: '2024-01-10', arquivo_path: 'e1/l.pdf' });
  await origem.from('medicoes').insert({ id: 'm1', exame_id: 'e1', nome: 'Ureia', valor: 30, unidade: 'mg/dL' });
  await origem.storage.from('laudos').upload('e1/l.pdf', new Blob([new Uint8Array([7, 7, 7])], { type: 'application/pdf' }));
  const { zip } = await montarZip(origem);
  await restaurar(destino, { arrayBuffer: async () => zip.buffer });
  const { data } = await destino.from('medicoes').select('*');
  expect(data[0]).toMatchObject({ nome: 'Ureia', valor: 30 });
  const { data: laudo } = await destino.storage.from('laudos').download('e1/l.pdf');
  expect([...new Uint8Array(await laudo.arrayBuffer())]).toEqual([7, 7, 7]);
}

describe('cópia entre aparelhos com e sem senha', () => {
  it('sem senha → com senha', async () => copiarEntre(await preparar('bk-1', false), await preparar('bk-2', true)));
  it('com senha → sem senha', async () => copiarEntre(await preparar('bk-3', true), await preparar('bk-4', false)));
});

describe('cópia com laudo faltando', () => {
  it('não trava: copia o resto e diz qual faltou', async () => {
    const c = await preparar('bk-5', false);
    await c.from('exames').insert([{ id: 'e1', nome: 'A', data: '2024-01-10', arquivo_path: 'e1/sumiu.pdf' }, { id: 'e2', nome: 'B', data: '2024-02-10' }]);
    const { zip, faltando } = await montarZip(c);
    expect(zip.length).toBeGreaterThan(0);
    expect(faltando).toEqual(['Laudo do exame A de 10/01/2024']);
  });
});
